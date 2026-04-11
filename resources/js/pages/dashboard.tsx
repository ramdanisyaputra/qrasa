import { Head, usePage } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { dashboard } from '@/routes';
import { ask } from '@/routes/assistant';

export default function Dashboard() {
    const { currentTeam } = usePage().props;

    const [assistantPrompt, setAssistantPrompt] = useState('');
    const [assistantReply, setAssistantReply] = useState('');
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [assistantError, setAssistantError] = useState('');
    const [isAskingAssistant, setIsAskingAssistant] = useState(false);

    const submitAssistantPrompt = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const prompt = assistantPrompt.trim();

        if (!prompt || !currentTeam) {
            return;
        }

        setIsAskingAssistant(true);
        setAssistantError('');

        try {
            const csrfToken =
                document
                    .querySelector('meta[name="csrf-token"]')
                    ?.getAttribute('content') ?? '';

            const response = await fetch(ask.url(currentTeam.slug), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: JSON.stringify({
                    prompt,
                    conversation_id: conversationId,
                    period: '7d',
                }),
            });

            const payload = (await response.json()) as {
                message?: string;
                conversation_id?: string | null;
            };

            if (!response.ok || !payload.message) {
                throw new Error(
                    payload.message ??
                        'AI assistant belum bisa dipakai sekarang.',
                );
            }

            setAssistantReply(payload.message);
            setConversationId(payload.conversation_id ?? conversationId);
            setAssistantPrompt('');
        } catch (error) {
            setAssistantError(
                error instanceof Error
                    ? error.message
                    : 'Terjadi kendala saat memanggil AI assistant.',
            );
        } finally {
            setIsAskingAssistant(false);
        }
    };

    return (
        <>
            <Head title="POS Dashboard" />
            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto rounded-xl p-4 md:p-6">
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_70%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-[#8f1e31]">
                                Live Operations
                            </p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Control Room Restoran Anda
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm text-neutral-600">
                                Semua order dari QR table, kitchen queue, dan
                                settlement pembayaran dipantau dalam satu panel
                                yang cepat dan tetap nyaman dipakai saat peak hour.
                            </p>
                        </div>
                        <div className="rounded-2xl border border-[#f0d3d8] bg-white px-5 py-4">
                            <p className="text-xs text-neutral-500">Order SLA</p>
                            <p className="text-2xl font-semibold text-[#b11226]">
                                93.4%
                            </p>
                            <p className="text-xs text-neutral-500">
                                under 12 mins
                            </p>
                        </div>
                    </div>
                </section>

                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            New Orders
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            28
                        </p>
                        <p className="mt-2 text-xs text-[#b11226]">+18% vs yesterday</p>
                    </div>
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            Kitchen Queue
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            11
                        </p>
                        <p className="mt-2 text-xs text-neutral-600">
                            4 order critical priority
                        </p>
                    </div>
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            Active Tables
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            19 / 24
                        </p>
                        <p className="mt-2 text-xs text-neutral-600">79% occupancy</p>
                    </div>
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5 shadow-sm">
                        <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                            Gross Today
                        </p>
                        <p className="mt-2 text-3xl font-semibold text-[#1d1d1d]">
                            Rp 14.8jt
                        </p>
                        <p className="mt-2 text-xs text-neutral-600">
                            cash 53% | online 47%
                        </p>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                    <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.12em] text-[#8f1e31]">
                                Owner AI Assistant (Beta)
                            </p>
                            <h2 className="text-lg font-semibold text-[#1d1d1d] md:text-xl">
                                Insight operasional tenant Anda
                            </h2>
                        </div>
                        {conversationId ? (
                            <span className="rounded-full border border-[#e7c3ca] bg-[#fff6f8] px-3 py-1 text-xs font-medium text-[#8f1e31]">
                                Conversation aktif
                            </span>
                        ) : null}
                    </div>

                    <form onSubmit={submitAssistantPrompt} className="space-y-3">
                        <label className="text-sm font-medium text-neutral-700">
                            Tanya insight untuk 7 hari terakhir
                        </label>
                        <textarea
                            value={assistantPrompt}
                            onChange={(event) =>
                                setAssistantPrompt(event.target.value)
                            }
                            placeholder="Contoh: apa prioritas operasional yang harus saya perbaiki minggu ini?"
                            className="min-h-[110px] w-full rounded-xl border border-[#ebd5d9] bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-[#b11226] focus:ring-4 focus:ring-[#b11226]/10"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="submit"
                                disabled={isAskingAssistant || !currentTeam}
                                className="rounded-xl bg-[#b11226] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#920f1f] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isAskingAssistant
                                    ? 'Memproses...'
                                    : 'Tanya AI Assistant'}
                            </button>
                            <p className="text-xs text-neutral-500">
                                AI hanya membaca konteks tenant aktif.
                            </p>
                        </div>
                    </form>

                    {assistantError ? (
                        <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                            {assistantError}
                        </div>
                    ) : null}

                    {assistantReply ? (
                        <div className="mt-4 rounded-xl border border-[#efd3d8] bg-[#fff9fa] px-4 py-3 text-sm leading-relaxed text-neutral-700">
                            {assistantReply}
                        </div>
                    ) : null}
                </section>

                <section className="grid gap-4 xl:grid-cols-[1.3fr,1fr]">
                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                Live QR Orders
                            </h2>
                            <button className="rounded-full border border-[#e9c3cb] px-3 py-1 text-xs font-medium text-neutral-600 transition hover:border-[#b11226] hover:text-[#b11226]">
                                View all
                            </button>
                        </div>
                        <div className="space-y-3">
                            {[
                                ['A7', 'Nasi Goreng Smoked Beef x2, Es Teh x2', 'New'],
                                ['C3', 'Sate Taichan x3, Lemon Tea x2', 'Preparing'],
                                ['B9', 'Chicken Katsu x1, Hot Latte x1', 'Ready'],
                                ['D1', 'Mie Ayam Jamur x2, Mineral Water x2', 'Confirmed'],
                            ].map(([table, order, status]) => (
                                <article
                                    key={`${table}-${status}`}
                                    className="flex items-start justify-between gap-3 rounded-xl border border-[#f2d7dc] bg-[#fffcfc] px-4 py-3"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-[#202020]">
                                            Meja {table}
                                        </p>
                                        <p className="mt-1 text-xs text-neutral-600">{order}</p>
                                    </div>
                                    <span className="rounded-full bg-[#b11226] px-2 py-1 text-[11px] font-semibold text-white">
                                        {status}
                                    </span>
                                </article>
                            ))}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-[#efd3d8] bg-white p-5">
                        <h2 className="mb-4 text-lg font-semibold text-[#1d1d1d]">
                            Kitchen Progress
                        </h2>
                        <div className="space-y-4">
                            {[
                                ['Appetizer', 80],
                                ['Main Course', 64],
                                ['Beverage', 92],
                                ['Dessert', 48],
                            ].map(([label, progress]) => (
                                <div key={label}>
                                    <div className="mb-1 flex items-center justify-between text-xs">
                                        <span className="text-neutral-600">{label}</span>
                                        <span className="font-medium text-neutral-700">
                                            {progress}%
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-[#f4e4e7]">
                                        <div
                                            className="h-2 rounded-full bg-[#b11226]"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            </div>
        </>
    );
}

Dashboard.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'POS Dashboard',
            href: props.currentTeam ? dashboard(props.currentTeam.slug) : '/',
        },
    ],
});
