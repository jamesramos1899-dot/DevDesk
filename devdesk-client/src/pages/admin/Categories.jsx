import { useCallback, useEffect, useState } from 'react'
import api, { errorMessage } from '../../api/client'
import { Alert, EmptyState, Field, Modal, PageHeader, PageLoader, Spinner } from '../../components/ui'

export default function Categories() {
  const [items, setItems] = useState(null)
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [flash, setFlash] = useState({ type: 'success', text: '' })

  const load = useCallback(() => {
    api.get('/categories', { params: { includeInactive: true } })
      .then((r) => setItems(r.data))
      .catch((e) => setFlash({ type: 'error', text: errorMessage(e) }))
  }, [])
  useEffect(load, [load])

  const remove = async () => {
    try {
      const res = await api.delete(`/categories/${confirmDelete.id}`)
      setFlash({ type: 'success', text: res.data?.message ?? 'Category deleted.' })
      load()
    } catch (e) {
      setFlash({ type: 'error', text: errorMessage(e) })
    } finally { setConfirmDelete(null) }
  }

  return (
    <>
      <PageHeader title="Ticket categories" subtitle="Categories employees choose from when submitting a ticket."
        actions={<button className="btn-primary" onClick={() => setEditing({})}>+ Add category</button>} />
      <div className="mb-4"><Alert type={flash.type} onClose={() => setFlash({ ...flash, text: '' })}>{flash.text}</Alert></div>

      <div className="card overflow-hidden">
        {!items ? <PageLoader /> : items.length === 0 ? <EmptyState title="No categories yet" /> : (
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr><th className="th">Name</th><th className="th">Description</th><th className="th text-right">Tickets</th>
                <th className="th">Status</th><th className="th text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="td font-medium text-slate-900">{c.name}</td>
                  <td className="td text-slate-600">{c.description || '—'}</td>
                  <td className="td text-right tabular-nums">{c.ticketCount}</td>
                  <td className="td">
                    <span className={`text-xs font-medium ${c.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {c.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </td>
                  <td className="td whitespace-nowrap text-right">
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(c)}>Edit</button>
                    <button className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => setConfirmDelete(c)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <CategoryModal category={editing} onClose={() => setEditing(null)}
        onSaved={(text) => { setEditing(null); setFlash({ type: 'success', text }); load() }} />

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete category?"
        footer={<>
          <button className="btn-secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
          <button className="btn-danger" onClick={remove}>Delete</button>
        </>}>
        <p className="text-sm text-slate-600">
          {confirmDelete?.ticketCount
            ? <>&ldquo;{confirmDelete?.name}&rdquo; is used by {confirmDelete.ticketCount} ticket(s), so it will be hidden instead of deleted.</>
            : <>Delete &ldquo;{confirmDelete?.name}&rdquo; permanently?</>}
        </p>
      </Modal>
    </>
  )
}

function CategoryModal({ category, onClose, onSaved }) {
  const isNew = category && !category.id
  const [form, setForm] = useState({ name: '', description: '', isActive: true })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!category) return
    setError('')
    setForm({ name: category.name ?? '', description: category.description ?? '', isActive: category.isActive ?? true })
  }, [category])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (isNew) await api.post('/categories', form)
      else await api.put(`/categories/${category.id}`, form)
      onSaved(`Category "${form.name}" saved.`)
    } catch (err) {
      setError(errorMessage(err))
    } finally { setBusy(false) }
  }

  return (
    <Modal open={!!category} onClose={onClose} title={isNew ? 'Add category' : 'Edit category'}
      footer={<>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" form="cat-form" disabled={busy}>{busy && <Spinner className="h-4 w-4 text-white" />} Save</button>
      </>}>
      <form id="cat-form" onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Name"><input className="input" required minLength={2} maxLength={80} value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Description"><textarea className="input" maxLength={300} value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="accent-indigo-600" checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          Active (visible to employees when submitting tickets)
        </label>
      </form>
    </Modal>
  )
}
