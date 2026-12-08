import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Alert, BarList, EmptyState, PageHeader, PageLoader, StatCard } from '../components/ui'
import TicketTable from '../components/TicketTable'
import { formatHours, label } from '../utils/format'

export default function Dashboard() {
  const { user } = useAuth()
  return user.role === 'Admin' ? <AdminDashboard /> : <PersonalDashboard user={user} />
}

function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/dashboard/stats').then((r) => setStats(r.data)).catch((e) => setError(errorMessage(e)))
  }, [])

  if (error) return <Alert>{error}</Alert>
  if (!stats) return <PageLoader />

  return (
    <>
      <PageHeader title="Admin dashboard" subtitle="Overview of all support activity."
        actions={<Link to="/tickets?unassigned=true" className="btn-primary">Assign pending tickets ({stats.unassignedTickets})</Link>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total tickets" value={stats.totalTickets} />
        <StatCard label="Open tickets" value={stats.openTickets} hint={`${stats.criticalOpenTickets} critical`} accent="text-indigo-600" />
        <StatCard label="Awaiting assignment" value={stats.unassignedTickets} accent={stats.unassignedTickets ? 'text-amber-600' : undefined} />
        <StatCard label="Avg. resolution time" value={formatHours(stats.averageResolutionHours)} />
        <StatCard label="In progress" value={stats.inProgressTickets} />
        <StatCard label="Resolved / closed" value={stats.resolvedTickets + stats.closedTickets} accent="text-emerald-600" />
        <StatCard label="Employees" value={stats.totalEmployees} />
        <StatCard label="Technicians" value={stats.totalTechnicians} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Tickets by status</h2>
          <BarList items={stats.byStatus} formatLabel={label} />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Tickets by priority</h2>
          <BarList items={stats.byPriority} />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Tickets by category</h2>
          <BarList items={stats.byCategory} />
        </section>
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4">
          <h2 className="font-semibold text-slate-900">Recently submitted</h2>
          <Link to="/tickets" className="text-sm font-medium text-indigo-600 hover:underline">View all</Link>
        </div>
        {stats.recentTickets.length
          ? <TicketTable tickets={stats.recentTickets} columns={['requester', 'assignee', 'updated']} />
          : <EmptyState title="No tickets yet" />}
      </section>
    </>
  )
}

function PersonalDashboard({ user }) {
  const isTech = user.role === 'Technician'
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/my-stats'),
      api.get('/tickets', { params: isTech ? { scope: 'open', pageSize: 8 } : { pageSize: 8 } }),
    ])
      .then(([s, t]) => { setStats(s.data); setRecent(t.data.items) })
      .catch((e) => setError(errorMessage(e)))
  }, [isTech])

  if (error) return <Alert>{error}</Alert>
  if (!stats) return <PageLoader />

  const first = user.fullName.split(' ')[0]

  return (
    <>
      <PageHeader
        title={`Hello, ${first}`}
        subtitle={isTech ? 'Here are the tickets assigned to you.' : 'Here is the status of your support requests.'}
        actions={!isTech && <Link to="/tickets/new" className="btn-primary">+ Submit a ticket</Link>}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label={isTech ? 'Assigned to me' : 'Tickets submitted'} value={stats.total} />
        <StatCard label="Open" value={stats.open} accent="text-indigo-600" />
        <StatCard label="In progress" value={stats.inProgress} />
        <StatCard label="Resolved / closed" value={stats.resolved + stats.closed} accent="text-emerald-600" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-semibold text-slate-900">{isTech ? 'Open assignments' : 'Recent tickets'}</h2>
            <Link to={isTech ? '/assigned' : '/tickets'} className="text-sm font-medium text-indigo-600 hover:underline">View all</Link>
          </div>
          {recent.length ? (
            <TicketTable tickets={recent} columns={isTech ? ['requester', 'updated'] : ['assignee', 'updated']} />
          ) : (
            <EmptyState
              title={isTech ? 'Nothing assigned right now' : 'No tickets yet'}
              message={isTech ? 'New assignments will appear here.' : 'Having a technical problem? Submit a ticket and IT will take care of it.'}
              action={!isTech && <Link to="/tickets/new" className="btn-primary">Submit a ticket</Link>}
            />
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-900">By status</h2>
          <BarList items={stats.byStatus.filter((s) => s.count > 0)} formatLabel={label} empty="No tickets yet" />
        </section>
      </div>
    </>
  )
}
