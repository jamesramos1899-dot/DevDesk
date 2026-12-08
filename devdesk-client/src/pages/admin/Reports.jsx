import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../../api/client'
import { Alert, BarList, PageHeader, PageLoader, StatCard } from '../../components/ui'
import { formatDate, formatHours, label } from '../../utils/format'

// Local calendar date as yyyy-MM-dd (toISOString would shift it to UTC).
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// Parse a yyyy-MM-dd (or ISO) value as a local calendar day.
const day = (s) => new Date(`${s.slice(0, 10)}T00:00`)
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d) }

const PRESETS = [
  { label: 'Last 7 days', days: 6 },
  { label: 'Last 30 days', days: 29 },
  { label: 'Last 90 days', days: 89 },
]

export default function Reports() {
  const [range, setRange] = useState({ from: daysAgo(29), to: iso(new Date()) })
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    setReport(null)
    api.get('/dashboard/report', { params: range })
      .then((r) => { setReport(r.data); setError('') })
      .catch((e) => setError(errorMessage(e)))
  }, [range])
  useEffect(load, [load])

  const exportCsv = () => {
    const rows = [['Section', 'Item', 'Count']]
    const add = (section, items, fmt = (x) => x) => items.forEach((i) => rows.push([section, fmt(i.label), i.count]))
    add('Status', report.byStatus, label)
    add('Priority', report.byPriority)
    add('Category', report.byCategory)
    add('Department', report.byDepartment)
    add('Tickets per day', report.perDay)
    rows.push([], ['Technician', 'Assigned', 'Open', 'Resolved', 'Avg resolution (h)'])
    report.technicians.forEach((t) => rows.push([t.fullName, t.assigned, t.open, t.resolved, t.averageResolutionHours ?? '']))
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `devdesk-report-${range.from}-to-${range.to}.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  const resolutionRate = report?.totalTickets ? Math.round((report.resolvedOrClosed / report.totalTickets) * 100) : 0

  return (
    <>
      <PageHeader title="Reports" subtitle="Ticket activity for tickets submitted in the selected period."
        actions={report && <>
          <button className="btn-secondary" onClick={() => window.print()}>Print</button>
          <button className="btn-primary" onClick={exportCsv}>Export CSV</button>
        </>} />

      <div className="no-print card mb-6 flex flex-wrap items-end gap-4 p-4">
        <div>
          <label className="label">From</label>
          <input type="date" className="input" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" className="input" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </div>
        <div className="flex gap-2">
          {PRESETS.map((p) => (
            <button key={p.days} className="btn-ghost border border-slate-200"
              onClick={() => setRange({ from: daysAgo(p.days), to: iso(new Date()) })}>{p.label}</button>
          ))}
        </div>
      </div>

      <Alert>{error}</Alert>
      {!report ? (!error && <PageLoader />) : (
        <>
          <p className="mb-4 text-sm text-slate-500">
            Period: {formatDate(day(report.from), false)} – {formatDate(day(report.to), false)}
          </p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Tickets submitted" value={report.totalTickets} />
            <StatCard label="Resolved / closed" value={report.resolvedOrClosed} accent="text-emerald-600" />
            <StatCard label="Resolution rate" value={`${resolutionRate}%`} />
            <StatCard label="Avg. resolution time" value={formatHours(report.averageResolutionHours)} />
          </div>

          <section className="card mt-6 p-5">
            <h2 className="mb-4 font-semibold text-slate-900">Tickets submitted per day</h2>
            <PerDayChart items={report.perDay} />
          </section>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <section className="card p-5"><h2 className="mb-4 font-semibold text-slate-900">By status</h2>
              <BarList items={report.byStatus} formatLabel={label} /></section>
            <section className="card p-5"><h2 className="mb-4 font-semibold text-slate-900">By priority</h2>
              <BarList items={report.byPriority} /></section>
            <section className="card p-5"><h2 className="mb-4 font-semibold text-slate-900">By category</h2>
              <BarList items={report.byCategory} /></section>
            <section className="card p-5"><h2 className="mb-4 font-semibold text-slate-900">By department</h2>
              <BarList items={report.byDepartment} /></section>
          </div>

          <section className="card mt-6 overflow-hidden">
            <h2 className="px-5 py-4 font-semibold text-slate-900">Technician performance</h2>
            {report.technicians.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-slate-400">No tickets were assigned in this period.</p>
            ) : (
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr><th className="th">Technician</th><th className="th text-right">Assigned</th><th className="th text-right">Open</th>
                    <th className="th text-right">Resolved</th><th className="th text-right">Avg. resolution</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.technicians.map((t) => (
                    <tr key={t.technicianId}>
                      <td className="td font-medium text-slate-900">{t.fullName}</td>
                      <td className="td text-right tabular-nums">{t.assigned}</td>
                      <td className="td text-right tabular-nums">{t.open}</td>
                      <td className="td text-right tabular-nums">{t.resolved}</td>
                      <td className="td text-right tabular-nums">{formatHours(t.averageResolutionHours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </>
  )
}

/** Single-series column chart: one hue, values on hover, recessive baseline, sparse date labels. */
function PerDayChart({ items }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  const step = Math.ceil(items.length / 8)
  return (
    <div>
      <div className="flex h-40 items-end gap-[2px] border-b border-slate-200">
        {items.map((i) => (
          <div key={i.label} className="group relative flex h-full flex-1 items-end" title={`${formatDate(day(i.label), false)}: ${i.count}`}>
            <div className="w-full rounded-t bg-indigo-500 group-hover:bg-indigo-700"
              style={{ height: i.count ? `${Math.max(4, (i.count / max) * 100)}%` : 0 }} />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-xs text-white group-hover:block">
              {i.count}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[2px] text-[10px] text-slate-500">
        {items.map((i, idx) => (
          <span key={i.label} className="flex-1 truncate text-center">
            {idx % step === 0 ? day(i.label).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
