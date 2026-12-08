import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Alert, Field, PageHeader, RoleBadge, Spinner } from '../components/ui'
import { formatDate } from '../utils/format'

export default function Profile() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({
    fullName: user.fullName, department: user.department ?? '', phoneNumber: user.phoneNumber ?? '', specialization: user.specialization ?? '',
  })
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [msg, setMsg] = useState({ profile: null, password: null })
  const [busy, setBusy] = useState('')

  const saveProfile = async (e) => {
    e.preventDefault()
    setBusy('profile')
    try {
      const { data } = await api.put('/profile', form)
      setUser(data)
      setMsg((m) => ({ ...m, profile: { type: 'success', text: 'Profile saved.' } }))
    } catch (err) {
      setMsg((m) => ({ ...m, profile: { type: 'error', text: errorMessage(err) } }))
    } finally { setBusy('') }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (pw.newPassword !== pw.confirm) {
      return setMsg((m) => ({ ...m, password: { type: 'error', text: 'New passwords do not match.' } }))
    }
    setBusy('password')
    try {
      await api.put('/profile/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword })
      setPw({ currentPassword: '', newPassword: '', confirm: '' })
      setMsg((m) => ({ ...m, password: { type: 'success', text: 'Password changed.' } }))
    } catch (err) {
      setMsg((m) => ({ ...m, password: { type: 'error', text: errorMessage(err) } }))
    } finally { setBusy('') }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My profile" subtitle={`Member since ${formatDate(user.createdAt, false)}`} />

      <form onSubmit={saveProfile} className="card space-y-5 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Personal information</h2>
          <RoleBadge role={user.role} />
        </div>
        {msg.profile && <Alert type={msg.profile.type}>{msg.profile.text}</Alert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name"><input className="input" required minLength={2} value={form.fullName} onChange={set('fullName')} /></Field>
          <Field label="Email" hint="Contact an administrator to change your email."><input className="input" disabled value={user.email} /></Field>
          <Field label="Department"><input className="input" value={form.department} onChange={set('department')} /></Field>
          <Field label="Phone"><input className="input" value={form.phoneNumber} onChange={set('phoneNumber')} /></Field>
          {user.role === 'Technician' && (
            <Field label="Specialization"><input className="input" value={form.specialization} onChange={set('specialization')}
              placeholder="e.g. Networking, Hardware" /></Field>
          )}
        </div>
        <div className="flex justify-end">
          <button className="btn-primary" disabled={busy === 'profile'}>
            {busy === 'profile' && <Spinner className="h-4 w-4 text-white" />} Save profile
          </button>
        </div>
      </form>

      <form onSubmit={savePassword} className="card mt-6 space-y-5 p-6">
        <h2 className="font-semibold text-slate-900">Change password</h2>
        {msg.password && <Alert type={msg.password.type}>{msg.password.text}</Alert>}
        <Field label="Current password">
          <input className="input" type="password" required autoComplete="current-password" value={pw.currentPassword}
            onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="New password" hint="At least 8 characters.">
            <input className="input" type="password" required minLength={8} autoComplete="new-password" value={pw.newPassword}
              onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          </Field>
          <Field label="Confirm new password">
            <input className="input" type="password" required autoComplete="new-password" value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
          </Field>
        </div>
        <div className="flex justify-end">
          <button className="btn-primary" disabled={busy === 'password'}>
            {busy === 'password' && <Spinner className="h-4 w-4 text-white" />} Change password
          </button>
        </div>
      </form>
    </div>
  )
}
