import {
    Combobox,
    ComboboxButton,
    ComboboxInput,
    ComboboxOption,
    ComboboxOptions,
} from '@headlessui/react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import type { CurrencyOption } from '@/types';

type CurrencyComboboxProps = {
    id: string;
    name?: string;
    label?: string;
    description?: string;
    defaultValue: string;
    currencyOptions: CurrencyOption[];
    error?: string;
    required?: boolean;
    tabIndex?: number;
    labelClassName?: string;
};

const resolveCurrency = (
    currencyOptions: CurrencyOption[],
    currencyCode?: string | null,
): CurrencyOption | null => {
    const normalizedCode = currencyCode?.trim().toUpperCase();

    return (
        currencyOptions.find((currency) => currency.code === normalizedCode) ??
        currencyOptions[0] ??
        null
    );
};

export default function CurrencyCombobox({
    id,
    name = 'currency_code',
    label = 'Currency',
    description,
    defaultValue,
    currencyOptions,
    error,
    required = true,
    tabIndex,
    labelClassName,
}: CurrencyComboboxProps) {
    const [selectedCurrency, setSelectedCurrency] =
        useState<CurrencyOption | null>(() =>
            resolveCurrency(currencyOptions, defaultValue),
        );
    const [query, setQuery] = useState('');

    const filteredCurrencies = useMemo(() => {
        const selectedLabel = selectedCurrency?.label ?? '';
        const normalizedQuery = query.trim();
        const normalizedSelectedLabel = selectedLabel.toLowerCase();
        const rawKeyword = normalizedQuery.toLowerCase();
        const keyword =
            normalizedSelectedLabel !== '' &&
            rawKeyword.startsWith(normalizedSelectedLabel)
                ? normalizedQuery
                      .slice(selectedLabel.length)
                      .trim()
                      .toLowerCase()
                : rawKeyword;

        if (keyword === '') {
            return currencyOptions;
        }

        return currencyOptions.filter((currency) =>
            [currency.code, currency.name, currency.label]
                .join(' ')
                .toLowerCase()
                .includes(keyword),
        );
    }, [currencyOptions, query, selectedCurrency]);

    return (
        <div className="grid gap-2">
            <Label htmlFor={id} className={labelClassName}>
                {label}
            </Label>
            <input
                type="hidden"
                name={name}
                value={selectedCurrency?.code ?? ''}
                required={required}
                readOnly
            />
            <Combobox
                value={selectedCurrency}
                by="code"
                immediate
                onChange={(currency: CurrencyOption | null) => {
                    setSelectedCurrency(currency);
                    setQuery('');
                }}
                onClose={() => setQuery('')}
            >
                <div className="relative">
                    <div className="relative flex items-center rounded-md border border-[#ebd5d9] bg-white transition focus-within:border-[#b11226] focus-within:ring-3 focus-within:ring-[#b11226]/20">
                        <Search className="pointer-events-none absolute left-3 size-4 text-neutral-400" />
                        <ComboboxInput
                            id={id}
                            displayValue={(currency: CurrencyOption | null) =>
                                currency?.label ?? ''
                            }
                            onChange={(event) => setQuery(event.target.value)}
                            onFocus={(event) => event.currentTarget.select()}
                            onClick={(event) => event.currentTarget.select()}
                            onMouseUp={(event) => event.preventDefault()}
                            placeholder="Search currency code or country"
                            tabIndex={tabIndex}
                            required={required}
                            className="h-10 w-full rounded-md bg-transparent py-2 pr-12 pl-9 text-sm text-[#1f2937] outline-none placeholder:text-neutral-400"
                        />
                        <ComboboxButton
                            type="button"
                            className="absolute right-2 rounded-md p-1 text-neutral-500 transition hover:bg-[#fff3f5] hover:text-[#8f1020]"
                        >
                            <ChevronDown className="size-4" />
                        </ComboboxButton>
                    </div>

                    <ComboboxOptions className="absolute z-50 mt-2 max-h-72 w-full overflow-y-auto rounded-xl border border-[#efd3d8] bg-white p-1 shadow-xl shadow-[#8f1020]/10 empty:hidden">
                        {filteredCurrencies.length > 0 ? (
                            filteredCurrencies.map((currency) => (
                                <ComboboxOption
                                    key={currency.code}
                                    value={currency}
                                    className={({ focus }) =>
                                        `cursor-pointer rounded-lg px-3 py-2 text-sm transition outline-none ${
                                            focus ? 'bg-[#fff3f5]' : 'bg-white'
                                        }`
                                    }
                                >
                                    {({ selected }) => (
                                        <div className="flex items-center gap-3">
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-semibold text-[#1d1d1d]">
                                                    {currency.code}
                                                    <span className="font-medium text-neutral-500">
                                                        {' '}
                                                        - {currency.name}
                                                    </span>
                                                </p>
                                            </div>
                                            {selected ? (
                                                <Check className="size-4 shrink-0 text-[#b11226]" />
                                            ) : null}
                                        </div>
                                    )}
                                </ComboboxOption>
                            ))
                        ) : (
                            <div className="px-3 py-4 text-sm text-neutral-500">
                                No currencies found.
                            </div>
                        )}
                    </ComboboxOptions>
                </div>
            </Combobox>
            {description ? (
                <p className="text-xs text-neutral-500">{description}</p>
            ) : null}
            <InputError message={error} />
        </div>
    );
}
