import { Form, Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, Shield, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { update as updateRole, destroy as destroyRole } from '@/routes/roles';

type Role = {
    id: number;
    name: string;
    permissions: string[];
    permissions_count: number;
};

type Permission = {
    id: number;
    name: string;
};

export default function RoleShow() {
    const { role, available_permissions } = usePage().props as {
        role: Role;
        available_permissions: Permission[];
    };

    const { data, setData, patch, errors: formErrors } = useForm({
        name: role.name,
        permissions: role.permissions.map((p) => available_permissions.find((ap) => ap.name === p)?.id || 0).filter(Boolean),
    });

    const [isEditing, setIsEditing] = useState(false);

    const handlePermissionChange = (permissionId: number) => {
        setData('permissions', (prev) =>
            prev.includes(permissionId) ? prev.filter((id) => id !== permissionId) : [...prev, permissionId]
        );
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        patch(updateRole(role.id), {
            onSuccess: () => {
                setIsEditing(false);
            },
        });
    };

    return (
        <>
            <Head title={`Role: ${role.name}`} />
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <Link href="/roles" className="hover:opacity-70">
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <Heading icon={Shield} title={role.name} />
                </div>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle>Role Details</CardTitle>
                                <CardDescription>{role.permissions_count} permissions assigned</CardDescription>
                            </div>
                            <div className="flex gap-2">
                                {!isEditing && (
                                    <>
                                        <Button onClick={() => setIsEditing(true)} className="gap-2">
                                            <Pencil className="h-4 w-4" />
                                            Edit
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            onClick={() => {
                                                if (confirm(`Delete role "${role.name}"?`)) {
                                                    const form = document.createElement('form');
                                                    form.method = 'POST';
                                                    form.action = destroyRole(role.id);
                                                    const input = document.createElement('input');
                                                    input.type = 'hidden';
                                                    input.name = '_method';
                                                    input.value = 'DELETE';
                                                    form.appendChild(input);
                                                    document.body.appendChild(form);
                                                    form.submit();
                                                }
                                            }}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                            Delete
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {isEditing ? (
                            <form onSubmit={handleUpdate} className="space-y-4">
                                <div>
                                    <Label htmlFor="name">Role Name</Label>
                                    <Input
                                        id="name"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        className="mt-1"
                                    />
                                    <InputError message={formErrors.name} />
                                </div>

                                <div>
                                    <Label className="mb-3 block">Permissions</Label>
                                    <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border border-gray-200 bg-gray-50 p-3">
                                        {available_permissions && available_permissions.length > 0 ? (
                                            available_permissions.map((permission) => (
                                                <div key={permission.id} className="flex items-center space-x-2">
                                                    <Checkbox
                                                        id={`permission-${permission.id}`}
                                                        checked={data.permissions.includes(permission.id)}
                                                        onCheckedChange={() => handlePermissionChange(permission.id)}
                                                    />
                                                    <label
                                                        htmlFor={`permission-${permission.id}`}
                                                        className="cursor-pointer text-sm font-medium text-gray-700"
                                                    >
                                                        {permission.name}
                                                    </label>
                                                </div>
                                            ))
                                        ) : (
                                            <p className="text-sm text-gray-500">No permissions available</p>
                                        )}
                                    </div>
                                    <InputError message={formErrors.permissions} />
                                </div>

                                <div className="flex justify-end gap-2 border-t pt-4">
                                    <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
                                        Cancel
                                    </Button>
                                    <Button type="submit">Save Changes</Button>
                                </div>
                            </form>
                        ) : (
                            <div className="space-y-4">
                                <div>
                                    <Label className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                                        Assigned Permissions
                                    </Label>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {role.permissions && role.permissions.length > 0 ? (
                                            role.permissions.map((permission) => (
                                                <Badge key={permission} variant="secondary">
                                                    {permission}
                                                </Badge>
                                            ))
                                        ) : (
                                            <p className="text-sm text-gray-500">No permissions assigned</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
