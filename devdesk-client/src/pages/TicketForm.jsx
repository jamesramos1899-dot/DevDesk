import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { Alert, Field, PageHeader, PageLoader, Spinner } from '../components/ui'
import { PRIORITIES, ticketNo } from '../utils/format'

const PRIORITY_HELP = {
  Low: 'Minor inconvenience, a workaround exists.',
  Medium: 'Affects my work but I can continue.',
  High: 'Blocks my work or affects several people.',
  Critical: 'Business-critical outage or security issue.',
}

/** Create a ticket, or edit one (route /tickets/:id/edit) while it is still Pending. */
export default function TicketForm() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()
  const [categories, setCategories] = useState(null)
  const [form, setForm] = useState({ title: '', description: '', categoryId: '', priority: 'Medium' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(editing)

  useEffect(() => {
    Promise.all([api.get('/categories'), editing ? api.get(`/tickets/${id}`) : null])
      .then(([cats, ticket]) => {
        let list = cats.data
        if (ticket) {
          const t = ticket.data
          if (t.status !== 'Pending') setError('This ticket can no longer be edited because it is not pending.')
          setForm({ title: t.title, description: t.description, categoryId: t.categoryId, priority: t.priority })
          // keep an inactive category selectable for the existing ticket
          if (!list.some((c) => c.id === t.categoryId)) list = [...list, { id: t.categoryId, name: t.categoryName }]
        }
        setCategories(list)
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [editing, id])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = { ...form, categoryId: Number(form.categoryId) }
      const { data } = editing ? await api.put(`/tickets/${id}`, payload) : await api.post('/tickets', payload)
      navigate(`/tickets/${data.id}`, { state: { flash: editing ? 'Ticket updated.' : 'Ticket submitted. IT will review it shortly.' } })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (loading || !categories) return error ? <Alert>{error}</Alert> : <PageLoader />

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={editing ? `Edit ticket ${ticketNo(id)}` : 'Submit a support ticket'}
        subtitle={editing ? 'You can edit a ticket until it is assigned to a technician.' : 'Describe the problem and IT will get back to you.'}
      />
      <form onSubmit={submit} className="card space-y-5 p-6">
        <Alert>{error}</Alert>
        <Field label="Subject">
          <input className="input" required minLength={5} maxLength={150} value={form.title} onChange={set('title')}
            placeholder="e.g. Laptop will not connect to Wi-Fi" />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category">
            <select className="input" required value={form.categoryId} onChange={set('categoryId')}>
              <option value="" disabled>Select a category…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {form.categoryId && (
              <p className="mt-1 text-xs text-slate-500">{categories.find((c) => String(c.id) === String(form.categoryId))?.description}</p>
            )}
          </Field>
          <Field label="Priority">
            <select className="input" value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
            <p className="mt-1 text-xs text-slate-500">{PRIORITY_HELP[form.priority]}</p>
          </Field>
        </div>

        <Field label="Description" hint="Include what happened, any error messages, and what you already tried.">
          <textarea className="input min-h-40" required minLength={10} maxLength={4000} value={form.description} onChange={set('description')} />
        </Field>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-5">
          <Link to={editing ? `/tickets/${id}` : '/tickets'} className="btn-secondary">Cancel</Link>
          <button className="btn-primary" disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />} {editing ? 'Save changes' : 'Submit ticket'}
          </button>
        </div>
      </form>
    </div>
  )
}
