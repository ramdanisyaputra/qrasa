import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import Heading from '@/components/heading';
import { router } from '@inertiajs/react';

type Configuration = {
    id: number;
    branch_id: number;
    branch_name: string;
    tax_type: 'percent' | 'nominal';
    tax_rate: number;
    service_charge_type: 'percent' | 'nominal';
    service_charge_rate: number;
    is_tax_active: boolean;
    is_service_charge_active: boolean;
};

export default function TaxServiceChargePage({
    configurations,
}: {
    configurations: Configuration[];
}) {
    const [editingId, setEditingId] = useState<number | null>(null);
    const [formData, setFormData] = useState<Record<number, Partial<Configuration>>>({});

    const handleEdit = (config: Configuration) => {
        setEditingId(config.id);
        setFormData({
            ...formData,
            [config.id]: { ...config },
        });
    };

    const handleCancel = () => {
        setEditingId(null);
    };

    const handleChange = (id: number, field: keyof Configuration, value: any) => {
        setFormData({
            ...formData,
            [id]: {
                ...formData[id],
                [field]: value,
            },
        });
    };

    const handleSave = (config: Configuration) => {
        const data = formData[config.id];
        if (!data) return;

        router.patch(`/settings/${data.id}/tax-service-charge`, {
            id: config.id,
            tax_type: data.tax_type,
            tax_rate: parseFloat(String(data.tax_rate)),
            service_charge_type: data.service_charge_type,
            service_charge_rate: parseFloat(String(data.service_charge_rate)),
            is_tax_active: data.is_tax_active,
            is_service_charge_active: data.is_service_charge_active,
        } as any);

        setEditingId(null);
    };

    return (
        <>
            <Head title="Tax & Service Charge Settings" />

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Tax & Service Charge Settings"
                    description="Configure tax and service charge rates for each branch"
                />

                <div className="space-y-4">
                    {configurations.map((config) => {
                        const isEditing = editingId === config.id;
                        const data = formData[config.id] || config;

                        return (
                            <div
                                key={config.id}
                                className="border rounded-lg p-6 space-y-4 bg-white"
                            >
                                <div className="flex items-center justify-between">
                                    <h3 className="font-semibold text-lg">
                                        {config.branch_name}
                                    </h3>
                                    {isEditing ? (
                                        <div className="flex gap-2">
                                            <Button
                                                onClick={() => handleCancel()}
                                                variant="outline"
                                            >
                                                Cancel
                                            </Button>
                                            <Button
                                                onClick={() => handleSave(config)}
                                            >
                                                Save
                                            </Button>
                                        </div>
                                    ) : (
                                        <Button
                                            onClick={() => handleEdit(config)}
                                            variant="outline"
                                        >
                                            Edit
                                        </Button>
                                    )}
                                </div>

                                {isEditing ? (
                                    <div className="grid grid-cols-2 gap-4">
                                        {/* Tax Settings */}
                                        <div className="space-y-3 p-3 bg-gray-50 rounded">
                                            <h4 className="font-medium text-sm">
                                                Tax Settings
                                            </h4>

                                            <div className="space-y-1">
                                                <Label className="text-xs">
                                                    Type
                                                </Label>
                                                <Select
                                                    value={String(data.tax_type ?? 'percent')}
                                                    onValueChange={(value) =>
                                                        handleChange(
                                                            config.id,
                                                            'tax_type',
                                                            value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger className="h-8 text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="percent">
                                                            Percentage
                                                        </SelectItem>
                                                        <SelectItem value="nominal">
                                                            Nominal (IDR)
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-1">
                                                <Label className="text-xs">
                                                    Rate{' '}
                                                    {data.tax_type === 'percent'
                                                        ? '(%)'
                                                        : '(IDR)'}
                                                </Label>
                                                <Input
                                                    type="number"
                                                    step="0.01"
                                                    value={data.tax_rate || 0}
                                                    onChange={(e) =>
                                                        handleChange(
                                                            config.id,
                                                            'tax_rate',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-8 text-xs"
                                                />
                                            </div>

                                            <label className="flex items-center gap-2 text-xs">
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        data.is_tax_active ||
                                                        false
                                                    }
                                                    onChange={(e) =>
                                                        handleChange(
                                                            config.id,
                                                            'is_tax_active',
                                                            e.target.checked,
                                                        )
                                                    }
                                                />
                                                Active
                                            </label>
                                        </div>

                                        {/* Service Charge Settings */}
                                        <div className="space-y-3 p-3 bg-gray-50 rounded">
                                            <h4 className="font-medium text-sm">
                                                Service Charge Settings
                                            </h4>

                                            <div className="space-y-1">
                                                <Label className="text-xs">
                                                    Type
                                                </Label>
                                                <Select
                                                    value={String(data.service_charge_type ?? 'percent')}
                                                    onValueChange={(value) =>
                                                        handleChange(
                                                            config.id,
                                                            'service_charge_type',
                                                            value,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger className="h-8 text-xs">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="percent">
                                                            Percentage
                                                        </SelectItem>
                                                        <SelectItem value="nominal">
                                                            Nominal (IDR)
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="space-y-1">
                                                <Label className="text-xs">
                                                    Rate{' '}
                                                    {data.service_charge_type ===
                                                    'percent'
                                                        ? '(%)'
                                                        : '(IDR)'}
                                                </Label>
                                                <Input
                                                    type="number"
                                                    step="0.01"
                                                    value={
                                                        data.service_charge_rate ||
                                                        0
                                                    }
                                                    onChange={(e) =>
                                                        handleChange(
                                                            config.id,
                                                            'service_charge_rate',
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-8 text-xs"
                                                />
                                            </div>

                                            <label className="flex items-center gap-2 text-xs">
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        data.is_service_charge_active ||
                                                        false
                                                    }
                                                    onChange={(e) =>
                                                        handleChange(
                                                            config.id,
                                                            'is_service_charge_active',
                                                            e.target.checked,
                                                        )
                                                    }
                                                />
                                                Active
                                            </label>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-sm text-gray-600">
                                                Tax
                                            </p>
                                            <p className="font-medium">
                                                {config.is_tax_active ? (
                                                    <>
                                                        {config.tax_type ===
                                                        'percent'
                                                            ? `${config.tax_rate}%`
                                                            : `Rp${config.tax_rate.toLocaleString('id-ID')}`}
                                                    </>
                                                ) : (
                                                    <span className="text-gray-400">
                                                        Inactive
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-600">
                                                Service Charge
                                            </p>
                                            <p className="font-medium">
                                                {config.is_service_charge_active ? (
                                                    <>
                                                        {config.service_charge_type ===
                                                        'percent'
                                                            ? `${config.service_charge_rate}%`
                                                            : `Rp${config.service_charge_rate.toLocaleString('id-ID')}`}
                                                    </>
                                                ) : (
                                                    <span className="text-gray-400">
                                                        Inactive
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </>
    );
}
