import { Form, Head, router } from '@inertiajs/react';
import { ChevronDown, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import DeleteTeamModal from '@/components/delete-team-modal';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import RemoveMemberModal from '@/components/remove-member-modal';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useInitials } from '@/hooks/use-initials';
import { destroy as destroyBranchMember, store as storeBranchMember } from '@/routes/branches/members';
import { edit, index, update } from '@/routes/teams';
import { store as storeMember, update as updateMember } from '@/routes/teams/members';
import type { RoleOption, Team, TeamMember, TeamPermissions } from '@/types';

type Props = {
    team: Team;
    branches: Array<{ id: number; name: string }>;
    members: TeamMember[];
    branchMemberships: Array<{
        id: number;
        branch_id: number;
        branch_name: string;
        user_id: number;
        user_name: string;
        user_email: string;
        role: string;
        role_label: string;
    }>;
    branchRoles: Array<{ value: string; label: string }>;
    permissions: TeamPermissions;
    availableRoles: RoleOption[];
};

export default function TeamEdit({
    team,
    branches,
    members,
    branchMemberships,
    branchRoles,
    permissions,
    availableRoles,
}: Props) {
    const getInitials = useInitials();
    const defaultMemberRole = availableRoles[0]?.value ?? 'member';

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [removeMemberDialogOpen, setRemoveMemberDialogOpen] = useState(false);
    const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(
        null,
    );
    const [newMemberRole, setNewMemberRole] = useState(defaultMemberRole);
    const [branchRoleBranchId, setBranchRoleBranchId] = useState(
        branches[0]?.id?.toString() ?? '',
    );
    const [branchRoleMemberId, setBranchRoleMemberId] = useState(
        members[0]?.id?.toString() ?? '',
    );
    const [branchRoleValue, setBranchRoleValue] = useState(
        branchRoles[0]?.value ?? '',
    );

    const branchMembershipsByBranch = useMemo(() => {
        return branchMemberships.reduce<Record<number, typeof branchMemberships>>(
            (accumulator, membership) => {
                if (!accumulator[membership.branch_id]) {
                    accumulator[membership.branch_id] = [];
                }

                accumulator[membership.branch_id].push(membership);

                return accumulator;
            },
            {},
        );
    }, [branchMemberships]);

    const pageTitle = useMemo(
        () =>
            permissions.canUpdateTeam
                ? `Edit ${team.name}`
                : `View ${team.name}`,
        [permissions.canUpdateTeam, team.name],
    );

    const updateMemberRole = (member: TeamMember, newRole: string) => {
        router.visit(updateMember([team.slug, member.id]), {
            data: { role: newRole },
            preserveScroll: true,
        });
    };

    const assignBranchRole = () => {
        if (!branchRoleBranchId || !branchRoleMemberId || !branchRoleValue) {
            return;
        }

        router.post(
            storeBranchMember([team.slug, Number(branchRoleBranchId)]),
            {
                user_id: Number(branchRoleMemberId),
                role: branchRoleValue,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setBranchRoleValue(branchRoles[0]?.value ?? '');
                },
            },
        );
    };

    const removeBranchRole = (branchId: number, membershipId: number) => {
        router.delete(destroyBranchMember([team.slug, branchId, membershipId]), {
            preserveScroll: true,
        });
    };

    const confirmRemoveMember = (member: TeamMember) => {
        setMemberToRemove(member);
        setRemoveMemberDialogOpen(true);
    };

    return (
        <>
            <Head title={pageTitle} />

            <h1 className="sr-only">{pageTitle}</h1>

            <div className="flex flex-col space-y-10">
                <div className="space-y-6">
                    {permissions.canUpdateTeam ? (
                        <>
                            <Heading
                                variant="small"
                                title="Team settings"
                                description="Update your team name and settings"
                            />

                            <Form
                                {...update.form(team.slug)}
                                className="space-y-6"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <div className="grid gap-2">
                                            <Label htmlFor="name">
                                                Team name
                                            </Label>
                                            <Input
                                                id="name"
                                                name="name"
                                                data-test="team-name-input"
                                                defaultValue={team.name}
                                                required
                                            />
                                            <InputError message={errors.name} />
                                        </div>

                                        <div className="flex items-center gap-4">
                                            <Button
                                                type="submit"
                                                data-test="team-save-button"
                                                disabled={processing}
                                            >
                                                Save
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </Form>
                        </>
                    ) : (
                        <>
                            <Heading variant="small" title={team.name} />
                        </>
                    )}
                </div>

                <div className="space-y-6">
                    <Heading
                        variant="small"
                        title="Team members"
                        description={
                            permissions.canAddMember
                                ? 'Tambah, ubah role, dan hapus member langsung dari halaman ini'
                                : ''
                        }
                    />

                    {permissions.canAddMember ? (
                        <div className="rounded-lg border p-4">
                            <Form
                                {...storeMember.form(team.slug)}
                                className="space-y-4"
                                resetOnSuccess={[
                                    'name',
                                    'email',
                                    'password',
                                    'password_confirmation',
                                ]}
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <input
                                            type="hidden"
                                            name="role"
                                            value={newMemberRole}
                                        />

                                        <div className="grid gap-3 md:grid-cols-2">
                                            <div className="grid gap-2">
                                                <Label htmlFor="member_name">
                                                    Nama
                                                </Label>
                                                <Input
                                                    id="member_name"
                                                    name="name"
                                                    data-test="member-name-input"
                                                    placeholder="Nama karyawan"
                                                    required
                                                />
                                                <InputError
                                                    message={errors.name}
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="member_email">
                                                    Email
                                                </Label>
                                                <Input
                                                    id="member_email"
                                                    type="email"
                                                    name="email"
                                                    data-test="member-email-input"
                                                    placeholder="pegawai@contoh.com"
                                                    required
                                                />
                                                <InputError
                                                    message={errors.email}
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="member_password">
                                                    Password
                                                </Label>
                                                <Input
                                                    id="member_password"
                                                    type="password"
                                                    name="password"
                                                    data-test="member-password-input"
                                                    autoComplete="new-password"
                                                    required
                                                />
                                                <InputError
                                                    message={errors.password}
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="member_password_confirmation">
                                                    Konfirmasi password
                                                </Label>
                                                <Input
                                                    id="member_password_confirmation"
                                                    type="password"
                                                    name="password_confirmation"
                                                    data-test="member-password-confirmation-input"
                                                    autoComplete="new-password"
                                                    required
                                                />
                                                <InputError
                                                    message={
                                                        errors.password_confirmation
                                                    }
                                                />
                                            </div>
                                        </div>

                                        <div className="grid gap-2 md:max-w-xs">
                                            <Label>Role tim</Label>
                                            <Select
                                                value={newMemberRole}
                                                onValueChange={setNewMemberRole}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Pilih role" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {availableRoles.map((role) => (
                                                        <SelectItem
                                                            key={role.value}
                                                            value={role.value}
                                                        >
                                                            {role.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError message={errors.role} />
                                        </div>

                                        <Button
                                            type="submit"
                                            data-test="member-create-button"
                                            disabled={processing}
                                        >
                                            Tambah member
                                        </Button>
                                    </>
                                )}
                            </Form>
                        </div>
                    ) : null}

                    <div className="space-y-3">
                        {members.map((member) => (
                            <div
                                key={member.id}
                                data-test="member-row"
                                className="flex items-center justify-between rounded-lg border p-4"
                            >
                                <div className="flex items-center gap-4">
                                    <Avatar className="h-10 w-10">
                                        {member.avatar ? (
                                            <AvatarImage
                                                src={member.avatar}
                                                alt={member.name}
                                            />
                                        ) : null}
                                        <AvatarFallback>
                                            {getInitials(member.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <div className="font-medium">
                                            {member.name}
                                        </div>
                                        <div className="text-sm text-muted-foreground">
                                            {member.email}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    {member.role !== 'owner' &&
                                    permissions.canUpdateMember ? (
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    data-test="member-role-trigger"
                                                >
                                                    {member.role_label}
                                                    <ChevronDown className="ml-2 h-4 w-4 opacity-50" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                {availableRoles.map((role) => (
                                                    <DropdownMenuItem
                                                        key={role.value}
                                                        data-test="member-role-option"
                                                        onSelect={() =>
                                                            updateMemberRole(
                                                                member,
                                                                role.value,
                                                            )
                                                        }
                                                    >
                                                        {role.label}
                                                    </DropdownMenuItem>
                                                ))}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    ) : (
                                        <Badge variant="secondary">
                                            {member.role_label}
                                        </Badge>
                                    )}

                                    {member.role !== 'owner' &&
                                    permissions.canRemoveMember ? (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        data-test="member-remove-button"
                                                        onClick={() =>
                                                            confirmRemoveMember(
                                                                member,
                                                            )
                                                        }
                                                    >
                                                        <X className="h-4 w-4" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p>Remove member</p>
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="space-y-6">
                    <Heading
                        variant="small"
                        title="Branch roles"
                        description="Assign operational roles per branch without crowding the team member list"
                    />

                    {permissions.canUpdateMember ? (
                        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
                            <div className="rounded-lg border p-4">
                                <div className="space-y-3">
                                    <p className="text-sm font-medium">Assign role</p>

                                    {branches.length > 0 && members.length > 0 && branchRoles.length > 0 ? (
                                        <>
                                            <div className="grid gap-2">
                                                <Label>Cabang</Label>
                                                <Select
                                                    value={branchRoleBranchId}
                                                    onValueChange={setBranchRoleBranchId}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Pilih cabang" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {branches.map((branch) => (
                                                            <SelectItem key={branch.id} value={branch.id.toString()}>
                                                                {branch.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label>Member</Label>
                                                <Select
                                                    value={branchRoleMemberId}
                                                    onValueChange={setBranchRoleMemberId}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Pilih member" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {members.map((member) => (
                                                            <SelectItem key={member.id} value={member.id.toString()}>
                                                                {member.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label>Role cabang</Label>
                                                <Select
                                                    value={branchRoleValue}
                                                    onValueChange={setBranchRoleValue}
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Pilih role" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {branchRoles.map((role) => (
                                                            <SelectItem key={role.value} value={role.value}>
                                                                {role.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <Button
                                                type="button"
                                                className="w-full"
                                                onClick={assignBranchRole}
                                                disabled={!branchRoleBranchId || !branchRoleMemberId || !branchRoleValue}
                                            >
                                                Assign role
                                            </Button>
                                        </>
                                    ) : (
                                        <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                                            Tambahkan cabang dan pastikan ada member tim terlebih dahulu untuk mengelola role cabang.
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-3">
                                {branches.map((branch) => {
                                    const memberships = branchMembershipsByBranch[branch.id] ?? [];

                                    return (
                                        <div key={branch.id} className="rounded-lg border p-4">
                                            <div className="mb-3">
                                                <p className="font-medium">{branch.name}</p>
                                                <p className="text-sm text-muted-foreground">
                                                    {memberships.length} role assignment(s)
                                                </p>
                                            </div>

                                            {memberships.length > 0 ? (
                                                <div className="space-y-2">
                                                    {memberships.map((membership) => (
                                                        <div
                                                            key={membership.id}
                                                            className="flex items-center justify-between rounded-md border bg-muted/40 px-3 py-2"
                                                        >
                                                            <div className="text-sm">
                                                                <span className="font-medium">{membership.user_name}</span>
                                                                <span className="text-muted-foreground"> · {membership.role_label}</span>
                                                            </div>

                                                            {permissions.canUpdateMember ? (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    onClick={() =>
                                                                        removeBranchRole(
                                                                            branch.id,
                                                                            membership.id,
                                                                        )
                                                                    }
                                                                >
                                                                    <X className="h-4 w-4" />
                                                                </Button>
                                                            ) : null}
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-sm text-muted-foreground">
                                                    Belum ada role untuk cabang ini.
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            You do not have permission to manage branch roles.
                        </p>
                    )}
                </div>

                {permissions.canDeleteTeam && !team.isPersonal ? (
                    <div className="space-y-6">
                        <Heading
                            variant="small"
                            title="Delete team"
                            description="Permanently delete your team"
                        />
                        <div className="space-y-4 rounded-lg border border-red-100 bg-red-50 p-4 dark:border-red-200/10 dark:bg-red-700/10">
                            <div className="relative space-y-0.5 text-red-600 dark:text-red-100">
                                <p className="font-medium">Warning</p>
                                <p className="text-sm">
                                    Please proceed with caution, this cannot be
                                    undone.
                                </p>
                            </div>
                            <Button
                                variant="destructive"
                                data-test="delete-team-button"
                                onClick={() => setDeleteDialogOpen(true)}
                            >
                                Delete team
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>

            <RemoveMemberModal
                team={team}
                member={memberToRemove}
                open={removeMemberDialogOpen}
                onOpenChange={setRemoveMemberDialogOpen}
            />

            {permissions.canDeleteTeam && !team.isPersonal ? (
                <DeleteTeamModal
                    team={team}
                    open={deleteDialogOpen}
                    onOpenChange={setDeleteDialogOpen}
                />
            ) : null}
        </>
    );
}

TeamEdit.layout = (props: { team: { name: string; slug: string } }) => ({
    breadcrumbs: [
        {
            title: 'Teams',
            href: index(),
        },
        {
            title: props.team.name,
            href: edit(props.team.slug),
        },
    ],
});
