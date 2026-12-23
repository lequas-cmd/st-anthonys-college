import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconArchive, IconEdit, IconFileDescription, IconFileText, IconFolder, IconPlus, IconTrash } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  SuccessAlert,
  type DataColumn,
} from '../components/AdminUI'
import { adminApi, formatDate } from '../services/adminApi'

export default function ResourcesDocumentsPage() {
  const [tab, setTab] = useState<'library' | 'templates' | 'studentDocs'>('library')
  const [resources, setResources] = useState<any[]>([])
  const [templates, setTemplates] = useState<any[]>([])
  const [studentDocs, setStudentDocs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [categoryFilter, setCategoryFilter] = useState('')
  const [audienceFilter, setAudienceFilter] = useState('')

  // Resource modal
  const [resOpen, setResOpen] = useState(false)
  const [resEditId, setResEditId] = useState<number | null>(null)
  const [resForm, setResForm] = useState({
    title: '',
    category: 'academic',
    audience: 'everyone',
    file_url: '',
    description: '',
    published: true,
  })

  // Template modal
  const [tplOpen, setTplOpen] = useState(false)
  const [tplEditId, setTplEditId] = useState<number | null>(null)
  const [tplForm, setTplForm] = useState({ template_name: '', template_type: 'transcript', body_html: '' })

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [rRes, tRes, sdRes] = await Promise.all([
        adminApi.get<{ resources: any[] }>('/resources'),
        adminApi.get<{ templates: any[] }>('/document-templates').catch(() => ({ templates: [] })),
        adminApi.get<{ documents: any[] }>('/student-documents').catch(() => ({ documents: [] })),
      ])
      setResources(rRes.resources)
      setTemplates(tRes.templates ?? [])
      setStudentDocs(sdRes.documents ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load resources & documents.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (categoryFilter && r.category !== categoryFilter) return false
      if (audienceFilter && r.audience !== audienceFilter) return false
      return true
    })
  }, [resources, categoryFilter, audienceFilter])

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (resEditId) await adminApi.put(`/resources/${resEditId}`, resForm)
      else await adminApi.post('/resources', resForm)
      setResOpen(false)
      setSuccess('Resource saved.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save resource.')
    }
  }

  const handleToggleArchive = async (row: any) => {
    try {
      await adminApi.put(`/resources/${row.id}`, { published: !row.published })
      setSuccess(row.published ? 'Resource archived.' : 'Resource published.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update resource status.')
    }
  }

  const handleDeleteResource = async (id: number) => {
    try {
      await adminApi.delete(`/resources/${id}`)
      setSuccess('Resource deleted.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete resource.')
    }
  }

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (tplEditId) await adminApi.put(`/document-templates/${tplEditId}`, tplForm)
      else await adminApi.post('/document-templates', tplForm)
      setTplOpen(false)
      setSuccess('Document template saved.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save template.')
    }
  }

  const resourceCols: DataColumn<any>[] = [
    {
      key: 'title',
      label: 'Document / Resource',
      sortValue: (r) => r.title,
      exportValue: (r) => r.title,
      render: (r) => (
        <div>
          <div className="fw-semibold">{r.title}</div>
          {r.description && <div className="text-secondary small text-truncate" style={{ maxWidth: 320 }}>{r.description}</div>}
        </div>
      ),
    },
    { key: 'category', label: 'Category', sortValue: (r) => r.category, exportValue: (r) => r.category, render: (r) => <span className="badge bg-azure-lt text-azure text-capitalize">{r.category}</span> },
    { key: 'audience', label: 'Permissions / Audience', sortValue: (r) => r.audience, exportValue: (r) => r.audience, render: (r) => <span className="text-capitalize">{r.audience}</span> },
    { key: 'status', label: 'State', render: (r) => <StatusBadge status={r.published ? 'published' : 'archived'} /> },
    { key: 'created', label: 'Uploaded', render: (r) => formatDate(r.created_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => {
              setResEditId(r.id)
              setResForm({
                title: r.title,
                category: r.category,
                audience: r.audience,
                file_url: r.file_url ?? '',
                description: r.description ?? '',
                published: Boolean(r.published),
              })
              setResOpen(true)
            }}
          >
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => handleToggleArchive(r)} title={r.published ? 'Archive' : 'Publish'}>
            <IconArchive size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteResource(r.id)}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Resources & Documents"
          subtitle="Centralized document library, course materials, institutional templates, and student records"
          actions={
            tab === 'templates' ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setTplEditId(null)
                  setTplForm({ template_name: '', template_type: 'transcript', body_html: '' })
                  setTplOpen(true)
                }}
              >
                <IconPlus size={16} className="me-1" /> New Template
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setResEditId(null)
                  setResForm({ title: '', category: 'academic', audience: 'everyone', file_url: '', description: '', published: true })
                  setResOpen(true)
                }}
              >
                <IconPlus size={16} className="me-1" /> Add Resource
              </button>
            )
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Library Resources" value={resources.length} icon={IconFolder} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Document Templates" value={templates.length} icon={IconFileDescription} color="purple" />
          </div>
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Issued Student Documents" value={studentDocs.length} icon={IconFileText} color="green" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'library' ? ' active' : ''}`} onClick={() => setTab('library')}>
              Document &amp; Course Library
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'templates' ? ' active' : ''}`} onClick={() => setTab('templates')}>
              Institutional Templates
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'studentDocs' ? ' active' : ''}`} onClick={() => setTab('studentDocs')}>
              Student Documents
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'library' ? (
          <DataTable
            rows={filteredResources}
            columns={resourceCols}
            rowKey={(r) => r.id}
            exportFileName="resources-library.csv"
            filterSlot={
              <div className="row g-2">
                <div className="col-sm-4">
                  <select className="form-select form-select-sm" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                    <option value="">All Categories</option>
                    <option value="academic">Academic</option>
                    <option value="policy">Policy</option>
                    <option value="syllabus">Syllabus</option>
                    <option value="form">Form</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="col-sm-4">
                  <select className="form-select form-select-sm" value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)}>
                    <option value="">All Audiences</option>
                    <option value="public">Public</option>
                    <option value="everyone">Everyone</option>
                    <option value="students">Students</option>
                    <option value="teachers">Teachers</option>
                    <option value="admin">Admin Only</option>
                  </select>
                </div>
              </div>
            }
          />
        ) : tab === 'templates' ? (
          <div className="card">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>Template Name</th>
                  <th>Type</th>
                  <th>Last Updated</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {templates.length ? (
                  templates.map((t) => (
                    <tr key={t.template_id}>
                      <td className="fw-semibold">{t.template_name}</td>
                      <td><span className="badge bg-blue-lt text-blue text-uppercase">{t.template_type}</span></td>
                      <td>{formatDate(t.updated_at)}</td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => {
                            setTplEditId(t.template_id)
                            setTplForm({ template_name: t.template_name, template_type: t.template_type, body_html: t.body_html ?? '' })
                            setTplOpen(true)
                          }}
                        >
                          <IconEdit size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center text-secondary py-4">No document templates defined.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Document Type</th>
                  <th>File Name</th>
                  <th>Generated</th>
                </tr>
              </thead>
              <tbody>
                {studentDocs.length ? (
                  studentDocs.map((d) => (
                    <tr key={d.document_id}>
                      <td>{d.first_name} {d.last_name} ({d.student_number})</td>
                      <td>{d.document_type}</td>
                      <td>{d.file_name}</td>
                      <td>{formatDate(d.generated_at)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center text-secondary py-4">No student documents issued.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Resource Modal */}
        <Modal
          open={resOpen}
          title={resEditId ? 'Edit Resource' : 'Add Resource / Document'}
          onClose={() => setResOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setResOpen(false)}>Cancel</button>
              <button type="submit" form="res-form" className="btn btn-primary">Save Resource</button>
            </>
          }
        >
          <form id="res-form" onSubmit={handleSaveResource} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Title</label>
              <input className="form-control" required value={resForm.title} onChange={(e) => setResForm({ ...resForm, title: e.target.value })} />
            </div>
            <div className="col-md-6">
              <label className="form-label">Category</label>
              <select className="form-select" value={resForm.category} onChange={(e) => setResForm({ ...resForm, category: e.target.value })}>
                <option value="academic">Academic</option>
                <option value="policy">Policy</option>
                <option value="syllabus">Syllabus</option>
                <option value="form">Form</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Access / Audience</label>
              <select className="form-select" value={resForm.audience} onChange={(e) => setResForm({ ...resForm, audience: e.target.value })}>
                <option value="public">Public</option>
                <option value="everyone">Everyone</option>
                <option value="students">Students</option>
                <option value="teachers">Teachers</option>
                <option value="admin">Admin Only</option>
              </select>
            </div>
            <div className="col-12">
              <label className="form-label">File URL / Reference</label>
              <input className="form-control" placeholder="https://... or /files/..." value={resForm.file_url} onChange={(e) => setResForm({ ...resForm, file_url: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label">Description</label>
              <textarea className="form-control" rows={3} value={resForm.description} onChange={(e) => setResForm({ ...resForm, description: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-check">
                <input type="checkbox" className="form-check-input" checked={resForm.published} onChange={(e) => setResForm({ ...resForm, published: e.target.checked })} />
                <span className="form-check-label">Published (uncheck to archive)</span>
              </label>
            </div>
          </form>
        </Modal>

        {/* Template Modal */}
        <Modal
          open={tplOpen}
          title={tplEditId ? 'Edit Document Template' : 'Create Document Template'}
          onClose={() => setTplOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setTplOpen(false)}>Cancel</button>
              <button type="submit" form="tpl-form" className="btn btn-primary">Save Template</button>
            </>
          }
        >
          <form id="tpl-form" onSubmit={handleSaveTemplate} className="row g-3">
            <div className="col-md-7">
              <label className="form-label required">Template Name</label>
              <input className="form-control" required value={tplForm.template_name} onChange={(e) => setTplForm({ ...tplForm, template_name: e.target.value })} />
            </div>
            <div className="col-md-5">
              <label className="form-label">Type</label>
              <input className="form-control" value={tplForm.template_type} onChange={(e) => setTplForm({ ...tplForm, template_type: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label">Template HTML / Content</label>
              <textarea className="form-control font-monospace" rows={6} value={tplForm.body_html} onChange={(e) => setTplForm({ ...tplForm, body_html: e.target.value })} />
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
