import { Form, Head, usePage } from '@inertiajs/react';
import { Download, Plus, QrCode, Table2, Trash2 } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    destroy,
    index as diningTablesIndex,
    store,
    update,
} from '@/routes/dining-tables';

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

type TableQrCard = {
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
    allTableQrs: TableQrCard[];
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

export default function DiningTablesIndex({
    branches,
    selectedBranchId,
    tables,
    allTableQrs,
    metrics,
    canManageDiningTables,
}: Props) {
    const { currentTeam } = usePage().props;
    const activeBranchName = branches.find((branch) => branch.id === selectedBranchId)?.name;
    const branchNamesById = new Map<number, string>(
        branches.map((branch) => [branch.id, branch.name]),
    );

    const escapeHtml = (value: string): string =>
        value
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#39;');

    const printAllQrCodes = () => {
        if (allTableQrs.length === 0) {
            return;
        }

        const printWindow = window.open('', '_blank', 'noopener,noreferrer');

        if (!printWindow) {
            alert('Popup browser diblokir. Izinkan popup untuk print QR.');

            return;
        }

        const cards = allTableQrs
            .map((tableQr) => {
                const branchName = escapeHtml(tableQr.branch_name ?? 'Cabang');
                const code = escapeHtml(tableQr.code);

                return `
                    <article class="card">
                        <h3>${branchName}</h3>
                        <p class="table-code">Meja ${code}</p>
                        <div class="qr">${tableQr.qr_svg}</div>
                        <p class="url">${escapeHtml(tableQr.menu_url)}</p>
                    </article>
                `;
            })
            .join('');

        printWindow.document.write(`
            <!doctype html>
            <html lang="en">
                <head>
                    <meta charset="utf-8" />
                    <title>QRasa - All Table QR Codes</title>
                    <style>
                        :root { color-scheme: light; }
                        body {
                            margin: 0;
                            padding: 22px;
                            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                            color: #111827;
                            background: #ffffff;
                        }
                        h1 {
                            margin: 0 0 14px 0;
                            font-size: 20px;
                            line-height: 1.2;
                        }
                        .grid {
                            display: grid;
                            grid-template-columns: repeat(3, minmax(0, 1fr));
                            gap: 14px;
                        }
                        .card {
                            border: 1px solid #e5e7eb;
                            border-radius: 14px;
                            padding: 12px;
                            page-break-inside: avoid;
                        }
                        .card h3 {
                            margin: 0;
                            font-size: 13px;
                            font-weight: 700;
                        }
                        .table-code {
                            margin: 4px 0 10px;
                            font-size: 12px;
                            color: #374151;
                        }
                        .qr {
                            width: 100%;
                            aspect-ratio: 1 / 1;
                            border: 1px solid #f3f4f6;
                            border-radius: 10px;
                            padding: 10px;
                            box-sizing: border-box;
                        }
                        .qr svg {
                            width: 100%;
                            height: 100%;
                            display: block;
                        }
                        .url {
                            margin: 8px 0 0;
                            font-size: 10px;
                            color: #6b7280;
                            word-break: break-all;
                        }
                        @media print {
                            body { padding: 0; }
                            .grid { gap: 8px; }
                        }
                    </style>
                </head>
                <body>
                    <h1>QRasa POS - All Table QR Codes</h1>
                    <div class="grid">${cards}</div>
                </body>
            </html>
        `);

        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
    };

    if (!currentTeam) {
        return null;
    }

    return (
        <>
            <Head title="Dining Tables" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Dining Tables"
                        description="Kelola meja restoran per cabang untuk alur QR ordering yang rapi dan cepat."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Total Tables
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Available Now
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">
                                {metrics.available}
                            </p>
                        </article>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Filter Cabang
                        </h2>
                        <div className="flex items-center gap-2">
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
                                            <DialogTitle>Tambah Meja</DialogTitle>
                                            <DialogDescription>
                                                Meja baru otomatis dibuat untuk cabang yang sedang dipilih.
                                            </DialogDescription>
                                        </DialogHeader>

                                        <Form
                                            {...store.form(currentTeam.slug)}
                                            className="grid gap-4 md:grid-cols-2"
                                        >
                                            {({ processing, errors }) => (
                                                <>
                                                    <input
                                                        type="hidden"
                                                        name="branch_id"
                                                        value={selectedBranchId ?? ''}
                                                    />

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="code">Kode meja</Label>
                                                        <Input
                                                            id="code"
                                                            name="code"
                                                            placeholder="A7"
                                                            required
                                                        />
                                                        <InputError message={errors.code} />
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="seats">Kapasitas kursi</Label>
                                                        <Input
                                                            id="seats"
                                                            name="seats"
                                                            type="number"
                                                            min={1}
                                                            max={20}
                                                            defaultValue={4}
                                                            required
                                                        />
                                                        <InputError message={errors.seats} />
                                                    </div>

                                                    <div className="grid gap-2 md:col-span-2">
                                                        <Label htmlFor="status">Status awal</Label>
                                                        <select
                                                            id="status"
                                                            name="status"
                                                            defaultValue="available"
                                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                            required
                                                        >
                                                            {statusOptions.map((status) => (
                                                                <option key={status} value={status}>
                                                                    {status}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <InputError message={errors.status} />
                                                        <InputError message={errors.branch_id} />
                                                    </div>

                                                    <div className="md:col-span-2">
                                                        <Button
                                                            type="submit"
                                                            className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                            disabled={
                                                                processing ||
                                                                branches.length === 0 ||
                                                                selectedBranchId === null
                                                            }
                                                        >
                                                            {processing ? 'Menyimpan...' : 'Simpan meja'}
                                                        </Button>
                                                    </div>
                                                </>
                                            )}
                                        </Form>
                                    </DialogContent>
                                </Dialog>
                            ) : null}

                            <Button
                                type="button"
                                variant="outline"
                                onClick={printAllQrCodes}
                                disabled={allTableQrs.length === 0}
                            >
                                <Download className="size-4" />
                                Print QR (PDF)
                            </Button>
                        </div>
                    </div>

                    <Form
                        {...diningTablesIndex.form(currentTeam.slug)}
                        className="flex flex-wrap items-end gap-3"
                    >
                        {({ processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="branch_id">Cabang</Label>
                                    <select
                                        id="branch_id"
                                        name="branch_id"
                                        defaultValue={selectedBranchId ?? ''}
                                        className="h-10 min-w-[240px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        {branches.map((branch) => (
                                            <option key={branch.id} value={branch.id}>
                                                {branch.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <Button type="submit" disabled={processing}>
                                    Tampilkan
                                </Button>
                            </>
                        )}
                    </Form>

                    <p className="mt-3 text-xs text-neutral-500">
                        Cabang aktif saat ini: {activeBranchName ?? 'Belum ada cabang'}.
                    </p>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                            <QrCode className="size-4" />
                        </div>
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Semua QR Meja
                        </h2>
                    </div>

                    {allTableQrs.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada QR meja untuk ditampilkan.
                        </p>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {allTableQrs.map((tableQr) => (
                                <article
                                    key={tableQr.id}
                                    className="rounded-xl border border-[#f0dde1] bg-[#fffafb] p-3"
                                >
                                    <p className="text-xs font-medium text-neutral-500">
                                        {tableQr.branch_name ?? 'Cabang'}
                                    </p>
                                    <p className="text-sm font-semibold text-[#1d1d1d]">
                                        Meja {tableQr.code}
                                    </p>
                                    <div
                                        className="mt-2 aspect-square rounded-lg border border-[#ecd7db] bg-white p-2 [&_svg]:size-full"
                                        dangerouslySetInnerHTML={{ __html: tableQr.qr_svg }}
                                    />
                                    <a
                                        href={tableQr.menu_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-2 inline-flex text-xs font-medium text-[#8f1e31] hover:text-[#b11226]"
                                    >
                                        Buka URL QR
                                    </a>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                            <Table2 className="size-4" />
                        </div>
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Daftar Meja
                        </h2>
                    </div>

                    <div className="space-y-3">
                        {tables.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                                Belum ada meja untuk cabang ini.
                            </p>
                        ) : null}

                        {tables.map((table) => (
                            <div
                                key={table.id}
                                className="rounded-xl border border-[#efd3d8] bg-[#fffcfc] p-4"
                            >
                                <Form
                                    {...update.form([currentTeam.slug, table.id])}
                                    className="grid gap-3 md:grid-cols-2"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <input
                                                type="hidden"
                                                name="branch_id"
                                                value={table.branch_id}
                                            />

                                            <div className="grid gap-2">
                                                <Label htmlFor={`code-${table.id}`}>
                                                    Kode meja
                                                </Label>
                                                <Input
                                                    id={`code-${table.id}`}
                                                    name="code"
                                                    defaultValue={table.code}
                                                    required
                                                />
                                                <InputError message={errors.code} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`seats-${table.id}`}>
                                                    Kapasitas kursi
                                                </Label>
                                                <Input
                                                    id={`seats-${table.id}`}
                                                    name="seats"
                                                    type="number"
                                                    min={1}
                                                    max={20}
                                                    defaultValue={table.seats}
                                                    required
                                                />
                                                <InputError message={errors.seats} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`status-${table.id}`}>
                                                    Status
                                                </Label>
                                                <select
                                                    id={`status-${table.id}`}
                                                    name="status"
                                                    defaultValue={table.status}
                                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                    required
                                                >
                                                    {statusOptions.map((status) => (
                                                        <option
                                                            key={status}
                                                            value={status}
                                                        >
                                                            {status}
                                                        </option>
                                                    ))}
                                                </select>
                                                <InputError message={errors.status} />
                                            </div>

                                            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                                                <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs text-neutral-600">
                                                    {branchNamesById.get(table.branch_id) ?? 'Cabang'}
                                                </span>

                                                <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs text-neutral-600">
                                                    <QrCode className="size-3" />
                                                    {table.qr_token.slice(0, 10)}...
                                                </span>

                                                <div className="flex items-center gap-2">
                                                    <Badge className="bg-[#b11226] text-white">
                                                        {table.status}
                                                    </Badge>
                                                    {canManageDiningTables ? (
                                                        <Button
                                                            type="submit"
                                                            size="sm"
                                                            className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                            disabled={processing}
                                                        >
                                                            Simpan
                                                        </Button>
                                                    ) : null}
                                                </div>
                                            </div>

                                            <InputError message={errors.branch_id} />
                                        </>
                                    )}
                                </Form>

                                {canManageDiningTables ? (
                                    <Form
                                        {...destroy.form([currentTeam.slug, table.id])}
                                        className="mt-3"
                                        onSubmit={(event) => {
                                            if (!confirm(`Hapus meja ${table.code}?`)) {
                                                event.preventDefault();
                                            }
                                        }}
                                    >
                                        {({ processing }) => (
                                            <Button
                                                type="submit"
                                                variant="outline"
                                                size="sm"
                                                disabled={processing}
                                                className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                            >
                                                <Trash2 className="size-4" />
                                                Hapus meja
                                            </Button>
                                        )}
                                    </Form>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </>
    );
}

DiningTablesIndex.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Dining Tables',
            href: props.currentTeam ? diningTablesIndex(props.currentTeam.slug) : '/',
        },
    ],
});
