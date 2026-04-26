import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ChevronDown, ChevronLeft, Pencil, Plus, Shield, Trash2, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
    destroy as destroyBranchRole,
    store as storeBranchRole,
    update as updateBranchRole,
} from '@/routes/branch-roles';
import {
    destroy as destroyBranchUser,
    index as branchUsersIndex,
    store as storeBranchUser,
    update as updateBranchUser,
} from '@/routes/branch-users';
import { index as branchesIndex } from '@/routes/branches';

type Branch = {
    id: number;
    name: string;
    slug: string;
};

type Member = {
    id: number;
    membership_id: number;
    name: string;
    email: string;
    is_owner: boolean;
    branch_role_id: number | null;
    role: string | null;
    role_permissions: string[];
    additional_permission_ids: number[];
    additional_permissions: string[];
    effective_permissions: string[];
};

type Role = {
    id: number;
    name: string;
    description: string | null;
    permission_ids: number[];
    permissions: string[];
};

type PermissionOption = {
    id: number;
    name: string;
};

type PermissionGroup = {
    key: string;
    label: string;
    permissions: PermissionOption[];
};

const actionLabelMap: Record<string, string> = {
    manage: 'Kelola',
    view: 'Lihat',
};

const moduleLabelMap: Record<string, string> = {
    branches: 'Cabang',
    members: 'Anggota',
    menu: 'Menu',
    tables: 'Meja',
    orders: 'Pesanan',
    kitchen: 'Dapur',
    payments: 'Pembayaran',
    reports: 'Laporan',
    'tax-settings': 'Pajak & Service',
    'supply-chain': 'Supply Chain',
};

const groupOrder = ['branches', 'members', 'menu', 'tables', 'orders', 'kitchen', 'payments', 'reports', 'tax-settings', 'supply-chain'];

const actionOrder: Record<string, number> = {
    manage: 1,
    view: 2,
};

const getPermissionParts = (permissionName: string): { action: string; module: string } => {
    const [action = permissionName, ...rest] = permissionName.split('-');
    const module = rest.join('-') || 'other';

    return { action, module };
};

const formatPermissionLabel = (permissionName: string): string => {
    const { action, module } = getPermissionParts(permissionName);
    const actionLabel = actionLabelMap[action] ?? action;
    const moduleLabel = moduleLabelMap[module] ?? module;

    return `${actionLabel} ${moduleLabel}`;
};

const getBranchUsersTabFromUrl = (url: string): 'roles' | 'members' => {
    const query = url.split('?')[1] ?? '';
    const tab = new URLSearchParams(query).get('tab');

    return tab === 'members' ? 'members' : 'roles';
};

export default function BranchUsersPage() {
    const page = usePage<{
        branch: Branch;
        users: Member[];
        branch_roles: Role[];
        available_permissions: PermissionOption[];
    }>();
    const {
        branch,
        users,
        branch_roles = [],
        available_permissions = [],
    } = page.props;

    const [activeTab, setActiveTab] = useState<'roles' | 'members'>(() => getBranchUsersTabFromUrl(page.url));

    const [roleSearch, setRoleSearch] = useState('');
    const [roleRowsPerPage, setRoleRowsPerPage] = useState<10 | 25 | 50>(10);
    const [rolePage, setRolePage] = useState(1);

    const [memberSearch, setMemberSearch] = useState('');
    const [memberRowsPerPage, setMemberRowsPerPage] = useState<10 | 25 | 50>(10);
    const [memberPage, setMemberPage] = useState(1);

    const [isCreateRoleDialogOpen, setIsCreateRoleDialogOpen] = useState(false);
    const [isCreateMemberDialogOpen, setIsCreateMemberDialogOpen] = useState(false);

    const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
    const [editingMemberId, setEditingMemberId] = useState<number | null>(null);

    const [deletingRoleId, setDeletingRoleId] = useState<number | null>(null);
    const [deletingMemberId, setDeletingMemberId] = useState<number | null>(null);

    const defaultCreateRoleId = branch_roles[0] ? String(branch_roles[0].id) : '';

    const createRoleForm = useForm({
        name: '',
        description: '',
        permission_ids: [] as number[],
    });

    const editRoleForm = useForm({
        name: '',
        description: '',
        permission_ids: [] as number[],
    });

    const createMemberForm = useForm({
        email: '',
        name: '',
        password: '',
        password_confirmation: '',
        branch_role_id: defaultCreateRoleId,
    });

    const editMemberForm = useForm({
        branch_role_id: '',
        additional_permissions: [] as number[],
    });

    const roleMembersCount = useMemo(() => {
        const counts = new Map<number, number>();

        users.forEach((member) => {
            if (!member.branch_role_id) {
                return;
            }

            counts.set(member.branch_role_id, (counts.get(member.branch_role_id) ?? 0) + 1);
        });

        return counts;
    }, [users]);

    const rolePermissionIdsByRoleId = useMemo(() => {
        return new Map<number, number[]>(
            branch_roles.map((role) => [
                Number(role.id),
                role.permission_ids.map((permissionId) => Number(permissionId)),
            ]),
        );
    }, [branch_roles]);

    const permissionGroups = useMemo(() => {
        const sortedPermissions = [...available_permissions].sort((a, b) => {
            const aParts = getPermissionParts(a.name);
            const bParts = getPermissionParts(b.name);

            const aGroupIndex = groupOrder.indexOf(aParts.module);
            const bGroupIndex = groupOrder.indexOf(bParts.module);
            const normalizedAGroupIndex = aGroupIndex === -1 ? 999 : aGroupIndex;
            const normalizedBGroupIndex = bGroupIndex === -1 ? 999 : bGroupIndex;

            if (normalizedAGroupIndex !== normalizedBGroupIndex) {
                return normalizedAGroupIndex - normalizedBGroupIndex;
            }

            const actionPriorityA = actionOrder[aParts.action] ?? 999;
            const actionPriorityB = actionOrder[bParts.action] ?? 999;

            if (actionPriorityA !== actionPriorityB) {
                return actionPriorityA - actionPriorityB;
            }

            return a.name.localeCompare(b.name);
        });

        const grouped = new Map<string, PermissionGroup>();

        sortedPermissions.forEach((permission) => {
            const { module } = getPermissionParts(permission.name);

            if (!grouped.has(module)) {
                grouped.set(module, {
                    key: module,
                    label: moduleLabelMap[module] ?? module,
                    permissions: [],
                });
            }

            grouped.get(module)?.permissions.push(permission);
        });

        return Array.from(grouped.values());
    }, [available_permissions]);

    const selectedEditRolePermissionIds = useMemo(() => {
        const selectedRoleId = Number(editMemberForm.data.branch_role_id);

        if (!selectedRoleId || Number.isNaN(selectedRoleId)) {
            return [];
        }

        return rolePermissionIdsByRoleId.get(selectedRoleId) ?? [];
    }, [editMemberForm.data.branch_role_id, rolePermissionIdsByRoleId]);

    const visibleRoles = useMemo(() => {
        const keyword = roleSearch.trim().toLowerCase();

        const filtered = keyword === ''
            ? branch_roles
            : branch_roles.filter((role) => {
                return [role.name, role.description ?? '', role.permissions.join(' ')]
                    .join(' ')
                    .toLowerCase()
                    .includes(keyword);
            });

        return filtered;
    }, [branch_roles, roleSearch]);

    const roleTotalPages = Math.max(1, Math.ceil(visibleRoles.length / roleRowsPerPage));
    const currentRolePage = Math.min(rolePage, roleTotalPages);

    const paginatedRoles = useMemo(() => {
        const start = (currentRolePage - 1) * roleRowsPerPage;

        return visibleRoles.slice(start, start + roleRowsPerPage);
    }, [currentRolePage, roleRowsPerPage, visibleRoles]);

    const visibleMembers = useMemo(() => {
        const keyword = memberSearch.trim().toLowerCase();

        const filtered = keyword === ''
            ? users
            : users.filter((member) => {
                return [
                    member.name,
                    member.email,
                    member.role ?? '',
                    member.additional_permissions.join(' '),
                    member.effective_permissions.join(' '),
                ]
                    .join(' ')
                    .toLowerCase()
                    .includes(keyword);
            });

        return filtered;
    }, [memberSearch, users]);

    const memberTotalPages = Math.max(1, Math.ceil(visibleMembers.length / memberRowsPerPage));
    const currentMemberPage = Math.min(memberPage, memberTotalPages);

    const paginatedMembers = useMemo(() => {
        const start = (currentMemberPage - 1) * memberRowsPerPage;

        return visibleMembers.slice(start, start + memberRowsPerPage);
    }, [currentMemberPage, memberRowsPerPage, visibleMembers]);

    const togglePermission = (
        values: number[],
        permissionId: number,
        setValues: (next: number[]) => void,
    ): void => {
        if (values.includes(permissionId)) {
            setValues(values.filter((value) => value !== permissionId));

            return;
        }

        setValues([...values, permissionId]);
    };

    const refreshPage = (): void => {
        router.visit(branchUsersIndex.url(branch.slug, { query: { tab: activeTab } }), {
            preserveScroll: true,
            replace: true,
        });
    };

    const openEditRoleDialog = (roleId: number): void => {
        const role = branch_roles.find((item) => item.id === roleId);

        if (!role) {
            return;
        }

        setEditingRoleId(roleId);
        editRoleForm.setData({
            name: role.name,
            description: role.description ?? '',
            permission_ids: role.permission_ids,
        });
    };

    const openEditMemberDialog = (memberId: number): void => {
        const member = users.find((item) => item.id === memberId);

        if (!member) {
            return;
        }

        setEditingMemberId(memberId);
        editMemberForm.setData({
            branch_role_id: member.branch_role_id
                ? String(member.branch_role_id)
                : (branch_roles[0] ? String(branch_roles[0].id) : ''),
            additional_permissions: member.additional_permission_ids.map((permissionId) => Number(permissionId)),
        });
    };

    const setEditMemberRole = (roleId: string): void => {
        editMemberForm.setData('branch_role_id', roleId);

        const selectedRoleId = Number(roleId);

        if (!selectedRoleId || Number.isNaN(selectedRoleId)) {
            return;
        }

        const inheritedPermissionIds = rolePermissionIdsByRoleId.get(selectedRoleId) ?? [];

        editMemberForm.setData(
            'additional_permissions',
            editMemberForm.data.additional_permissions.filter(
                (permissionId) => !inheritedPermissionIds.includes(Number(permissionId)),
            ),
        );
    };

    const handleCreateRole = (e: React.FormEvent): void => {
        e.preventDefault();

        createRoleForm.post(storeBranchRole.url(branch.slug), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Role cabang berhasil dibuat.');
                setIsCreateRoleDialogOpen(false);
                createRoleForm.reset();
                refreshPage();
            },
            onError: (errors) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Gagal membuat role cabang.');
            },
        });
    };

    const handleUpdateRole = (e: React.FormEvent): void => {
        e.preventDefault();

        if (!editingRoleId) {
            return;
        }

        editRoleForm.patch(updateBranchRole.url([branch.slug, editingRoleId]), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Role cabang berhasil diperbarui.');
                setEditingRoleId(null);
                refreshPage();
            },
            onError: (errors) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Gagal memperbarui role cabang.');
            },
        });
    };

    const handleDeleteRole = (): void => {
        if (!deletingRoleId) {
            return;
        }

        router.delete(destroyBranchRole.url([branch.slug, deletingRoleId]), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Role cabang berhasil dihapus.');
                setDeletingRoleId(null);
                refreshPage();
            },
            onError: (errors) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Gagal menghapus role cabang.');
            },
        });
    };

    const handleCreateMember = (e: React.FormEvent): void => {
        e.preventDefault();

        if (branch_roles.length > 0 && !createMemberForm.data.branch_role_id) {
            toast.error('Role cabang wajib dipilih.');

            return;
        }

        createMemberForm.post(storeBranchUser.url(branch.slug), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Anggota berhasil ditambahkan.');
                setIsCreateMemberDialogOpen(false);
                createMemberForm.reset();
                createMemberForm.setData('branch_role_id', defaultCreateRoleId);
                refreshPage();
            },
            onError: (errors) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Gagal menambahkan anggota.');
            },
        });
    };

    const handleUpdateMember = (e: React.FormEvent): void => {
        e.preventDefault();

        if (!editingMemberId) {
            return;
        }

        editMemberForm.patch(updateBranchUser.url([branch.slug, editingMemberId]), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Akses anggota berhasil diperbarui.');
                setEditingMemberId(null);
                refreshPage();
            },
            onError: (errors) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Gagal memperbarui akses anggota.');
            },
        });
    };

    const handleDeleteMember = (): void => {
        if (!deletingMemberId) {
            return;
        }

        router.delete(destroyBranchUser.url([branch.slug, deletingMemberId]), {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Anggota berhasil dihapus.');
                setDeletingMemberId(null);
                refreshPage();
            },
            onError: (errors) => {
                toast.error((Object.values(errors)[0] as string) ?? 'Gagal menghapus anggota.');
            },
        });
    };

    return (
        <>
            <Head title={`${branch.name} - Manage Anggota`} />

            <div className="space-y-6 p-4 md:p-6">
                <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
                    <div className="flex items-center gap-3">
                        <Link href={branchesIndex()} className="text-neutral-500 hover:text-[#b11226]">
                            <ChevronLeft className="h-5 w-5" />
                        </Link>
                        <Heading
                            variant="small"
                            title={branch.name}
                            description="Kelola role cabang dan daftar anggota dengan popup modal."
                        />
                    </div>
                </section>

                <section className="rounded-2xl border border-[#efd3d8] bg-white p-3 md:p-4">
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setActiveTab('roles')}
                            className={
                                activeTab === 'roles'
                                    ? 'border-[#b11226] bg-[#b11226] text-white hover:bg-[#920f1f] hover:text-white'
                                    : 'border-[#ecd6db] bg-white text-[#5f4a50] hover:bg-[#fff3f6] hover:text-[#8f1e31]'
                            }
                        >
                            Role List
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setActiveTab('members')}
                            className={
                                activeTab === 'members'
                                    ? 'border-[#b11226] bg-[#b11226] text-white hover:bg-[#920f1f] hover:text-white'
                                    : 'border-[#ecd6db] bg-white text-[#5f4a50] hover:bg-[#fff3f6] hover:text-[#8f1e31]'
                            }
                        >
                            Daftar Anggota
                        </Button>
                    </div>
                </section>

                <section className={`${activeTab === 'roles' ? '' : 'hidden'} rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6`}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                                <Shield className="size-4" />
                            </div>
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Role Cabang</h2>
                        </div>

                        <Dialog open={isCreateRoleDialogOpen} onOpenChange={setIsCreateRoleDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                    <Plus className="size-4" />
                                    Tambah Role
                                </Button>
                            </DialogTrigger>

                            <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                                <DialogHeader>
                                    <DialogTitle>Tambah Role Cabang</DialogTitle>
                                    <DialogDescription>
                                        Buat role baru dan pilih permission role di popup ini.
                                    </DialogDescription>
                                </DialogHeader>

                                <form onSubmit={handleCreateRole} className="space-y-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="create_role_name">Nama Role</Label>
                                        <Input
                                            id="create_role_name"
                                            value={createRoleForm.data.name}
                                            onChange={(event) => createRoleForm.setData('name', event.target.value)}
                                            placeholder="Contoh: Supervisor"
                                        />
                                        <InputError message={createRoleForm.errors.name} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="create_role_description">Deskripsi</Label>
                                        <Input
                                            id="create_role_description"
                                            value={createRoleForm.data.description}
                                            onChange={(event) => createRoleForm.setData('description', event.target.value)}
                                            placeholder="Opsional"
                                        />
                                        <InputError message={createRoleForm.errors.description} />
                                    </div>

                                    <div className="grid gap-3">
                                        <Label>Permission Role</Label>
                                        <div className="max-h-72 space-y-4 overflow-y-auto rounded-lg border border-[#f2dee2] p-3">
                                            {permissionGroups.map((group) => (
                                                <div key={group.key} className="space-y-2">
                                                    <p className="text-xs font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                                        {group.label}
                                                    </p>
                                                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                                                        {group.permissions.map((permission) => (
                                                            <label key={permission.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 hover:bg-[#fff6f8]">
                                                                <Checkbox
                                                                    checked={createRoleForm.data.permission_ids.includes(permission.id)}
                                                                    onCheckedChange={() =>
                                                                        togglePermission(
                                                                            createRoleForm.data.permission_ids,
                                                                            permission.id,
                                                                            (next) => createRoleForm.setData('permission_ids', next),
                                                                        )
                                                                    }
                                                                />
                                                                <span className="text-sm text-neutral-700">
                                                                    {formatPermissionLabel(permission.name)}
                                                                </span>
                                                            </label>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <InputError message={createRoleForm.errors.permission_ids} />
                                    </div>

                                    <div className="flex justify-end gap-2">
                                        <Button type="button" variant="outline" onClick={() => setIsCreateRoleDialogOpen(false)}>
                                            Batal
                                        </Button>
                                        <Button type="submit" className="bg-[#b11226] text-white hover:bg-[#920f1f]" disabled={createRoleForm.processing}>
                                            {createRoleForm.processing ? 'Menyimpan...' : 'Simpan'}
                                        </Button>
                                    </div>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="role_search">Cari</Label>
                            <Input
                                id="role_search"
                                value={roleSearch}
                                onChange={(event) => {
                                    setRoleSearch(event.target.value);
                                    setRolePage(1);
                                }}
                                placeholder="Cari nama role, deskripsi, permission..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:w-auto md:shrink-0">
                            <Label htmlFor="role_rows">Tampil</Label>
                            <select
                                id="role_rows"
                                value={roleRowsPerPage}
                                onChange={(event) => {
                                    setRoleRowsPerPage(Number(event.target.value) as 10 | 25 | 50);
                                    setRolePage(1);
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
                        Menampilkan {paginatedRoles.length} dari {visibleRoles.length} data.
                    </p>

                    {visibleRoles.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada role cabang. Tambahkan role terlebih dahulu sebelum assign anggota.
                        </p>
                    ) : (
                        <>
                            <div className="overflow-x-auto rounded-xl border border-[#e8c6cc]">
                                <table className="w-full min-w-[980px] text-sm">
                                    <thead className="bg-[#fff7f9]">
                                        <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                                            <th className="px-3 py-2">Role</th>
                                            <th className="px-3 py-2">Deskripsi</th>
                                            <th className="px-3 py-2">Permissions</th>
                                            <th className="px-3 py-2">Jumlah Anggota</th>
                                            <th className="px-3 py-2">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedRoles.map((role) => (
                                            <tr key={role.id} className="border-b border-[#f2dee2] align-top last:border-b-0 hover:bg-[#fffafb]">
                                                <td className="px-3 py-3 font-medium text-[#1d1d1d]">{role.name}</td>
                                                <td className="px-3 py-3 text-neutral-700">{role.description ?? '-'}</td>
                                                <td className="px-3 py-3">
                                                    {role.permissions.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1">
                                                            {role.permissions.map((permission) => (
                                                                <Badge key={`${role.id}-${permission}`} className="bg-blue-100 text-blue-800">
                                                                    {permission}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-neutral-500">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">
                                                    {roleMembersCount.get(role.id) ?? 0}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button type="button" variant="outline" size="sm">
                                                                Action
                                                                <ChevronDown className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem onClick={() => openEditRoleDialog(role.id)}>
                                                                <Pencil className="size-4" />
                                                                Edit Role
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem className="text-rose-700" onClick={() => setDeletingRoleId(role.id)}>
                                                                <Trash2 className="size-4" />
                                                                Hapus Role
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {roleTotalPages > 1 ? (
                                <div className="mt-4 flex items-center justify-between">
                                    <Button variant="outline" onClick={() => setRolePage((prev) => Math.max(1, prev - 1))} disabled={currentRolePage === 1}>
                                        Prev
                                    </Button>
                                    <span className="text-sm text-neutral-600">Page {currentRolePage} of {roleTotalPages}</span>
                                    <Button variant="outline" onClick={() => setRolePage((prev) => Math.min(roleTotalPages, prev + 1))} disabled={currentRolePage === roleTotalPages}>
                                        Next
                                    </Button>
                                </div>
                            ) : null}
                        </>
                    )}
                </section>

                <section className={`${activeTab === 'members' ? '' : 'hidden'} rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6`}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
                                <UserPlus className="size-4" />
                            </div>
                            <h2 className="text-lg font-semibold text-[#1d1d1d]">Daftar Anggota</h2>
                        </div>

                        <Dialog open={isCreateMemberDialogOpen} onOpenChange={setIsCreateMemberDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="bg-[#b11226] text-white hover:bg-[#920f1f]">
                                    <Plus className="size-4" />
                                    Tambah Anggota
                                </Button>
                            </DialogTrigger>

                            <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                                <DialogHeader>
                                    <DialogTitle>Tambah Anggota Baru</DialogTitle>
                                    <DialogDescription>
                                        Tambah karyawan baru dan assign role cabang langsung dari popup.
                                    </DialogDescription>
                                </DialogHeader>

                                <form onSubmit={handleCreateMember} className="space-y-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="create_member_name">Nama</Label>
                                        <Input
                                            id="create_member_name"
                                            value={createMemberForm.data.name}
                                            onChange={(event) => createMemberForm.setData('name', event.target.value)}
                                            placeholder="Contoh: Budi Santoso"
                                        />
                                        <InputError message={createMemberForm.errors.name} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="create_member_email">Email</Label>
                                        <Input
                                            id="create_member_email"
                                            type="email"
                                            value={createMemberForm.data.email}
                                            onChange={(event) => createMemberForm.setData('email', event.target.value)}
                                            placeholder="budi@example.com"
                                        />
                                        <InputError message={createMemberForm.errors.email} />
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="create_member_password">Password</Label>
                                            <Input
                                                id="create_member_password"
                                                type="password"
                                                value={createMemberForm.data.password}
                                                onChange={(event) => createMemberForm.setData('password', event.target.value)}
                                            />
                                            <InputError message={createMemberForm.errors.password} />
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="create_member_password_confirmation">Konfirmasi Password</Label>
                                            <Input
                                                id="create_member_password_confirmation"
                                                type="password"
                                                value={createMemberForm.data.password_confirmation}
                                                onChange={(event) => createMemberForm.setData('password_confirmation', event.target.value)}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="create_member_role">Role Cabang</Label>
                                        <select
                                            id="create_member_role"
                                            value={createMemberForm.data.branch_role_id}
                                            onChange={(event) => createMemberForm.setData('branch_role_id', event.target.value)}
                                            className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                        >
                                            {branch_roles.map((role) => (
                                                <option key={role.id} value={role.id}>
                                                    {role.name}
                                                </option>
                                            ))}
                                        </select>
                                        <InputError message={createMemberForm.errors.branch_role_id} />
                                    </div>

                                    <div className="flex justify-end gap-2">
                                        <Button type="button" variant="outline" onClick={() => setIsCreateMemberDialogOpen(false)}>
                                            Batal
                                        </Button>
                                        <Button type="submit" className="bg-[#b11226] text-white hover:bg-[#920f1f]" disabled={createMemberForm.processing}>
                                            {createMemberForm.processing ? 'Menyimpan...' : 'Simpan'}
                                        </Button>
                                    </div>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                        <div className="grid w-full flex-1 gap-2">
                            <Label htmlFor="member_search">Cari</Label>
                            <Input
                                id="member_search"
                                value={memberSearch}
                                onChange={(event) => {
                                    setMemberSearch(event.target.value);
                                    setMemberPage(1);
                                }}
                                placeholder="Cari nama, email, role, permission..."
                                className="w-full"
                            />
                        </div>

                        <div className="grid w-full gap-2 md:w-auto md:shrink-0">
                            <Label htmlFor="member_rows">Tampil</Label>
                            <select
                                id="member_rows"
                                value={memberRowsPerPage}
                                onChange={(event) => {
                                    setMemberRowsPerPage(Number(event.target.value) as 10 | 25 | 50);
                                    setMemberPage(1);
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
                        Menampilkan {paginatedMembers.length} dari {visibleMembers.length} data.
                    </p>

                    {visibleMembers.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
                            Belum ada anggota untuk cabang ini.
                        </p>
                    ) : (
                        <>
                            <div className="overflow-x-auto rounded-xl border border-[#e8c6cc]">
                                <table className="w-full min-w-[1160px] text-sm">
                                    <thead className="bg-[#fff7f9]">
                                        <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                                            <th className="px-3 py-2">Nama</th>
                                            <th className="px-3 py-2">Email</th>
                                            <th className="px-3 py-2">Role</th>
                                            <th className="px-3 py-2">Permission Role</th>
                                            <th className="px-3 py-2">Permission Tambahan</th>
                                            <th className="px-3 py-2">Effective Permission</th>
                                            <th className="px-3 py-2">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginatedMembers.map((member) => (
                                            <tr key={member.id} className="border-b border-[#f2dee2] align-top last:border-b-0 hover:bg-[#fffafb]">
                                                <td className="px-3 py-3 font-medium text-[#1d1d1d]">
                                                    <div className="flex items-center gap-2">
                                                        {member.name}
                                                        {member.is_owner ? (
                                                            <Badge className="bg-[#fdeef1] text-[#b11226]">Owner</Badge>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-neutral-700">{member.email}</td>
                                                <td className="px-3 py-3">
                                                    {member.role ? (
                                                        <Badge className="bg-blue-100 text-blue-800">{member.role}</Badge>
                                                    ) : (
                                                        <span className="text-neutral-500">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3">
                                                    {member.role_permissions.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1">
                                                            {member.role_permissions.map((permission) => (
                                                                <Badge key={`${member.id}-role-${permission}`} className="bg-indigo-100 text-indigo-800">
                                                                    {permission}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-neutral-500">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3">
                                                    {member.additional_permissions.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1">
                                                            {member.additional_permissions.map((permission) => (
                                                                <Badge key={`${member.id}-extra-${permission}`} className="bg-green-100 text-green-800">
                                                                    {permission}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-neutral-500">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3">
                                                    {member.effective_permissions.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1">
                                                            {member.effective_permissions.map((permission) => (
                                                                <Badge key={`${member.id}-effective-${permission}`} className="bg-amber-100 text-amber-800">
                                                                    {permission}
                                                                </Badge>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-neutral-500">-</span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3">
                                                    {!member.is_owner ? (
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button type="button" variant="outline" size="sm">
                                                                    Action
                                                                    <ChevronDown className="size-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem onClick={() => openEditMemberDialog(member.id)}>
                                                                    <Pencil className="size-4" />
                                                                    Edit Akses
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem className="text-rose-700" onClick={() => setDeletingMemberId(member.id)}>
                                                                    <Trash2 className="size-4" />
                                                                    Hapus
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    ) : (
                                                        <span className="text-neutral-500">-</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {memberTotalPages > 1 ? (
                                <div className="mt-4 flex items-center justify-between">
                                    <Button variant="outline" onClick={() => setMemberPage((prev) => Math.max(1, prev - 1))} disabled={currentMemberPage === 1}>
                                        Prev
                                    </Button>
                                    <span className="text-sm text-neutral-600">Page {currentMemberPage} of {memberTotalPages}</span>
                                    <Button variant="outline" onClick={() => setMemberPage((prev) => Math.min(memberTotalPages, prev + 1))} disabled={currentMemberPage === memberTotalPages}>
                                        Next
                                    </Button>
                                </div>
                            ) : null}
                        </>
                    )}
                </section>
            </div>

            <Dialog open={editingRoleId !== null} onOpenChange={() => setEditingRoleId(null)}>
                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Edit Role Cabang</DialogTitle>
                        <DialogDescription>
                            {branch_roles.find((role) => role.id === editingRoleId)?.name}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateRole} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="edit_role_name">Nama Role</Label>
                            <Input
                                id="edit_role_name"
                                value={editRoleForm.data.name}
                                onChange={(event) => editRoleForm.setData('name', event.target.value)}
                            />
                            <InputError message={editRoleForm.errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="edit_role_description">Deskripsi</Label>
                            <Input
                                id="edit_role_description"
                                value={editRoleForm.data.description}
                                onChange={(event) => editRoleForm.setData('description', event.target.value)}
                            />
                            <InputError message={editRoleForm.errors.description} />
                        </div>

                        <div className="grid gap-3">
                            <Label>Permission Role</Label>
                            <div className="max-h-72 space-y-4 overflow-y-auto rounded-lg border border-[#f2dee2] p-3">
                                {permissionGroups.map((group) => (
                                    <div key={group.key} className="space-y-2">
                                        <p className="text-xs font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                            {group.label}
                                        </p>
                                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                                            {group.permissions.map((permission) => (
                                                <label key={permission.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 hover:bg-[#fff6f8]">
                                                    <Checkbox
                                                        checked={editRoleForm.data.permission_ids.includes(permission.id)}
                                                        onCheckedChange={() =>
                                                            togglePermission(
                                                                editRoleForm.data.permission_ids,
                                                                permission.id,
                                                                (next) => editRoleForm.setData('permission_ids', next),
                                                            )
                                                        }
                                                    />
                                                    <span className="text-sm text-neutral-700">
                                                        {formatPermissionLabel(permission.name)}
                                                    </span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <InputError message={editRoleForm.errors.permission_ids} />
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setEditingRoleId(null)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-[#b11226] text-white hover:bg-[#920f1f]" disabled={editRoleForm.processing}>
                                {editRoleForm.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={editingMemberId !== null} onOpenChange={() => setEditingMemberId(null)}>
                <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Edit Akses Anggota</DialogTitle>
                        <DialogDescription>
                            {users.find((member) => member.id === editingMemberId)?.name}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateMember} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="edit_member_role">Role Cabang</Label>
                            <select
                                id="edit_member_role"
                                value={editMemberForm.data.branch_role_id}
                                onChange={(event) => setEditMemberRole(event.target.value)}
                                className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                                required
                            >
                                {branch_roles.length > 0 ? (
                                    branch_roles.map((role) => (
                                        <option key={role.id} value={role.id}>
                                            {role.name}
                                        </option>
                                    ))
                                ) : (
                                    <option value="">Belum ada role cabang</option>
                                )}
                            </select>
                            <InputError message={editMemberForm.errors.branch_role_id} />
                            {branch_roles.length === 0 ? (
                                <p className="text-xs text-neutral-500">
                                    Buat role cabang terlebih dahulu sebelum mengatur akses anggota.
                                </p>
                            ) : null}
                        </div>

                        <div className="grid gap-3">
                            <Label>Izin Tambahan (di luar role)</Label>
                            <p className="text-xs text-neutral-500">
                                Permission yang sudah dimiliki dari role akan otomatis tercentang dan tidak bisa diubah di sini.
                            </p>
                            <div className="max-h-72 space-y-4 overflow-y-auto rounded-lg border border-[#f2dee2] p-3">
                                {permissionGroups.map((group) => (
                                    <div key={group.key} className="space-y-2">
                                        <p className="text-xs font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                                            {group.label}
                                        </p>
                                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                                            {group.permissions.map((permission) => {
                                                const isInherited = selectedEditRolePermissionIds.includes(permission.id);
                                                const isSelectedAsExtra = editMemberForm.data.additional_permissions.includes(permission.id);

                                                return (
                                                    <label
                                                        key={permission.id}
                                                        className={`flex items-center gap-2 rounded-md px-1 py-1 ${isInherited ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:bg-[#fff6f8]'}`}
                                                    >
                                                        <Checkbox
                                                            checked={isInherited || isSelectedAsExtra}
                                                            disabled={isInherited}
                                                            onCheckedChange={() => {
                                                                if (isInherited) {
                                                                    return;
                                                                }

                                                                togglePermission(
                                                                    editMemberForm.data.additional_permissions,
                                                                    permission.id,
                                                                    (next) => editMemberForm.setData('additional_permissions', next),
                                                                );
                                                            }}
                                                        />
                                                        <span className="text-sm text-neutral-700">
                                                            {formatPermissionLabel(permission.name)}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <InputError message={editMemberForm.errors.additional_permissions} />
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setEditingMemberId(null)}>
                                Batal
                            </Button>
                            <Button type="submit" className="bg-[#b11226] text-white hover:bg-[#920f1f]" disabled={editMemberForm.processing}>
                                {editMemberForm.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            <AlertDialog open={deletingRoleId !== null} onOpenChange={() => setDeletingRoleId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus role cabang?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Role akan dihapus dari cabang ini dan anggota yang memakai role tersebut akan menjadi tanpa role.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteRole}>Hapus</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={deletingMemberId !== null} onOpenChange={() => setDeletingMemberId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus anggota dari cabang?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Anggota akan dilepas dari cabang ini. Aksi ini dapat dilakukan kembali dengan menambahkan ulang.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteMember}>Hapus</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
