import { useState, useMemo } from 'react'
import { Head, Link, usePage, router, useForm } from '@inertiajs/react'
import Heading from '@/components/heading'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import InputError from '@/components/input-error'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import { ChevronLeft, Trash2, UserPlus, Pencil, ChevronDown } from 'lucide-react'

export default function BranchUsersPage() {
  const { branch, users, addable_users = [], available_roles, available_permissions } = usePage().props as any

  const [selectedAddUser, setSelectedAddUser] = useState<number | null>(null)
  const [editingUserId, setEditingUserId] = useState<number | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [rowsPerPage, setRowsPerPage] = useState<10 | 25 | 50>(10)
  const [page, setPage] = useState(1)
  const [addMode, setAddMode] = useState<'existing' | 'new'>('existing')

  const addUserForm = useForm({
    user_id: '',
    email: '',
    name: '',
    password: '',
    password_confirmation: '',
    roles: [] as number[],
    permissions: [] as number[],
  })

  const editForm = useForm({
    roles: [] as number[],
    permissions: [] as number[],
  })

  const filteredUsers = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase()
    return keyword === ''
      ? users
      : users.filter((user: any) =>
          [user.name, user.email].join(' ').toLowerCase().includes(keyword)
        )
  }, [searchQuery, users])

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / rowsPerPage))
  const currentPage = Math.min(page, totalPages)

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage
    return filteredUsers.slice(start, start + rowsPerPage)
  }, [currentPage, rowsPerPage, filteredUsers])

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (addMode === 'existing') {
      if (!selectedAddUser) {
        toast.error('Pilih pengguna terlebih dahulu')
        return
      }
      addUserForm.setData('user_id', String(selectedAddUser))
    } else {
      if (!addUserForm.data.email || !addUserForm.data.name || !addUserForm.data.password) {
        toast.error('Email, nama, dan password wajib diisi')
        return
      }
    }

    addUserForm.post(`/branches/${branch.slug}/users`, {
      onSuccess: () => {
        toast.success('Anggota berhasil ditambahkan')
        setSelectedAddUser(null)
        setAddMode('existing')
        addUserForm.reset()
        router.reload()
      },
      onError: (errors: any) => {
        const errorMessage = Object.values(errors)[0] as string || 'Gagal menambahkan anggota'
        toast.error(errorMessage)
      },
    })
  }

  const handleEditUser = (userId: number) => {
    const user = users.find((u: any) => u.id === userId)
    if (user) {
      setEditingUserId(userId)
      editForm.setData({
        roles: user.roles.map((role: string) => available_roles.find((r: any) => r.name === role)?.id).filter(Boolean),
        permissions: user.direct_permissions.map((perm: string) => available_permissions.find((p: any) => p.name === perm)?.id).filter(Boolean),
      })
    }
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingUserId) {
      editForm.patch(`/branches/${branch.slug}/users/${editingUserId}`, {
        onSuccess: () => {
          toast.success('Peran & izin berhasil diperbarui')
          setEditingUserId(null)
          router.reload()
        },
        onError: (errors) => {
          toast.error(Object.values(errors)[0] as string || 'Gagal memperbarui')
        },
      })
    }
  }

  const handleDeleteUser = (userId: number) => {
    const deleteForm = useForm({})
    deleteForm.delete(`/branches/${branch.slug}/users/${userId}`, {
      onSuccess: () => {
        toast.success('Anggota berhasil dihapus')
        setDeleteConfirm(null)
        router.reload()
      },
      onError: (errors) => {
        toast.error(Object.values(errors)[0] as string || 'Gagal menghapus anggota')
      },
    })
  }

  return (
    <>
      <Head title={`${branch.name} - Anggota`} />

      <div className="space-y-6 p-4 md:p-6">
        {/* Header */}
        <section className="rounded-2xl border border-[#efd3d8] bg-[linear-gradient(140deg,#ffffff_0%,#fff6f8_100%)] p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <Link href="/branches" className="text-neutral-500 hover:text-[#b11226]">
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <Heading
                variant="small"
                title={branch.name}
                description="Kelola anggota cabang, peran, dan izin operasional."
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
              <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">total anggota</p>
              <p className="mt-1 text-2xl font-semibold text-[#1d1d1d]">{users.length}</p>
            </article>
            <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
              <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">peran tersedia</p>
              <p className="mt-1 text-2xl font-semibold text-[#b11226]">{available_roles.length}</p>
            </article>
            <article className="rounded-xl border border-[#efd3d8] bg-white px-4 py-3">
              <p className="text-xs uppercase tracking-[0.12em] text-neutral-500">izin tersedia</p>
              <p className="mt-1 text-2xl font-semibold text-[#b11226]">{available_permissions.length}</p>
            </article>
          </div>
        </section>

        {/* Add Member Section */}
        <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#1d1d1d]">Tambah Anggota</h2>
              <p className="text-sm text-neutral-600">Pilih atau buat anggota baru, tentukan peran serta izin mereka.</p>
            </div>
          </div>

          {/* Tab Toggle */}
          <div className="flex gap-2 mb-6 border-b border-[#efd3d8]">
            <button
              onClick={() => {
                setAddMode('existing')
                addUserForm.reset()
              }}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
                addMode === 'existing'
                  ? 'border-[#b11226] text-[#b11226]'
                  : 'border-transparent text-neutral-600 hover:text-[#b11226]'
              }`}
            >
              Pilih Pengguna Existing
            </button>
            <button
              onClick={() => {
                setAddMode('new')
                addUserForm.reset()
              }}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
                addMode === 'new'
                  ? 'border-[#b11226] text-[#b11226]'
                  : 'border-transparent text-neutral-600 hover:text-[#b11226]'
              }`}
            >
              Buat Karyawan Baru
            </button>
          </div>

          <form onSubmit={handleAddUser} className="space-y-4">
            {/* Existing User Mode */}
            {addMode === 'existing' && addable_users.length > 0 && (
              <div className="grid gap-2">
                <Label htmlFor="user-select">Pilih Pengguna</Label>
                <select
                  id="user-select"
                  value={selectedAddUser || ''}
                  onChange={(e) => setSelectedAddUser(e.target.value ? Number(e.target.value) : null)}
                  className="h-10 rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20"
                >
                  <option value="">-- Pilih pengguna --</option>
                  {addable_users.map((user: any) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.email})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* New User Mode */}
            {addMode === 'new' && (
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="new-name">Nama Lengkap</Label>
                  <Input
                    id="new-name"
                    type="text"
                    placeholder="Contoh: Budi Santoso"
                    value={addUserForm.data.name}
                    onChange={(e) => addUserForm.setData('name', e.target.value)}
                    className="rounded-md border border-[#ebd5d9]"
                  />
                  {addUserForm.errors.name && <InputError message={addUserForm.errors.name} />}
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="new-email">Email</Label>
                  <Input
                    id="new-email"
                    type="email"
                    placeholder="budi@example.com"
                    value={addUserForm.data.email}
                    onChange={(e) => addUserForm.setData('email', e.target.value)}
                    className="rounded-md border border-[#ebd5d9]"
                  />
                  {addUserForm.errors.email && <InputError message={addUserForm.errors.email} />}
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="new-password">Password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    placeholder="Minimal 8 karakter"
                    value={addUserForm.data.password}
                    onChange={(e) => addUserForm.setData('password', e.target.value)}
                    className="rounded-md border border-[#ebd5d9]"
                  />
                  {addUserForm.errors.password && <InputError message={addUserForm.errors.password} />}
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="new-password-confirm">Konfirmasi Password</Label>
                  <Input
                    id="new-password-confirm"
                    type="password"
                    placeholder="Ulang password"
                    value={addUserForm.data.password_confirmation}
                    onChange={(e) => addUserForm.setData('password_confirmation', e.target.value)}
                    className="rounded-md border border-[#ebd5d9]"
                  />
                </div>
              </div>
            )}

            {(addMode === 'existing' && addable_users.length === 0) ? (
              <div className="rounded-lg border border-[#f0c8ce] bg-[#fdeef1] p-4 text-sm text-[#8e1b2f]">
                Semua pengguna sistem sudah menjadi anggota cabang ini. Buat pengguna baru dengan pilihan tab di atas.
              </div>
            ) : null}

            {available_roles.length > 0 && (
              <div className="grid gap-2">
                <Label>Peran</Label>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {available_roles.map((role: any) => (
                    <label key={role.id} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={addUserForm.data.roles.includes(role.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            addUserForm.setData('roles', [...addUserForm.data.roles, role.id])
                          } else {
                            addUserForm.setData('roles', addUserForm.data.roles.filter(id => id !== role.id))
                          }
                        }}
                      />
                      <span className="text-sm text-neutral-700">{role.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {available_permissions.length > 0 && (
              <div className="grid gap-2">
                <Label>Izin Khusus (Opsional)</Label>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {available_permissions.map((permission: any) => (
                    <label key={permission.id} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={addUserForm.data.permissions.includes(permission.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            addUserForm.setData('permissions', [...addUserForm.data.permissions, permission.id])
                          } else {
                            addUserForm.setData('permissions', addUserForm.data.permissions.filter(id => id !== permission.id))
                          }
                        }}
                      />
                      <span className="text-sm text-neutral-700">{permission.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <Button
                type="submit"
                className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                disabled={
                  addUserForm.processing ||
                  (addMode === 'existing' && !selectedAddUser) ||
                  (addMode === 'new' && (!addUserForm.data.email || !addUserForm.data.name || !addUserForm.data.password))
                }
              >
                <UserPlus className="size-4" />
                {addUserForm.processing ? 'Menambahkan...' : 'Tambah Anggota'}
              </Button>
            </div>
          </form>
        </section>

        {/* Members List Section */}
        <section className="rounded-2xl border border-[#efd3d8] bg-white p-5 md:p-6">
          <div className="mb-4 flex items-center gap-2">
            <div className="rounded-lg bg-[#fdeef1] p-2 text-[#b11226]">
              <UserPlus className="size-4" />
            </div>
            <h2 className="text-lg font-semibold text-[#1d1d1d]">Daftar Anggota</h2>
          </div>

          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="grid w-full flex-1 gap-2">
              <Label htmlFor="member_search">Cari</Label>
              <Input
                id="member_search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value)
                  setPage(1)
                }}
                placeholder="Cari nama atau email..."
                className="w-full"
              />
            </div>

            <div className="grid w-full gap-2 md:w-auto md:shrink-0">
              <Label htmlFor="member_rows">Tampil</Label>
              <select
                id="member_rows"
                value={rowsPerPage}
                onChange={(event) => {
                  setRowsPerPage(Number(event.target.value) as 10 | 25 | 50)
                  setPage(1)
                }}
                className="h-10 w-full rounded-md border border-[#ebd5d9] bg-white px-3 text-sm text-[#1f2937] outline-none focus-visible:border-[#b11226] focus-visible:ring-3 focus-visible:ring-[#b11226]/20 md:min-w-[100px]"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <p className="mb-3 text-xs text-neutral-500">
            Menampilkan {paginatedUsers.length} dari {filteredUsers.length} data.
          </p>

          {filteredUsers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#e8c6cc] bg-[#fff8f9] px-4 py-6 text-sm text-neutral-600">
              Belum ada anggota. Mulai dengan menambahkan anggota pertama.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-[#e8c6cc]">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="bg-[#fff7f9]">
                    <tr className="border-b border-[#efd3d8] text-left text-xs uppercase tracking-[0.08em] text-neutral-500">
                      <th className="px-3 py-2">Nama</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Peran</th>
                      <th className="px-3 py-2">Izin</th>
                      <th className="px-3 py-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedUsers.map((user: any) => (
                      <tr
                        key={user.id}
                        className="border-b border-[#f2dee2] align-top last:border-b-0 hover:bg-[#fffafb]"
                      >
                        <td className="px-3 py-3 font-medium text-[#1d1d1d]">
                          <div className="flex items-center gap-2">
                            {user.name}
                            {user.is_owner && (
                              <Badge className="bg-[#fdeef1] text-[#b11226]">Owner</Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-neutral-700">{user.email}</td>
                        <td className="px-3 py-3">
                          {user.roles && user.roles.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {user.roles.map((role: string) => (
                                <Badge key={role} className="bg-blue-100 text-blue-800">
                                  {role}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-neutral-500">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {user.direct_permissions && user.direct_permissions.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {user.direct_permissions.map((perm: string) => (
                                <Badge key={perm} className="bg-green-100 text-green-800">
                                  {perm}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-neutral-500">-</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {!user.is_owner && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button type="button" variant="outline" size="sm">
                                  Action
                                  <ChevronDown className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEditUser(user.id)}>
                                  <Pencil className="size-4" />
                                  Edit Peran & Izin
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setDeleteConfirm(user.id)} className="text-rose-700">
                                  <Trash2 className="size-4" />
                                  Hapus
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between">
                  <Button
                    variant="outline"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    Prev
                  </Button>
                  <span className="text-sm text-neutral-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Edit Dialog */}
      {editingUserId !== null && (
        <Dialog open={editingUserId !== null} onOpenChange={() => setEditingUserId(null)}>
          <DialogContent className="border-[#efd3d8] bg-white sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Edit Peran & Izin</DialogTitle>
              <DialogDescription>
                {users.find((u: any) => u.id === editingUserId)?.name}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              {available_roles.length > 0 && (
                <div className="grid gap-2">
                  <Label>Peran</Label>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {available_roles.map((role: any) => (
                      <label key={role.id} className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={editForm.data.roles.includes(role.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              editForm.setData('roles', [...editForm.data.roles, role.id])
                            } else {
                              editForm.setData('roles', editForm.data.roles.filter(id => id !== role.id))
                            }
                          }}
                        />
                        <span className="text-sm text-neutral-700">{role.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {available_permissions.length > 0 && (
                <div className="grid gap-2">
                  <Label>Izin Khusus (Opsional)</Label>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                    {available_permissions.map((permission: any) => (
                      <label key={permission.id} className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={editForm.data.permissions.includes(permission.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              editForm.setData('permissions', [...editForm.data.permissions, permission.id])
                            } else {
                              editForm.setData('permissions', editForm.data.permissions.filter(id => id !== permission.id))
                            }
                          }}
                        />
                        <span className="text-sm text-neutral-700">{permission.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUserId(null)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  className="bg-[#b11226] text-white hover:bg-[#920f1f]"
                  disabled={editForm.processing}
                >
                  {editForm.processing ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Dialog */}
      <AlertDialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent className="border-[#efd3d8] bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Anggota</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus anggota ini dari cabang? Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex gap-3 justify-end">
            <AlertDialogCancel className="border-[#efd3d8] hover:bg-[#f5f5f5]">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                if (deleteConfirm) {
                  handleDeleteUser(deleteConfirm)
                }
              }}
            >
              Hapus
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
