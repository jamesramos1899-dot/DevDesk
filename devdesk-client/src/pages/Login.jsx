import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api/client'
import { Alert, Field, Spinner } from '../components/ui'
import AuthShell from './AuthShell'

const DEMO = [
  { role: 'Admin', email: 'admin@devdesk.local' },
  { role: 'Technician', email: 'tech@devdesk.local' },
  { role: 'Employee', email: 'employee@devdesk.local' },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(form.email, form.password)
      navigate('/')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Welcome back. Sign in to your DevDesk account."
      footer={<>New employee? <Link to="/register" className="font-medium text-indigo-600 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        {params.get('expired') && <Alert type="info">Your session expired. Please sign in again.</Alert>}
        <Alert>{error}</Alert>
        <Field label="Email">
          <input className="input" type="email" autoComplete="email" required value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password">
          <input className="input" type="password" autoComplete="current-password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />} Sign in
        </button>
      </form>

      {import.meta.env.DEV && (
        <div className="mt-8 rounded-lg border border-dashed border-slate-300 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Demo accounts · password Password@123</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <button key={d.email} type="button" className="btn-secondary px-3 py-1 text-xs"
                onClick={() => setForm({ email: d.email, password: 'Password@123' })}>
                {d.role}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  )
}
