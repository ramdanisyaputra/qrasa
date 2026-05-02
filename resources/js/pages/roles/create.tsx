import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Plus, Shield } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { index as rolesIndex, store as storeRole } from '@/routes/roles';

type Permission = {
    id: number;
    name: string;
};

type Props = {
    available_permissions: Permission[];
};

export default function RoleCreate({ available_permissions }: Props) {
    const [roleName, setRoleName] = useState('');
    const [selectedPermissions, setSelectedPermissions] = useState<number[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(false);

    const handlePermissionChange = (permissionId: number) => {
        setSelectedPermissions((prev) =>
            prev.includes(permissionId) ? prev.filter((id) => id !== permissionId) : [...prev, permissionId]
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setIsLoading(true);

        if (!roleName.trim()) {
            setErrors({ name: 'Role name is required' });
            setIsLoading(false);

            return;
        }

        const formData = new FormData();
        formData.append('name', roleName);
        selectedPermissions.forEach((id) => {
            formData.append('permissions[]', id.toString());
        });

        try {
            const response = await fetch(storeRole.url(), {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: formData,
            });

            if (response.ok) {
                window.location.href = rolesIndex.url();
            } else {
                const data = await response.json();
                setErrors(data.errors || { general: 'Failed to create role' });
            }
        } catch (error) {
            console.error('Error creating role:', error);
            setErrors({ general: 'An error occurred while creating the role' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <Head title="Create Role" />
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <Link href={rolesIndex.url()} className="hover:opacity-70">
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <div className="flex items-center gap-2">
                        <Shield className="h-5 w-5 text-gray-500" />
                        <Heading title="Create New Role" />
                    </div>
                </div>

                <Card className="mx-auto max-w-2xl">
                    <CardHeader>
                        <CardTitle>New Role Details</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div>
                                <Label htmlFor="name" className="text-base font-semibold">
                                    Role Name
                                </Label>
                                <Input
                                    id="name"
                                    value={roleName}
                                    onChange={(e) => setRoleName(e.target.value)}
                                    placeholder="e.g., Manager, Chef, Waiter, Cashier"
                                    className="mt-2"
                                />
                                <InputError message={errors.name || errors.general} />
                            </div>

                            <div>
                                <Label className="text-base font-semibold">Permissions</Label>
                                <p className="mt-1 text-sm text-gray-600">Select which permissions this role should have</p>
                                <div className="mt-3 max-h-96 space-y-3 overflow-y-auto rounded-md border border-gray-200 bg-gray-50 p-4">
                                    {available_permissions && available_permissions.length > 0 ? (
                                        available_permissions.map((permission) => (
                                            <div key={permission.id} className="flex items-center space-x-3">
                                                <Checkbox
                                                    id={`permission-${permission.id}`}
                                                    checked={selectedPermissions.includes(permission.id)}
                                                    onCheckedChange={() => handlePermissionChange(permission.id)}
                                                />
                                                <label
                                                    htmlFor={`permission-${permission.id}`}
                                                    className="flex-1 cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900"
                                                >
                                                    {permission.name}
                                                </label>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-sm text-gray-500">No permissions available</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 border-t pt-6">
                                <Link href={rolesIndex.url()}>
                                    <Button type="button" variant="outline">
                                        Cancel
                                    </Button>
                                </Link>
                                <Button type="submit" disabled={isLoading} className="gap-2">
                                    <Plus className="h-4 w-4" />
                                    {isLoading ? 'Creating...' : 'Create Role'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
