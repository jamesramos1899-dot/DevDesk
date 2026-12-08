import { useEffect } from 'react'
import { label } from '../utils/format'

const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  Assigned: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  InProgress: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
  OnHold: 'bg-orange-50 text-orange-800 ring-orange-600/20',
  Resolved: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  Closed: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  Cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
}
const STATUS_DOT = {
  Pending: 'bg-amber-500', Assigned: 'bg-sky-500', InProgress: 'bg-indigo-500', OnHold: 'bg-orange-500',
  Resolved: 'bg-emerald-500', Closed: 'bg-slate-400', Cancelled: 'bg-rose-500',
}
const PRIORITY_STYLES = {
  Low: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  Medium: 'bg-blue-50 text-blue-800 ring-blue-600/20',
  High: 'bg-orange-50 text-orange-800 ring-orange-600/20',
  Critical: 'bg-red-50 text-red-800 ring-red-600/30',
}
const PRIORITY_ICON = { Low: '↓', Medium: '→', High: '↑', Critical: '‼' }

const pill = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset'

export function StatusBadge({ status }) {
  return (
    <span className={`${pill} ${STATUS_STYLES[status] ?? ''}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status] ?? 'bg-slate-400'}`} />
      {label(status)}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  return (
    <span className={`${pill} ${PRIORITY_STYLES[priority] ?? ''}`}>
      <span aria-hidden>{PRIORITY_ICON[priority]}</span>
      {priority}
    </span>
  )
}

export function RoleBadge({ role }) {
  const s = { Admin: 'bg-purple-50 text-purple-800 ring-purple-600/20', Technician: 'bg-teal-50 text-teal-800 ring-teal-600/20', Employee: 'bg-slate-100 text-slate-700 ring-slate-500/20' }
  return <span className={`${pill} ${s[role]}`}>{role}</span>
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin text-indigo-600 ${className}`} viewBox="0 0 24 24" fill="none" aria-label="Loading">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-20" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function PageLoader() {
  return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>
}

export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null
  const s = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-sky-200 bg-sky-50 text-sky-800',
  }
  return (
    <div role="alert" className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${s[type]}`}>
      <div>{children}</div>
      {onClose && <button onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Dismiss">✕</button>}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, hint, accent = 'text-slate-900' }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tabular-nums ${accent}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

/** Single-series horizontal bar list (one hue, magnitude only), with values as text. */
export function BarList({ items, formatLabel = (x) => x, empty = 'No data' }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  const total = items.reduce((s, i) => s + i.count, 0)
  if (!items.length || total === 0) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label} title={`${formatLabel(i.label)}: ${i.count} (${Math.round((i.count / total) * 100)}%)`}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-slate-700">{formatLabel(i.label)}</span>
            <span className="font-medium tabular-nums text-slate-900">{i.count}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="flex flex-col items-center py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-400">∅</div>
      <p className="font-medium text-slate-700">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Modal({ open, title, onClose, children, footer, size = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={`card relative w-full ${size} max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Close">✕</button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label: text, error, children, hint }) {
  return (
    <div>
      {text && <label className="label">{text}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

export function Pagination({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
      <span>
        Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex gap-2">
        <button className="btn-secondary px-3 py-1" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
        <button className="btn-secondary px-3 py-1" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
      </div>
    </div>
  )
}
