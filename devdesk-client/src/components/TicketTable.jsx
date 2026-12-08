import { useNavigate } from 'react-router-dom'
import { PriorityBadge, StatusBadge } from './ui'
import { formatDate, ticketNo, timeAgo } from '../utils/format'

/**
 * Ticket list. `columns` picks which optional columns to show:
 * 'requester', 'assignee', 'updated', 'resolved'.
 */
export default function TicketTable({ tickets, columns = ['assignee', 'updated'], renderActions }) {
  const navigate = useNavigate()
  const has = (c) => columns.includes(c)

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            <th className="th">Ticket</th>
            <th className="th">Category</th>
            <th className="th">Priority</th>
            <th className="th">Status</th>
            {has('requester') && <th className="th">Requester</th>}
            {has('assignee') && <th className="th">Technician</th>}
            {has('updated') && <th className="th">Updated</th>}
            {has('resolved') && <th className="th">Resolved</th>}
            {renderActions && <th className="th text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {tickets.map((t) => (
            <tr key={t.id} className="cursor-pointer hover:bg-slate-50" onClick={() => navigate(`/tickets/${t.id}`)}>
              <td className="td max-w-xs">
                <p className="truncate font-medium text-slate-900">{t.title}</p>
                <p className="text-xs text-slate-500">{ticketNo(t.id)} · opened {formatDate(t.createdAt, false)}</p>
              </td>
              <td className="td text-slate-600">{t.categoryName}</td>
              <td className="td"><PriorityBadge priority={t.priority} /></td>
              <td className="td"><StatusBadge status={t.status} /></td>
              {has('requester') && <td className="td text-slate-600">{t.createdBy.fullName}</td>}
              {has('assignee') && (
                <td className="td text-slate-600">{t.assignedTo?.fullName ?? <span className="text-slate-400 italic">Unassigned</span>}</td>
              )}
              {has('updated') && <td className="td whitespace-nowrap text-slate-500">{timeAgo(t.updatedAt)}</td>}
              {has('resolved') && <td className="td whitespace-nowrap text-slate-500">{formatDate(t.resolvedAt, false)}</td>}
              {renderActions && (
                <td className="td text-right" onClick={(e) => e.stopPropagation()}>{renderActions(t)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
