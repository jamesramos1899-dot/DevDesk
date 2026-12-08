export const STATUSES = ['Pending', 'Assigned', 'InProgress', 'OnHold', 'Resolved', 'Closed', 'Cancelled']
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical']
export const ROLES = ['Employee', 'Technician', 'Admin']

const LABELS = { InProgress: 'In Progress', OnHold: 'On Hold' }
export const label = (v) => LABELS[v] ?? v

export function formatDate(iso, withTime = true) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString(undefined, withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric' })
}

export function timeAgo(iso) {
  if (!iso) return ''
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`
  return formatDate(iso, false)
}

export function formatHours(h) {
  if (h == null) return '—'
  if (h < 1) return `${Math.round(h * 60)} min`
  if (h < 48) return `${h.toFixed(1)} h`
  return `${(h / 24).toFixed(1)} days`
}

export const ticketNo = (id) => `#${String(id).padStart(5, '0')}`
