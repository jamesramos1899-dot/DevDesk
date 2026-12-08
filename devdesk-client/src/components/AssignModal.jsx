import { useEffect, useState } from 'react'
import api, { errorMessage } from '../api/client'
import { Alert, Modal, Spinner } from './ui'
import { ticketNo } from '../utils/format'

/** Admin dialog for assigning / reassigning a ticket, showing each technician's open workload. */
export default function AssignModal({ ticket, onClose, onAssigned }) {
  const [techs, setTechs] = useState(null)
  const [selected, setSelected] = useState(ticket?.assignedTo?.id ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!ticket) return
    setSelected(ticket.assignedTo?.id ?? '')
    setError('')
    api.get('/users/technicians').then((r) => setTechs(r.data)).catch((e) => setError(errorMessage(e)))
  }, [ticket])

  const submit = async () => {
    setSaving(true)
    setError('')
    try {
      const { data } = await api.put(`/tickets/${ticket.id}/assign`, { technicianId: Number(selected) })
      onAssigned(data)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={!!ticket}
      onClose={onClose}
      title={ticket?.assignedTo ? 'Reassign ticket' : 'Assign ticket'}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={!selected || saving}>
            {saving && <Spinner className="h-4 w-4 text-white" />} Assign
          </button>
        </>
      }
    >
      {ticket && (
        <p className="mb-4 text-sm text-slate-600">
          <span className="font-medium text-slate-900">{ticketNo(ticket.id)}</span> — {ticket.title}
        </p>
      )}
      <Alert>{error}</Alert>
      {!techs ? (
        <div className="flex justify-center py-6"><Spinner /></div>
      ) : techs.length === 0 ? (
        <p className="text-sm text-slate-500">No active technicians. Add one under Users first.</p>
      ) : (
        <fieldset className="space-y-2">
          <legend className="label">Technician</legend>
          {techs.map((t) => (
            <label
              key={t.id}
              className={`flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-sm ${
                String(selected) === String(t.id) ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-3">
                <input type="radio" name="tech" value={t.id} checked={String(selected) === String(t.id)}
                  onChange={(e) => setSelected(e.target.value)} className="accent-indigo-600" />
                <span>
                  <span className="block font-medium text-slate-900">{t.fullName}</span>
                  <span className="block text-xs text-slate-500">{t.specialization || 'General support'}</span>
                </span>
              </span>
              <span className="text-xs text-slate-500">{t.openTickets} open</span>
            </label>
          ))}
        </fieldset>
      )}
    </Modal>
  )
}
