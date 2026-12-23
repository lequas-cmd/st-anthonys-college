import { useCallback, useEffect, useState } from 'react'
import { IconCalendarTime, IconEdit, IconEye, IconPlus, IconSpeakerphone, IconTrash } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PlaceholderBadge,
  StatCard,
  StatusBadge,
  SuccessAlert,
  type DataColumn,
} from '../components/AdminUI'
import { PLACEHOLDER_ANNOUNCEMENT_READ_METRICS } from '../data/placeholders'
import { adminApi, formatDateTime } from '../services/adminApi'
import type { LookupsResponse } from '../types/admin'

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<any[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [statusFilter, setStatusFilter] = useState('')
  const [audienceFilter, setAudienceFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [form, setForm] = useState({
    title: '',
    body: '',
    audience: 'everyone',
    status: 'published',
    department_id: '',
    class_group_id: '',
    published_at: '',
    expires_at: '',
  })
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [annRes, lkpRes] = await Promise.all([
        adminApi.get<{ announcements: any[] }>('/announcements'),
        adminApi.getLookups(),
      ])
      setAnnouncements(annRes.announcements)
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load announcements.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filtered = announcements.filter((a) => {
    if (statusFilter && a.status !== statusFilter) return false
    if (audienceFilter && a.audience !== audienceFilter) return false
    return true
  })

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = {
        title: form.title,
        body: form.body,
        audience: form.audience,
        status: form.status,
        department_id: form.department_id ? Number(form.department_id) : null,
        class_group_id: form.class_group_id ? Number(form.class_group_id) : null,
        published_at: form.published_at || (form.status === 'published' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null),
        expires_at: form.expires_at || null,
      }
      if (editId) await adminApi.put(`/announcements/${editId}`, payload)
      else await adminApi.post('/announcements', payload)
      setModalOpen(false)
      setSuccess('Announcement saved.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save announcement.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await adminApi.delete(`/announcements/${id}`)
      setSuccess('Announcement deleted.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete announcement.')
    }
  }

  const columns: DataColumn<any>[] = [
    {
      key: 'title',
      label: 'Announcement',
      sortValue: (r) => r.title,
      exportValue: (r) => r.title,
      render: (r) => (
        <div>
          <div className="fw-semibold">{r.title}</div>
          <div className="text-secondary small text-truncate" style={{ maxWidth: 360 }}>{r.body}</div>
        </div>
      ),
    },
    {
      key: 'audience',
      label: 'Target Audience',
      sortValue: (r) => r.audience,
      exportValue: (r) => r.audience,
      render: (r) => {
        const dept = lookups?.departments.find((d) => d.department_id === r.department_id)?.name
        const cg = lookups?.classGroups.find((c) => c.class_group_id === r.class_group_id)?.group_name
        return (
          <div>
            <span className="badge bg-blue-lt text-blue text-uppercase">{r.audience}</span>
            {(dept || cg) && <div className="text-secondary small mt-1">{dept ?? cg}</div>}
          </div>
        )
      },
    },
    {
      key: 'status',
      label: 'Status',
      sortValue: (r) => r.status,
      exportValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'published',
      label: 'Publish / Schedule',
      render: (r) => formatDateTime(r.published_at ?? r.created_at),
    },
    {
      key: 'reads',
      label: 'Read Tracking',
      render: (r) => {
        const metric = PLACEHOLDER_ANNOUNCEMENT_READ_METRICS.find((m) => m.announcementId === r.id)
        return metric ? (
          <div className="d-flex align-items-center gap-1">
            <span className="small fw-medium">{metric.readCount}/{metric.targetCount}</span>
            <PlaceholderBadge label="Sample" />
          </div>
        ) : (
          <span className="text-secondary small">Not tracked</span>
        )
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => {
              setEditId(r.id)
              setForm({
                title: r.title,
                body: r.body,
                audience: r.audience,
                status: r.status,
                department_id: r.department_id ? String(r.department_id) : '',
                class_group_id: r.class_group_id ? String(r.class_group_id) : '',
                published_at: r.published_at ? String(r.published_at).slice(0, 16) : '',
                expires_at: r.expires_at ? String(r.expires_at).slice(0, 16) : '',
              })
              setModalOpen(true)
            }}
          >
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(r.id)}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const publishedCount = announcements.filter((a) => a.status === 'published').length
  const draftCount = announcements.filter((a) => a.status === 'draft').length
  const scheduledCount = announcements.filter((a) => a.status === 'scheduled').length

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Announcements"
          subtitle="Create, schedule, target, and manage institutional notices across students, staff, departments, and classes"
          actions={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditId(null)
                setForm({ title: '', body: '', audience: 'everyone', status: 'published', department_id: '', class_group_id: '', published_at: '', expires_at: '' })
                setModalOpen(true)
              }}
            >
              <IconPlus size={16} className="me-1" /> New Announcement
            </button>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Total Announcements" value={announcements.length} icon={IconSpeakerphone} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Published" value={publishedCount} icon={IconEye} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Scheduled" value={scheduledCount} icon={IconCalendarTime} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Drafts" value={draftCount} icon={IconEdit} color="orange" />
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : (
          <DataTable
            rows={filtered}
            columns={columns}
            rowKey={(r) => r.id}
            exportFileName="announcements.csv"
            filterSlot={
              <div className="row g-2">
                <div className="col-sm-4">
                  <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">All Statuses</option>
                    <option value="published">Published</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div className="col-sm-4">
                  <select className="form-select form-select-sm" value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)}>
                    <option value="">All Audiences</option>
                    <option value="everyone">Everyone</option>
                    <option value="students">Students</option>
                    <option value="teachers">Teachers / Staff</option>
                  </select>
                </div>
              </div>
            }
          />
        )}

        <Modal
          open={modalOpen}
          title={editId ? 'Edit Announcement' : 'Create Announcement'}
          onClose={() => setModalOpen(false)}
          size="lg"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" form="ann-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Announcement'}</button>
            </>
          }
        >
          <form id="ann-form" onSubmit={handleSave} className="row g-3">
            <div className="col-md-8">
              <label className="form-label required">Title</label>
              <input className="form-control" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label">Status</label>
              <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="published">Publish Now</option>
                <option value="scheduled">Scheduled</option>
                <option value="draft">Save as Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Audience</label>
              <select className="form-select" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option value="everyone">Everyone</option>
                <option value="students">Students</option>
                <option value="teachers">Teachers &amp; Staff</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Target Department (optional)</label>
              <select className="form-select" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                <option value="">All Departments</option>
                {lookups?.departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Target Class Cohort (optional)</label>
              <select className="form-select" value={form.class_group_id} onChange={(e) => setForm({ ...form, class_group_id: e.target.value })}>
                <option value="">All Cohorts</option>
                {lookups?.classGroups.map((cg) => <option key={cg.class_group_id} value={cg.class_group_id}>{cg.group_name}</option>)}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Publish / Schedule Date</label>
              <input type="datetime-local" className="form-control" value={form.published_at} onChange={(e) => setForm({ ...form, published_at: e.target.value })} />
            </div>
            <div className="col-md-6">
              <label className="form-label">Expires At (optional)</label>
              <input type="datetime-local" className="form-control" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label required">Message Body</label>
              <textarea className="form-control" rows={5} required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
