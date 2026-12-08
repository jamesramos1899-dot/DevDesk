import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Alert, EmptyState, PageHeader, Pagination, Spinner } from '../components/ui'
import TicketTable from '../components/TicketTable'
import AssignModal from '../components/AssignModal'
import { PRIORITIES, STATUSES, label } from '../utils/format'

const PAGE_SIZE = 15

/**
 * Ticket list used by every role.
 *  - Employee: own tickets (route /tickets)
 *  - Admin: all tickets with assign action (route /tickets)
 *  - Technician: mode "assigned" (open work) or "completed"
 */
export default function TicketsPage({ mode }) {
  const { user } = useAuth()
  const isAdmin = user.role === 'Admin'
  const [params, setParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [technicians, setTechnicians] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [assigning, setAssigning] = useState(null)
  const [search, setSearch] = useState(params.get('search') ?? '')

  const filters = Object.fromEntries(params.entries())
  const page = Number(filters.page ?? 1)

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value === '' || value == null) next.delete(key)
    else next.set(key, value)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  const load = useCallback(() => {
    setLoading(true)
    const query = { ...Object.fromEntries(params.entries()), pageSize: PAGE_SIZE }
    if (mode === 'assigned' && !query.status) query.scope = 'open'
    if (mode === 'completed' && !query.status) query.scope = 'completed'
    api.get('/tickets', { params: query })
      .then((r) => { setData(r.data); setError('') })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [params, mode])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    api.get('/categories', { params: { includeInactive: isAdmin } }).then((r) => setCategories(r.data)).catch(() => {})
    if (isAdmin) api.get('/users/technicians').then((r) => setTechnicians(r.data)).catch(() => {})
  }, [isAdmin])

  // Debounced search box
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('search') ?? '') !== search) setFilter('search', search.trim())
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const statusOptions = mode === 'assigned' ? ['Assigned', 'InProgress', 'OnHold']
    : mode === 'completed' ? ['Resolved', 'Closed'] : STATUSES

  const title = mode === 'assigned' ? 'Assigned tickets' : mode === 'completed' ? 'Completed tickets'
    : isAdmin ? 'All tickets' : 'My tickets'
  const subtitle = mode === 'assigned' ? 'Open tickets assigned to you.' : mode === 'completed' ? 'Tickets you have resolved.'
    : isAdmin ? 'Monitor and assign every support ticket.' : 'Track the status of the tickets you submitted.'

  const columns = isAdmin ? ['requester', 'assignee', 'updated']
    : mode === 'completed' ? ['requester', 'resolved']
    : mode === 'assigned' ? ['requester', 'updated'] : ['assignee', 'updated']

  const hasFilters = ['status', 'priority', 'categoryId', 'assignedToId', 'unassigned', 'search'].some((k) => params.get(k))

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}
        actions={user.role === 'Employee' && <Link to="/tickets/new" className="btn-primary">+ New ticket</Link>} />

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <input className="input max-w-xs" placeholder="Search title, description, #id…" value={search}
            onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-auto" value={filters.status ?? ''} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">All statuses</option>
            {statusOptions.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          <select className="input w-auto" value={filters.priority ?? ''} onChange={(e) => setFilter('priority', e.target.value)}>
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select className="input w-auto" value={filters.categoryId ?? ''} onChange={(e) => setFilter('categoryId', e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {isAdmin && (
            <select className="input w-auto"
              value={filters.unassigned ? 'none' : filters.assignedToId ?? ''}
              onChange={(e) => {
                const next = new URLSearchParams(params)
                next.delete('assignedToId'); next.delete('unassigned'); next.delete('page')
                if (e.target.value === 'none') next.set('unassigned', 'true')
                else if (e.target.value) next.set('assignedToId', e.target.value)
                setParams(next, { replace: true })
              }}>
              <option value="">All technicians</option>
              <option value="none">Unassigned</option>
              {technicians.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
          )}
          {hasFilters && (
            <button className="btn-ghost" onClick={() => { setSearch(''); setParams({}, { replace: true }) }}>Clear filters</button>
          )}
          {loading && data && <Spinner className="h-4 w-4" />}
        </div>

        <div className="p-4 pb-0"><Alert>{error}</Alert></div>

        {!data ? (
          <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
        ) : data.items.length === 0 ? (
          <EmptyState
            title={hasFilters ? 'No tickets match your filters' : 'No tickets here yet'}
            action={user.role === 'Employee' && !hasFilters && <Link to="/tickets/new" className="btn-primary">Submit a ticket</Link>}
          />
        ) : (
          <>
            <TicketTable
              tickets={data.items}
              columns={columns}
              renderActions={isAdmin ? (t) =>
                !['Closed', 'Cancelled'].includes(t.status) && (
                  <button className="btn-secondary px-3 py-1 text-xs" onClick={() => setAssigning(t)}>
                    {t.assignedTo ? 'Reassign' : 'Assign'}
                  </button>
                ) : undefined}
            />
            <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onChange={(p) => setFilter('page', p)} />
          </>
        )}
      </div>

      {isAdmin && (
        <AssignModal ticket={assigning} onClose={() => setAssigning(null)}
          onAssigned={() => { setAssigning(null); load() }} />
      )}
    </>
  )
}
