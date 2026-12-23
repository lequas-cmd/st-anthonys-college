import { useCallback, useEffect, useState } from 'react'
import { IconEdit, IconPlus, IconSpeakerphone, IconTrash } from '@tabler/icons-react'
import {
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  SuccessAlert,
} from '../../admin/components/AdminUI'
import { formatDateTime } from '../../admin/services/adminApi'
import { teacherApi } from '../services/teacherApi'
import type { TeacherAnnouncement, TeacherClassSummary } from '../types/teacher'

export default function TeacherAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<TeacherAnnouncement[]>([])
  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [audienceFilter, setAudienceFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [classId, setClassId] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [saving, setSaving] = useState(false)

  const currentUserRaw = localStorage.getItem('collegeUser') ?? sessionStorage.getItem('collegeUser')
  let currentUserId: number | null = null
  try {
    if (currentUserRaw) currentUserId = JSON.parse(currentUserRaw)?.id ?? null
  } catch {
    currentUserId = null
  }

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [annRes, dash] = await Promise.all([teacherApi.getAnnouncements(), teacherApi.getDashboard()])
      setAnnouncements(annRes.announcements)
      setClasses(dash.classes)
      if (!classId && dash.classes[0]) setClassId(String(dash.classes[0].id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load announcements.')
    } finally {
      setLoading(false)
    }
  }, [classId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filtered = announcements.filter((a) => (!audienceFilter ? true : a.audience === audienceFilter))

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (editId) {
        await teacherApi.updateAnnouncement(editId, { title: title.trim(), body: body.trim() })
        setSuccess('Announcement updated.')
      } else {
        if (!classId) throw new Error('Select a class to post an announcement.')
        await teacherApi.createClassAnnouncement(Number(classId), { title: title.trim(), body: body.trim() })
        setSuccess('Class announcement published to students.')
      }
      setModalOpen(false)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save announcement.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await teacherApi.deleteAnnouncement(id)
      setSuccess('Announcement deleted.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete announcement.')
    }
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Announcements & Notifications"
          subtitle="College notices, department updates, and class-specific announcements"
          actions={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!classes.length}
              onClick={() => {
                setEditId(null)
                setTitle('')
                setBody('')
                setModalOpen(true)
              }}
            >
              <IconPlus size={15} className="me-1" /> Post Class Notice
            </button>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="card mb-3">
          <div className="card-body py-2">
            <div className="row g-2 align-items-center">
              <div className="col-md-4">
                <select className="form-select form-select-sm" value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)}>
                  <option value="">All Audiences</option>
                  <option value="everyone">College-Wide</option>
                  <option value="teachers">Teachers / Department</option>
                  <option value="students">Students (Class Notices)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : (
          <div className="d-flex flex-column gap-3">
            {filtered.length ? (
              filtered.map((ann) => {
                const isOwn = currentUserId != null && ann.created_by === currentUserId
                return (
                  <div className="card" key={ann.id}>
                    <div className="card-body">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <h3 className="card-title mb-1 d-flex align-items-center gap-2">
                            <IconSpeakerphone size={18} className="text-blue" />
                            <span>{ann.title}</span>
                          </h3>
                          <div className="text-secondary small">
                            {formatDateTime(ann.published_at ?? ann.created_at)}
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          <span className="badge bg-blue-lt text-blue text-uppercase">{ann.audience}</span>
                          {ann.status && <StatusBadge status={ann.status} />}
                          {isOwn && (
                            <div className="btn-list flex-nowrap">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => {
                                  setEditId(ann.id)
                                  setTitle(ann.title)
                                  setBody(ann.body)
                                  setModalOpen(true)
                                }}
                              >
                                <IconEdit size={14} />
                              </button>
                              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(ann.id)}>
                                <IconTrash size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="mb-0 text-secondary" style={{ whiteSpace: 'pre-line' }}>
                        {ann.body}
                      </p>
                    </div>
                  </div>
                )
              })
            ) : (
              <div className="card">
                <div className="card-body text-center text-secondary py-5">No announcements available.</div>
              </div>
            )}
          </div>
        )}

        <Modal
          open={modalOpen}
          title={editId ? 'Edit Class Announcement' : 'Post Class Announcement'}
          onClose={() => setModalOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" form="t-ann-form" className="btn btn-primary" disabled={saving}>{saving ? 'Posting...' : 'Publish Notice'}</button>
            </>
          }
        >
          <form id="t-ann-form" onSubmit={handleSave} className="row g-3">
            {!editId && (
              <div className="col-12">
                <label className="form-label required">Assigned Class</label>
                <select className="form-select" required value={classId} onChange={(e) => setClassId(e.target.value)}>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.course_code} · {c.course_title} (Sec {c.section})</option>
                  ))}
                </select>
              </div>
            )}
            <div className="col-12">
              <label className="form-label required">Title</label>
              <input className="form-control" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="col-12">
              <label className="form-label required">Message</label>
              <textarea className="form-control" rows={4} required value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
