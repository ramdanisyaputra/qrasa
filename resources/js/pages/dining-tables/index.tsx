import { Form, Head } from '@inertiajs/react';
import {
    ArrowUpDown,
    ChevronDown,
    Copy,
    ExternalLink,
    Plus,
    Printer,
    Table2,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    destroy,
    index as diningTablesIndex,
    store,
    update,
} from '@/routes/dining-tables';
import { show as showQrMenu } from '@/routes/qr-menu';

type BranchOption = {
    id: number;
    name: string;
};

type DiningTableItem = {
    id: number;
    branch_id: number;
    code: string;
    qr_token: string;
    seats: number;
    status: 'available' | 'occupied' | 'reserved' | 'maintenance';
};

type TableQrItem = {
    id: number;
    branch_name: string | null;
    code: string;
    menu_url: string;
    qr_svg: string;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number | null;
    tables: DiningTableItem[];
    allTableQrs: TableQrItem[];
    metrics: {
        total: number;
        available: number;
    };
    canManageDiningTables: boolean;
};

const statusOptions: Array<DiningTableItem['status']> = [
    'available',
    'occupied',
    'reserved',
    'maintenance',
];

const tableStatusMeta: Record<
    DiningTableItem['status'],
    { label: string; className: string }
> = {
    available: {
        label: 'Tersedia',
        className: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    occupied: {
        label: 'Terisi',
        className: 'border border-rose-200 bg-rose-50 text-rose-700',
    },
    reserved: {
        label: 'Dipesan',
        className: 'border border-amber-200 bg-amber-50 text-amber-700',
    },
    maintenance: {
        label: 'Perawatan',
        className: 'border border-slate-200 bg-slate-100 text-slate-700',
    },
};

const getTableStatusLabel = (status: DiningTableItem['status']): string =>
    tableStatusMeta[status].label;
const getTableStatusClassName = (status: DiningTableItem['status']): string =>
    tableStatusMeta[status].className;

export default function DiningTablesIndex({
    branches,
    selectedBranchId,
    tables,
    allTableQrs,
    metrics,
    canManageDiningTables,
}: Props) {
    const mobileRowPreviewLimit = 4;

    const [tableSearch, setTableSearch] = useState('');
    const [editingTable, setEditingTable] = useState<DiningTableItem | null>(
        null,
    );
    const [deletingTable, setDeletingTable] = useState<DiningTableItem | null>(
        null,
    );
    const [tableSort, setTableSort] = useState<
        'code' | 'branch' | 'seats' | 'status'
    >('code');
    const [tableSortDirection, setTableSortDirection] = useState<
        'asc' | 'desc'
    >('asc');
    const [tableRowsPerPage, setTableRowsPerPage] = useState<10 | 25 | 50>(10);
    const [tablePage, setTablePage] = useState(1);
    const [showAllMobileRows, setShowAllMobileRows] = useState(false);

    const qrByTableId = useMemo(
        () =>
            new Map<number, TableQrItem>(
                allTableQrs.map((tableQr) => [tableQr.id, tableQr]),
            ),
        [allTableQrs],
    );

    const printableTableQrs = useMemo(
        () =>
            tables
                .map((table) => qrByTableId.get(table.id))
                .filter(
                    (tableQr): tableQr is TableQrItem => tableQr !== undefined,
                ),
        [qrByTableId, tables],
    );

    const branchNamesById = useMemo(
        () =>
            new Map<number, string>(
                branches.map((branch) => [branch.id, branch.name]),
            ),
        [branches],
    );

    const visibleTables = useMemo(() => {
        const keyword = tableSearch.trim().toLowerCase();

        const filtered =
            keyword === ''
                ? tables
                : tables.filter((table) => {
                      const branchName =
                          branchNamesById.get(table.branch_id) ?? '';
                      const statusLabel = getTableStatusLabel(table.status);

                      return [table.code, table.status, statusLabel, branchName]
                          .join(' ')
                          .toLowerCase()
                          .includes(keyword);
                  });

        const sorted = [...filtered].sort((first, second) => {
            if (tableSort === 'branch') {
                const firstValue = (
                    branchNamesById.get(first.branch_id) ?? ''
                ).toLowerCase();
                const secondValue = (
                    branchNamesById.get(second.branch_id) ?? ''
                ).toLowerCase();

                return firstValue.localeCompare(secondValue);
            }

            if (tableSort === 'seats') {
                return first.seats - second.seats;
            }

            if (tableSort === 'status') {
                return getTableStatusLabel(first.status).localeCompare(
                    getTableStatusLabel(second.status),
                    'id-ID',
                );
            }

            return first.code.localeCompare(second.code);
        });

        if (tableSortDirection === 'desc') {
            sorted.reverse();
        }

        return sorted;
    }, [branchNamesById, tableSearch, tableSort, tableSortDirection, tables]);

    const tableTotalPages = Math.max(
        1,
        Math.ceil(visibleTables.length / tableRowsPerPage),
    );
    const currentTablePage = Math.min(tablePage, tableTotalPages);

    const paginatedTables = useMemo(() => {
        const start = (currentTablePage - 1) * tableRowsPerPage;

        return visibleTables.slice(start, start + tableRowsPerPage);
    }, [currentTablePage, tableRowsPerPage, visibleTables]);

    const toggleTableSort = (field: 'code' | 'branch' | 'seats' | 'status') => {
        setTablePage(1);

        if (tableSort === field) {
            setTableSortDirection((direction) =>
                direction === 'asc' ? 'desc' : 'asc',
            );

            return;
        }

        setTableSort(field);
        setTableSortDirection('asc');
    };

    const getTableGuestUrl = (table: DiningTableItem): string => {
        const tableQr = qrByTableId.get(table.id);

        if (tableQr?.menu_url) {
            return tableQr.menu_url;
        }

        const relativeGuestUrl = showQrMenu.url(table.qr_token);

        return new URL(relativeGuestUrl, window.location.origin).toString();
    };

    const openGuestExperience = (table: DiningTableItem): void => {
        const guestUrl = getTableGuestUrl(table);

        window.location.assign(guestUrl);
    };

    const copyGuestUrl = async (table: DiningTableItem): Promise<void> => {
        const guestUrl = getTableGuestUrl(table);

        if (!navigator.clipboard) {
            toast.error('Clipboard tidak tersedia di browser ini.');

            return;
        }

        try {
            await navigator.clipboard.writeText(guestUrl);
            toast.success(`URL QR ${table.code} berhasil disalin.`);
        } catch {
            toast.error('Gagal menyalin URL QR.');
        }
    };

    const escaped = (value: string): string =>
        value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

    const buildQrPrintHtml = (
        title: string,
        items: TableQrItem[],
        compact: boolean,
    ): string => {
        const qrSize = compact ? 120 : 200;
        const cardWidth = compact ? 220 : 320;

        const cards = items
            .map((item) => {
                return `
                    <article class="card">
                        <h2 class="table-title">Meja ${escaped(item.code)}</h2>
                        <p class="branch">${escaped(item.branch_name ?? '-')}</p>
                        <div class="qr">${item.qr_svg}</div>
                    </article>
                `;
            })
            .join('');

        return `<!doctype html>
<html lang="id">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escaped(title)}</title>
    <style>
        * { box-sizing: border-box; }
        body { margin: 0; padding: 16px; font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif; color: #111827; }
        h1 { margin: 0 0 14px; font-size: 18px; }
        .grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(${cardWidth}px, 1fr)); }
        .card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px; page-break-inside: avoid; }
        .table-title { margin: 0; font-size: 14px; font-weight: 700; }
        .branch { margin: 4px 0 8px; color: #6b7280; font-size: 11px; }
        .qr { display: flex; justify-content: center; align-items: center; border: 1px dashed #d1d5db; border-radius: 8px; background: #fff; padding: 8px; }
        .qr svg { width: ${qrSize}px; height: ${qrSize}px; }
        @media print {
            body { padding: 8px; }
            .card { border-color: #d1d5db; }
        }
    </style>
</head>
<body>
    <h1>${escaped(title)}</h1>
    <section class="grid">${cards}</section>
</body>
</html>`;
    };

    const printHtml = (html: string): void => {
        const frame = document.createElement('iframe');
        frame.setAttribute('aria-hidden', 'true');
        frame.style.position = 'fixed';
        frame.style.right = '0';
        frame.style.bottom = '0';
        frame.style.width = '0';
        frame.style.height = '0';
        frame.style.border = '0';

        document.body.appendChild(frame);

        const frameWindow = frame.contentWindow;
        const frameDoc = frameWindow?.document;

        if (!frameWindow || !frameDoc) {
            frame.remove();
            toast.error('Tidak dapat menyiapkan dokumen print.');

            return;
        }

        frameDoc.open();
        frameDoc.write(html);
        frameDoc.close();

        let printed = false;
        const triggerPrint = () => {
            if (printed) {
                return;
            }

            printed = true;
            frameWindow.focus();
            frameWindow.print();

            window.setTimeout(() => {
                frame.remove();
            }, 1500);
        };

        frame.onload = triggerPrint;
        window.setTimeout(triggerPrint, 300);
    };

    const printTableQr = (table: DiningTableItem): void => {
        const tableQr = qrByTableId.get(table.id);

        if (!tableQr) {
            toast.error('QR meja belum tersedia. Coba refresh halaman.');

            return;
        }

        const html = buildQrPrintHtml(
            `QR Meja ${tableQr.code}`,
            [tableQr],
            true,
        );

        printHtml(html);
    };

    const printAllTableQrs = (): void => {
        if (printableTableQrs.length === 0) {
            toast.error('Belum ada QR meja untuk dicetak.');

            return;
        }

        const html = buildQrPrintHtml('QR Semua Meja', printableTableQrs, true);

        printHtml(html);
    };

    return (
        <>
            <Head title="Daftar Meja" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Daftar Meja"
                        description="Kelola meja restoran per cabang untuk alur QR ordering yang rapi dan cepat."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Total Meja
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Meja Tersedia
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#0d8f4a]">
                                {metrics.available}
                            </p>
                        </article>
                    </div>
                </section>

                {branches.length > 1 ? (
                    <section className="rounded-2xl border border-[#efd3d8] bg-white p-4 md:p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <h2 className="text-base font-semibold text-[#1d1d1d]">
                                Filter Cabang
                            </h2>

                            <Form
                                {...diningTablesIndex.form()}
                                className="w-full sm:w-auto"
                            >
                                <select
                                    id="branch_id"
                                    name="branch_id"
                                    defaultValue={selectedBranchId ?? ''}
                                    onChange={(event) =>
                                        event.currentTarget.form?.requestSubmit()
                                    }
                                    className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                >
                                    {branches.map((branch) => (
                                        <option
                                            key={branch.id}
                                            value={branch.id}
                                        >
                                            {branch.name}
                                        </option>
                                    ))}
                                </select>
                            </Form>
                        </div>
                    </section>
                ) : null}

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                                    <Table2 className="size-4" />
                                </div>
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    Daftar Meja
                                </h2>
                            </div>
                            <div className="flex items-center gap-2">
                                {printableTableQrs.length > 0 ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={printAllTableQrs}
                                    >
                                        <Printer className="size-4" />
                                        Cetak Semua QR
                                    </Button>
                                ) : null}

                                {canManageDiningTables ? (
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                                <Plus className="size-4" />
                                                Tambah Meja
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                                            <DialogHeader>
                                                <DialogTitle>
                                                    Tambah Meja
                                                </DialogTitle>
                                                <DialogDescription>
                                                    Meja baru otomatis dibuat
                                                    untuk cabang yang sedang
                                                    dipilih.
                                                </DialogDescription>
                                            </DialogHeader>

                                            <Form
                                                {...store.form()}
                                                className="grid gap-4 md:grid-cols-2"
                                            >
                                                {({ processing, errors }) => (
                                                    <>
                                                        <input
                                                            type="hidden"
                                                            name="branch_id"
                                                            value={
                                                                selectedBranchId ??
                                                                ''
                                                            }
                                                        />

                                                        <div className="grid gap-2">
                                                            <Label htmlFor="code">
                                                                Kode meja
                                                            </Label>
                                                            <Input
                                                                id="code"
                                                                name="code"
                                                                placeholder="A7"
                                                                required
                                                            />
                                                            <InputError
                                                                message={
                                                                    errors.code
                                                                }
                                                            />
                                                        </div>

                                                        <div className="grid gap-2">
                                                            <Label htmlFor="seats">
                                                                Kapasitas kursi
                                                            </Label>
                                                            <Input
                                                                id="seats"
                                                                name="seats"
                                                                type="number"
                                                                min={1}
                                                                max={20}
                                                                defaultValue={4}
                                                                required
                                                            />
                                                            <InputError
                                                                message={
                                                                    errors.seats
                                                                }
                                                            />
                                                        </div>

                                                        <div className="grid gap-2 md:col-span-2">
                                                            <Label htmlFor="status">
                                                                Status awal
                                                            </Label>
                                                            <select
                                                                id="status"
                                                                name="status"
                                                                defaultValue="available"
                                                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                                required
                                                            >
                                                                {statusOptions.map(
                                                                    (
                                                                        status,
                                                                    ) => (
                                                                        <option
                                                                            key={
                                                                                status
                                                                            }
                                                                            value={
                                                                                status
                                                                            }
                                                                        >
                                                                            {getTableStatusLabel(
                                                                                status,
                                                                            )}
                                                                        </option>
                                                                    ),
                                                                )}
                                                            </select>
                                                            <InputError
                                                                message={
                                                                    errors.status
                                                                }
                                                            />
                                                            <InputError
                                                                message={
                                                                    errors.branch_id
                                                                }
                                                            />
                                                        </div>

                                                        <div className="md:col-span-2">
                                                            <Button
                                                                type="submit"
                                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                                disabled={
                                                                    processing ||
                                                                    branches.length ===
                                                                        0 ||
                                                                    selectedBranchId ===
                                                                        null
                                                                }
                                                            >
                                                                {processing
                                                                    ? 'Menyimpan...'
                                                                    : 'Simpan meja'}
                                                            </Button>
                                                        </div>
                                                    </>
                                                )}
                                            </Form>
                                        </DialogContent>
                                    </Dialog>
                                ) : null}
                            </div>
                        </div>
                        <hr></hr>
                        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                            <div className="grid w-full flex-1 gap-2">
                                <Label htmlFor="table_search">Cari</Label>
                                <Input
                                    id="table_search"
                                    value={tableSearch}
                                    onChange={(event) => {
                                        setTableSearch(event.target.value);
                                        setTablePage(1);
                                    }}
                                    placeholder="Cari kode meja, status, cabang..."
                                    className="w-full"
                                />
                            </div>
                            <div className="grid w-full gap-2 md:ml-auto md:w-auto md:shrink-0">
                                <Label htmlFor="table_rows">Tampil</Label>
                                <select
                                    id="table_rows"
                                    value={tableRowsPerPage}
                                    onChange={(event) => {
                                        setTableRowsPerPage(
                                            Number(event.target.value) as
                                                | 10
                                                | 25
                                                | 50,
                                        );
                                        setTablePage(1);
                                    }}
                                    className="h-10 w-full rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20 md:min-w-[220px]"
                                >
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <p className="mb-3 text-xs text-neutral-500">
                        Menampilkan {paginatedTables.length} dari{' '}
                        {visibleTables.length} data.
                    </p>

                    {visibleTables.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada meja untuk cabang ini.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllMobileRows
                                    ? paginatedTables
                                    : paginatedTables.slice(
                                          0,
                                          mobileRowPreviewLimit,
                                      )
                                ).map((table) => (
                                    <article
                                        key={`mobile-table-${table.id}`}
                                        className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-[#1d1d1d]">
                                                    {table.code}
                                                </p>
                                                <p className="text-xs text-neutral-500">
                                                    {branchNamesById.get(
                                                        table.branch_id,
                                                    ) ?? 'Cabang'}
                                                </p>
                                            </div>
                                            <Badge
                                                className={getTableStatusClassName(
                                                    table.status,
                                                )}
                                            >
                                                {getTableStatusLabel(
                                                    table.status,
                                                )}
                                            </Badge>
                                        </div>

                                        <div className="mt-3 rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2 text-xs text-neutral-600">
                                            <p className="text-neutral-500">
                                                Kursi
                                            </p>
                                            <p className="font-medium text-[#1d1d1d]">
                                                {table.seats}
                                            </p>
                                        </div>

                                        <div className="mt-3">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="w-full justify-between"
                                                    >
                                                        Aksi
                                                        <ChevronDown className="size-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            openGuestExperience(
                                                                table,
                                                            )
                                                        }
                                                    >
                                                        <ExternalLink className="size-4" />
                                                        Lihat halaman pelanggan
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            void copyGuestUrl(
                                                                table,
                                                            )
                                                        }
                                                    >
                                                        <Copy className="size-4" />
                                                        Salin URL QR
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            printTableQr(table)
                                                        }
                                                    >
                                                        <Printer className="size-4" />
                                                        Cetak QR
                                                    </DropdownMenuItem>
                                                    {canManageDiningTables ? (
                                                        <>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    setEditingTable(
                                                                        table,
                                                                    )
                                                                }
                                                            >
                                                                Edit meja
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    setDeletingTable(
                                                                        table,
                                                                    )
                                                                }
                                                                className="text-rose-700 focus:text-rose-800"
                                                            >
                                                                Hapus meja
                                                            </DropdownMenuItem>
                                                        </>
                                                    ) : null}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[920px] text-sm">
                                    <thead className="bg-[#fff6f8]">
                                        <tr className="border-b border-[#efd3d8] text-left text-xs tracking-[0.08em] text-neutral-500 uppercase">
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleTableSort('code')
                                                    }
                                                    className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                                >
                                                    Meja
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleTableSort(
                                                            'branch',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                                >
                                                    Cabang
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleTableSort('seats')
                                                    }
                                                    className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                                >
                                                    Kursi
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleTableSort(
                                                            'status',
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                                >
                                                    Status
                                                    <ArrowUpDown className="size-3.5" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedTables.map((table) => (
                                            <tr
                                                key={table.id}
                                                className="border-b border-[#f2dee2] align-top last:border-b-0"
                                            >
                                                <td className="px-3 py-3 font-medium text-[#1d1d1d]">
                                                    {table.code}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {branchNamesById.get(
                                                        table.branch_id,
                                                    ) ?? 'Cabang'}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {table.seats}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <Badge
                                                        className={getTableStatusClassName(
                                                            table.status,
                                                        )}
                                                    >
                                                        {getTableStatusLabel(
                                                            table.status,
                                                        )}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                            >
                                                                Aksi
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    openGuestExperience(
                                                                        table,
                                                                    )
                                                                }
                                                            >
                                                                <ExternalLink className="size-4" />
                                                                Lihat halaman
                                                                pelanggan
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    void copyGuestUrl(
                                                                        table,
                                                                    )
                                                                }
                                                            >
                                                                <Copy className="size-4" />
                                                                Salin URL QR
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    printTableQr(
                                                                        table,
                                                                    )
                                                                }
                                                            >
                                                                <Printer className="size-4" />
                                                                Cetak QR
                                                            </DropdownMenuItem>
                                                            {canManageDiningTables ? (
                                                                <>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onClick={() =>
                                                                            setEditingTable(
                                                                                table,
                                                                            )
                                                                        }
                                                                    >
                                                                        Edit
                                                                        meja
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem
                                                                        onClick={() =>
                                                                            setDeletingTable(
                                                                                table,
                                                                            )
                                                                        }
                                                                        className="text-rose-700 focus:text-rose-800"
                                                                    >
                                                                        Hapus
                                                                        meja
                                                                    </DropdownMenuItem>
                                                                </>
                                                            ) : null}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {visibleTables.length > 0 &&
                    paginatedTables.length > mobileRowPreviewLimit ? (
                        <div className="mt-3 md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    setShowAllMobileRows(
                                        (previous) => !previous,
                                    )
                                }
                            >
                                {showAllMobileRows
                                    ? 'Tutup daftar'
                                    : `Lihat ${paginatedTables.length - mobileRowPreviewLimit} data lainnya`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleTables.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Halaman {currentTablePage} dari{' '}
                                {tableTotalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentTablePage <= 1}
                                    onClick={() =>
                                        setTablePage((previous) =>
                                            Math.max(1, previous - 1),
                                        )
                                    }
                                >
                                    Sebelumnya
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                        currentTablePage >= tableTotalPages
                                    }
                                    onClick={() =>
                                        setTablePage((previous) =>
                                            Math.min(
                                                tableTotalPages,
                                                previous + 1,
                                            ),
                                        )
                                    }
                                >
                                    Selanjutnya
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <Dialog
                    open={editingTable !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setEditingTable(null);
                        }
                    }}
                >
                    <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                        <DialogHeader>
                            <DialogTitle>Edit Meja</DialogTitle>
                            <DialogDescription>
                                Update data meja dari popup.
                            </DialogDescription>
                        </DialogHeader>

                        {editingTable ? (
                            <Form
                                {...update.form([editingTable.id])}
                                className="grid gap-4 md:grid-cols-2"
                                onSuccess={() => setEditingTable(null)}
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <input
                                            type="hidden"
                                            name="branch_id"
                                            value={editingTable.branch_id}
                                        />

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_table_code">
                                                Kode meja
                                            </Label>
                                            <Input
                                                id="edit_table_code"
                                                name="code"
                                                defaultValue={editingTable.code}
                                                required
                                            />
                                            <InputError message={errors.code} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_table_seats">
                                                Kapasitas kursi
                                            </Label>
                                            <Input
                                                id="edit_table_seats"
                                                name="seats"
                                                type="number"
                                                min={1}
                                                max={20}
                                                defaultValue={
                                                    editingTable.seats
                                                }
                                                required
                                            />
                                            <InputError
                                                message={errors.seats}
                                            />
                                        </div>

                                        <div className="grid gap-2 md:col-span-2">
                                            <Label htmlFor="edit_table_status">
                                                Status
                                            </Label>
                                            <select
                                                id="edit_table_status"
                                                name="status"
                                                defaultValue={
                                                    editingTable.status
                                                }
                                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                required
                                            >
                                                {statusOptions.map((status) => (
                                                    <option
                                                        key={status}
                                                        value={status}
                                                    >
                                                        {getTableStatusLabel(
                                                            status,
                                                        )}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError
                                                message={errors.status}
                                            />
                                            <InputError
                                                message={errors.branch_id}
                                            />
                                        </div>

                                        <div className="flex justify-end gap-2 md:col-span-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    setEditingTable(null)
                                                }
                                            >
                                                Batal
                                            </Button>
                                            <Button
                                                type="submit"
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={processing}
                                            >
                                                {processing
                                                    ? 'Menyimpan...'
                                                    : 'Simpan perubahan'}
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </Form>
                        ) : null}
                    </DialogContent>
                </Dialog>

                <Dialog
                    open={deletingTable !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setDeletingTable(null);
                        }
                    }}
                >
                    <DialogContent className="border-[#efd3d8] bg-white sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Hapus Meja</DialogTitle>
                            <DialogDescription>
                                {deletingTable
                                    ? `Yakin ingin menghapus meja ${deletingTable.code}?`
                                    : 'Yakin ingin menghapus meja ini?'}
                            </DialogDescription>
                        </DialogHeader>

                        {deletingTable ? (
                            <Form
                                {...destroy.form([deletingTable.id])}
                                onSuccess={() => setDeletingTable(null)}
                                className="flex justify-end gap-2"
                            >
                                {({ processing }) => (
                                    <>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() =>
                                                setDeletingTable(null)
                                            }
                                        >
                                            Batal
                                        </Button>
                                        <Button
                                            type="submit"
                                            disabled={processing}
                                            className="bg-rose-700 text-white hover:bg-rose-800"
                                        >
                                            <Trash2 className="size-4" />
                                            {processing
                                                ? 'Menghapus...'
                                                : 'Hapus'}
                                        </Button>
                                    </>
                                )}
                            </Form>
                        ) : null}
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}

DiningTablesIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Daftar Meja',
            href: diningTablesIndex(),
        },
    ],
});
