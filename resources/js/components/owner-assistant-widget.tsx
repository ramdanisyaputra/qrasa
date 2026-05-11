import { usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Bot,
    Building2,
    ChevronUp,
    Languages,
    LoaderCircle,
    Maximize2,
    MessageCircle,
    Minimize2,
    SendHorizontal,
    Sparkles,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent, ReactNode } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { useCurrencyFormatter } from '@/lib/currency';
import { getEcho } from '@/lib/echo';
import { cn } from '@/lib/utils';
import { ask } from '@/routes/assistant';
import type { AppLanguage, Auth } from '@/types';

type BranchOption = {
    id: number;
    name: string;
    slug: string | null;
};

type AssistantProgressStep = 'received' | 'queued' | 'processing' | 'replying';

type ChatMessage = {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    requestId?: string | null;
    pending?: boolean;
    streaming?: boolean;
    progressStep?: AssistantProgressStep;
};

type AssistantChartDatum = {
    label: string;
    value: number;
    secondary?: number;
};

type AssistantChart = {
    type: 'bar' | 'line';
    title: string;
    description?: string;
    value_kind?: 'currency' | 'number';
    data: AssistantChartDatum[];
};

type AssistantHistory = {
    conversation_id: string | null;
    messages: ChatMessage[];
    has_more?: boolean;
    next_before_id?: number | null;
};

type AssistantScope = {
    key: string;
    branchId: number | null;
    includeAllBranches: boolean;
    label: string;
};

type AssistantResponseLanguage = 'auto' | 'en' | 'id';

type AssistantResponsePayload = {
    request_id: string;
    message: string;
    conversation_id: string | null;
    generated_at?: string;
};

type StreamPayload = {
    request_id?: string;
    delta?: string;
    message?: string;
    conversation_id?: string | null;
};

type QueuedAssistantResponse = {
    queued?: boolean;
    done?: boolean;
    request_id?: string;
    message?: string;
    conversation_id?: string | null;
    poll_after_ms?: number;
    generated_at?: string;
};

const QUEUED_ASSISTANT_FAST_POLL_ATTEMPTS = 120;

const QUEUED_ASSISTANT_MAX_POLL_ATTEMPTS = 360;

const QUEUED_ASSISTANT_FAST_POLL_MS = 1500;

const QUEUED_ASSISTANT_SLOW_POLL_MS = 5000;

type SseEvent = {
    event: string;
    data: StreamPayload;
};

type AssistantPageProps = {
    auth?: Auth;
    userBranches?: unknown;
    branches?: unknown;
    filters?: unknown;
    selectedBranch?: unknown;
    selectedBranchId?: unknown;
    appLanguage?: AppLanguage;
};

const emptyHistory: AssistantHistory = {
    conversation_id: null,
    messages: [],
    has_more: false,
    next_before_id: null,
};

const ALL_BRANCH_SCOPE_KEY = 'all';

const ASSISTANT_LANGUAGE_STORAGE_KEY = 'qrasa.assistant.response_language';

const assistantLanguageOptions: {
    value: AssistantResponseLanguage;
    label: string;
}[] = [
    { value: 'auto', label: 'Auto language' },
    { value: 'en', label: 'English' },
    { value: 'id', label: 'Bahasa Indonesia' },
];

const assistantProgressSteps: {
    key: AssistantProgressStep;
    label: string;
}[] = [
    { key: 'received', label: 'Input received' },
    { key: 'queued', label: 'Queued for worker' },
    { key: 'processing', label: 'Processing tools' },
    { key: 'replying', label: 'Preparing reply' },
];

const progressStepForPollingAttempt = (
    attempt: number,
): AssistantProgressStep => {
    if (attempt <= 0) {
        return 'queued';
    }

    if (attempt < 8) {
        return 'processing';
    }

    return 'replying';
};

const branchScopeKey = (branchId: number): string => `branch-${branchId}`;

const normalizeAssistantResponseLanguage = (
    value: unknown,
): AssistantResponseLanguage => {
    return value === 'en' || value === 'id' || value === 'auto'
        ? value
        : 'auto';
};

const generateRequestId = (): string => {
    if (
        typeof crypto !== 'undefined' &&
        typeof crypto.randomUUID === 'function'
    ) {
        return crypto.randomUUID();
    }

    return `req-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
};

const resolveAssistantPeriod = (prompt: string): 'today' | '7d' | '30d' => {
    const normalizedPrompt = prompt.toLowerCase();

    if (
        normalizedPrompt.includes('hari ini') ||
        normalizedPrompt.includes('today')
    ) {
        return 'today';
    }

    if (
        normalizedPrompt.includes('30 hari') ||
        normalizedPrompt.includes('30d') ||
        normalizedPrompt.includes('bulan ini')
    ) {
        return '30d';
    }

    return '7d';
};

const normalizeAssistantContent = (content: string): string =>
    content
        .replace(/\r\n/g, '\n')
        .replace(/\s(\d+\.\s)/g, '\n$1')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

const renderInlineMarkdown = (text: string): ReactNode[] =>
    text
        .replace(/\*\*([^\n*]+)\*\*/g, '::bold::$1::/bold::')
        .replace(/\*\*/g, '')
        .split(/(::bold::.*?::\/bold::)/g)
        .filter((part) => part !== '')
        .map((part, index) => {
            if (part.startsWith('::bold::') && part.endsWith('::/bold::')) {
                const value = part
                    .replace(/^::bold::/, '')
                    .replace(/::\/bold::$/, '');

                return (
                    <strong key={`${part}-${index}`} className="font-semibold">
                        {value}
                    </strong>
                );
            }

            return part;
        });

const isAssistantHeading = (line: string): boolean => {
    const cleanedLine = line.replace(/\*\*/g, '').trim();

    if (!cleanedLine.endsWith(':')) {
        return false;
    }

    if (cleanedLine.length > 76) {
        return false;
    }

    return !/^(halo|untuk)\b/i.test(cleanedLine);
};

const cleanAssistantHeading = (line: string): string =>
    line.replace(/\*\*/g, '').replace(/:$/, '').trim();

const renderListText = (text: string): ReactNode[] => {
    const cleanedText = text.replace(/\*\*/g, '').trim();
    const labelMatch = cleanedText.match(/^([^:]{3,42}):\s*(.+)$/);

    if (labelMatch) {
        return [
            <strong
                key={`${labelMatch[1]}-label`}
                className="font-semibold text-neutral-800"
            >
                {labelMatch[1]}:
            </strong>,
            ' ',
            ...renderInlineMarkdown(labelMatch[2]),
        ];
    }

    return renderInlineMarkdown(text);
};

const renderParagraphText = (line: string): ReactNode[] => {
    if (line.includes('**')) {
        return renderInlineMarkdown(line);
    }

    const labelMatch = line.match(/^([^:]{3,42}):\s*(.+)$/);

    if (labelMatch && !isAssistantHeading(line)) {
        return renderListText(line);
    }

    return renderInlineMarkdown(line);
};

const splitAssistantLines = (content: string): string[] =>
    normalizeAssistantContent(content)
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .reduce<string[]>((lines, line) => {
            const previousLine = lines.at(-1);
            const hasUnclosedBold =
                previousLine !== undefined &&
                (previousLine.match(/\*\*/g)?.length ?? 0) % 2 === 1;

            if (hasUnclosedBold && !/^[-*]\s+/.test(line)) {
                lines[lines.length - 1] = `${previousLine} ${line}`;

                return lines;
            }

            lines.push(line);

            return lines;
        }, []);

const chartBlockRegex = /```qrasa-chart\s*([\s\S]*?)```/g;

const isAssistantChart = (value: unknown): value is AssistantChart => {
    if (value === null || typeof value !== 'object') {
        return false;
    }

    const chart = value as Partial<AssistantChart>;

    return (
        (chart.type === 'bar' || chart.type === 'line') &&
        typeof chart.title === 'string' &&
        Array.isArray(chart.data) &&
        chart.data.every((item) => {
            if (item === null || typeof item !== 'object') {
                return false;
            }

            const datum = item as Partial<AssistantChartDatum>;

            return (
                typeof datum.label === 'string' &&
                typeof datum.value === 'number' &&
                Number.isFinite(datum.value)
            );
        })
    );
};

const extractAssistantCharts = (
    content: string,
): { text: string; charts: AssistantChart[] } => {
    const charts: AssistantChart[] = [];

    for (const match of content.matchAll(chartBlockRegex)) {
        try {
            const parsed = JSON.parse(match[1]) as unknown;

            if (isAssistantChart(parsed)) {
                charts.push(parsed);
            }
        } catch {
            // Ignore incomplete chart blocks while the response is still streaming.
        }
    }

    return {
        text: content.replace(chartBlockRegex, '').trim(),
        charts,
    };
};

const formatChartValue = (
    value: number,
    valueKind: AssistantChart['value_kind'],
    currencyFormatter: Intl.NumberFormat,
): string => {
    if (valueKind === 'currency') {
        return currencyFormatter.format(value);
    }

    return new Intl.NumberFormat('id-ID').format(value);
};

const formatCompactChartValue = (
    value: number,
    valueKind: AssistantChart['value_kind'],
    currencyCompactFormatter: Intl.NumberFormat,
): string => {
    if (valueKind === 'currency') {
        return currencyCompactFormatter.format(value);
    }

    return new Intl.NumberFormat('id-ID', {
        notation: Math.abs(value) >= 10_000 ? 'compact' : 'standard',
        maximumFractionDigits: 1,
    }).format(value);
};

function AssistantChartCard({ chart }: { chart: AssistantChart }) {
    const currencyFormatter = useCurrencyFormatter();
    const currencyCompactFormatter = useCurrencyFormatter(undefined, {
        notation: 'compact',
        maximumFractionDigits: 1,
    });
    const chartData = chart.data.filter((item) => Number.isFinite(item.value));
    const valueKind = chart.value_kind ?? 'number';

    return (
        <div className="mt-3 rounded-xl border border-[#efd3d8] bg-[#fff9fa] p-3">
            <div className="mb-3">
                <h4 className="text-sm font-semibold text-neutral-900">
                    {chart.title}
                </h4>
                {chart.description ? (
                    <p className="mt-0.5 text-xs text-neutral-500">
                        {chart.description}
                    </p>
                ) : null}
            </div>

            {chartData.length > 0 ? (
                <div className="h-56 min-h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        {chart.type === 'line' ? (
                            <LineChart
                                data={chartData}
                                margin={{
                                    top: 8,
                                    right: 10,
                                    bottom: 4,
                                    left: 0,
                                }}
                            >
                                <CartesianGrid
                                    stroke="#f1d9dd"
                                    strokeDasharray="3 3"
                                    vertical={false}
                                />
                                <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    tickMargin={8}
                                    tick={{ fontSize: 11, fill: '#6b7280' }}
                                />
                                <YAxis
                                    width={48}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 11, fill: '#6b7280' }}
                                    tickFormatter={(value) =>
                                        formatCompactChartValue(
                                            Number(value),
                                            valueKind,
                                            currencyCompactFormatter,
                                        )
                                    }
                                />
                                <Tooltip
                                    formatter={(value) => [
                                        formatChartValue(
                                            Number(value),
                                            valueKind,
                                            currencyFormatter,
                                        ),
                                        valueKind === 'currency'
                                            ? 'Amount'
                                            : 'Quantity',
                                    ]}
                                    contentStyle={{
                                        borderRadius: 10,
                                        borderColor: '#efd3d8',
                                        fontSize: 12,
                                    }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#b11226"
                                    strokeWidth={2.5}
                                    dot={false}
                                    activeDot={{ r: 4 }}
                                />
                            </LineChart>
                        ) : (
                            <BarChart
                                data={chartData}
                                margin={{
                                    top: 8,
                                    right: 10,
                                    bottom: 4,
                                    left: 0,
                                }}
                            >
                                <CartesianGrid
                                    stroke="#f1d9dd"
                                    strokeDasharray="3 3"
                                    vertical={false}
                                />
                                <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    tickMargin={8}
                                    tick={{ fontSize: 11, fill: '#6b7280' }}
                                    tickFormatter={(value) => {
                                        const label = String(value);

                                        return label.length > 12
                                            ? `${label.slice(0, 12)}...`
                                            : label;
                                    }}
                                />
                                <YAxis
                                    width={48}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 11, fill: '#6b7280' }}
                                    tickFormatter={(value) =>
                                        formatCompactChartValue(
                                            Number(value),
                                            valueKind,
                                            currencyCompactFormatter,
                                        )
                                    }
                                />
                                <Tooltip
                                    formatter={(value) => [
                                        formatChartValue(
                                            Number(value),
                                            valueKind,
                                            currencyFormatter,
                                        ),
                                        valueKind === 'currency'
                                            ? 'Amount'
                                            : 'Quantity',
                                    ]}
                                    contentStyle={{
                                        borderRadius: 10,
                                        borderColor: '#efd3d8',
                                        fontSize: 12,
                                    }}
                                />
                                <Bar
                                    dataKey="value"
                                    fill="#b11226"
                                    radius={[6, 6, 0, 0]}
                                    maxBarSize={46}
                                />
                            </BarChart>
                        )}
                    </ResponsiveContainer>
                </div>
            ) : (
                <p className="rounded-lg bg-white px-3 py-2 text-xs text-neutral-500">
                    No data for this chart.
                </p>
            )}
        </div>
    );
}

function AssistantMessageContent({ content }: { content: string }) {
    const { text, charts } = extractAssistantCharts(content);
    const lines = splitAssistantLines(text);

    return (
        <div className="space-y-2.5">
            {lines.map((line, index) => {
                if (isAssistantHeading(line)) {
                    return (
                        <h3
                            key={`${line}-${index}`}
                            className="pt-2 text-[0.95rem] leading-snug font-semibold text-[#8f1e31] first:pt-0"
                        >
                            {cleanAssistantHeading(line)}
                        </h3>
                    );
                }

                if (/^[-*]\s+/.test(line)) {
                    return (
                        <div
                            key={`${line}-${index}`}
                            className="flex gap-2 text-sm"
                        >
                            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#b11226]" />
                            <span>
                                {renderListText(line.replace(/^[-*]\s+/, ''))}
                            </span>
                        </div>
                    );
                }

                const numberedMatch = line.match(/^(\d+)\.\s(.+)$/);

                if (numberedMatch) {
                    return (
                        <div
                            key={`${line}-${index}`}
                            className="flex gap-2 text-sm"
                        >
                            <span className="shrink-0 font-semibold text-[#8f1e31]">
                                {numberedMatch[1]}.
                            </span>
                            <span>{renderParagraphText(numberedMatch[2])}</span>
                        </div>
                    );
                }

                return (
                    <p key={`${line}-${index}`}>{renderParagraphText(line)}</p>
                );
            })}
            {charts.map((chart, index) => (
                <AssistantChartCard
                    key={`${chart.title}-${index}`}
                    chart={chart}
                />
            ))}
        </div>
    );
}

function ThinkingDots({
    progressStep = 'received',
}: {
    progressStep?: AssistantProgressStep;
}) {
    const activeIndex = Math.max(
        0,
        assistantProgressSteps.findIndex((step) => step.key === progressStep),
    );

    return (
        <div className="min-w-[14rem] space-y-2 text-sm text-neutral-500">
            <div className="flex items-center gap-2 font-medium text-neutral-600">
                <span className="flex size-6 items-center justify-center rounded-full bg-[#fff1f4] text-[#b11226]">
                    <Sparkles className="size-3" />
                </span>
                <span className="inline-flex items-center gap-1">
                    Progress
                    <InlineThinkingDots />
                </span>
            </div>

            <div className="space-y-1.5 pl-1">
                {assistantProgressSteps.map((step, index) => {
                    const isComplete = index < activeIndex;
                    const isActive = index === activeIndex;

                    return (
                        <div
                            key={step.key}
                            className={cn(
                                'flex items-center gap-2 text-xs',
                                isActive
                                    ? 'font-semibold text-[#7d1120]'
                                    : 'text-neutral-500',
                            )}
                        >
                            <span
                                className={cn(
                                    'size-2.5 shrink-0 rounded-full',
                                    isComplete
                                        ? 'bg-[#b11226]'
                                        : isActive
                                          ? 'bg-[#b11226] ring-4 ring-[#b11226]/10'
                                          : 'border border-[#e6c5cb] bg-white',
                                    isActive && 'animate-pulse',
                                )}
                            />
                            <span>{step.label}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function InlineThinkingDots() {
    return (
        <span className="inline-flex items-center gap-1">
            {[0, 1, 2].map((index) => (
                <span
                    key={index}
                    className="size-1.5 animate-pulse rounded-full bg-[#b11226]"
                    style={{ animationDelay: `${index * 160}ms` }}
                />
            ))}
        </span>
    );
}

const normalizeBranches = (value: unknown): BranchOption[] => {
    if (!Array.isArray(value)) {
        return [];
    }

    return value
        .map((branch): BranchOption | null => {
            if (
                branch === null ||
                typeof branch !== 'object' ||
                !('id' in branch) ||
                !('name' in branch)
            ) {
                return null;
            }

            const branchRecord = branch as Record<string, unknown>;
            const id = Number(branchRecord.id);
            const name = String(branchRecord.name);
            const slug =
                typeof branchRecord.slug === 'string' &&
                branchRecord.slug.trim() !== ''
                    ? branchRecord.slug.trim()
                    : null;

            if (!Number.isFinite(id) || id <= 0 || name.trim() === '') {
                return null;
            }

            return {
                id,
                name,
                slug,
            };
        })
        .filter((branch): branch is BranchOption => branch !== null);
};

const numberFromUnknown = (value: unknown): number | null => {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        return value;
    }

    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
        const parsed = Number(value);

        return parsed > 0 ? parsed : null;
    }

    return null;
};

const objectFromUnknown = (value: unknown): Record<string, unknown> | null =>
    value !== null && typeof value === 'object'
        ? (value as Record<string, unknown>)
        : null;

const resolveAssistantScope = (
    props: AssistantPageProps,
    url: string | undefined,
): AssistantScope => {
    const pageBranches = normalizeBranches(props.branches);
    const userBranches = normalizeBranches(props.userBranches);
    const branches = userBranches.length > 0 ? userBranches : pageBranches;
    const filters = objectFromUnknown(props.filters);
    const selectedBranch = objectFromUnknown(props.selectedBranch);
    const query = new URLSearchParams(url?.split('?')[1] ?? '');
    const queryBranchId = query.get('branch_id');
    const queryBranchSlug = query.get('branch');

    if (
        filters?.show_all_branches === true ||
        (typeof queryBranchId === 'string' &&
            queryBranchId.toLowerCase() === 'all') ||
        (typeof queryBranchSlug === 'string' &&
            queryBranchSlug.toLowerCase() === 'all')
    ) {
        return {
            key: ALL_BRANCH_SCOPE_KEY,
            branchId: null,
            includeAllBranches: true,
            label: 'All branches',
        };
    }

    const branchId =
        numberFromUnknown(filters?.branch_id) ??
        numberFromUnknown(props.selectedBranchId) ??
        numberFromUnknown(selectedBranch?.id) ??
        numberFromUnknown(queryBranchId) ??
        (queryBranchSlug !== null
            ? (branches.find((branch) => branch.slug === queryBranchSlug)?.id ??
              null)
            : null);

    if (branchId !== null) {
        return {
            key: branchScopeKey(branchId),
            branchId,
            includeAllBranches: false,
            label:
                branches.find((branch) => branch.id === branchId)?.name ??
                String(selectedBranch?.name ?? 'Active branch'),
        };
    }

    if (branches.length === 1) {
        return {
            key: branchScopeKey(branches[0].id),
            branchId: branches[0].id,
            includeAllBranches: false,
            label: branches[0].name,
        };
    }

    return {
        key: ALL_BRANCH_SCOPE_KEY,
        branchId: null,
        includeAllBranches: true,
        label: 'All branches',
    };
};

const assistantScopeOptions = (branches: BranchOption[]): AssistantScope[] => [
    ...(branches.length > 1
        ? [
              {
                  key: ALL_BRANCH_SCOPE_KEY,
                  branchId: null,
                  includeAllBranches: true,
                  label: 'All branches',
              },
          ]
        : []),
    ...branches.map((branch) => ({
        key: branchScopeKey(branch.id),
        branchId: branch.id,
        includeAllBranches: false,
        label: branch.name,
    })),
];

const resolveSelectedAssistantScope = (
    selectedScopeKey: string | null,
    pageScope: AssistantScope,
    options: AssistantScope[],
): AssistantScope => {
    const requestedScope =
        selectedScopeKey !== null
            ? options.find((option) => option.key === selectedScopeKey)
            : null;

    if (requestedScope !== undefined && requestedScope !== null) {
        return requestedScope;
    }

    return (
        options.find((option) => option.key === pageScope.key) ??
        options.find(
            (option) =>
                pageScope.branchId !== null &&
                option.branchId === pageScope.branchId,
        ) ??
        (pageScope.includeAllBranches
            ? options.find((option) => option.includeAllBranches)
            : undefined) ??
        options[0] ??
        pageScope
    );
};

const parseSseBlock = (block: string): SseEvent | null => {
    const lines = block.split(/\r?\n/);
    let event = 'message';
    const dataLines: string[] = [];

    lines.forEach((line) => {
        if (line.startsWith('event:')) {
            event = line.slice(6).trim();
        }

        if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart());
        }
    });

    if (dataLines.length === 0) {
        return null;
    }

    try {
        return {
            event,
            data: JSON.parse(dataLines.join('\n')) as StreamPayload,
        };
    } catch {
        return null;
    }
};

const AI_ASSISTANT_UNAVAILABLE_MESSAGE =
    'AI assistant is not available right now. Please try again in a moment.';

const AI_ASSISTANT_EMPTY_RESPONSE_MESSAGE =
    'The AI assistant finished without a visible response. Please try again.';

const AI_ASSISTANT_STREAM_INTERRUPTED_MESSAGE =
    'The AI assistant response was interrupted. Please try again.';

const AI_ASSISTANT_QUEUED_TIMEOUT_MESSAGE =
    'The AI assistant is still processing. Please check chat history in a moment.';

const CHAT_HISTORY_UNAVAILABLE_MESSAGE =
    'Chat history could not be loaded yet.';

const CHAT_SCROLL_BOTTOM_THRESHOLD_PX = 96;

const isNearScrollBottom = (element: HTMLElement): boolean =>
    element.scrollHeight - element.scrollTop - element.clientHeight <=
    CHAT_SCROLL_BOTTOM_THRESHOLD_PX;

const mergeChatMessagePages = (
    olderMessages: ChatMessage[],
    currentMessages: ChatMessage[],
): ChatMessage[] => {
    const seenMessageIds = new Set<string>();

    return [...olderMessages, ...currentMessages].filter((message) => {
        if (seenMessageIds.has(message.id)) {
            return false;
        }

        seenMessageIds.add(message.id);

        return true;
    });
};

const stringFromUnknown = (value: unknown): string | null => {
    return typeof value === 'string' && value.trim() !== ''
        ? value.trim()
        : null;
};

const objectRecordFromUnknown = (
    value: unknown,
): Record<string, unknown> | null =>
    value !== null && typeof value === 'object'
        ? (value as Record<string, unknown>)
        : null;

const messageFromJsonPayload = (value: unknown): string | null => {
    const payload = objectRecordFromUnknown(value);

    if (payload === null) {
        return null;
    }

    const directMessage = stringFromUnknown(payload.message);

    if (directMessage !== null) {
        return directMessage;
    }

    const errors = objectRecordFromUnknown(payload.errors);

    if (errors === null) {
        return null;
    }

    const firstError = Object.values(errors).find((error) => {
        return (
            stringFromUnknown(error) !== null ||
            (Array.isArray(error) &&
                error.some((item) => stringFromUnknown(item) !== null))
        );
    });

    if (Array.isArray(firstError)) {
        return (
            firstError
                .map(stringFromUnknown)
                .find((message): message is string => message !== null) ?? null
        );
    }

    return stringFromUnknown(firstError);
};

const fallbackForHttpStatus = (
    response: Response,
    fallbackMessage: string,
): string => {
    if (response.status === 401) {
        return 'Your session has expired. Please refresh and sign in again.';
    }

    if (response.status === 419) {
        return 'Your session token expired. Please refresh and try again.';
    }

    if (response.status >= 500) {
        return `${fallbackMessage} The server returned HTTP ${response.status}.`;
    }

    return fallbackMessage;
};

const readableResponseMessage = (
    response: Response,
    body: string,
    fallbackMessage: string,
): string => {
    const statusFallback = fallbackForHttpStatus(response, fallbackMessage);
    const trimmedBody = body.trim();

    if (trimmedBody === '') {
        return statusFallback;
    }

    if (
        /^<!doctype html/i.test(trimmedBody) ||
        /^<html[\s>]/i.test(trimmedBody)
    ) {
        return statusFallback;
    }

    const compactBody = trimmedBody.replace(/\s+/g, ' ').slice(0, 220);

    return compactBody || statusFallback;
};

const parseJsonResponse = async <T,>(
    response: Response,
    fallbackMessage: string,
): Promise<T> => {
    const body = await response.text();

    try {
        return JSON.parse(body) as T;
    } catch {
        throw new Error(
            readableResponseMessage(response, body, fallbackMessage),
        );
    }
};

const readResponseError = async (
    response: Response,
    fallbackMessage: string,
): Promise<string> => {
    const body = await response.text().catch(() => '');

    try {
        const parsed = JSON.parse(body) as unknown;
        const payloadMessage = messageFromJsonPayload(parsed);

        if (payloadMessage !== null) {
            return payloadMessage;
        }
    } catch {
        // Fall back to a compact non-JSON message below.
    }

    return readableResponseMessage(response, body, fallbackMessage);
};

export function OwnerAssistantWidget() {
    const page = usePage();
    const props = page.props as AssistantPageProps;
    const appLanguage =
        props.appLanguage === 'en' || props.appLanguage === 'id'
            ? props.appLanguage
            : 'auto';
    const userId = props.auth?.user?.id;
    const availableBranches = useMemo(() => {
        const userBranches = normalizeBranches(props.userBranches);
        const pageBranches = normalizeBranches(props.branches);

        return userBranches.length > 0 ? userBranches : pageBranches;
    }, [props.branches, props.userBranches]);
    const pageScope = useMemo(
        () => resolveAssistantScope(props, page.url),
        [page.url, props],
    );
    const scopeOptions = useMemo(
        () => assistantScopeOptions(availableBranches),
        [availableBranches],
    );
    const [selectedScopeKey, setSelectedScopeKey] = useState<string | null>(
        null,
    );
    const scope = useMemo(
        () =>
            resolveSelectedAssistantScope(
                selectedScopeKey,
                pageScope,
                scopeOptions,
            ),
        [pageScope, scopeOptions, selectedScopeKey],
    );
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const pendingPollingRequestIdsRef = useRef<Set<string>>(new Set());
    const pendingHistoryScrollRestoreRef = useRef<{
        previousHeight: number;
        previousTop: number;
    } | null>(null);
    const pendingScrollToBottomRef = useRef(false);
    const shouldStickToLatestMessageRef = useRef(true);
    const [chatOpen, setChatOpen] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);
    const [assistantPrompt, setAssistantPrompt] = useState('');
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [assistantError, setAssistantError] = useState('');
    const [isAskingAssistant, setIsAskingAssistant] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [isLoadingOlderHistory, setIsLoadingOlderHistory] = useState(false);
    const [hasOlderMessages, setHasOlderMessages] = useState(false);
    const [nextHistoryBeforeId, setNextHistoryBeforeId] = useState<
        number | null
    >(null);
    const [loadedScopeKey, setLoadedScopeKey] = useState<string | null>(null);
    const [responseLanguage, setResponseLanguage] =
        useState<AssistantResponseLanguage>(() => {
            if (typeof window === 'undefined') {
                return appLanguage;
            }

            return normalizeAssistantResponseLanguage(
                window.localStorage.getItem(ASSISTANT_LANGUAGE_STORAGE_KEY) ??
                    appLanguage,
            );
        });
    const hasPendingAssistantMessage = useMemo(
        () =>
            chatMessages.some(
                (message) => message.role === 'assistant' && message.pending,
            ),
        [chatMessages],
    );
    const assistantInputDisabled =
        isAskingAssistant || hasPendingAssistantMessage;

    useEffect(() => {
        if (
            selectedScopeKey !== null &&
            !scopeOptions.some((option) => option.key === selectedScopeKey)
        ) {
            setSelectedScopeKey(null);
        }
    }, [scopeOptions, selectedScopeKey]);

    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }

        window.localStorage.setItem(
            ASSISTANT_LANGUAGE_STORAGE_KEY,
            responseLanguage,
        );
    }, [responseLanguage]);

    const buildHistoryUrl = useCallback(
        (options?: {
            beforeId?: number | null;
            conversationId?: string | null;
        }): URL => {
            const url = new URL('/assistant/history', window.location.origin);

            if (scope.includeAllBranches) {
                url.searchParams.set('include_all_branches', '1');
                url.searchParams.set('branch_id', 'all');
            } else if (scope.branchId !== null) {
                url.searchParams.set('branch_id', String(scope.branchId));
            }

            if (options?.conversationId) {
                url.searchParams.set('conversation_id', options.conversationId);
            }

            if (typeof options?.beforeId === 'number') {
                url.searchParams.set('before_id', String(options.beforeId));
            }

            return url;
        },
        [scope.branchId, scope.includeAllBranches],
    );

    const buildAssistantResponseUrl = useCallback(
        (requestId: string): URL => {
            const url = new URL(
                `/assistant/responses/${encodeURIComponent(requestId)}`,
                window.location.origin,
            );

            if (scope.includeAllBranches) {
                url.searchParams.set('include_all_branches', '1');
                url.searchParams.set('branch_id', 'all');
            } else if (scope.branchId !== null) {
                url.searchParams.set('branch_id', String(scope.branchId));
            }

            return url;
        },
        [scope.branchId, scope.includeAllBranches],
    );

    const loadHistory = useCallback(async () => {
        if (!userId || isLoadingHistory) {
            return;
        }

        setIsLoadingHistory(true);

        try {
            const response = await fetch(buildHistoryUrl(), {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            if (!response.ok) {
                throw new Error(
                    await readResponseError(
                        response,
                        CHAT_HISTORY_UNAVAILABLE_MESSAGE,
                    ),
                );
            }

            const history = await parseJsonResponse<AssistantHistory>(
                response,
                CHAT_HISTORY_UNAVAILABLE_MESSAGE,
            );

            pendingScrollToBottomRef.current = true;
            shouldStickToLatestMessageRef.current = true;
            setConversationId(history.conversation_id);
            setChatMessages(history.messages ?? emptyHistory.messages);
            setHasOlderMessages(Boolean(history.has_more));
            setNextHistoryBeforeId(history.next_before_id ?? null);
            setLoadedScopeKey(scope.key);
        } catch (error) {
            setAssistantError(
                error instanceof Error
                    ? error.message
                    : CHAT_HISTORY_UNAVAILABLE_MESSAGE,
            );
        } finally {
            setIsLoadingHistory(false);
        }
    }, [buildHistoryUrl, isLoadingHistory, scope.key, userId]);

    const loadOlderHistory = useCallback(async () => {
        if (
            !userId ||
            conversationId === null ||
            nextHistoryBeforeId === null ||
            !hasOlderMessages ||
            isLoadingOlderHistory
        ) {
            return;
        }

        const scrollElement = scrollRef.current;

        if (scrollElement !== null) {
            pendingHistoryScrollRestoreRef.current = {
                previousHeight: scrollElement.scrollHeight,
                previousTop: scrollElement.scrollTop,
            };
        }

        setIsLoadingOlderHistory(true);
        setAssistantError('');

        try {
            const response = await fetch(
                buildHistoryUrl({
                    beforeId: nextHistoryBeforeId,
                    conversationId,
                }),
                {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                },
            );

            if (!response.ok) {
                throw new Error(
                    await readResponseError(
                        response,
                        CHAT_HISTORY_UNAVAILABLE_MESSAGE,
                    ),
                );
            }

            const history = await parseJsonResponse<AssistantHistory>(
                response,
                CHAT_HISTORY_UNAVAILABLE_MESSAGE,
            );
            const olderMessages = history.messages ?? [];

            if (olderMessages.length > 0) {
                setChatMessages((previousMessages) =>
                    mergeChatMessagePages(olderMessages, previousMessages),
                );
            } else {
                pendingHistoryScrollRestoreRef.current = null;
            }

            setHasOlderMessages(Boolean(history.has_more));
            setNextHistoryBeforeId(history.next_before_id ?? null);
        } catch (error) {
            pendingHistoryScrollRestoreRef.current = null;
            setAssistantError(
                error instanceof Error
                    ? error.message
                    : CHAT_HISTORY_UNAVAILABLE_MESSAGE,
            );
        } finally {
            setIsLoadingOlderHistory(false);
        }
    }, [
        buildHistoryUrl,
        conversationId,
        hasOlderMessages,
        isLoadingOlderHistory,
        nextHistoryBeforeId,
        userId,
    ]);

    useEffect(() => {
        setConversationId(null);
        setChatMessages([]);
        setAssistantError('');
        setHasOlderMessages(false);
        setNextHistoryBeforeId(null);
        pendingPollingRequestIdsRef.current.clear();
        pendingHistoryScrollRestoreRef.current = null;
        pendingScrollToBottomRef.current = true;
        shouldStickToLatestMessageRef.current = true;
        setLoadedScopeKey(null);
    }, [scope.key]);

    useEffect(() => {
        if (chatOpen && loadedScopeKey !== scope.key) {
            void loadHistory();
        }
    }, [chatOpen, loadHistory, loadedScopeKey, scope.key]);

    useEffect(() => {
        if (!chatOpen) {
            return;
        }

        const scrollElement = scrollRef.current;

        if (scrollElement === null) {
            return;
        }

        const pendingRestore = pendingHistoryScrollRestoreRef.current;

        if (pendingRestore !== null) {
            scrollElement.scrollTop =
                scrollElement.scrollHeight -
                pendingRestore.previousHeight +
                pendingRestore.previousTop;
            pendingHistoryScrollRestoreRef.current = null;
            shouldStickToLatestMessageRef.current =
                isNearScrollBottom(scrollElement);

            return;
        }

        if (
            pendingScrollToBottomRef.current ||
            shouldStickToLatestMessageRef.current
        ) {
            scrollElement.scrollTo({
                top: scrollElement.scrollHeight,
                behavior: 'auto',
            });
            pendingScrollToBottomRef.current = false;
            shouldStickToLatestMessageRef.current = true;
        }
    }, [chatMessages, chatOpen]);

    const handleChatScroll = useCallback(() => {
        const scrollElement = scrollRef.current;

        if (scrollElement === null) {
            return;
        }

        shouldStickToLatestMessageRef.current =
            isNearScrollBottom(scrollElement);
    }, []);

    useEffect(() => {
        if (typeof userId !== 'number') {
            return;
        }

        const echo = getEcho();

        if (echo === null) {
            return;
        }

        const channel = echo.private(`users.${userId}`);

        const handleAssistantResponse = (
            payload: AssistantResponsePayload,
        ): void => {
            if (!payload.message || !payload.request_id) {
                return;
            }

            setConversationId(
                (previousConversationId) =>
                    payload.conversation_id ?? previousConversationId,
            );

            setChatMessages((previousMessages) => {
                const placeholderId = `assistant-${payload.request_id}`;
                const hasPlaceholder = previousMessages.some(
                    (message) => message.id === placeholderId,
                );

                if (!hasPlaceholder) {
                    return previousMessages;
                }

                return previousMessages.map((message) =>
                    message.id === placeholderId
                        ? {
                              ...message,
                              content: payload.message,
                              pending: false,
                              streaming: false,
                              progressStep: undefined,
                          }
                        : message,
                );
            });
        };

        channel.listen('.assistant.response', handleAssistantResponse);

        return () => {
            channel.stopListening(
                '.assistant.response',
                handleAssistantResponse,
            );
        };
    }, [userId]);

    const updateAssistantProgress = useCallback(
        (
            assistantMessageId: string,
            progressStep: AssistantProgressStep,
        ): void => {
            setChatMessages((previousMessages) =>
                previousMessages.map((message) =>
                    message.id === assistantMessageId &&
                    message.role === 'assistant' &&
                    message.pending
                        ? {
                              ...message,
                              progressStep,
                          }
                        : message,
                ),
            );
        },
        [],
    );

    const applyStreamEvent = useCallback(
        (event: SseEvent, assistantMessageId: string): void => {
            if (event.event === 'delta' && event.data.delta) {
                setChatMessages((previousMessages) =>
                    previousMessages.map((message) =>
                        message.id === assistantMessageId
                            ? {
                                  ...message,
                                  content: `${message.content}${event.data.delta}`,
                                  pending: true,
                                  streaming: true,
                                  progressStep: 'replying',
                              }
                            : message,
                    ),
                );
            }

            if (event.event === 'done') {
                setConversationId(
                    (previousConversationId) =>
                        event.data.conversation_id ?? previousConversationId,
                );
                setChatMessages((previousMessages) =>
                    previousMessages.map((message) =>
                        message.id === assistantMessageId
                            ? {
                                  ...message,
                                  content:
                                      message.content.trim() === ''
                                          ? event.data.message?.trim()
                                              ? event.data.message
                                              : AI_ASSISTANT_EMPTY_RESPONSE_MESSAGE
                                          : message.content,
                                  pending: false,
                                  streaming: false,
                                  progressStep: undefined,
                              }
                            : message,
                    ),
                );
            }

            if (event.event === 'error') {
                const message =
                    event.data.message ??
                    'Something went wrong while calling the AI assistant.';

                setAssistantError(message);
                setChatMessages((previousMessages) =>
                    previousMessages.map((chatMessage) =>
                        chatMessage.id === assistantMessageId
                            ? {
                                  ...chatMessage,
                                  content: message,
                                  pending: false,
                                  streaming: false,
                                  progressStep: undefined,
                              }
                            : chatMessage,
                    ),
                );
            }
        },
        [],
    );

    const markAssistantMessageFailed = useCallback(
        (
            assistantMessageId: string,
            message: string = AI_ASSISTANT_STREAM_INTERRUPTED_MESSAGE,
        ): void => {
            setAssistantError(message);
            setChatMessages((previousMessages) =>
                previousMessages.map((chatMessage) =>
                    chatMessage.id === assistantMessageId
                        ? {
                              ...chatMessage,
                              content:
                                  chatMessage.content.trim() === ''
                                      ? message
                                      : chatMessage.content,
                              pending: false,
                              streaming: false,
                              progressStep: undefined,
                          }
                        : chatMessage,
                ),
            );
        },
        [],
    );

    const pollQueuedAssistantResponse = useCallback(
        async ({
            requestId,
            assistantMessageId,
            pollAfterMs,
        }: {
            requestId: string;
            assistantMessageId: string;
            pollAfterMs?: number;
        }): Promise<void> => {
            const initialDelayMs =
                typeof pollAfterMs === 'number' && pollAfterMs > 0
                    ? pollAfterMs
                    : 1200;

            try {
                for (
                    let attempt = 0;
                    attempt < QUEUED_ASSISTANT_MAX_POLL_ATTEMPTS;
                    attempt += 1
                ) {
                    updateAssistantProgress(
                        assistantMessageId,
                        progressStepForPollingAttempt(attempt),
                    );

                    const delayMs =
                        attempt === 0
                            ? initialDelayMs
                            : attempt < QUEUED_ASSISTANT_FAST_POLL_ATTEMPTS
                              ? QUEUED_ASSISTANT_FAST_POLL_MS
                              : QUEUED_ASSISTANT_SLOW_POLL_MS;

                    await new Promise<void>((resolve) => {
                        window.setTimeout(resolve, delayMs);
                    });

                    try {
                        const response = await fetch(
                            buildAssistantResponseUrl(requestId),
                            {
                                headers: {
                                    Accept: 'application/json',
                                    'X-Requested-With': 'XMLHttpRequest',
                                },
                            },
                        );

                        if (!response.ok) {
                            throw new Error(
                                await readResponseError(
                                    response,
                                    AI_ASSISTANT_UNAVAILABLE_MESSAGE,
                                ),
                            );
                        }

                        const payload =
                            await parseJsonResponse<QueuedAssistantResponse>(
                                response,
                                AI_ASSISTANT_UNAVAILABLE_MESSAGE,
                            );

                        if (!payload.done) {
                            continue;
                        }

                        setConversationId(
                            (previousConversationId) =>
                                payload.conversation_id ??
                                previousConversationId,
                        );
                        setChatMessages((previousMessages) =>
                            previousMessages.map((message) =>
                                message.id === assistantMessageId
                                    ? {
                                          ...message,
                                          content: payload.message?.trim()
                                              ? payload.message
                                              : AI_ASSISTANT_EMPTY_RESPONSE_MESSAGE,
                                          pending: false,
                                          streaming: false,
                                          progressStep: undefined,
                                      }
                                    : message,
                            ),
                        );

                        return;
                    } catch (error) {
                        if (
                            attempt <
                            QUEUED_ASSISTANT_MAX_POLL_ATTEMPTS - 1
                        ) {
                            continue;
                        }

                        const message =
                            error instanceof Error
                                ? error.message
                                : AI_ASSISTANT_QUEUED_TIMEOUT_MESSAGE;

                        markAssistantMessageFailed(assistantMessageId, message);

                        return;
                    }
                }

                markAssistantMessageFailed(
                    assistantMessageId,
                    AI_ASSISTANT_QUEUED_TIMEOUT_MESSAGE,
                );
            } finally {
                pendingPollingRequestIdsRef.current.delete(requestId);
            }
        },
        [
            buildAssistantResponseUrl,
            markAssistantMessageFailed,
            updateAssistantProgress,
        ],
    );

    useEffect(() => {
        chatMessages.forEach((message) => {
            const requestId =
                typeof message.requestId === 'string' &&
                message.requestId.trim() !== ''
                    ? message.requestId
                    : null;

            if (
                message.role !== 'assistant' ||
                !message.pending ||
                requestId === null ||
                pendingPollingRequestIdsRef.current.has(requestId)
            ) {
                return;
            }

            pendingPollingRequestIdsRef.current.add(requestId);
            void pollQueuedAssistantResponse({
                requestId,
                assistantMessageId: message.id,
            });
        });
    }, [chatMessages, pollQueuedAssistantResponse]);

    const submitAssistantPrompt = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const prompt = assistantPrompt.trim();

        if (!prompt || assistantInputDisabled) {
            return;
        }

        setIsAskingAssistant(true);
        setAssistantError('');

        const requestId = generateRequestId();
        const userMessageId = `user-${requestId}`;
        const assistantMessageId = `assistant-${requestId}`;
        const period = resolveAssistantPeriod(prompt);

        const userMessage: ChatMessage = {
            id: userMessageId,
            role: 'user',
            content: prompt,
        };
        const assistantPlaceholder: ChatMessage = {
            id: assistantMessageId,
            role: 'assistant',
            content: '',
            requestId,
            pending: true,
            streaming: true,
            progressStep: 'received',
        };

        pendingScrollToBottomRef.current = true;
        shouldStickToLatestMessageRef.current = true;

        setChatMessages((previousMessages) => [
            ...previousMessages,
            userMessage,
            assistantPlaceholder,
        ]);
        setAssistantPrompt('');

        try {
            const csrfToken =
                document
                    .querySelector('meta[name="csrf-token"]')
                    ?.getAttribute('content') ?? '';

            const response = await fetch(ask.url(), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'text/event-stream, application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({
                    prompt,
                    conversation_id: conversationId,
                    request_id: requestId,
                    period,
                    branch_id: scope.branchId,
                    include_all_branches: scope.includeAllBranches,
                    response_language: responseLanguage,
                }),
            });

            if (!response.ok) {
                throw new Error(
                    await readResponseError(
                        response,
                        AI_ASSISTANT_UNAVAILABLE_MESSAGE,
                    ),
                );
            }

            const contentType = response.headers.get('content-type') ?? '';

            if (!response.body || !contentType.includes('text/event-stream')) {
                const payload =
                    await parseJsonResponse<QueuedAssistantResponse>(
                        response,
                        AI_ASSISTANT_UNAVAILABLE_MESSAGE,
                    );

                if (payload.queued) {
                    const queuedRequestId = payload.request_id ?? requestId;

                    updateAssistantProgress(assistantMessageId, 'queued');
                    setConversationId(
                        (previousConversationId) =>
                            payload.conversation_id ?? previousConversationId,
                    );

                    if (
                        !pendingPollingRequestIdsRef.current.has(
                            queuedRequestId,
                        )
                    ) {
                        pendingPollingRequestIdsRef.current.add(
                            queuedRequestId,
                        );
                        void pollQueuedAssistantResponse({
                            requestId: queuedRequestId,
                            assistantMessageId,
                            pollAfterMs: payload.poll_after_ms,
                        });
                    }

                    return;
                }

                if (!payload.message) {
                    throw new Error(AI_ASSISTANT_UNAVAILABLE_MESSAGE);
                }

                setConversationId(
                    (previousConversationId) =>
                        payload.conversation_id ?? previousConversationId,
                );
                setChatMessages((previousMessages) =>
                    previousMessages.map((message) =>
                        message.id === assistantMessageId
                            ? {
                                  ...message,
                                  content: payload.message ?? message.content,
                                  pending: false,
                                  streaming: false,
                                  progressStep: undefined,
                              }
                            : message,
                    ),
                );

                return;
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let receivedTerminalEvent = false;
            const handleStreamEvent = (streamEvent: SseEvent): void => {
                if (
                    streamEvent.event === 'done' ||
                    streamEvent.event === 'error'
                ) {
                    receivedTerminalEvent = true;
                }

                applyStreamEvent(streamEvent, assistantMessageId);
            };

            while (true) {
                const { done, value } = await reader.read();

                if (done) {
                    break;
                }

                buffer += decoder.decode(value, { stream: true });

                const blocks = buffer.split(/\n\n/);
                buffer = blocks.pop() ?? '';

                blocks
                    .map(parseSseBlock)
                    .filter((streamEvent): streamEvent is SseEvent => {
                        return streamEvent !== null;
                    })
                    .forEach(handleStreamEvent);
            }

            const finalEvent = parseSseBlock(buffer);

            if (finalEvent !== null) {
                handleStreamEvent(finalEvent);
            }

            if (!receivedTerminalEvent) {
                markAssistantMessageFailed(assistantMessageId);
            }
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : AI_ASSISTANT_UNAVAILABLE_MESSAGE;

            setAssistantError(message);
            setChatMessages((previousMessages) =>
                previousMessages.map((chatMessage) =>
                    chatMessage.id === assistantMessageId
                        ? {
                              ...chatMessage,
                              content: message,
                              pending: false,
                              streaming: false,
                              progressStep: undefined,
                          }
                        : chatMessage,
                ),
            );
        } finally {
            setIsAskingAssistant(false);
        }
    };

    const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
        }
    };

    const handleScopeChange = (event: ChangeEvent<HTMLSelectElement>): void => {
        const nextScopeKey = event.target.value;

        if (nextScopeKey === scope.key) {
            return;
        }

        setSelectedScopeKey(nextScopeKey);
    };

    const handleResponseLanguageChange = (
        event: ChangeEvent<HTMLSelectElement>,
    ): void => {
        setResponseLanguage(
            normalizeAssistantResponseLanguage(event.target.value),
        );
    };

    if (typeof userId !== 'number') {
        return null;
    }

    return (
        <>
            <motion.button
                type="button"
                onClick={() => {
                    pendingScrollToBottomRef.current = true;
                    shouldStickToLatestMessageRef.current = true;
                    setChatOpen(true);
                }}
                className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#b11226] px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_-18px_rgba(177,18,38,0.95)] transition hover:bg-[#920f1f]"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
            >
                <span className="relative">
                    <MessageCircle className="size-5" />
                    <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
                </span>
                Owner Chat AI
            </motion.button>

            <AnimatePresence>
                {chatOpen ? (
                    <>
                        {isExpanded ? (
                            <motion.div
                                className="fixed inset-0 z-40 bg-neutral-950/25 backdrop-blur-[2px]"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={() => setIsExpanded(false)}
                            />
                        ) : null}

                        <motion.section
                            className={cn(
                                'fixed z-50 flex flex-col overflow-hidden border border-[#efd3d8] bg-white shadow-[0_30px_80px_-30px_rgba(30,20,24,0.4)]',
                                isExpanded
                                    ? 'top-[max(1rem,calc(50vh-25rem))] right-[max(1rem,calc(50vw-34rem))] bottom-[max(1rem,calc(50vh-25rem))] left-[max(1rem,calc(50vw-34rem))] rounded-2xl'
                                    : 'right-3 bottom-20 h-[74vh] w-[min(94vw,34rem)] rounded-2xl sm:right-6 sm:bottom-24 sm:h-[70vh]',
                            )}
                            initial={{
                                opacity: 0,
                                y: 24,
                                scale: 0.96,
                            }}
                            animate={{
                                opacity: 1,
                                y: 0,
                                scale: 1,
                            }}
                            exit={{
                                opacity: 0,
                                y: 18,
                                scale: 0.98,
                            }}
                            transition={{
                                type: 'spring',
                                stiffness: 360,
                                damping: 34,
                            }}
                        >
                            <header className="flex items-center justify-between border-b border-[#f1d9dd] bg-white px-4 py-3">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#b11226] text-white shadow-[0_10px_24px_-16px_rgba(177,18,38,0.85)]">
                                        <Bot className="size-5" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-[#8f1e31] uppercase">
                                            Owner AI Assistant
                                        </p>
                                        <h2 className="truncate text-sm font-semibold text-[#1d1d1d]">
                                            Operational insights for{' '}
                                            {scope.label}
                                        </h2>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setIsExpanded((value) => !value)
                                        }
                                        className="rounded-lg p-2 text-neutral-500 transition hover:bg-[#f8eef1] hover:text-[#8f1e31]"
                                        aria-label={
                                            isExpanded
                                                ? 'Collapse chat'
                                                : 'Expand chat'
                                        }
                                        title={
                                            isExpanded
                                                ? 'Collapse chat'
                                                : 'Expand chat'
                                        }
                                    >
                                        {isExpanded ? (
                                            <Minimize2 className="size-4" />
                                        ) : (
                                            <Maximize2 className="size-4" />
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setChatOpen(false)}
                                        className="rounded-lg p-2 text-neutral-500 transition hover:bg-[#f8eef1] hover:text-[#8f1e31]"
                                        aria-label="Close chat"
                                        title="Close chat"
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                            </header>

                            <div
                                ref={scrollRef}
                                onScroll={handleChatScroll}
                                className={cn(
                                    'flex-1 overflow-y-auto bg-[#fff9fa]',
                                    isExpanded ? 'px-4 py-5 sm:px-6' : 'p-4',
                                )}
                            >
                                <div
                                    className={cn(
                                        'mx-auto flex w-full flex-col gap-3',
                                        isExpanded
                                            ? 'max-w-[58rem]'
                                            : 'max-w-none',
                                    )}
                                >
                                    {isLoadingHistory ? (
                                        <div className="flex items-center gap-2 rounded-xl border border-[#efd3d8] bg-white px-3 py-3 text-sm text-neutral-500">
                                            <LoaderCircle className="size-4 animate-spin text-[#b11226]" />
                                            Loading recent chat...
                                        </div>
                                    ) : null}

                                    {!isLoadingHistory &&
                                    chatMessages.length === 0 ? (
                                        <div className="rounded-xl border border-dashed border-[#e8c6cc] bg-white px-3 py-3 text-sm text-neutral-500">
                                            Ask about operations, stock, orders,
                                            payments, or branch performance.
                                        </div>
                                    ) : null}

                                    {!isLoadingHistory &&
                                    chatMessages.length > 0 &&
                                    hasOlderMessages ? (
                                        <div className="flex justify-center">
                                            <button
                                                type="button"
                                                onClick={loadOlderHistory}
                                                disabled={
                                                    isLoadingOlderHistory ||
                                                    isAskingAssistant
                                                }
                                                className="inline-flex items-center gap-2 rounded-full border border-[#efd3d8] bg-white px-3 py-1.5 text-xs font-semibold text-[#7d1120] transition hover:bg-[#fff5f7] hover:text-[#8f1e31] disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                                {isLoadingOlderHistory ? (
                                                    <LoaderCircle className="size-3.5 animate-spin" />
                                                ) : (
                                                    <ChevronUp className="size-3.5" />
                                                )}
                                                {isLoadingOlderHistory
                                                    ? 'Loading older...'
                                                    : 'Load older chat'}
                                            </button>
                                        </div>
                                    ) : null}

                                    {chatMessages.map((message) => (
                                        <motion.article
                                            key={message.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.16 }}
                                            className={cn(
                                                'w-fit overflow-hidden rounded-xl text-sm leading-relaxed break-words',
                                                isExpanded
                                                    ? 'px-4 py-3'
                                                    : 'px-3 py-2',
                                                message.role === 'user'
                                                    ? cn(
                                                          'ml-auto bg-[#b11226] text-white shadow-[0_12px_24px_-20px_rgba(177,18,38,0.9)]',
                                                          isExpanded
                                                              ? 'max-w-[min(42rem,86%)]'
                                                              : 'max-w-[min(34rem,82%)]',
                                                      )
                                                    : cn(
                                                          'mr-auto border border-[#efd3d8] bg-white text-neutral-700',
                                                          isExpanded
                                                              ? 'max-w-[min(56rem,100%)]'
                                                              : 'max-w-[min(44rem,100%)]',
                                                      ),
                                            )}
                                        >
                                            {message.role === 'assistant' ? (
                                                message.content.trim() === '' &&
                                                message.pending ? (
                                                    <ThinkingDots
                                                        progressStep={
                                                            message.progressStep
                                                        }
                                                    />
                                                ) : (
                                                    <AssistantMessageContent
                                                        content={
                                                            message.content
                                                        }
                                                    />
                                                )
                                            ) : (
                                                <p className="whitespace-pre-wrap">
                                                    {message.content}
                                                </p>
                                            )}
                                        </motion.article>
                                    ))}
                                </div>
                            </div>

                            <form
                                onSubmit={submitAssistantPrompt}
                                className={cn(
                                    'border-t border-[#f1d9dd] bg-white',
                                    isExpanded ? 'px-4 py-4 sm:px-6' : 'p-4',
                                )}
                            >
                                <div
                                    className={cn(
                                        'mx-auto w-full space-y-3',
                                        isExpanded
                                            ? 'max-w-[58rem]'
                                            : 'max-w-none',
                                    )}
                                >
                                    <textarea
                                        value={assistantPrompt}
                                        onChange={(event) =>
                                            setAssistantPrompt(
                                                event.target.value,
                                            )
                                        }
                                        onKeyDown={submitOnEnter}
                                        placeholder="Ask about today's operations, the last 7 days, or the last 30 days..."
                                        rows={isExpanded ? 4 : 3}
                                        disabled={assistantInputDisabled}
                                        className="w-full resize-none rounded-xl border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-neutral-800 transition outline-none focus:border-[#b11226] focus:ring-3 focus:ring-[#b11226]/10 disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-500"
                                    />

                                    {assistantError ? (
                                        <p className="text-xs text-rose-600">
                                            {assistantError}
                                        </p>
                                    ) : null}

                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex min-w-0 flex-wrap items-center gap-3 text-xs text-neutral-500">
                                            <div className="flex min-w-0 items-center gap-2">
                                                <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
                                                <label
                                                    htmlFor="assistant_scope"
                                                    className="flex items-center gap-1 font-medium text-neutral-600"
                                                >
                                                    <Building2 className="size-3.5 text-[#8f1e31]" />
                                                    Scope
                                                </label>
                                                {scopeOptions.length > 0 ? (
                                                    <select
                                                        id="assistant_scope"
                                                        value={scope.key}
                                                        onChange={
                                                            handleScopeChange
                                                        }
                                                        disabled={
                                                            assistantInputDisabled ||
                                                            scopeOptions.length <=
                                                                1
                                                        }
                                                        className="h-9 max-w-[14rem] rounded-lg border border-[#ebd5d9] bg-white px-2.5 text-xs font-semibold text-[#7d1120] transition outline-none focus:border-[#b11226] focus:ring-2 focus:ring-[#b11226]/10 disabled:cursor-not-allowed disabled:opacity-70"
                                                    >
                                                        {scopeOptions.map(
                                                            (option) => (
                                                                <option
                                                                    key={
                                                                        option.key
                                                                    }
                                                                    value={
                                                                        option.key
                                                                    }
                                                                >
                                                                    {
                                                                        option.label
                                                                    }
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                ) : (
                                                    <span>{scope.label}</span>
                                                )}
                                            </div>

                                            <div className="flex min-w-0 items-center gap-2">
                                                <label
                                                    htmlFor="assistant_language"
                                                    className="flex items-center gap-1 font-medium text-neutral-600"
                                                >
                                                    <Languages className="size-3.5 text-[#8f1e31]" />
                                                    Language
                                                </label>
                                                <select
                                                    id="assistant_language"
                                                    value={responseLanguage}
                                                    onChange={
                                                        handleResponseLanguageChange
                                                    }
                                                    disabled={
                                                        assistantInputDisabled
                                                    }
                                                    className="h-9 max-w-[12rem] rounded-lg border border-[#ebd5d9] bg-white px-2.5 text-xs font-semibold text-[#7d1120] transition outline-none focus:border-[#b11226] focus:ring-2 focus:ring-[#b11226]/10 disabled:cursor-not-allowed disabled:opacity-70"
                                                >
                                                    {assistantLanguageOptions.map(
                                                        (option) => (
                                                            <option
                                                                key={
                                                                    option.value
                                                                }
                                                                value={
                                                                    option.value
                                                                }
                                                            >
                                                                {option.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </div>
                                        </div>
                                        <button
                                            type="submit"
                                            disabled={assistantInputDisabled}
                                            className="inline-flex items-center gap-2 rounded-xl bg-[#b11226] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#920f1f] disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                            {assistantInputDisabled ? (
                                                <LoaderCircle className="size-4 animate-spin" />
                                            ) : (
                                                <SendHorizontal className="size-4" />
                                            )}
                                            {assistantInputDisabled
                                                ? 'Waiting...'
                                                : 'Send'}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </motion.section>
                    </>
                ) : null}
            </AnimatePresence>
        </>
    );
}
