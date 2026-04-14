import { Form, Head, usePage } from '@inertiajs/react';
import { Plus, Pencil, Trash2, Shield } from 'lucide-react';
import { useState } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { index as rolesIndex, store as storeRole, destroy as destroyRole } from '@/routes/roles';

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

export default function RolesIndex() {
    const { roles, available_permissions } = usePage().props as {
        roles: Role[];
        available_permissions: Permission[];
    };

    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
    const [roleName, setRoleName] = useState('');
    const [selectedPermissions, setSelectedPermissions] = useState<number[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const handlePermissionChange = (permissionId: number) => {
        setSelectedPermissions((prev) =>
            prev.includes(permissionId) ? prev.filter((id) => id !== permissionId) : [...prev, permissionId]
        );
    };

    const handleCreateRole = (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});

        if (!roleName.trim()) {
            setErrors({ name: 'Role name is required' });
            return;
        }

        const formData = new FormData();
        formData.append('name', roleName);
        selectedPermissions.forEach((id) => {
            formData.append('permissions[]', id.toString());
        });

        fetch(storeRole(), {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
            },
            body: formData,
        })
            .then((response) => {
                if (response.ok) {
                    setIsCreateDialogOpen(false);
                    setRoleName('');
                    setSelectedPermissions([]);
                    window.location.reload();
                }
            })
            .catch((error) => {
                console.error('Error creating role:', error);
            });
    };

    return (
        <>
            <Head title="Roles" />
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <Heading icon={Shield} title="Roles" />
                        <p className="mt-1 text-sm text-gray-500">Manage roles and their permissions</p>
                    </div>
                    <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="gap-2">
                                <Plus className="h-4 w-4" />
                                New Role
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[500px]">
                            <DialogHeader>
                                <DialogTitle>Create New Role</DialogTitle>
                                <DialogDescription>Create a new role and assign permissions to it</DialogDescription>
                            </DialogHeader>
                            <form onSubmit={handleCreateRole} className="space-y-4">
                                <div>
                                    <Label htmlFor="name">Role Name</Label>
                                    <Input
                                        id="name"
                                        value={roleName}
                                        onChange={(e) => setRoleName(e.target.value)}
                                        placeholder="e.g., Manager, Chef, Waiter"
                                        className="mt-1"
                                    />
                                    <InputError message={errors.name} />
                                </div>

                                <div>
                                    <Label className="mb-3 block">Permissions</Label>
                                    <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border border-gray-200 bg-gray-50 p-3">
                                        {available_permissions && available_permissions.length > 0 ? (
                                            available_permissions.map((permission) => (
                                                <div key={permission.id} className="flex items-center space-x-2">
                                                    <Checkbox
                                                        id={`permission-${permission.id}`}
                                                        checked={selectedPermissions.includes(permission.id)}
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
                                </div>

                                <div className="flex justify-end gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setIsCreateDialogOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button type="submit">Create Role</Button>
                                </div>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                {roles && roles.length > 0 ? (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {roles.map((role) => (
                            <Card key={role.id} className="flex flex-col">
                                <CardHeader>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <CardTitle className="text-lg">{role.name}</CardTitle>
                                            <CardDescription>
                                                {role.permissions_count} permission{role.permissions_count !== 1 ? 's' : ''}
                                            </CardDescription>
                                        </div>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="sm">
                                                    ⋯
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem asChild>
                                                    <a href={`/roles/${role.id}`}>
                                                        <Pencil className="mr-2 h-4 w-4" />
                                                        Edit
                                                    </a>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    className="text-red-600"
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
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Delete
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </div>
                                </CardHeader>
                                <CardContent className="flex-1">
                                    <div className="flex flex-wrap gap-1">
                                        {role.permissions && role.permissions.length > 0 ? (
                                            role.permissions.slice(0, 3).map((permission) => (
                                                <Badge key={permission} variant="secondary" className="text-xs">
                                                    {permission}
                                                </Badge>
                                            ))
                                        ) : (
                                            <span className="text-sm text-gray-500">No permissions</span>
                                        )}
                                        {role.permissions && role.permissions.length > 3 && (
                                            <Badge variant="secondary" className="text-xs">
                                                +{role.permissions.length - 3}
                                            </Badge>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="border-dashed">
                        <CardContent className="flex flex-col items-center justify-center py-12">
                            <Shield className="h-12 w-12 text-gray-400" />
                            <h3 className="mt-4 text-lg font-medium text-gray-900">No roles yet</h3>
                            <p className="mt-2 text-sm text-gray-600">Create your first role to get started</p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </>
    );
}
