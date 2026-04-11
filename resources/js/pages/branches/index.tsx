import { Form, Head, usePage } from '@inertiajs/react';
import { Building2, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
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
import { destroy, index as branchesIndex, store, update } from '@/routes/branches';
import type { Branch } from '@/types';

type Props = {
    branches: Branch[];
    metrics: {
        total: number;
        active: number;
    };
    canManageBranches: boolean;
};

export default function BranchesIndex({
    branches,
    metrics,
    canManageBranches,
}: Props) {
    const { currentTeam } = usePage().props;

    if (!currentTeam) {
        return null;
    }

    return (
        <>
            <Head title="Branch Management" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Branch Management"
                        description="Kelola cabang restoran, informasi operasional, dan status aktif cabang."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Total Branches
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">
                                Active Branches
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#b11226]">
                                {metrics.active}
                            </p>
                        </article>
                    </div>
                </section>

                {canManageBranches ? (
                    <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">
                                    Tambah Cabang
                                </h2>
                                <p className="text-sm text-neutral-600">
                                    Gunakan popup modal untuk menambah cabang baru.
                                </p>
                            </div>

                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                        <Plus className="size-4" />
                                        Tambah Cabang
                                    </Button>
                                </DialogTrigger>

                                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                                    <DialogHeader>
                                        <DialogTitle>Buat Cabang Baru</DialogTitle>
                                        <DialogDescription>
                                            Isi informasi cabang. Data akan langsung masuk ke workspace tim aktif.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <Form
                                        {...store.form(currentTeam.slug)}
                                        resetOnSuccess={['name', 'phone', 'address']}
                                        className="grid gap-4 md:grid-cols-2"
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="name">Nama cabang</Label>
                                                    <Input
                                                        id="name"
                                                        name="name"
                                                        placeholder="Contoh: QRasa Cihampelas"
                                                        required
                                                    />
                                                    <InputError message={errors.name} />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="phone">Nomor telepon</Label>
                                                    <Input
                                                        id="phone"
                                                        name="phone"
                                                        placeholder="08xxxxxxxxxx"
                                                    />
                                                    <InputError message={errors.phone} />
                                                </div>

                                                <div className="grid gap-2 md:col-span-2">
                                                    <Label htmlFor="address">Alamat</Label>
                                                    <textarea
                                                        id="address"
                                                        name="address"
                                                        rows={3}
                                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        placeholder="Alamat lengkap cabang"
                                                    />
                                                    <InputError message={errors.address} />
                                                </div>

                                                <div className="md:col-span-2 flex items-center gap-3">
                                                    <input type="hidden" name="is_active" value="0" />
                                                    <input
                                                        id="is_active"
                                                        name="is_active"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label htmlFor="is_active" className="text-sm">
                                                        Cabang aktif saat dibuat
                                                    </Label>
                                                </div>

                                                <div className="md:col-span-2">
                                                    <Button
                                                        type="submit"
                                                        className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                        disabled={processing}
                                                    >
                                                        {processing ? 'Menyimpan...' : 'Simpan cabang'}
                                                    </Button>
                                                </div>
                                            </>
                                        )}
                                    </Form>
                                </DialogContent>
                            </Dialog>
                        </div>
                    </section>
                ) : null}

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                    <div className="mb-4 flex items-center gap-2">
                        <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                            <Building2 className="size-4" />
                        </div>
                        <h2 className="text-lg font-semibold text-[#1d1d1d]">
                            Daftar Cabang
                        </h2>
                    </div>

                    <div className="space-y-3">
                        {branches.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                                Belum ada cabang. Tambahkan cabang pertama untuk mulai mengatur operasional multi-lokasi.
                            </p>
                        ) : null}

                        {branches.map((branch) => (
                            <div
                                key={branch.id}
                                className="rounded-xl border border-[#efd3d8] bg-[#fffcfc] p-4"
                            >
                                <Form
                                    {...update.form([currentTeam.slug, branch.id])}
                                    className="grid gap-3 md:grid-cols-2"
                                >
                                    {({ processing, errors }) => (
                                        <>
                                            <div className="grid gap-2">
                                                <Label htmlFor={`name-${branch.id}`}>
                                                    Nama cabang
                                                </Label>
                                                <Input
                                                    id={`name-${branch.id}`}
                                                    name="name"
                                                    defaultValue={branch.name}
                                                    required
                                                />
                                                <InputError message={errors.name} />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor={`phone-${branch.id}`}>
                                                    Telepon
                                                </Label>
                                                <Input
                                                    id={`phone-${branch.id}`}
                                                    name="phone"
                                                    defaultValue={branch.phone ?? ''}
                                                />
                                                <InputError message={errors.phone} />
                                            </div>

                                            <div className="grid gap-2 md:col-span-2">
                                                <Label htmlFor={`address-${branch.id}`}>
                                                    Alamat
                                                </Label>
                                                <textarea
                                                    id={`address-${branch.id}`}
                                                    name="address"
                                                    defaultValue={branch.address ?? ''}
                                                    rows={2}
                                                    className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none transition focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                />
                                                <InputError message={errors.address} />
                                            </div>

                                            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="hidden"
                                                        name="is_active"
                                                        value="0"
                                                    />
                                                    <input
                                                        id={`active-${branch.id}`}
                                                        name="is_active"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked={branch.is_active}
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label htmlFor={`active-${branch.id}`}>
                                                        Aktif
                                                    </Label>
                                                    <Badge
                                                        className={
                                                            branch.is_active
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-neutral-400 text-white'
                                                        }
                                                    >
                                                        {branch.is_active ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {branch.phone ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs text-neutral-600">
                                                            <Phone className="size-3" />
                                                            {branch.phone}
                                                        </span>
                                                    ) : null}
                                                    {branch.address ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs text-neutral-600">
                                                            <MapPin className="size-3" />
                                                            {branch.slug}
                                                        </span>
                                                    ) : null}

                                                    {canManageBranches ? (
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
                                        </>
                                    )}
                                </Form>

                                {canManageBranches ? (
                                    <Form
                                        {...destroy.form([currentTeam.slug, branch.id])}
                                        className="mt-3"
                                        onSubmit={(event) => {
                                            if (!confirm(`Hapus cabang ${branch.name}?`)) {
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
                                                Hapus cabang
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

BranchesIndex.layout = (props: { currentTeam?: { slug: string } | null }) => ({
    breadcrumbs: [
        {
            title: 'Branch Management',
            href: props.currentTeam ? branchesIndex(props.currentTeam.slug) : '/',
        },
    ],
});
