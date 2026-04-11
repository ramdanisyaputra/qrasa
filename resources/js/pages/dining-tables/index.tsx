import { Form, Head, usePage } from '@inertiajs/react';
import { ArrowUpDown, ChevronDown, Plus, Table2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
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

type Props = {
    branches: BranchOption[];
    selectedBranchId: number | null;
    tables: DiningTableItem[];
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
    metrics,
    canManageDiningTables,
}: Props) {
    const mobileRowPreviewLimit = 4;
    const { currentTeam } = usePage().props;
    const [tableSearch, setTableSearch] = useState('');
    const [editingTable, setEditingTable] = useState<DiningTableItem | null>(null);
    const [deletingTable, setDeletingTable] = useState<DiningTableItem | null>(null);
    const [tableSort, setTableSort] = useState<'code' | 'branch' | 'seats' | 'status'>('code');
    const [tableSortDirection, setTableSortDirection] = useState<'asc' | 'desc'>('asc');
    const [tableRowsPerPage, setTableRowsPerPage] = useState<10 | 25 | 50>(10);
    const [tablePage, setTablePage] = useState(1);
    const [showAllMobileRows, setShowAllMobileRows] = useState(false);

    const branchNamesById = useMemo(
        () => new Map<number, string>(branches.map((branch) => [branch.id, branch.name])),
        [branches],
    );
    const visibleTables = useMemo(() => {
        const keyword = tableSearch.trim().toLowerCase();

        const filtered = keyword === ''
            ? tables
            : tables.filter((table) => {
                  const branchName = branchNamesById.get(table.branch_id) ?? '';

                  return [table.code, table.status, branchName]
                      .join(' ')
                      .toLowerCase()
                      .includes(keyword);
              });

        const sorted = [...filtered].sort((first, second) => {
            if (tableSort === 'branch') {
                const firstValue = (branchNamesById.get(first.branch_id) ?? '').toLowerCase();
                const secondValue = (branchNamesById.get(second.branch_id) ?? '').toLowerCase();

                return firstValue.localeCompare(secondValue);
            }

            if (tableSort === 'seats') {
                return first.seats - second.seats;
            }

            if (tableSort === 'status') {
                return first.status.localeCompare(second.status);
            }

            return first.code.localeCompare(second.code);
        });

        if (tableSortDirection === 'desc') {
            sorted.reverse();
        }

        return sorted;
    }, [branchNamesById, tableSearch, tableSort, tableSortDirection, tables]);

    const tableTotalPages = Math.max(1, Math.ceil(visibleTables.length / tableRowsPerPage));
    const currentTablePage = Math.min(tablePage, tableTotalPages);

    const paginatedTables = useMemo(() => {
        const start = (currentTablePage - 1) * tableRowsPerPage;

        return visibleTables.slice(start, start + tableRowsPerPage);
    }, [currentTablePage, tableRowsPerPage, visibleTables]);

    const toggleTableSort = (field: 'code' | 'branch' | 'seats' | 'status') => {
        setTablePage(1);

        if (tableSort === field) {
            setTableSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'));

            return;
        }

        setTableSort(field);
        setTableSortDirection('asc');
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

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-4 md:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <h2 className="text-base font-semibold text-[#1d1d1d]">Filter Cabang</h2>

                        <Form
                            {...diningTablesIndex.form(currentTeam.slug)}
                            className="w-full sm:w-auto"
                        >
                            <select
                                id="branch_id"
                                name="branch_id"
                                defaultValue={selectedBranchId ?? ''}
                                onChange={(event) => event.currentTarget.form?.requestSubmit()}
                                className="h-10 w-full min-w-[220px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                {branches.map((branch) => (
                                    <option key={branch.id} value={branch.id}>
                                        {branch.name}
                                    </option>
                                ))}
                            </select>
                        </Form>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                                    <Table2 className="size-4" />
                                </div>
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">Daftar Meja</h2>
                            </div>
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

                                        <Form {...store.form(currentTeam.slug)} className="grid gap-4 md:grid-cols-2">
                                            {({ processing, errors }) => (
                                                <>
                                                    <input type="hidden" name="branch_id" value={selectedBranchId ?? ''} />

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="code">Kode meja</Label>
                                                        <Input id="code" name="code" placeholder="A7" required />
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
                                                            disabled={processing || branches.length === 0 || selectedBranchId === null}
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
                        </div>
                        <hr></hr>
                        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                            <div className="grid w-full flex-1 gap-2">
                                <Label htmlFor="table_search">Search</Label>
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
                                        setTableRowsPerPage(Number(event.target.value) as 10 | 25 | 50);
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
                        Menampilkan {paginatedTables.length} dari {visibleTables.length} data.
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
                                    : paginatedTables.slice(0, mobileRowPreviewLimit)
                                ).map((table) => (
                                    <article key={`mobile-table-${table.id}`} className="rounded-xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="font-semibold text-[#1d1d1d]">{table.code}</p>
                                                <p className="text-xs text-neutral-500">{branchNamesById.get(table.branch_id) ?? 'Cabang'}</p>
                                            </div>
                                            <Badge className="bg-[#b11226] text-white">{table.status}</Badge>
                                        </div>

                                        <div className="mt-3 rounded-lg border border-[#f1d9dd] bg-white px-2.5 py-2 text-xs text-neutral-600">
                                            <p className="text-neutral-500">Seats</p>
                                            <p className="font-medium text-[#1d1d1d]">{table.seats}</p>
                                        </div>

                                        <div className="mt-3">
                                            {canManageDiningTables ? (
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button type="button" variant="outline" size="sm" className="w-full justify-between">
                                                            Action
                                                            <ChevronDown className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={() => setEditingTable(table)}>
                                                            Edit meja
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() => setDeletingTable(table)}
                                                            className="text-rose-700 focus:text-rose-800"
                                                        >
                                                            Hapus meja
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            ) : (
                                                <span className="text-xs text-neutral-500">-</span>
                                            )}
                                        </div>
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#efd3d8] md:block">
                                <table className="w-full min-w-[920px] text-sm">
                                <thead className="bg-[#fff6f8]">
                                    <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                                        <th className="px-3 py-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleTableSort('code')}
                                                className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                            >
                                                Meja
                                                <ArrowUpDown className="size-3.5" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleTableSort('branch')}
                                                className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                            >
                                                Cabang
                                                <ArrowUpDown className="size-3.5" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleTableSort('seats')}
                                                className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                            >
                                                Seats
                                                <ArrowUpDown className="size-3.5" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2">
                                            <button
                                                type="button"
                                                onClick={() => toggleTableSort('status')}
                                                className="inline-flex items-center gap-1 text-left hover:text-[#b11226]"
                                            >
                                                Status
                                                <ArrowUpDown className="size-3.5" />
                                            </button>
                                        </th>
                                        <th className="px-3 py-2">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {paginatedTables.map((table) => (
                                        <tr
                                            key={table.id}
                                            className="border-b border-[#f2dee2] align-top last:border-b-0"
                                        >
                                            <td className="px-3 py-3 font-medium text-[#1d1d1d]">{table.code}</td>
                                            <td className="px-3 py-3 text-neutral-700">{branchNamesById.get(table.branch_id) ?? 'Cabang'}</td>
                                            <td className="px-3 py-3 text-neutral-700">{table.seats}</td>
                                            <td className="px-3 py-3">
                                                <Badge className="bg-[#b11226] text-white">{table.status}</Badge>
                                            </td>
                                            <td className="px-3 py-3">
                                                {canManageDiningTables ? (
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button type="button" variant="outline" size="sm">
                                                                Action
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem onClick={() => setEditingTable(table)}>
                                                                Edit meja
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onClick={() => setDeletingTable(table)}
                                                                className="text-rose-700 focus:text-rose-800"
                                                            >
                                                                Hapus meja
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                ) : (
                                                    <span className="text-xs text-neutral-500">-</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            </div>
                        </>
                    )}

                    {visibleTables.length > 0 && paginatedTables.length > mobileRowPreviewLimit ? (
                        <div className="mt-3 md:hidden">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowAllMobileRows((previous) => !previous)}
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
                                Halaman {currentTablePage} dari {tableTotalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentTablePage <= 1}
                                    onClick={() => setTablePage((previous) => Math.max(1, previous - 1))}
                                >
                                    Prev
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentTablePage >= tableTotalPages}
                                    onClick={() => setTablePage((previous) => Math.min(tableTotalPages, previous + 1))}
                                >
                                    Next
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
                            <DialogDescription>Update data meja dari popup.</DialogDescription>
                        </DialogHeader>

                        {editingTable ? (
                            <Form
                                {...update.form([currentTeam.slug, editingTable.id])}
                                className="grid gap-4 md:grid-cols-2"
                                onSuccess={() => setEditingTable(null)}
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <input type="hidden" name="branch_id" value={editingTable.branch_id} />

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_table_code">Kode meja</Label>
                                            <Input id="edit_table_code" name="code" defaultValue={editingTable.code} required />
                                            <InputError message={errors.code} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_table_seats">Kapasitas kursi</Label>
                                            <Input
                                                id="edit_table_seats"
                                                name="seats"
                                                type="number"
                                                min={1}
                                                max={20}
                                                defaultValue={editingTable.seats}
                                                required
                                            />
                                            <InputError message={errors.seats} />
                                        </div>

                                        <div className="grid gap-2 md:col-span-2">
                                            <Label htmlFor="edit_table_status">Status</Label>
                                            <select
                                                id="edit_table_status"
                                                name="status"
                                                defaultValue={editingTable.status}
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

                                        <div className="md:col-span-2 flex justify-end gap-2">
                                            <Button type="button" variant="outline" onClick={() => setEditingTable(null)}>
                                                Batal
                                            </Button>
                                            <Button
                                                type="submit"
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={processing}
                                            >
                                                {processing ? 'Menyimpan...' : 'Simpan perubahan'}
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
                                {deletingTable ? `Yakin ingin menghapus meja ${deletingTable.code}?` : 'Yakin ingin menghapus meja ini?'}
                            </DialogDescription>
                        </DialogHeader>

                        {deletingTable ? (
                            <Form
                                {...destroy.form([currentTeam.slug, deletingTable.id])}
                                onSuccess={() => setDeletingTable(null)}
                                className="flex justify-end gap-2"
                            >
                                {({ processing }) => (
                                    <>
                                        <Button type="button" variant="outline" onClick={() => setDeletingTable(null)}>
                                            Batal
                                        </Button>
                                        <Button type="submit" disabled={processing} className="bg-rose-700 text-white hover:bg-rose-800">
                                            <Trash2 className="size-4" />
                                            {processing ? 'Menghapus...' : 'Hapus'}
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

DiningTablesIndex.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Dining Tables',
            href: props.currentTeam ? diningTablesIndex(props.currentTeam.slug) : '/',
        },
    ],
});
