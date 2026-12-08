import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Alert, EmptyState, Field, Modal, PageHeader, PageLoader, RoleBadge, Spinner } from '../../components/ui'
import { ROLES, formatDate } from '../../utils/format'

const EMPTY = { fullName: '', email: '', role: 'Employee', department: '', phoneNumber: '', specialization: '', isActive: true, password: '' }

export default function Users() {
  const { user: me } = useAuth()
  const [users, setUsers] = useState(null)
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null) // null | {} (new) | user
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [flash, setFlash] = useState({ type: 'success', text: '' })

  const load = useCallback(() => {
    api.get('/users', { params: { role: role || undefined, search: search || undefined } })
      .then((r) => setUsers(r.data))
      .catch((e) => setFlash({ type: 'error', text: errorMessage(e) }))
  }, [role, search])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  const remove = async () => {
    try {
      const res = await api.delete(`/users/${confirmDelete.id}`)
      setFlash({ type: 'success', text: res.data?.message ?? 'User deleted.' })
      load()
    } catch (e) {
      setFlash({ type: 'error', text: errorMessage(e) })
    } finally { setConfirmDelete(null) }
  }

  const counts = (users ?? []).reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] ?? 0) + 1 }), {})

  return (
    <>
      <PageHeader title="Users" subtitle="Manage employees, technicians and administrators."
        actions={<button className="btn-primary" onClick={() => setEditing({})}>+ Add user</button>} />

      <div className="mb-4"><Alert type={flash.type} onClose={() => setFlash({ ...flash, text: '' })}>{flash.text}</Alert></div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <input className="input max-w-xs" placeholder="Search name, email, department…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {['', ...ROLES].map((r) => (
              <button key={r} onClick={() => setRole(r)}
                className={`rounded-md px-3 py-1 text-sm ${role === r ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600'}`}>
                {r ? `${r}s` : 'All'}{!role && r && counts[r] ? ` (${counts[r]})` : ''}
              </button>
            ))}
          </div>
        </div>

        {!users ? <PageLoader /> : users.length === 0 ? <EmptyState title="No users found" /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="th">Name</th><th className="th">Role</th><th className="th">Department</th>
                  <th className="th">Status</th><th className="th">Joined</th><th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {users.map((u) => (
                  <tr key={u.id} className={u.isActive ? '' : 'bg-slate-50/60 text-slate-400'}>
                    <td className="td">
                      <p className="font-medium text-slate-900">{u.fullName}{u.id === me.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="td"><RoleBadge role={u.role} />
                      {u.specialization && <p className="mt-1 text-xs text-slate-500">{u.specialization}</p>}</td>
                    <td className="td text-slate-600">{u.department || '—'}</td>
                    <td className="td">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${u.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${u.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="td whitespace-nowrap text-slate-500">{formatDate(u.createdAt, false)}</td>
                    <td className="td whitespace-nowrap text-right">
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(u)}>Edit</button>
                      {u.id !== me.id && (
                        <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => setConfirmDelete(u)}>Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UserModal user={editing} isSelf={editing?.id === me.id} onClose={() => setEditing(null)}
        onSaved={(text) => { setEditing(null); setFlash({ type: 'success', text }); load() }} />

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete user?"
        footer={<>
          <button className="btn-secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
          <button className="btn-danger" onClick={remove}>Delete</button>
        </>}>
        <p className="text-sm text-slate-600">
          Delete <strong>{confirmDelete?.fullName}</strong>? Users with ticket history are deactivated instead, so their tickets stay on record.
        </p>
      </Modal>
    </>
  )
}

function UserModal({ user, isSelf, onClose, onSaved }) {
  const isNew = user && !user.id
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user) return
    setError('')
    setForm(user.id ? {
      ...EMPTY, ...user, department: user.department ?? '', phoneNumber: user.phoneNumber ?? '', specialization: user.specialization ?? '', password: '',
    } : EMPTY)
  }, [user])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (isNew) {
        await api.post('/users', form)
        onSaved(`${form.fullName} was added as ${form.role}.`)
      } else {
        const { password, ...rest } = form
        await api.put(`/users/${user.id}`, { ...rest, newPassword: password || null })
        onSaved(`${form.fullName} was updated.`)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally { setBusy(false) }
  }

  return (
    <Modal open={!!user} onClose={onClose} title={isNew ? 'Add user' : 'Edit user'}
      footer={<>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" form="user-form" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />} {isNew ? 'Create user' : 'Save changes'}
        </button>
      </>}>
      <form id="user-form" onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Full name"><input className="input" required minLength={2} value={form.fullName} onChange={set('fullName')} /></Field>
        <Field label="Email"><input className="input" type="email" required value={form.email} onChange={set('email')} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role">
            <select className="input" value={form.role} onChange={set('role')} disabled={isSelf}>
              {ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Department"><input className="input" value={form.department} onChange={set('department')} /></Field>
          <Field label="Phone"><input className="input" value={form.phoneNumber} onChange={set('phoneNumber')} /></Field>
          {form.role === 'Technician' && (
            <Field label="Specialization"><input className="input" value={form.specialization} onChange={set('specialization')} /></Field>
          )}
        </div>
        <Field label={isNew ? 'Password' : 'Reset password'} hint={isNew ? 'At least 8 characters.' : 'Leave blank to keep the current password.'}>
          <input className="input" type="password" autoComplete="new-password" required={isNew} minLength={8}
            value={form.password} onChange={set('password')} />
        </Field>
        {!isNew && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="accent-indigo-600" checked={form.isActive} onChange={set('isActive')} disabled={isSelf} />
            Account is active (inactive users cannot sign in)
          </label>
        )}
      </form>
    </Modal>
  )
}
