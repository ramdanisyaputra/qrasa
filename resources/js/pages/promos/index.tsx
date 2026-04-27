import { Head, router, useForm } from '@inertiajs/react';
import { Plus, TicketPercent, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { destroy, index as promosIndex, store, update } from '@/routes/promos';

type BranchOption = {
    id: number;
    name: string;
};

type MenuItemOption = {
    id: number;
    name: string;
    price: number;
};

type Promo = {
    id: number;
    branch_id: number | null;
    code: string;
    name: string;
    description: string | null;
    campaign_type: 'voucher' | 'bundle_price' | 'buy_x_get_y' | 'repeat_visit';
    campaign_label: string;
    type: 'nominal' | 'percent' | null;
    discount_value: number;
    max_discount_amount: number | null;
    min_order_amount: number;
    usage_limit: number | null;
    usage_count: number;
    per_customer_limit: number | null;
    valid_from: string | null;
    valid_until: string | null;
    channel_scopes: string[];
    priority: number;
    is_active: boolean;
    required_items: Array<{
        menu_item_id: number;
        menu_item_name: string;
        quantity: number;
    }>;
    bundle_price: number;
    reward_menu_item_id: number | null;
    reward_quantity: number;
    reward_discount_percent: number;
    required_completed_orders: number;
    lookback_days: number | null;
};

type CampaignTypeOption = {
    value: Promo['campaign_type'];
    label: string;
};

type SourceOption = {
    value: string;
    label: string;
};

type Props = {
    branches: BranchOption[];
    selectedBranchId: number;
    menuItems: MenuItemOption[];
    promos: Promo[];
    campaignTypeOptions: CampaignTypeOption[];
    sourceOptions: SourceOption[];
};

type RequiredItemForm = {
    menu_item_id: string;
    quantity: string;
};

type PromoFormState = {
    branch_id: string;
    campaign_type: Promo['campaign_type'];
    code: string;
    name: string;
    description: string;
    channel_scopes: string[];
    type: 'nominal' | 'percent';
    discount_value: string;
    max_discount_amount: string;
    min_order_amount: string;
    usage_limit: string;
    per_customer_limit: string;
    valid_from: string;
    valid_until: string;
    priority: string;
    is_active: boolean;
    required_items: RequiredItemForm[];
    bundle_price: string;
    reward_menu_item_id: string;
    reward_quantity: string;
    reward_discount_percent: string;
    required_completed_orders: string;
    lookback_days: string;
};

const currencyFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const priceInputFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
});

const normalizeDigitsInput = (value: string): string =>
    value.replace(/[^\d]/g, '');

const formatIntegerInput = (value: string): string => {
    const digitsOnlyValue = normalizeDigitsInput(value);

    if (digitsOnlyValue === '') {
        return '';
    }

    return priceInputFormatter.format(Number(digitsOnlyValue));
};

const normalizeDecimalInput = (value: string): string => {
    const sanitizedValue = value.replace(/[^\d,.]/g, '');
    const separatorMatch = sanitizedValue.match(/[,.]/);
    const separator = separatorMatch?.[0] ?? null;
    const [wholeRaw = '', ...decimalParts] = sanitizedValue.split(/[,.]/);
    const whole = wholeRaw.replace(/^0+(?=\d)/, '');
    const decimal = decimalParts.join('');

    if (separator !== null) {
        return `${whole === '' ? '0' : whole}${separator}${decimal}`;
    }

    return whole;
};

const todayString = () => new Date().toISOString().slice(0, 10);

const nextMonthString = () => {
    const value = new Date();
    value.setDate(value.getDate() + 30);

    return value.toISOString().slice(0, 10);
};

const createRequiredItem = (): RequiredItemForm => ({
    menu_item_id: '',
    quantity: '1',
});

const createInitialFormState = (selectedBranchId: number): PromoFormState => ({
    branch_id: String(selectedBranchId),
    campaign_type: 'voucher',
    code: '',
    name: '',
    description: '',
    channel_scopes: ['qr_menu', 'manual', 'takeaway'],
    type: 'percent',
    discount_value: '',
    max_discount_amount: '',
    min_order_amount: '',
    usage_limit: '',
    per_customer_limit: '1',
    valid_from: todayString(),
    valid_until: nextMonthString(),
    priority: '100',
    is_active: true,
    required_items: [createRequiredItem()],
    bundle_price: '',
    reward_menu_item_id: '',
    reward_quantity: '1',
    reward_discount_percent: '100',
    required_completed_orders: '2',
    lookback_days: '30',
});

const hydratePromoToForm = (promo: Promo): PromoFormState => ({
    branch_id: promo.branch_id !== null ? String(promo.branch_id) : '',
    campaign_type: promo.campaign_type,
    code: promo.code,
    name: promo.name,
    description: promo.description ?? '',
    channel_scopes: promo.channel_scopes.length > 0 ? promo.channel_scopes : ['qr_menu', 'manual', 'takeaway'],
    type: promo.type === 'nominal' ? 'nominal' : 'percent',
    discount_value: promo.discount_value > 0
        ? (promo.type === 'nominal'
            ? formatIntegerInput(String(Math.round(promo.discount_value)))
            : String(promo.discount_value))
        : '',
    max_discount_amount: promo.max_discount_amount !== null
        ? formatIntegerInput(String(Math.round(promo.max_discount_amount)))
        : '',
    min_order_amount: promo.min_order_amount > 0
        ? formatIntegerInput(String(Math.round(promo.min_order_amount)))
        : '',
    usage_limit: promo.usage_limit !== null ? String(promo.usage_limit) : '',
    per_customer_limit: promo.per_customer_limit !== null ? String(promo.per_customer_limit) : '',
    valid_from: promo.valid_from ?? todayString(),
    valid_until: promo.valid_until ?? nextMonthString(),
    priority: String(promo.priority),
    is_active: promo.is_active,
    required_items: promo.required_items.length > 0
        ? promo.required_items.map((item) => ({
            menu_item_id: String(item.menu_item_id),
            quantity: String(item.quantity),
        }))
        : [createRequiredItem()],
    bundle_price: promo.bundle_price > 0
        ? formatIntegerInput(String(Math.round(promo.bundle_price)))
        : '',
    reward_menu_item_id: promo.reward_menu_item_id !== null ? String(promo.reward_menu_item_id) : '',
    reward_quantity: String(promo.reward_quantity || 1),
    reward_discount_percent: String(promo.reward_discount_percent || 100),
    required_completed_orders: String(promo.required_completed_orders || 2),
    lookback_days: promo.lookback_days !== null ? String(promo.lookback_days) : '',
});

export default function PromosIndex({
    branches,
    selectedBranchId,
    menuItems,
    promos,
    campaignTypeOptions,
    sourceOptions,
}: Props) {
    const [showForm, setShowForm] = useState(promos.length === 0);
    const [editingPromoId, setEditingPromoId] = useState<number | null>(null);

    const form = useForm<PromoFormState>(createInitialFormState(selectedBranchId));

    const selectedCampaignLabel = useMemo(() => {
        return campaignTypeOptions.find((option) => option.value === form.data.campaign_type)?.label ?? 'Promo';
    }, [campaignTypeOptions, form.data.campaign_type]);

    const resetForm = () => {
        form.setData(createInitialFormState(selectedBranchId));
        form.clearErrors();
        setEditingPromoId(null);
        setShowForm(false);
    };

    const startCreate = () => {
        form.setData(createInitialFormState(selectedBranchId));
        form.clearErrors();
        setEditingPromoId(null);
        setShowForm(true);
    };

    const startEdit = (promo: Promo) => {
        form.setData(hydratePromoToForm(promo));
        form.clearErrors();
        setEditingPromoId(promo.id);
        setShowForm(true);
    };

    const toggleChannelScope = (scope: string) => {
        const currentScopes = form.data.channel_scopes;

        if (currentScopes.includes(scope)) {
            form.setData('channel_scopes', currentScopes.filter((value) => value !== scope));

            return;
        }

        form.setData('channel_scopes', [...currentScopes, scope]);
    };

    const updateRequiredItem = (index: number, key: keyof RequiredItemForm, value: string) => {
        form.setData('required_items', form.data.required_items.map((item, itemIndex) => {
            if (itemIndex !== index) {
                return item;
            }

            return {
                ...item,
                [key]: value,
            };
        }));
    };

    const addRequiredItem = () => {
        form.setData('required_items', [...form.data.required_items, createRequiredItem()]);
    };

    const removeRequiredItem = (index: number) => {
        if (form.data.required_items.length === 1) {
            form.setData('required_items', [createRequiredItem()]);

            return;
        }

        form.setData('required_items', form.data.required_items.filter((_, itemIndex) => itemIndex !== index));
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.transform((data) => ({
            ...data,
            min_order_amount: normalizeDigitsInput(data.min_order_amount),
            discount_value: data.type === 'nominal'
                ? normalizeDigitsInput(data.discount_value)
                : normalizeDecimalInput(data.discount_value),
            max_discount_amount: normalizeDigitsInput(data.max_discount_amount),
            bundle_price: normalizeDigitsInput(data.bundle_price),
            reward_discount_percent: normalizeDecimalInput(data.reward_discount_percent),
        }));

        const onSuccess = () => {
            resetForm();
        };

        if (editingPromoId !== null) {
            form.patch(update(editingPromoId).url, { onSuccess, preserveScroll: true });

            return;
        }

        form.post(store().url, { onSuccess, preserveScroll: true });
    };

    const filterByBranch = (branchId: string) => {
        router.get(promosIndex.url({
            query: {
                branch_id: branchId,
            },
        }));
    };

    const activeCount = promos.filter((promo) => promo.is_active).length;

    return (
        <>
            <Head title="Promo" />

            <div className="flex h-full flex-1 flex-col gap-5 overflow-x-auto rounded-xl p-4 md:p-6">
                <section className="rounded-2xl border border-[#efc8cf] bg-[linear-gradient(140deg,#ffffff_0%,#fff5f7_70%,#fce7ea_100%)] p-5 md:p-7">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                        <div>
                            <p className="text-xs uppercase tracking-[0.16em] text-[#8f1e31]">Marketing</p>
                            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#151515] md:text-3xl">
                                Promo Penjualan
                            </h1>
                            <p className="mt-2 max-w-2xl text-sm text-neutral-600">
                                Buat voucher manual, paket hemat, bonus item otomatis, sampai promo repeat order tanpa perlu hitung manual di kasir.
                            </p>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <article className="rounded-xl border border-[#ebd5d9] bg-white px-4 py-3">
                                <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">Promo Aktif</p>
                                <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">{activeCount}</p>
                            </article>
                            <article className="rounded-xl border border-[#ebd5d9] bg-white px-4 py-3">
                                <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">Total Promo</p>
                                <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">{promos.length}</p>
                            </article>
                            <article className="rounded-xl border border-[#ebd5d9] bg-white px-4 py-3">
                                <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">Menu Cabang</p>
                                <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">{menuItems.length}</p>
                            </article>
                        </div>
                    </div>
                </section>

                <section className="rounded-2xl border border-[#ebd5d9] bg-white p-4 md:p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="text-base font-semibold text-[#1d1d1d]">Cabang Promo</h2>
                            <p className="text-sm text-neutral-600">
                                Pilih cabang untuk melihat menu dan promo yang berlaku di cabang tersebut.
                            </p>
                        </div>

                        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                            <select
                                value={selectedBranchId}
                                onChange={(event) => filterByBranch(event.target.value)}
                                className="h-10 min-w-[260px] rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                            >
                                {branches.map((branch) => (
                                    <option key={branch.id} value={branch.id}>
                                        {branch.name}
                                    </option>
                                ))}
                            </select>

                            <Button onClick={startCreate} className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                <Plus className="size-4" />
                                Buat Promo
                            </Button>
                        </div>
                    </div>
                </section>

                {showForm ? (
                    <form onSubmit={handleSubmit} className="rounded-2xl border border-[#ebd5d9] bg-white p-5 md:p-6">
                        <div className="flex flex-col gap-2 border-b border-[#f0dde1] pb-4">
                            <p className="text-xs uppercase tracking-[0.12em] text-[#8f1e31]">
                                {editingPromoId !== null ? 'Edit Promo' : 'Promo Baru'}
                            </p>
                            <h2 className="text-xl font-semibold text-[#1d1d1d]">{selectedCampaignLabel}</h2>
                            <p className="text-sm text-neutral-600">
                                Gunakan formulir ini untuk menentukan syarat promo dan benefit yang akan langsung dihitung sistem.
                            </p>
                        </div>

                        <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="branch_id">Cabang</Label>
                                <select
                                    id="branch_id"
                                    value={form.data.branch_id}
                                    onChange={(event) => form.setData('branch_id', event.target.value)}
                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                >
                                    {branches.map((branch) => (
                                        <option key={branch.id} value={branch.id}>
                                            {branch.name}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.branch_id ? <p className="text-sm text-red-600">{form.errors.branch_id}</p> : null}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="campaign_type">Jenis promo</Label>
                                <select
                                    id="campaign_type"
                                    value={form.data.campaign_type}
                                    onChange={(event) => {
                                        const nextType = event.target.value as Promo['campaign_type'];
                                        const nextData = createInitialFormState(selectedBranchId);
                                        form.setData({
                                            ...nextData,
                                            branch_id: form.data.branch_id,
                                            campaign_type: nextType,
                                            name: form.data.name,
                                            description: form.data.description,
                                            channel_scopes: form.data.channel_scopes,
                                            valid_from: form.data.valid_from,
                                            valid_until: form.data.valid_until,
                                            priority: form.data.priority,
                                            is_active: form.data.is_active,
                                        });
                                    }}
                                    className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                >
                                    {campaignTypeOptions.map((option) => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.campaign_type ? <p className="text-sm text-red-600">{form.errors.campaign_type}</p> : null}
                            </div>

                            {form.data.campaign_type === 'voucher' ? (
                                <div className="grid gap-2">
                                    <Label htmlFor="code">Kode promo</Label>
                                    <Input
                                        id="code"
                                        value={form.data.code}
                                        onChange={(event) => form.setData('code', event.target.value.toUpperCase())}
                                        placeholder="PROMO10"
                                        disabled={editingPromoId !== null}
                                    />
                                    <p className="text-xs text-neutral-500">
                                        Kode ini nanti diinput manual oleh kasir atau customer.
                                    </p>
                                    {form.errors.code ? <p className="text-sm text-red-600">{form.errors.code}</p> : null}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-[#f0dde1] bg-[#fffafb] px-4 py-3 text-sm text-neutral-600">
                                    Kode internal akan dibuat otomatis. Promo tipe ini akan dipasang otomatis oleh sistem saat syarat terpenuhi.
                                </div>
                            )}

                            <div className="grid gap-2">
                                <Label htmlFor="name">Nama promo</Label>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(event) => form.setData('name', event.target.value)}
                                    placeholder="Contoh: Paket Hemat Siang"
                                />
                                {form.errors.name ? <p className="text-sm text-red-600">{form.errors.name}</p> : null}
                            </div>

                            <div className="grid gap-2 lg:col-span-2">
                                <Label htmlFor="description">Deskripsi singkat</Label>
                                <textarea
                                    id="description"
                                    value={form.data.description}
                                    onChange={(event) => form.setData('description', event.target.value)}
                                    rows={3}
                                    className="rounded-md border border-[#ebd5d9] bg-white px-3 py-2 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    placeholder="Contoh: Beli Nasi + Ayam + Es Teh jadi harga paket."
                                />
                                {form.errors.description ? <p className="text-sm text-red-600">{form.errors.description}</p> : null}
                            </div>

                            <div className="grid gap-2 lg:col-span-2">
                                <Label>Berlaku untuk channel</Label>
                                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                                    {sourceOptions.map((option) => (
                                        <label key={option.value} className="flex items-center gap-2 rounded-lg border border-[#ebd5d9] px-3 py-2 text-sm text-[#1d1d1d]">
                                            <input
                                                type="checkbox"
                                                checked={form.data.channel_scopes.includes(option.value)}
                                                onChange={() => toggleChannelScope(option.value)}
                                                className="size-4 accent-[#b11226]"
                                            />
                                            <span>{option.label}</span>
                                        </label>
                                    ))}
                                </div>
                                <p className="text-xs text-neutral-500">
                                    Centang channel yang boleh menggunakan promo ini.
                                </p>
                                {form.errors.channel_scopes ? <p className="text-sm text-red-600">{form.errors.channel_scopes}</p> : null}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="min_order_amount">Minimal belanja</Label>
                                <Input
                                    id="min_order_amount"
                                    type="text"
                                    inputMode="numeric"
                                    value={form.data.min_order_amount}
                                    onChange={(event) => form.setData('min_order_amount', formatIntegerInput(event.target.value))}
                                    placeholder="30.000"
                                />
                                <p className="text-xs text-neutral-500">
                                    Bisa diisi dengan format seperti `30.000`.
                                </p>
                                {form.errors.min_order_amount ? <p className="text-sm text-red-600">{form.errors.min_order_amount}</p> : null}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="priority">Prioritas promo</Label>
                                <Input
                                    id="priority"
                                    type="number"
                                    min="1"
                                    max="999"
                                    value={form.data.priority}
                                    onChange={(event) => form.setData('priority', event.target.value)}
                                    placeholder="100"
                                />
                                <p className="text-xs text-neutral-500">
                                    Angka lebih kecil akan diprioritaskan saat ada beberapa promo otomatis yang cocok.
                                </p>
                                {form.errors.priority ? <p className="text-sm text-red-600">{form.errors.priority}</p> : null}
                            </div>

                            {form.data.campaign_type === 'voucher' || form.data.campaign_type === 'repeat_visit' ? (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="type">Tipe diskon</Label>
                                        <select
                                            id="type"
                                            value={form.data.type}
                                            onChange={(event) => form.setData('type', event.target.value as 'nominal' | 'percent')}
                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                        >
                                            <option value="percent">Persentase (%)</option>
                                            <option value="nominal">Nominal (Rp)</option>
                                        </select>
                                        {form.errors.type ? <p className="text-sm text-red-600">{form.errors.type}</p> : null}
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="discount_value">Nilai diskon</Label>
                                        <Input
                                            id="discount_value"
                                            type="text"
                                            inputMode={form.data.type === 'percent' ? 'decimal' : 'numeric'}
                                            value={form.data.discount_value}
                                            onChange={(event) => form.setData(
                                                'discount_value',
                                                form.data.type === 'percent'
                                                    ? normalizeDecimalInput(event.target.value)
                                                    : formatIntegerInput(event.target.value),
                                            )}
                                            placeholder={form.data.type === 'percent' ? '10' : '30.000'}
                                        />
                                        {form.data.type === 'nominal' ? (
                                            <p className="text-xs text-neutral-500">
                                                Untuk nominal rupiah, bisa diisi dengan format seperti `30.000`.
                                            </p>
                                        ) : null}
                                        {form.errors.discount_value ? <p className="text-sm text-red-600">{form.errors.discount_value}</p> : null}
                                    </div>

                                    {form.data.type === 'percent' ? (
                                        <div className="grid gap-2">
                                            <Label htmlFor="max_discount_amount">Maksimal diskon</Label>
                                            <Input
                                                id="max_discount_amount"
                                                type="text"
                                                inputMode="numeric"
                                                value={form.data.max_discount_amount}
                                                onChange={(event) => form.setData('max_discount_amount', formatIntegerInput(event.target.value))}
                                                placeholder="50.000"
                                            />
                                            <p className="text-xs text-neutral-500">
                                                Bisa diisi dengan format seperti `50.000`.
                                            </p>
                                            {form.errors.max_discount_amount ? <p className="text-sm text-red-600">{form.errors.max_discount_amount}</p> : null}
                                        </div>
                                    ) : null}
                                </>
                            ) : null}

                            {form.data.campaign_type === 'bundle_price' || form.data.campaign_type === 'buy_x_get_y' ? (
                                <div className="rounded-2xl border border-[#f0dde1] bg-[#fffafb] p-4 lg:col-span-2">
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <h3 className="font-semibold text-[#1d1d1d]">Syarat Menu</h3>
                                            <p className="text-sm text-neutral-600">
                                                Tentukan menu apa saja yang harus ada di order supaya promo aktif.
                                            </p>
                                        </div>

                                        <Button type="button" variant="outline" onClick={addRequiredItem}>
                                            <Plus className="size-4" />
                                            Tambah Menu
                                        </Button>
                                    </div>

                                    <div className="mt-4 space-y-3">
                                        {form.data.required_items.map((requiredItem, index) => (
                                            <div key={`required-item-${index}`} className="grid gap-3 rounded-xl border border-[#ebd5d9] bg-white p-3 md:grid-cols-[1fr_120px_auto]">
                                                <div className="grid gap-2">
                                                    <Label htmlFor={`required_item_menu_${index}`}>Menu</Label>
                                                    <select
                                                        id={`required_item_menu_${index}`}
                                                        value={requiredItem.menu_item_id}
                                                        onChange={(event) => updateRequiredItem(index, 'menu_item_id', event.target.value)}
                                                        className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                                    >
                                                        <option value="">Pilih menu</option>
                                                        {menuItems.map((menuItem) => (
                                                            <option key={menuItem.id} value={menuItem.id}>
                                                                {menuItem.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className="grid gap-2">
                                                    <Label htmlFor={`required_item_quantity_${index}`}>Qty</Label>
                                                    <Input
                                                        id={`required_item_quantity_${index}`}
                                                        type="number"
                                                        min="1"
                                                        max="99"
                                                        value={requiredItem.quantity}
                                                        onChange={(event) => updateRequiredItem(index, 'quantity', event.target.value)}
                                                    />
                                                </div>

                                                <div className="flex items-end">
                                                    <Button type="button" variant="outline" onClick={() => removeRequiredItem(index)}>
                                                        <Trash2 className="size-4" />
                                                        Hapus
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {form.errors.required_items ? <p className="mt-3 text-sm text-red-600">{form.errors.required_items}</p> : null}
                                </div>
                            ) : null}

                            {form.data.campaign_type === 'bundle_price' ? (
                                <div className="grid gap-2 lg:col-span-2">
                                    <Label htmlFor="bundle_price">Harga paket final</Label>
                                    <Input
                                        id="bundle_price"
                                        type="text"
                                        inputMode="numeric"
                                        value={form.data.bundle_price}
                                        onChange={(event) => form.setData('bundle_price', formatIntegerInput(event.target.value))}
                                        placeholder="30.000"
                                    />
                                    <p className="text-xs text-neutral-500">
                                        Bisa diisi dengan format seperti `30.000`. Sistem akan menghitung selisih diskon dari harga normal item terhadap harga paket ini.
                                    </p>
                                    {form.errors.bundle_price ? <p className="text-sm text-red-600">{form.errors.bundle_price}</p> : null}
                                </div>
                            ) : null}

                            {form.data.campaign_type === 'buy_x_get_y' ? (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="reward_menu_item_id">Menu bonus</Label>
                                        <select
                                            id="reward_menu_item_id"
                                            value={form.data.reward_menu_item_id}
                                            onChange={(event) => form.setData('reward_menu_item_id', event.target.value)}
                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                        >
                                            <option value="">Pilih menu bonus</option>
                                            {menuItems.map((menuItem) => (
                                                <option key={menuItem.id} value={menuItem.id}>
                                                    {menuItem.name}
                                                </option>
                                            ))}
                                        </select>
                                        {form.errors.reward_menu_item_id ? <p className="text-sm text-red-600">{form.errors.reward_menu_item_id}</p> : null}
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="reward_quantity">Jumlah bonus</Label>
                                        <Input
                                            id="reward_quantity"
                                            type="number"
                                            min="1"
                                            max="99"
                                            value={form.data.reward_quantity}
                                            onChange={(event) => form.setData('reward_quantity', event.target.value)}
                                        />
                                        {form.errors.reward_quantity ? <p className="text-sm text-red-600">{form.errors.reward_quantity}</p> : null}
                                    </div>

                                    <div className="grid gap-2 lg:col-span-2">
                                        <Label htmlFor="reward_discount_percent">Persentase diskon bonus</Label>
                                        <Input
                                            id="reward_discount_percent"
                                            type="number"
                                            min="1"
                                            max="100"
                                            step="0.01"
                                            value={form.data.reward_discount_percent}
                                            onChange={(event) => form.setData('reward_discount_percent', event.target.value)}
                                            placeholder="100"
                                        />
                                        <p className="text-xs text-neutral-500">
                                            Isi `100` untuk bonus gratis penuh, atau `50` jika item bonus hanya diskon setengah harga.
                                        </p>
                                        {form.errors.reward_discount_percent ? <p className="text-sm text-red-600">{form.errors.reward_discount_percent}</p> : null}
                                    </div>
                                </>
                            ) : null}

                            {form.data.campaign_type === 'repeat_visit' ? (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="required_completed_orders">Minimal transaksi lunas sebelumnya</Label>
                                        <Input
                                            id="required_completed_orders"
                                            type="number"
                                            min="1"
                                            max="999"
                                            value={form.data.required_completed_orders}
                                            onChange={(event) => form.setData('required_completed_orders', event.target.value)}
                                        />
                                        <p className="text-xs text-neutral-500">
                                            Contoh `2` berarti promo aktif pada order berikutnya setelah customer punya 2 transaksi lunas.
                                        </p>
                                        {form.errors.required_completed_orders ? <p className="text-sm text-red-600">{form.errors.required_completed_orders}</p> : null}
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="lookback_days">Hitung riwayat dalam berapa hari</Label>
                                        <Input
                                            id="lookback_days"
                                            type="number"
                                            min="1"
                                            max="3650"
                                            value={form.data.lookback_days}
                                            onChange={(event) => form.setData('lookback_days', event.target.value)}
                                            placeholder="30"
                                        />
                                        <p className="text-xs text-neutral-500">
                                            Kosongkan jika ingin menghitung seluruh riwayat pembelian customer.
                                        </p>
                                        {form.errors.lookback_days ? <p className="text-sm text-red-600">{form.errors.lookback_days}</p> : null}
                                    </div>
                                </>
                            ) : null}

                            <div className="grid gap-2">
                                <Label htmlFor="usage_limit">Batas total penggunaan</Label>
                                <Input
                                    id="usage_limit"
                                    type="number"
                                    min="1"
                                    value={form.data.usage_limit}
                                    onChange={(event) => form.setData('usage_limit', event.target.value)}
                                    placeholder="Kosongkan untuk unlimited"
                                />
                                {form.errors.usage_limit ? <p className="text-sm text-red-600">{form.errors.usage_limit}</p> : null}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="per_customer_limit">Batas per customer</Label>
                                <Input
                                    id="per_customer_limit"
                                    type="number"
                                    min="1"
                                    value={form.data.per_customer_limit}
                                    onChange={(event) => form.setData('per_customer_limit', event.target.value)}
                                    placeholder="1"
                                />
                                <p className="text-xs text-neutral-500">
                                    Promo repeat order dan voucher akan dicek berdasarkan nomor HP customer.
                                </p>
                                {form.errors.per_customer_limit ? <p className="text-sm text-red-600">{form.errors.per_customer_limit}</p> : null}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="valid_from">Berlaku dari</Label>
                                <Input
                                    id="valid_from"
                                    type="date"
                                    value={form.data.valid_from}
                                    onChange={(event) => form.setData('valid_from', event.target.value)}
                                />
                                {form.errors.valid_from ? <p className="text-sm text-red-600">{form.errors.valid_from}</p> : null}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="valid_until">Berlaku sampai</Label>
                                <Input
                                    id="valid_until"
                                    type="date"
                                    value={form.data.valid_until}
                                    onChange={(event) => form.setData('valid_until', event.target.value)}
                                />
                                {form.errors.valid_until ? <p className="text-sm text-red-600">{form.errors.valid_until}</p> : null}
                            </div>

                            <label className="flex items-center gap-3 rounded-xl border border-[#ebd5d9] bg-[#fffafb] px-4 py-3 lg:col-span-2">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_active}
                                    onChange={(event) => form.setData('is_active', event.target.checked)}
                                    className="size-4 accent-[#b11226]"
                                />
                                <div>
                                    <p className="text-sm font-medium text-[#1d1d1d]">Promo aktif</p>
                                    <p className="text-xs text-neutral-600">
                                        Nonaktifkan jika promo ingin disimpan dulu tanpa langsung dipakai sistem.
                                    </p>
                                </div>
                            </label>
                        </div>

                        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                            <Button type="button" variant="outline" onClick={resetForm}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-[#b11226] text-white hover:bg-[#920f1f]" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : editingPromoId !== null ? 'Perbarui Promo' : 'Simpan Promo'}
                            </Button>
                        </div>
                    </form>
                ) : null}

                <section className="space-y-3">
                    {promos.length === 0 ? (
                        <div className="rounded-2xl border-2 border-dashed border-neutral-300 py-8 text-center text-neutral-500">
                            Belum ada promo untuk cabang ini.
                        </div>
                    ) : (
                        promos.map((promo) => (
                            <article key={promo.id} className="rounded-2xl border border-[#ebd5d9] bg-white p-4 md:p-5">
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-semibold text-[#1d1d1d]">{promo.name}</p>
                                            <span className="rounded-full bg-[#fdeef1] px-2 py-0.5 text-[11px] font-medium text-[#b11226]">
                                                {promo.campaign_label}
                                            </span>
                                            {promo.is_active ? (
                                                <span className="rounded-full bg-[#e9f9ef] px-2 py-0.5 text-[11px] font-medium text-[#0d8f4a]">
                                                    Aktif
                                                </span>
                                            ) : (
                                                <span className="rounded-full bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                                                    Nonaktif
                                                </span>
                                            )}
                                        </div>

                                        {promo.description ? (
                                            <p className="mt-2 text-sm text-neutral-600">{promo.description}</p>
                                        ) : null}

                                        <div className="mt-3 rounded-xl border border-[#f0dde1] bg-[#fffafb] px-3 py-3">
                                            <div className="flex items-center gap-2">
                                                <TicketPercent className="size-4 text-[#b11226]" />
                                                <p className="text-sm font-semibold text-[#1d1d1d]">Aturan promo</p>
                                            </div>
                                            <p className="mt-2 text-sm text-neutral-700">
                                                {promo.campaign_type === 'voucher'
                                                    ? `Kode ${promo.code} dengan diskon ${promo.type === 'nominal' ? currencyFormatter.format(promo.discount_value) : `${promo.discount_value}%`}`
                                                    : promo.campaign_type === 'bundle_price'
                                                        ? `Paket hemat dengan harga final ${currencyFormatter.format(promo.bundle_price)}`
                                                        : promo.campaign_type === 'buy_x_get_y'
                                                            ? `Bonus item otomatis untuk kombinasi menu tertentu`
                                                            : `Promo repeat order berdasarkan riwayat transaksi customer`}
                                            </p>
                                            <div className="mt-2 flex flex-wrap gap-2">
                                                {promo.channel_scopes.map((scope) => (
                                                    <span key={`${promo.id}-${scope}`} className="rounded-full bg-white px-2 py-1 text-[11px] text-neutral-600 ring-1 ring-[#ebd5d9]">
                                                        {sourceOptions.find((option) => option.value === scope)?.label ?? scope}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="mt-3 grid gap-2 text-sm text-neutral-600 md:grid-cols-2 xl:grid-cols-4">
                                            <p>Min. order: {currencyFormatter.format(promo.min_order_amount)}</p>
                                            <p>Dipakai: {promo.usage_count}{promo.usage_limit ? ` / ${promo.usage_limit}` : ''}</p>
                                            <p>Prioritas: {promo.priority}</p>
                                            <p>
                                                Berlaku: {promo.valid_from ? new Date(promo.valid_from).toLocaleDateString('id-ID') : '-'} - {promo.valid_until ? new Date(promo.valid_until).toLocaleDateString('id-ID') : '-'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => startEdit(promo)}>
                                            Edit
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => {
                                                if (window.confirm('Yakin hapus promo ini?')) {
                                                    form.delete(destroy(promo.id).url, { preserveScroll: true });
                                                }
                                            }}
                                        >
                                            Hapus
                                        </Button>
                                    </div>
                                </div>
                            </article>
                        ))
                    )}
                </section>
            </div>
        </>
    );
}

PromosIndex.layout = () => ({
    breadcrumbs: [
        {
            title: 'Promo',
            href: promosIndex(),
        },
    ],
});
