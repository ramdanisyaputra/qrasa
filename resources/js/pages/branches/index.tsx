import { Form, Head, Link } from '@inertiajs/react';
import {
    ArrowUpDown,
    Building2,
    ChevronDown,
    CircleDollarSign,
    Image,
    Languages,
    MapPin,
    Pencil,
    Phone,
    Plus,
    Palette,
    Trash2,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import CurrencyCombobox from '@/components/currency-combobox';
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
    index as branchesIndex,
    store,
    update,
} from '@/routes/branches';
import type { Branch, CurrencyOption, LanguageOption } from '@/types';

type Props = {
    branches: Branch[];
    currencyOptions: CurrencyOption[];
    defaultCurrencyCode: string;
    languageOptions: LanguageOption[];
    metrics: {
        total: number;
        active: number;
    };
    canManageBranches: boolean;
};

export default function BranchesIndex({
    branches,
    currencyOptions,
    defaultCurrencyCode,
    languageOptions,
    metrics,
    canManageBranches,
}: Props) {
    const defaultPrimaryColor = '#b11226';
    const defaultSecondaryColor = '#8f1020';
    const mobileRowPreviewLimit = 4;

    const [branchSearch, setBranchSearch] = useState('');
    const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
    const [sortKey, setSortKey] = useState<
        'name' | 'phone' | 'currency' | 'slug' | 'status'
    >('name');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
    const [rowsPerPage, setRowsPerPage] = useState<10 | 25 | 50>(10);
    const [page, setPage] = useState(1);
    const [showAllMobileRows, setShowAllMobileRows] = useState(false);

    const toggleSort = (
        nextKey: 'name' | 'phone' | 'currency' | 'slug' | 'status',
    ) => {
        if (sortKey === nextKey) {
            setSortDirection((previousDirection) =>
                previousDirection === 'asc' ? 'desc' : 'asc',
            );

            return;
        }

        setSortKey(nextKey);
        setSortDirection('asc');
    };

    const visibleBranches = useMemo(() => {
        const keyword = branchSearch.trim().toLowerCase();
        const filtered =
            keyword === ''
                ? branches
                : branches.filter((branch) => {
                      return [
                          branch.name,
                          branch.slug,
                          branch.currency_code,
                          branch.phone ?? '',
                          branch.address ?? '',
                      ]
                          .join(' ')
                          .toLowerCase()
                          .includes(keyword);
                  });

        return [...filtered].sort((left, right) => {
            const leftValue =
                sortKey === 'status'
                    ? String(left.is_active)
                    : sortKey === 'currency'
                      ? left.currency_code
                      : sortKey === 'phone'
                        ? (left.phone ?? '')
                        : sortKey === 'slug'
                          ? left.slug
                          : left.name;
            const rightValue =
                sortKey === 'status'
                    ? String(right.is_active)
                    : sortKey === 'currency'
                      ? right.currency_code
                      : sortKey === 'phone'
                        ? (right.phone ?? '')
                        : sortKey === 'slug'
                          ? right.slug
                          : right.name;
            const comparison = leftValue.localeCompare(rightValue, 'id-ID');

            return sortDirection === 'desc' ? comparison * -1 : comparison;
        });
    }, [branchSearch, branches, sortDirection, sortKey]);

    const totalPages = Math.max(
        1,
        Math.ceil(visibleBranches.length / rowsPerPage),
    );
    const currentPage = Math.min(page, totalPages);

    const paginatedBranches = useMemo(() => {
        const start = (currentPage - 1) * rowsPerPage;

        return visibleBranches.slice(start, start + rowsPerPage);
    }, [currentPage, rowsPerPage, visibleBranches]);

    return (
        <>
            <Head title="Branch Management" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Branch Management"
                        description="Manage restaurant branches, operational information, and active branch status."
                    />

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
                                Total Branches
                            </p>
                            <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">
                                {metrics.total}
                            </p>
                        </article>
                        <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                            <p className="text-xs tracking-[0.12em] text-neutral-500 uppercase">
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
                                    Add Branch
                                </h2>
                                <p className="text-sm text-neutral-600">
                                    Use the dialog to add a new branch.
                                </p>
                            </div>

                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                        <Plus className="size-4" />
                                        Add Branch
                                    </Button>
                                </DialogTrigger>

                                <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-3xl">
                                    <DialogHeader>
                                        <DialogTitle>Create Branch</DialogTitle>
                                        <DialogDescription>
                                            Enter branch information. The data
                                            will be available to the active
                                            workspace team.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <Form
                                        {...store.form()}
                                        resetOnSuccess={[
                                            'name',
                                            'phone',
                                            'address',
                                            'logo',
                                            'receipt_logo',
                                        ]}
                                        className="grid gap-4 md:grid-cols-2"
                                    >
                                        {({ processing, errors }) => (
                                            <>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="name">
                                                        Branch name
                                                    </Label>
                                                    <Input
                                                        id="name"
                                                        name="name"
                                                        placeholder="Example: QRasa Cihampelas"
                                                        required
                                                    />
                                                    <InputError
                                                        message={errors.name}
                                                    />
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor="phone">
                                                        Phone number
                                                    </Label>
                                                    <Input
                                                        id="phone"
                                                        name="phone"
                                                        placeholder="08xxxxxxxxxx"
                                                    />
                                                    <InputError
                                                        message={errors.phone}
                                                    />
                                                </div>

                                                <CurrencyCombobox
                                                    id="currency_code"
                                                    defaultValue={
                                                        defaultCurrencyCode
                                                    }
                                                    currencyOptions={
                                                        currencyOptions
                                                    }
                                                    description="Used for menu prices, orders, receipts, reports, promos, and supply costs."
                                                    error={errors.currency_code}
                                                />

                                                <div className="grid gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] p-3 md:col-span-2 md:grid-cols-2">
                                                    <div className="flex items-center gap-2 md:col-span-2">
                                                        <Palette className="size-4 text-[#b11226]" />
                                                        <h3 className="text-sm font-semibold text-[#1d1d1d]">
                                                            Brand Appearance
                                                        </h3>
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="primary_color">
                                                            Primary color
                                                        </Label>
                                                        <Input
                                                            id="primary_color"
                                                            name="primary_color"
                                                            type="color"
                                                            defaultValue={
                                                                defaultPrimaryColor
                                                            }
                                                            className="h-10 p-1"
                                                        />
                                                        <InputError
                                                            message={
                                                                errors.primary_color
                                                            }
                                                        />
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label htmlFor="secondary_color">
                                                            Secondary color
                                                        </Label>
                                                        <Input
                                                            id="secondary_color"
                                                            name="secondary_color"
                                                            type="color"
                                                            defaultValue={
                                                                defaultSecondaryColor
                                                            }
                                                            className="h-10 p-1"
                                                        />
                                                        <InputError
                                                            message={
                                                                errors.secondary_color
                                                            }
                                                        />
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label
                                                            htmlFor="guest_language"
                                                            className="inline-flex items-center gap-2"
                                                        >
                                                            <Languages className="size-4 text-[#b11226]" />
                                                            Guest QR language
                                                        </Label>
                                                        <select
                                                            id="guest_language"
                                                            name="guest_language"
                                                            defaultValue="en"
                                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        >
                                                            {languageOptions.map(
                                                                (option) => (
                                                                    <option
                                                                        key={
                                                                            option.code
                                                                        }
                                                                        value={
                                                                            option.code
                                                                        }
                                                                    >
                                                                        {
                                                                            option.label
                                                                        }
                                                                    </option>
                                                                ),
                                                            )}
                                                        </select>
                                                        <InputError
                                                            message={
                                                                errors.guest_language
                                                            }
                                                        />
                                                    </div>

                                                    <div className="grid gap-2">
                                                        <Label
                                                            htmlFor="logo"
                                                            className="inline-flex items-center gap-2"
                                                        >
                                                            <Image className="size-4 text-[#b11226]" />
                                                            Sidebar & QR logo
                                                        </Label>
                                                        <Input
                                                            id="logo"
                                                            name="logo"
                                                            type="file"
                                                            accept="image/png,image/jpeg,image/webp"
                                                        />
                                                        <InputError
                                                            message={
                                                                errors.logo
                                                            }
                                                        />
                                                    </div>

                                                    <div className="grid gap-2 md:col-span-2">
                                                        <Label htmlFor="receipt_logo">
                                                            Receipt print logo
                                                        </Label>
                                                        <Input
                                                            id="receipt_logo"
                                                            name="receipt_logo"
                                                            type="file"
                                                            accept="image/png,image/jpeg,image/webp"
                                                        />
                                                        <InputError
                                                            message={
                                                                errors.receipt_logo
                                                            }
                                                        />
                                                    </div>
                                                </div>

                                                <div className="grid gap-2 md:col-span-2">
                                                    <Label htmlFor="address">
                                                        Address
                                                    </Label>
                                                    <textarea
                                                        id="address"
                                                        name="address"
                                                        rows={3}
                                                        className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] transition outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                        placeholder="Full branch address"
                                                    />
                                                    <InputError
                                                        message={errors.address}
                                                    />
                                                </div>

                                                <div className="flex items-center gap-3 md:col-span-2">
                                                    <input
                                                        type="hidden"
                                                        name="is_active"
                                                        value="0"
                                                    />
                                                    <input
                                                        id="is_active"
                                                        name="is_active"
                                                        value="1"
                                                        type="checkbox"
                                                        defaultChecked
                                                        className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                    />
                                                    <Label
                                                        htmlFor="is_active"
                                                        className="text-sm"
                                                    >
                                                        Branch is active when
                                                        created
                                                    </Label>
                                                </div>

                                                <div className="md:col-span-2">
                                                    <Button
                                                        type="submit"
                                                        className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                        disabled={processing}
                                                    >
                                                        {processing
                                                            ? 'Saving...'
                                                            : 'Save Branch'}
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
                            Branch List
                        </h2>
                    </div>

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="branch_search">Search</Label>
                            <Input
                                id="branch_search"
                                value={branchSearch}
                                onChange={(event) => {
                                    setBranchSearch(event.target.value);
                                    setPage(1);
                                }}
                                placeholder="Search name, slug, phone..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:w-auto md:shrink-0">
                            <Label htmlFor="branch_rows">Show</Label>
                            <select
                                id="branch_rows"
                                value={rowsPerPage}
                                onChange={(event) => {
                                    setRowsPerPage(
                                        Number(event.target.value) as
                                            | 10
                                            | 25
                                            | 50,
                                    );
                                    setPage(1);
                                }}
                                className="h-10 w-full rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20 md:min-w-[220px]"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>
                        </div>
                    </div>

                    <p className="mb-3 text-xs text-neutral-500">
                        Showing {paginatedBranches.length} of{' '}
                        {visibleBranches.length} records.
                    </p>

                    {visibleBranches.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            No branches yet. Add a branch to start managing
                            multi-location operations.
                        </p>
                    ) : (
                        <>
                            <div className="space-y-3 md:hidden">
                                {(showAllMobileRows
                                    ? paginatedBranches
                                    : paginatedBranches.slice(
                                          0,
                                          mobileRowPreviewLimit,
                                      )
                                ).map((branch) => (
                                    <article
                                        key={`mobile-branch-${branch.id}`}
                                        className="rounded-xl border border-[#e8c6cc] bg-[#fffafb] p-4"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="text-base leading-tight font-semibold text-[#1d1d1d]">
                                                    {branch.name}
                                                </p>
                                                <p className="text-sm text-neutral-600">
                                                    {branch.phone ?? '-'}
                                                </p>
                                            </div>
                                            <Badge
                                                className={
                                                    branch.is_active
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-neutral-400 text-white'
                                                }
                                            >
                                                {branch.is_active
                                                    ? 'Active'
                                                    : 'Inactive'}
                                            </Badge>
                                        </div>

                                        <div className="mt-2 text-sm text-neutral-600">
                                            {branch.address ?? '-'}
                                        </div>

                                        <div className="mt-3 rounded-lg border border-[#e7c3ca] bg-white px-3 py-2 text-xs text-neutral-600">
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin className="size-3" />
                                                {branch.slug}
                                            </span>
                                            <span className="mt-2 inline-flex items-center gap-1">
                                                <CircleDollarSign className="size-3" />
                                                {branch.currency_code}
                                            </span>
                                        </div>

                                        {canManageBranches ? (
                                            <div className="mt-3">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="w-full justify-between"
                                                        >
                                                            Action
                                                            <ChevronDown className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                setEditingBranch(
                                                                    branch,
                                                                )
                                                            }
                                                        >
                                                            <Pencil className="size-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            asChild
                                                        >
                                                            <Link
                                                                href={`/branches/${branch.slug}/users`}
                                                            >
                                                                <Users className="size-4" />
                                                                Manage Members
                                                            </Link>
                                                        </DropdownMenuItem>
                                                        <Form
                                                            {...destroy.form([
                                                                branch.slug,
                                                            ])}
                                                            onSubmit={(
                                                                event,
                                                            ) => {
                                                                if (
                                                                    !confirm(
                                                                        `Delete branch ${branch.name}?`,
                                                                    )
                                                                ) {
                                                                    event.preventDefault();
                                                                }
                                                            }}
                                                        >
                                                            {({
                                                                processing,
                                                            }) => (
                                                                <DropdownMenuItem
                                                                    asChild
                                                                >
                                                                    <button
                                                                        type="submit"
                                                                        disabled={
                                                                            processing
                                                                        }
                                                                        className="w-full text-left text-rose-700"
                                                                    >
                                                                        <Trash2 className="size-4" />
                                                                        Delete
                                                                    </button>
                                                                </DropdownMenuItem>
                                                            )}
                                                        </Form>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        ) : null}
                                    </article>
                                ))}
                            </div>

                            <div className="hidden overflow-x-auto rounded-xl border border-[#e8c6cc] bg-white md:block">
                                <table className="w-full min-w-[1080px] text-sm">
                                    <thead className="bg-[#fff7f9]">
                                        <tr className="border-b border-[#efd3d8] text-left text-xs tracking-[0.08em] text-neutral-500 uppercase">
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort('name')
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Name
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort('phone')
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Phone
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                Address
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort('currency')
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Currency
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort('slug')
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Slug
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleSort('status')
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    Status
                                                    <ArrowUpDown className="size-3" />
                                                </button>
                                            </th>
                                            <th className="px-3 py-2">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedBranches.map((branch) => (
                                            <tr
                                                key={branch.id}
                                                className="border-b border-[#f2dee2] align-top last:border-b-0 hover:bg-[#fffafb]"
                                            >
                                                <td className="px-3 py-3 font-medium text-[#1d1d1d]">
                                                    {branch.name}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {branch.phone ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs">
                                                            <Phone className="size-3" />
                                                            {branch.phone}
                                                        </span>
                                                    ) : (
                                                        '-'
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {branch.address ?? '-'}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs">
                                                        <CircleDollarSign className="size-3" />
                                                        {branch.currency_code}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c3ca] bg-white px-2 py-1 text-xs">
                                                        <MapPin className="size-3" />
                                                        {branch.slug}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <Badge
                                                        className={
                                                            branch.is_active
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-neutral-400 text-white'
                                                        }
                                                    >
                                                        {branch.is_active
                                                            ? 'Active'
                                                            : 'Inactive'}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-3">
                                                    {canManageBranches ? (
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                >
                                                                    Action
                                                                    <ChevronDown className="size-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        setEditingBranch(
                                                                            branch,
                                                                        )
                                                                    }
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    Edit
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    asChild
                                                                >
                                                                    <Link
                                                                        href={`/branches/${branch.slug}/users`}
                                                                    >
                                                                        <Users className="size-4" />
                                                                        Manage
                                                                        Members
                                                                    </Link>
                                                                </DropdownMenuItem>
                                                                <Form
                                                                    {...destroy.form(
                                                                        [
                                                                            branch.slug,
                                                                        ],
                                                                    )}
                                                                    onSubmit={(
                                                                        event,
                                                                    ) => {
                                                                        if (
                                                                            !confirm(
                                                                                `Delete branch ${branch.name}?`,
                                                                            )
                                                                        ) {
                                                                            event.preventDefault();
                                                                        }
                                                                    }}
                                                                >
                                                                    {({
                                                                        processing,
                                                                    }) => (
                                                                        <DropdownMenuItem
                                                                            asChild
                                                                        >
                                                                            <button
                                                                                type="submit"
                                                                                disabled={
                                                                                    processing
                                                                                }
                                                                                className="w-full text-left text-rose-700"
                                                                            >
                                                                                <Trash2 className="size-4" />
                                                                                Delete
                                                                            </button>
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                </Form>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    ) : null}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {visibleBranches.length > 0 &&
                    paginatedBranches.length > mobileRowPreviewLimit ? (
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
                                    ? 'Close list'
                                    : `Show ${paginatedBranches.length - mobileRowPreviewLimit} more records`}
                            </Button>
                        </div>
                    ) : null}

                    {visibleBranches.length > 0 ? (
                        <div className="mt-4 flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                                Page {currentPage} from {totalPages}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentPage <= 1}
                                    onClick={() =>
                                        setPage((previousPage) =>
                                            Math.max(1, previousPage - 1),
                                        )
                                    }
                                >
                                    Prev
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={currentPage >= totalPages}
                                    onClick={() =>
                                        setPage((previousPage) =>
                                            Math.min(
                                                totalPages,
                                                previousPage + 1,
                                            ),
                                        )
                                    }
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    ) : null}
                </section>

                <Dialog
                    open={editingBranch !== null}
                    onOpenChange={(open) => {
                        if (!open) {
                            setEditingBranch(null);
                        }
                    }}
                >
                    <DialogContent className="max-h-[90dvh] overflow-y-auto border-[#efd3d8] bg-white sm:max-w-3xl">
                        <DialogHeader>
                            <DialogTitle>Edit Branch</DialogTitle>
                            <DialogDescription>
                                Update branch information without leaving this
                                page.
                            </DialogDescription>
                        </DialogHeader>

                        {editingBranch ? (
                            <Form
                                {...update.form([editingBranch.slug])}
                                className="grid gap-4 md:grid-cols-2"
                                onSuccess={() => setEditingBranch(null)}
                            >
                                {({ processing, errors }) => (
                                    <>
                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_name">
                                                Branch name
                                            </Label>
                                            <Input
                                                id="edit_name"
                                                name="name"
                                                defaultValue={
                                                    editingBranch.name
                                                }
                                                required
                                            />
                                            <InputError message={errors.name} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="edit_phone">
                                                Phone number
                                            </Label>
                                            <Input
                                                id="edit_phone"
                                                name="phone"
                                                defaultValue={
                                                    editingBranch.phone ?? ''
                                                }
                                            />
                                            <InputError
                                                message={errors.phone}
                                            />
                                        </div>

                                        <CurrencyCombobox
                                            key={editingBranch.slug}
                                            id="edit_currency_code"
                                            defaultValue={
                                                editingBranch.currency_code
                                            }
                                            currencyOptions={currencyOptions}
                                            description="Used for menu prices, orders, receipts, reports, promos, and supply costs."
                                            error={errors.currency_code}
                                        />

                                        <div className="grid gap-3 rounded-xl border border-[#efd3d8] bg-[#fffafb] p-3 md:col-span-2 md:grid-cols-2">
                                            <div className="flex items-center gap-2 md:col-span-2">
                                                <Palette className="size-4 text-[#b11226]" />
                                                <h3 className="text-sm font-semibold text-[#1d1d1d]">
                                                    Brand Appearance
                                                </h3>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_primary_color">
                                                    Primary color
                                                </Label>
                                                <Input
                                                    id="edit_primary_color"
                                                    name="primary_color"
                                                    type="color"
                                                    defaultValue={
                                                        editingBranch.primary_color ??
                                                        defaultPrimaryColor
                                                    }
                                                    className="h-10 p-1"
                                                />
                                                <InputError
                                                    message={
                                                        errors.primary_color
                                                    }
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="edit_secondary_color">
                                                    Secondary color
                                                </Label>
                                                <Input
                                                    id="edit_secondary_color"
                                                    name="secondary_color"
                                                    type="color"
                                                    defaultValue={
                                                        editingBranch.secondary_color ??
                                                        defaultSecondaryColor
                                                    }
                                                    className="h-10 p-1"
                                                />
                                                <InputError
                                                    message={
                                                        errors.secondary_color
                                                    }
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor="edit_guest_language"
                                                    className="inline-flex items-center gap-2"
                                                >
                                                    <Languages className="size-4 text-[#b11226]" />
                                                    Guest QR language
                                                </Label>
                                                <select
                                                    id="edit_guest_language"
                                                    name="guest_language"
                                                    defaultValue={
                                                        editingBranch.guest_language
                                                    }
                                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                >
                                                    {languageOptions.map(
                                                        (option) => (
                                                            <option
                                                                key={
                                                                    option.code
                                                                }
                                                                value={
                                                                    option.code
                                                                }
                                                            >
                                                                {option.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                <InputError
                                                    message={
                                                        errors.guest_language
                                                    }
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor="edit_logo"
                                                    className="inline-flex items-center gap-2"
                                                >
                                                    <Image className="size-4 text-[#b11226]" />
                                                    Sidebar & QR logo
                                                </Label>
                                                <Input
                                                    id="edit_logo"
                                                    name="logo"
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp"
                                                />
                                                {editingBranch.logo_path ? (
                                                    <label className="flex items-center gap-2 text-xs text-neutral-600">
                                                        <input
                                                            type="checkbox"
                                                            name="remove_logo"
                                                            value="1"
                                                            className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                        />
                                                        Remove current logo
                                                    </label>
                                                ) : null}
                                                <InputError
                                                    message={errors.logo}
                                                />
                                            </div>

                                            <div className="grid gap-2 md:col-span-2">
                                                <Label htmlFor="edit_receipt_logo">
                                                    Receipt print logo
                                                </Label>
                                                <Input
                                                    id="edit_receipt_logo"
                                                    name="receipt_logo"
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp"
                                                />
                                                {editingBranch.receipt_logo_path ? (
                                                    <label className="flex items-center gap-2 text-xs text-neutral-600">
                                                        <input
                                                            type="checkbox"
                                                            name="remove_receipt_logo"
                                                            value="1"
                                                            className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                                        />
                                                        Remove current receipt
                                                        logo
                                                    </label>
                                                ) : null}
                                                <InputError
                                                    message={
                                                        errors.receipt_logo
                                                    }
                                                />
                                            </div>

                                            <div className="flex flex-wrap gap-3 md:col-span-2">
                                                <a
                                                    href={
                                                        editingBranch.logo_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-xs font-medium text-[#8f1e31] hover:text-[#b11226]"
                                                >
                                                    View sidebar logo
                                                </a>
                                                <a
                                                    href={
                                                        editingBranch.receipt_logo_url
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-xs font-medium text-[#8f1e31] hover:text-[#b11226]"
                                                >
                                                    View receipt logo
                                                </a>
                                            </div>
                                        </div>

                                        <div className="grid gap-2 md:col-span-2">
                                            <Label htmlFor="edit_address">
                                                Address
                                            </Label>
                                            <textarea
                                                id="edit_address"
                                                name="address"
                                                defaultValue={
                                                    editingBranch.address ?? ''
                                                }
                                                rows={3}
                                                className="w-full rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] transition outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                            />
                                            <InputError
                                                message={errors.address}
                                            />
                                        </div>

                                        <div className="flex items-center gap-3 md:col-span-2">
                                            <input
                                                type="hidden"
                                                name="is_active"
                                                value="0"
                                            />
                                            <input
                                                id="edit_is_active"
                                                name="is_active"
                                                value="1"
                                                type="checkbox"
                                                defaultChecked={
                                                    editingBranch.is_active
                                                }
                                                className="h-4 w-4 rounded border-[#d9a9b1] text-[#b11226]"
                                            />
                                            <Label
                                                htmlFor="edit_is_active"
                                                className="text-sm"
                                            >
                                                Branch is active
                                            </Label>
                                        </div>

                                        <div className="flex justify-end gap-2 md:col-span-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    setEditingBranch(null)
                                                }
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                type="submit"
                                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                                disabled={processing}
                                            >
                                                {processing
                                                    ? 'Saving...'
                                                    : 'Save Changes'}
                                            </Button>
                                        </div>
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

BranchesIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Branch Management',
            href: branchesIndex(),
        },
    ],
});
