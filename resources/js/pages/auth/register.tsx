import { Form, Head } from '@inertiajs/react';
import CurrencyCombobox from '@/components/currency-combobox';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { store } from '@/routes/register';
import type { CurrencyOption } from '@/types';

type Props = {
    currencyOptions: CurrencyOption[];
    defaultCurrencyCode: string;
};

export default function Register({
    currencyOptions,
    defaultCurrencyCode,
}: Props) {
    return (
        <>
            <Head title="Register" />
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="flex flex-col gap-6 text-[#1f1f1f]"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-6">
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="name"
                                    className="text-[#4a4a4a]"
                                >
                                    Name
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="name"
                                    name="name"
                                    placeholder="Full name"
                                    className="auth-autofill border-[#ebd5d9] bg-white text-[#1f2937] placeholder:text-[#9ca3af] focus-visible:border-[#b11226] focus-visible:ring-[#b11226]/20"
                                />
                                <InputError
                                    message={errors.name}
                                    className="mt-2"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="email"
                                    className="text-[#4a4a4a]"
                                >
                                    Email address
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    required
                                    tabIndex={2}
                                    autoComplete="email"
                                    name="email"
                                    placeholder="email@example.com"
                                    className="auth-autofill border-[#ebd5d9] bg-white text-[#1f2937] placeholder:text-[#9ca3af] focus-visible:border-[#b11226] focus-visible:ring-[#b11226]/20"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <CurrencyCombobox
                                    id="currency_code"
                                    label="Business currency"
                                    labelClassName="text-[#4a4a4a]"
                                    tabIndex={3}
                                    defaultValue={defaultCurrencyCode}
                                    currencyOptions={currencyOptions}
                                    description="Used for menu prices, orders, payments, receipts, reports, and supply costs."
                                    error={errors.currency_code}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="password"
                                    className="text-[#4a4a4a]"
                                >
                                    Password
                                </Label>
                                <PasswordInput
                                    id="password"
                                    required
                                    tabIndex={4}
                                    autoComplete="new-password"
                                    name="password"
                                    placeholder="Password"
                                    className="auth-autofill border-[#ebd5d9] bg-white text-[#1f2937] placeholder:text-[#9ca3af] focus-visible:border-[#b11226] focus-visible:ring-[#b11226]/20"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="password_confirmation"
                                    className="text-[#4a4a4a]"
                                >
                                    Confirm Password
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    required
                                    tabIndex={5}
                                    autoComplete="new-password"
                                    name="password_confirmation"
                                    placeholder="Repeat password"
                                    className="auth-autofill border-[#ebd5d9] bg-white text-[#1f2937] placeholder:text-[#9ca3af] focus-visible:border-[#b11226] focus-visible:ring-[#b11226]/20"
                                />
                                <InputError
                                    message={errors.password_confirmation}
                                />
                            </div>

                            <Button
                                type="submit"
                                className="mt-2 w-full bg-[#b11226] text-white hover:bg-[#920f1f]"
                                tabIndex={6}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                Create account
                            </Button>
                        </div>

                        <div className="text-center text-sm text-[#6b7280]">
                            Already have an account?{' '}
                            <TextLink
                                href={login()}
                                tabIndex={7}
                                className="text-[#8f1e31] decoration-[#d9a9b1]"
                            >
                                Log in
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Start your QRasa trial',
    description:
        'Register your restaurant and activate QR menu plus cashier flows in minutes.',
};
