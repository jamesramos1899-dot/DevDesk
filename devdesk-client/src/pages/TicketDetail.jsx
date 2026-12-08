import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Alert, Field, Modal, PageLoader, PriorityBadge, RoleBadge, Spinner, StatusBadge } from '../components/ui'
import AssignModal from '../components/AssignModal'
import { STATUSES, formatDate, label, ticketNo, timeAgo } from '../utils/format'

const TECH_STATUSES = ['InProgress', 'OnHold', 'Resolved']

export default function TicketDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [ticket, setTicket] = useState(null)
  const [error, setError] = useState('')
  const [flash, setFlash] = useState(location.state?.flash ?? '')
  const [assignOpen, setAssignOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setTicket(null)
    api.get(`/tickets/${id}`).then((r) => setTicket(r.data)).catch((e) => setError(
      e.response?.status === 404 ? 'Ticket not found, or you do not have access to it.' : errorMessage(e)))
  }, [id])

  // clear router flash state so it does not reappear on refresh
  useEffect(() => { if (location.state?.flash) navigate(location.pathname, { replace: true, state: null }) }, [location, navigate])

  if (error && !ticket) return <Alert>{error}</Alert>
  if (!ticket) return <PageLoader />

  const isOwner = ticket.createdBy.id === user.id
  const isAssignee = ticket.assignedTo?.id === user.id
  const isAdmin = user.role === 'Admin'
  const isPending = ticket.status === 'Pending'
  const isFinal = ['Closed', 'Cancelled'].includes(ticket.status)
  const canUpdateStatus = isAdmin || (user.role === 'Technician' && isAssignee && !isFinal)

  const updated = (data, message) => { setTicket(data); setFlash(message); setError('') }

  const cancelTicket = async () => {
    setBusy(true)
    try {
      updated((await api.post(`/tickets/${id}/cancel`)).data, 'Ticket cancelled.')
    } catch (e) {
      setError(errorMessage(e))
    } finally { setBusy(false); setCancelOpen(false) }
  }

  return (
    <>
      <div className="mb-4">
        <button onClick={() => navigate(-1)} className="text-sm text-slate-500 hover:text-slate-700">← Back</button>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{ticketNo(ticket.id)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{ticket.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{ticket.categoryName}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwner && isPending && (
            <>
              <Link to={`/tickets/${id}/edit`} className="btn-secondary">Edit</Link>
              <button className="btn-secondary text-red-600" onClick={() => setCancelOpen(true)}>Cancel ticket</button>
            </>
          )}
          {isAdmin && !isFinal && (
            <button className="btn-primary" onClick={() => setAssignOpen(true)}>
              {ticket.assignedTo ? 'Reassign' : 'Assign technician'}
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 space-y-2">
        <Alert type="success" onClose={() => setFlash('')}>{flash}</Alert>
        <Alert onClose={() => setError('')}>{error}</Alert>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Description</h2>
            <p className="whitespace-pre-wrap text-slate-800">{ticket.description}</p>
          </section>

          {ticket.solution && (
            <section className="card border-emerald-200 bg-emerald-50/50 p-6">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">Solution</h2>
              <p className="whitespace-pre-wrap text-slate-800">{ticket.solution}</p>
            </section>
          )}

          {canUpdateStatus && <StatusPanel key={ticket.status} ticket={ticket} isAdmin={isAdmin} onUpdated={updated} />}

          <Activity ticket={ticket} onUpdated={updated} />
        </div>

        <aside className="space-y-6">
          <section className="card p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Details</h2>
            <dl className="space-y-3 text-sm">
              <Row label="Requester">
                {ticket.createdBy.fullName}
                <span className="block text-xs font-normal text-slate-500">{ticket.createdBy.email}</span>
              </Row>
              <Row label="Department">{ticket.createdByDepartment || '—'}</Row>
              <Row label="Technician">
                {ticket.assignedTo ? ticket.assignedTo.fullName : <span className="font-normal italic text-slate-400">Not assigned yet</span>}
              </Row>
              <Row label="Submitted">{formatDate(ticket.createdAt)}</Row>
              {ticket.assignedAt && <Row label="Assigned">{formatDate(ticket.assignedAt)}</Row>}
              {ticket.resolvedAt && <Row label="Resolved">{formatDate(ticket.resolvedAt)}</Row>}
              {ticket.closedAt && <Row label="Closed">{formatDate(ticket.closedAt)}</Row>}
              <Row label="Last update">{timeAgo(ticket.updatedAt)}</Row>
            </dl>
          </section>
          <Progress status={ticket.status} />
        </aside>
      </div>

      {isAdmin && (
        <AssignModal ticket={assignOpen ? ticket : null} onClose={() => setAssignOpen(false)}
          onAssigned={(data) => { setAssignOpen(false); updated(data, `Ticket assigned to ${data.assignedTo.fullName}.`) }} />
      )}

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this ticket?"
        footer={<>
          <button className="btn-secondary" onClick={() => setCancelOpen(false)}>Keep ticket</button>
          <button className="btn-danger" onClick={cancelTicket} disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />} Cancel ticket
          </button>
        </>}>
        <p className="text-sm text-slate-600">IT will no longer work on this request. This cannot be undone.</p>
      </Modal>
    </>
  )
}

function Row({ label: text, children }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{text}</dt>
      <dd className="mt-0.5 font-medium text-slate-800">{children}</dd>
    </div>
  )
}

function Progress({ status }) {
  if (status === 'Cancelled') return null
  const steps = ['Pending', 'Assigned', 'InProgress', 'Resolved', 'Closed']
  const idx = status === 'OnHold' ? 2 : steps.indexOf(status)
  return (
    <section className="card p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Progress</h2>
      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-sm">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
              i < idx ? 'bg-indigo-600 text-white' : i === idx ? 'bg-indigo-100 text-indigo-700 ring-2 ring-indigo-600' : 'bg-slate-100 text-slate-400'}`}>
              {i < idx ? '✓' : i + 1}
            </span>
            <span className={i <= idx ? 'font-medium text-slate-900' : 'text-slate-400'}>
              {s === 'InProgress' && status === 'OnHold' ? 'In Progress (on hold)' : label(s)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function StatusPanel({ ticket, isAdmin, onUpdated }) {
  const options = isAdmin ? STATUSES : TECH_STATUSES
  const [form, setForm] = useState({
    status: options.includes(ticket.status) ? ticket.status : 'InProgress',
    solution: ticket.solution ?? '',
    remark: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.put(`/tickets/${ticket.id}/status`, form)
      onUpdated(data, `Ticket updated — status is now ${label(data.status)}.`)
      setForm((f) => ({ ...f, remark: '' }))
    } catch (err) {
      setError(errorMessage(err))
    } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {isAdmin ? 'Update status' : 'Work on this ticket'}
      </h2>
      <Alert>{error}</Alert>
      <Field label="Status">
        <div className="flex flex-wrap gap-2">
          {options.map((s) => (
            <button type="button" key={s} onClick={() => setForm({ ...form, status: s })}
              className={`rounded-lg border px-3 py-1.5 text-sm ${form.status === s
                ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
              {label(s)}
            </button>
          ))}
        </div>
      </Field>
      <Field label={`Solution${form.status === 'Resolved' ? ' (required)' : ''}`} hint="Shown to the employee once the ticket is resolved.">
        <textarea className="input min-h-24" value={form.solution} required={form.status === 'Resolved'} maxLength={4000}
          onChange={(e) => setForm({ ...form, solution: e.target.value })} placeholder="What was done to fix the problem?" />
      </Field>
      <Field label="Remark (optional)">
        <input className="input" value={form.remark} maxLength={2000} onChange={(e) => setForm({ ...form, remark: e.target.value })}
          placeholder="Add a note to the activity log" />
      </Field>
      <div className="flex justify-end">
        <button className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save update</button>
      </div>
    </form>
  )
}

function Activity({ ticket, onUpdated }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!message.trim()) return
    setBusy(true)
    try {
      const { data } = await api.post(`/tickets/${ticket.id}/remarks`, { message })
      onUpdated(data, '')
      setMessage('')
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    } finally { setBusy(false) }
  }

  return (
    <section className="card p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Activity &amp; remarks</h2>
      {ticket.remarks.length === 0 && <p className="mb-4 text-sm text-slate-400">No activity yet.</p>}
      <ol className="space-y-4">
        {ticket.remarks.map((r) => r.isSystem ? (
          <li key={r.id} className="flex items-center gap-3 text-xs text-slate-500">
            <span className="h-2 w-2 shrink-0 rounded-full bg-slate-300" />
            <span>{r.message} <span className="text-slate-400">· {r.authorName} · {timeAgo(r.createdAt)}</span></span>
          </li>
        ) : (
          <li key={r.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium text-slate-900">{r.authorName}</span>
              <RoleBadge role={r.authorRole} />
              <span className="text-xs text-slate-400" title={formatDate(r.createdAt)}>{timeAgo(r.createdAt)}</span>
            </div>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{r.message}</p>
          </li>
        ))}
      </ol>
      {ticket.status !== 'Cancelled' && (
        <form onSubmit={submit} className="mt-5 space-y-2">
          <Alert>{error}</Alert>
          <textarea className="input min-h-20" placeholder="Write a remark or reply…" value={message}
            onChange={(e) => setMessage(e.target.value)} maxLength={2000} />
          <div className="flex justify-end">
            <button className="btn-secondary" disabled={busy || !message.trim()}>
              {busy && <Spinner className="h-4 w-4" />} Add remark
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
