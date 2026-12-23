import { useCallback, useEffect, useMemo, useState } from 'react'
import { IconAward, IconCheck, IconClipboardList, IconEdit, IconPlus, IconTrash, IconX } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PlaceholderBanner,
  SimpleBarChart,
  StatCard,
  StatusBadge,
  SuccessAlert,
  type DataColumn,
} from '../components/AdminUI'
import { PLACEHOLDER_PROGRESSION_ELIGIBILITY } from '../data/placeholders'
import { adminApi, formatDate, toInputDate } from '../services/adminApi'
import type { LookupsResponse } from '../types/admin'

export default function AssessmentsGradesPage() {
  const [tab, setTab] = useState<'assessments' | 'grades' | 'approvals' | 'scales' | 'analytics'>('assessments')
  const [assessments, setAssessments] = useState<any[]>([])
  const [grades, setGrades] = useState<any[]>([])
  const [batches, setBatches] = useState<any[]>([])
  const [scales, setScales] = useState<any[]>([])
  const [exams, setExams] = useState<any[]>([])
  const [lookups, setLookups] = useState<LookupsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Assessment modal
  const [assOpen, setAssOpen] = useState(false)
  const [assEditId, setAssEditId] = useState<number | null>(null)
  const [assForm, setAssForm] = useState({
    offering_id: '',
    title: '',
    assessment_type: 'exam',
    max_score: '100',
    weight_percent: '30',
    due_date: '',
    published: true,
  })

  // Grade edit modal
  const [gradeModal, setGradeModal] = useState<any | null>(null)
  const [gradeScore, setGradeScore] = useState('')
  const [gradeFeedback, setGradeFeedback] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [assRes, grdRes, batRes, scRes, exRes, lkpRes] = await Promise.all([
        adminApi.get<{ assessments: any[] }>('/assessments'),
        adminApi.get<{ grades: any[] }>('/grades'),
        adminApi.get<{ batches: any[] }>('/result-approval-batches').catch(() => ({ batches: [] })),
        adminApi.get<{ gradingScales: any[] }>('/grading-scales').catch(() => ({ gradingScales: [] })),
        adminApi.get<{ examSchedules: any[] }>('/exam-schedules').catch(() => ({ examSchedules: [] })),
        adminApi.getLookups(),
      ])
      setAssessments(assRes.assessments)
      setGrades(grdRes.grades)
      setBatches(batRes.batches ?? [])
      setScales(scRes.gradingScales ?? [])
      setExams(exRes.examSchedules ?? [])
      setLookups(lkpRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessments & grades.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSaveAssessment = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const payload = {
        offering_id: Number(assForm.offering_id),
        title: assForm.title,
        assessment_type: assForm.assessment_type,
        max_score: Number(assForm.max_score),
        weight_percent: Number(assForm.weight_percent),
        due_date: assForm.due_date || null,
        published: assForm.published,
      }
      if (assEditId) await adminApi.put(`/assessments/${assEditId}`, payload)
      else await adminApi.post('/assessments', payload)
      setAssOpen(false)
      setSuccess('Assessment saved.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save assessment.')
    }
  }

  const handleDeleteAssessment = async (id: number) => {
    try {
      await adminApi.delete(`/assessments/${id}`)
      setSuccess('Assessment deleted.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete assessment.')
    }
  }

  const handleUpdateGrade = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!gradeModal) return
    try {
      await adminApi.put(`/grades/${gradeModal.grade_id}`, {
        score: gradeScore === '' ? null : Number(gradeScore),
        feedback: gradeFeedback || null,
      })
      setGradeModal(null)
      setSuccess('Grade updated.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update grade.')
    }
  }

  const handleBatchStatus = async (batchId: number, status: 'approved' | 'published' | 'rejected') => {
    try {
      await adminApi.patch(`/result-approval-batches/${batchId}`, { status })
      setSuccess(`Approval batch #${batchId} marked as ${status}.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval batch.')
    }
  }

  const gradeDistribution = useMemo(() => {
    const buckets = { 'A (85-100%)': 0, 'B (70-84%)': 0, 'C (55-69%)': 0, 'D (45-54%)': 0, 'F (<45%)': 0 }
    for (const g of grades) {
      if (g.score == null || !g.max_score) continue
      const pct = (Number(g.score) / Number(g.max_score)) * 100
      if (pct >= 85) buckets['A (85-100%)']++
      else if (pct >= 70) buckets['B (70-84%)']++
      else if (pct >= 55) buckets['C (55-69%)']++
      else if (pct >= 45) buckets['D (45-54%)']++
      else buckets['F (<45%)']++
    }
    return Object.entries(buckets).map(([label, value]) => ({ label, value }))
  }, [grades])

  const passRate = useMemo(() => {
    const scored = grades.filter((g) => g.score != null && g.max_score > 0)
    if (!scored.length) return null
    const passed = scored.filter((g) => (Number(g.score) / Number(g.max_score)) * 100 >= 50).length
    return Math.round((passed / scored.length) * 100)
  }, [grades])

  const assessmentCols: DataColumn<any>[] = [
    { key: 'title', label: 'Assessment', sortValue: (r) => r.title, exportValue: (r) => r.title, render: (r) => <span className="fw-semibold">{r.title}</span> },
    {
      key: 'offering',
      label: 'Offering',
      render: (r) => {
        const o = lookups?.offerings.find((x) => x.id === r.offering_id)
        return o ? `${o.course_code} (Sec ${o.section})` : `Offering #${r.offering_id}`
      },
    },
    { key: 'type', label: 'Type', render: (r) => <span className="badge bg-blue-lt text-blue text-uppercase">{r.assessment_type}</span> },
    { key: 'weight', label: 'Max / Weight', render: (r) => `${r.max_score} pts · ${r.weight_percent}%` },
    { key: 'due', label: 'Due Date', render: (r) => formatDate(r.due_date) },
    { key: 'pub', label: 'Published', render: (r) => <StatusBadge status={r.published ? 'published' : 'draft'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => {
              setAssEditId(r.id)
              setAssForm({
                offering_id: String(r.offering_id),
                title: r.title,
                assessment_type: r.assessment_type,
                max_score: String(r.max_score),
                weight_percent: String(r.weight_percent),
                due_date: toInputDate(r.due_date),
                published: Boolean(r.published),
              })
              setAssOpen(true)
            }}
          >
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteAssessment(r.id)}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const gradeCols: DataColumn<any>[] = [
    {
      key: 'student',
      label: 'Student',
      sortValue: (r) => `${r.first_name} ${r.last_name}`,
      exportValue: (r) => `${r.student_number} - ${r.first_name} ${r.last_name}`,
      render: (r) => (
        <div>
          <div className="fw-semibold">{r.first_name} {r.last_name}</div>
          <div className="text-secondary small">{r.student_number}</div>
        </div>
      ),
    },
    { key: 'assessment', label: 'Assessment', sortValue: (r) => r.assessment_title, exportValue: (r) => r.assessment_title, render: (r) => r.assessment_title },
    { key: 'score', label: 'Score', sortValue: (r) => r.score ?? -1, exportValue: (r) => r.score ?? '', render: (r) => `${r.score ?? '—'} / ${r.max_score}` },
    { key: 'status', label: 'Workflow', render: (r) => <StatusBadge status={r.workflow_status ?? (r.published ? 'published' : 'draft')} /> },
    {
      key: 'actions',
      label: 'Edit',
      render: (r) => (
        <button
          type="button"
          className="btn btn-sm btn-outline-primary"
          onClick={() => {
            setGradeModal(r)
            setGradeScore(r.score != null ? String(r.score) : '')
            setGradeFeedback(r.feedback ?? '')
          }}
        >
          <IconEdit size={14} />
        </button>
      ),
    },
  ]

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Assessments & Grades"
          subtitle="Assessment configuration, grading weights, grade entry monitoring, result approval batches, and progression"
          actions={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setAssEditId(null)
                setAssForm({ offering_id: '', title: '', assessment_type: 'exam', max_score: '100', weight_percent: '30', due_date: '', published: true })
                setAssOpen(true)
              }}
            >
              <IconPlus size={16} className="me-1" /> New Assessment
            </button>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Configured Assessments" value={assessments.length} icon={IconClipboardList} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Recorded Grades" value={grades.length} icon={IconAward} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Overall Pass Rate" value={passRate != null ? `${passRate}%` : '—'} icon={IconCheck} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Scheduled Exams" value={exams.length} icon={IconClipboardList} color="purple" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          {([
            ['assessments', 'Assessments & Weights'],
            ['grades', 'Grade Entry Monitoring'],
            ['approvals', `Approval & Publication (${batches.length})`],
            ['scales', 'Grading Scales'],
            ['analytics', 'Distribution & Progression'],
          ] as const).map(([key, label]) => (
            <li className="nav-item" key={key}>
              <button type="button" className={`nav-link${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>
                {label}
              </button>
            </li>
          ))}
        </ul>

        {loading ? (
          <LoadingState />
        ) : tab === 'assessments' ? (
          <DataTable rows={assessments} columns={assessmentCols} rowKey={(r) => r.id} exportFileName="assessments.csv" />
        ) : tab === 'grades' ? (
          <DataTable rows={grades} columns={gradeCols} rowKey={(r) => r.grade_id} exportFileName="grades.csv" />
        ) : tab === 'approvals' ? (
          <div className="card">
            <div className="table-responsive">
              <table className="table table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Batch ID</th>
                    <th>Offering</th>
                    <th>Submitted At</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.length ? (
                    batches.map((b) => {
                      const o = lookups?.offerings.find((x) => x.id === b.offering_id)
                      return (
                        <tr key={b.approval_batch_id}>
                          <td className="fw-semibold">#{b.approval_batch_id}</td>
                          <td>{o ? `${o.course_code} · ${o.course_title} (Sec ${o.section})` : `Offering #${b.offering_id}`}</td>
                          <td>{formatDate(b.submitted_at)}</td>
                          <td><StatusBadge status={b.status} /></td>
                          <td>
                            <div className="btn-list flex-nowrap">
                              <button type="button" className="btn btn-sm btn-outline-success" onClick={() => handleBatchStatus(b.approval_batch_id, 'approved')}>
                                <IconCheck size={14} className="me-1" /> Approve
                              </button>
                              <button type="button" className="btn btn-sm btn-primary" onClick={() => handleBatchStatus(b.approval_batch_id, 'published')}>
                                Publish
                              </button>
                              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleBatchStatus(b.approval_batch_id, 'rejected')}>
                                <IconX size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-center text-secondary py-4">No result approval batches submitted yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'scales' ? (
          <div className="row row-cards">
            {scales.map((sc) => (
              <div className="col-md-6" key={sc.scale_id}>
                <div className="card">
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <h2 className="card-title mb-0">{sc.scale_name} (Max GPA {sc.max_gpa})</h2>
                    {sc.is_default ? <span className="badge bg-green-lt text-green">Default</span> : null}
                  </div>
                  <table className="table table-sm table-vcenter card-table">
                    <thead>
                      <tr>
                        <th>Letter</th>
                        <th>Score Range</th>
                        <th>Grade Point</th>
                        <th>Pass</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(sc.rules ?? []).map((r: any) => (
                        <tr key={r.rule_id}>
                          <td className="fw-bold">{r.letter_grade}</td>
                          <td>{r.minimum_score} – {r.maximum_score}</td>
                          <td>{r.grade_point}</td>
                          <td><StatusBadge status={r.is_pass ? 'active' : 'absent'} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="row row-cards">
            <div className="col-lg-5">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h2 className="card-title mb-0">Grade Distribution</h2>
                  <span className="badge bg-green-lt text-green">Live DB</span>
                </div>
                <div className="card-body">
                  <SimpleBarChart data={gradeDistribution} color="#206bc4" unit=" grades" />
                </div>
              </div>
            </div>
            <div className="col-lg-7">
              <div className="card h-100">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h2 className="card-title mb-0">Student Progression &amp; Graduation Eligibility</h2>
                  <span className="badge bg-yellow-lt text-yellow">Placeholder Data</span>
                </div>
                <div className="card-body">
                  <PlaceholderBanner message="Automated cumulative GPA & credit-hour graduation audit is not yet implemented in the backend. Sample rows below show the target eligibility table." />
                  <table className="table table-sm table-vcenter">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Program</th>
                        <th>Credits</th>
                        <th>GPA</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PLACEHOLDER_PROGRESSION_ELIGIBILITY.map((row) => (
                        <tr key={row.studentNumber}>
                          <td>{row.studentName} ({row.studentNumber})</td>
                          <td>{row.program}</td>
                          <td>{row.creditsEarned}/{row.creditsRequired}</td>
                          <td>{row.gpa.toFixed(2)}</td>
                          <td><span className="badge bg-blue-lt text-blue">{row.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Assessment Modal */}
        <Modal
          open={assOpen}
          title={assEditId ? 'Edit Assessment' : 'Create Assessment'}
          onClose={() => setAssOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setAssOpen(false)}>Cancel</button>
              <button type="submit" form="ass-form" className="btn btn-primary">Save Assessment</button>
            </>
          }
        >
          <form id="ass-form" onSubmit={handleSaveAssessment} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Course Offering</label>
              <select className="form-select" required value={assForm.offering_id} onChange={(e) => setAssForm({ ...assForm, offering_id: e.target.value })}>
                <option value="">Select offering...</option>
                {lookups?.offerings.map((o) => <option key={o.id} value={o.id}>{o.course_code} · {o.course_title} (Sec {o.section})</option>)}
              </select>
            </div>
            <div className="col-md-8">
              <label className="form-label required">Title</label>
              <input className="form-control" required value={assForm.title} onChange={(e) => setAssForm({ ...assForm, title: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label">Type</label>
              <select className="form-select" value={assForm.assessment_type} onChange={(e) => setAssForm({ ...assForm, assessment_type: e.target.value })}>
                <option value="exam">Exam</option>
                <option value="midterm">Midterm</option>
                <option value="quiz">Quiz</option>
                <option value="assignment">Assignment</option>
                <option value="project">Project</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Max Score</label>
              <input type="number" className="form-control" value={assForm.max_score} onChange={(e) => setAssForm({ ...assForm, max_score: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label">Weight (%)</label>
              <input type="number" className="form-control" value={assForm.weight_percent} onChange={(e) => setAssForm({ ...assForm, weight_percent: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label">Due Date</label>
              <input type="date" className="form-control" value={assForm.due_date} onChange={(e) => setAssForm({ ...assForm, due_date: e.target.value })} />
            </div>
          </form>
        </Modal>

        {/* Grade Edit Modal */}
        <Modal
          open={Boolean(gradeModal)}
          title={gradeModal ? `Update Grade · ${gradeModal.first_name} ${gradeModal.last_name}` : ''}
          onClose={() => setGradeModal(null)}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setGradeModal(null)}>Cancel</button>
              <button type="submit" form="grade-edit-form" className="btn btn-primary">Save Grade</button>
            </>
          }
        >
          <form id="grade-edit-form" onSubmit={handleUpdateGrade} className="row g-3">
            <div className="col-12">
              <label className="form-label">Score (Max {gradeModal?.max_score})</label>
              <input type="number" step="0.5" className="form-control" value={gradeScore} onChange={(e) => setGradeScore(e.target.value)} />
            </div>
            <div className="col-12">
              <label className="form-label">Feedback</label>
              <textarea className="form-control" rows={2} value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} />
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
