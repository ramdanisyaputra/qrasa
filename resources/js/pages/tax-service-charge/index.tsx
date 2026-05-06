import { Head, useForm } from '@inertiajs/react';
import { Calculator, Landmark, Percent, ReceiptText } from 'lucide-react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCurrencyFormatter } from '@/lib/currency';
import { index as taxServiceChargeIndex, update as updateTaxSettings } from '@/routes/tax-service-charge';

type BranchSummary = {
    id: number;
    name: string;
    slug: string;
};

type Configuration = {
    tax_type: 'percent' | 'nominal';
    tax_rate: number;
    service_charge_type: 'percent' | 'nominal';
    service_charge_rate: number;
    is_tax_active: boolean;
    is_service_charge_active: boolean;
};

type Preview = {
    subtotal: number;
    tax_amount: number;
    service_amount: number;
    total_amount: number;
};

type Props = {
    branch: BranchSummary;
    configuration: Configuration;
    preview: Preview;
};

const percentagePresets = [10, 11, 12];

export default function TaxServiceChargePage({
    branch,
    configuration,
    preview,
}: Props) {
    const currencyFormatter = useCurrencyFormatter();
    const currencyCode = currencyFormatter.resolvedOptions().currency;
    const form = useForm({
        tax_type: configuration.tax_type,
        tax_rate: configuration.tax_rate,
        service_charge_type: configuration.service_charge_type,
        service_charge_rate: configuration.service_charge_rate,
        is_tax_active: configuration.is_tax_active,
        is_service_charge_active: configuration.is_service_charge_active,
    });

    const previewSubtotal = Number(preview.subtotal || 100000);
    const taxRate = Number(form.data.tax_rate || 0);
    const serviceRate = Number(form.data.service_charge_rate || 0);
    const taxAmount = !form.data.is_tax_active
        ? 0
        : form.data.tax_type === 'percent'
          ? (previewSubtotal * taxRate) / 100
          : taxRate;
    const serviceAmount = !form.data.is_service_charge_active
        ? 0
        : form.data.service_charge_type === 'percent'
          ? (previewSubtotal * serviceRate) / 100
          : serviceRate;
    const estimatedTotal = previewSubtotal + taxAmount + serviceAmount;

    const handleSave = () => {
        form.patch(updateTaxSettings.url(branch.slug), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Tax & Service Charge" />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <Heading
                        variant="small"
                        title="Tax & Service Charge"
                        description="Manage branch tax and service rates so new orders use the latest settings immediately."
                    />
                    <div className="mt-3">
                        <span className="rounded-full border border-[#f1c8cf] bg-white px-3 py-1 text-xs font-medium text-[#8f1020]">
                            {branch.name}
                        </span>
                    </div>

                    <div className="mt-5 grid gap-3">
                        <div className="flex items-end">
                            <div className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3 text-sm text-neutral-600">
                                Rate changes only apply to new orders after they are saved.
                            </div>
                        </div>
                    </div>
                </section>

                <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
                    <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                        <div className="flex items-center gap-2">
                            <Landmark className="size-4 text-[#b11226]" />
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Branch Rate Settings</h2>
                        </div>
                        <p className="mt-1 text-sm text-neutral-500">
                            Update government tax, restaurant service charges, or fixed amount schemes for this branch.
                        </p>

                        <div className="mt-5 grid gap-5 lg:grid-cols-2">
                            <div className="space-y-4 rounded-2xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                <div className="flex items-center gap-2">
                                    <Percent className="size-4 text-[#b11226]" />
                                    <h3 className="font-semibold text-[#1d1d1d]">Tax</h3>
                                </div>

                                <label className="flex items-center gap-3 rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                                    <input
                                        type="checkbox"
                                        checked={form.data.is_tax_active}
                                        onChange={(event) => form.setData('is_tax_active', event.target.checked)}
                                        className="size-4 accent-[#b11226]"
                                    />
                                    <span className="text-sm font-medium text-[#1d1d1d]">Enable tax</span>
                                </label>

                                <div className="grid gap-2">
                                    <Label htmlFor="tax_type">Tax type</Label>
                                    <select
                                        id="tax_type"
                                        value={form.data.tax_type}
                                        onChange={(event) => form.setData('tax_type', event.target.value as Configuration['tax_type'])}
                                        className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        <option value="percent">Percentage</option>
                                        <option value="nominal">Amount</option>
                                    </select>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="tax_rate">
                                        Tax value {form.data.tax_type === 'percent' ? '(%)' : `(${currencyCode})`}
                                    </Label>
                                    <Input
                                        id="tax_rate"
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={form.data.tax_rate}
                                        onChange={(event) => form.setData('tax_rate', Number(event.target.value))}
                                    />
                                    <InputError message={form.errors.tax_rate} />
                                </div>

                                {form.data.tax_type === 'percent' ? (
                                    <div className="flex flex-wrap gap-2">
                                        {percentagePresets.map((preset) => (
                                            <Button
                                                key={`tax-preset-${preset}`}
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => form.setData('tax_rate', preset)}
                                            >
                                                {preset}%
                                            </Button>
                                        ))}
                                    </div>
                                ) : null}
                            </div>

                            <div className="space-y-4 rounded-2xl border border-[#efd3d8] bg-[#fffafb] p-4">
                                <div className="flex items-center gap-2">
                                    <ReceiptText className="size-4 text-[#0d8f4a]" />
                                    <h3 className="font-semibold text-[#1d1d1d]">Service charge</h3>
                                </div>

                                <label className="flex items-center gap-3 rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
                                    <input
                                        type="checkbox"
                                        checked={form.data.is_service_charge_active}
                                        onChange={(event) => form.setData('is_service_charge_active', event.target.checked)}
                                        className="size-4 accent-[#b11226]"
                                    />
                                    <span className="text-sm font-medium text-[#1d1d1d]">Enable service charge</span>
                                </label>

                                <div className="grid gap-2">
                                    <Label htmlFor="service_charge_type">Service charge type</Label>
                                    <select
                                        id="service_charge_type"
                                        value={form.data.service_charge_type}
                                        onChange={(event) =>
                                            form.setData('service_charge_type', event.target.value as Configuration['service_charge_type'])
                                        }
                                        className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                    >
                                        <option value="percent">Percentage</option>
                                        <option value="nominal">Amount</option>
                                    </select>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="service_charge_rate">
                                        Service charge value {form.data.service_charge_type === 'percent' ? '(%)' : `(${currencyCode})`}
                                    </Label>
                                    <Input
                                        id="service_charge_rate"
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={form.data.service_charge_rate}
                                        onChange={(event) => form.setData('service_charge_rate', Number(event.target.value))}
                                    />
                                    <InputError message={form.errors.service_charge_rate} />
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                            <Button
                                type="button"
                                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                                onClick={handleSave}
                                disabled={form.processing}
                            >
                                {form.processing ? 'Saving...' : 'Save Settings'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => form.reset()}
                                disabled={form.processing}
                            >
                                Reset Form
                            </Button>
                        </div>
                    </article>

                    <div className="space-y-6">
                        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                            <div className="flex items-center gap-2">
                                <Calculator className="size-4 text-[#2754c5]" />
                                <h2 className="text-lg font-semibold text-[#1d1d1d]">Calculation Preview</h2>
                            </div>
                            <p className="mt-1 text-sm text-neutral-500">
                                Automatic simulation using an example subtotal of {currencyFormatter.format(previewSubtotal)}.
                            </p>

                            <div className="mt-4 space-y-3">
                                <div className="flex items-center justify-between rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                    <span className="text-sm text-neutral-600">Subtotal example</span>
                                    <span className="text-sm font-semibold text-[#1d1d1d]">{currencyFormatter.format(previewSubtotal)}</span>
                                </div>
                                <div className="flex items-center justify-between rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                    <span className="text-sm text-neutral-600">Tax</span>
                                    <span className="text-sm font-semibold text-[#1d1d1d]">{currencyFormatter.format(taxAmount)}</span>
                                </div>
                                <div className="flex items-center justify-between rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                    <span className="text-sm text-neutral-600">Service charge</span>
                                    <span className="text-sm font-semibold text-[#1d1d1d]">{currencyFormatter.format(serviceAmount)}</span>
                                </div>
                                <div className="flex items-center justify-between rounded-xl border border-[#efd3d8] bg-[#fff3f5] px-4 py-3">
                                    <span className="text-sm font-semibold text-[#7d1120]">Total to customer</span>
                                    <span className="text-base font-semibold text-[#7d1120]">{currencyFormatter.format(estimatedTotal)}</span>
                                </div>
                            </div>
                        </article>

                        <article className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Important Notes</h2>
                            <div className="mt-4 space-y-3 text-sm text-neutral-600">
                                <p className="rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                    Rate changes do not update historical orders. Existing orders keep the tax and service values from when the transaction was created.
                                </p>
                                <p className="rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                    When tax rates change, update the percentage here and every new order will use the new rate.
                                </p>
                                <p className="rounded-xl border border-[#efd3d8] bg-[#fffafb] px-4 py-3">
                                    Fixed amounts now support large rupiah values for realistic restaurant minimums and service fees.
                                </p>
                            </div>
                        </article>
                    </div>
                </section>
            </div>
        </>
    );
}

TaxServiceChargePage.layout = (page: Props) => ({
    breadcrumbs: [
        {
            title: 'Tax & Service Charge',
            href: taxServiceChargeIndex({
                query: {
                    branch: page.branch.slug,
                },
            }),
        },
    ],
});
