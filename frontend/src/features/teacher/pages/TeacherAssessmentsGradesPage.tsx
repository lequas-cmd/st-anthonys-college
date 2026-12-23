import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { IconAward, IconCheck, IconEdit, IconLock, IconPlus, IconSend, IconTrash } from '@tabler/icons-react'
import {
  ConfirmDialog,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  SimpleBarChart,
  StatCard,
  StatusBadge,
  SuccessAlert,
} from '../../admin/components/AdminUI'
import { formatDate, toInputDate } from '../../admin/services/adminApi'
import { DEFAULT_GRADING_WEIGHTS_REFERENCE } from '../data/teacherPlaceholders'
import { teacherApi } from '../services/teacherApi'
import type { TeacherClassSummary, TeacherGradeRow, TeacherGradingScale } from '../types/teacher'

export default function TeacherAssessmentsGradesPage() {
  const [searchParams] = useSearchParams()
  const initialOffering = searchParams.get('offering')

  const [tab, setTab] = useState<'gradebook' | 'assessments' | 'analytics'>('gradebook')
  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>(initialOffering ?? '')
  const [grades, setGrades] = useState<TeacherGradeRow[]>([])
  const [scales, setScales] = useState<TeacherGradingScale[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Spreadsheet draft edits: key `${studentId}-${assessmentId}` -> string
  const [draftScores, setDraftScores] = useState<Record<string, string>>({})
  const [savingDrafts, setSavingDrafts] = useState(false)
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false)

  // Assessment create/edit modal
  const [assModalOpen, setAssModalOpen] = useState(false)
  const [assEditId, setAssEditId] = useState<number | null>(null)
  const [assForm, setAssForm] = useState({
    title: '',
    assessment_type: 'quiz',
    max_score: '100',
    weight_percent: '10',
    due_date: '',
    published: true,
  })

  const loadClasses = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dash, scRes] = await Promise.all([teacherApi.getDashboard(), teacherApi.getGradingScales()])
      setClasses(dash.classes)
      setScales(scRes.gradingScales ?? [])
      if (!selectedClassId && dash.classes.length > 0) {
        setSelectedClassId(String(dash.classes[0].id))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assessments & grades.')
    } finally {
      setLoading(false)
    }
  }, [selectedClassId])

  useEffect(() => {
    loadClasses()
  }, [loadClasses])

  const activeClass = useMemo(
    () => classes.find((c) => String(c.id) === selectedClassId) ?? null,
    [classes, selectedClassId],
  )

  const loadClassGrades = useCallback(async () => {
    if (!activeClass) return
    try {
      const res = await teacherApi.getGrades(activeClass.id)
      setGrades(res.grades)
      const initial: Record<string, string> = {}
      for (const g of res.grades) {
        initial[`${g.student_id}-${g.assessment_id}`] = g.score != null ? String(g.score) : ''
      }
      setDraftScores(initial)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load class gradebook.')
    }
  }, [activeClass])

  useEffect(() => {
    loadClassGrades()
  }, [loadClassGrades])

  const getGradeRow = (studentId: number, assessmentId: number) =>
    grades.find((g) => g.student_id === studentId && g.assessment_id === assessmentId)

  const isGradeProtected = (g?: TeacherGradeRow) =>
    Boolean(g && (g.published === 1 || g.locked_at || g.workflow_status === 'published' || g.workflow_status === 'submitted'))

  const computeStudentWeightedTotal = (studentId: number) => {
    if (!activeClass) return { total: 0, missing: 0 }
    let weightedSum = 0
    let totalWeight = 0
    let missing = 0
    for (const a of activeClass.assessments) {
      const raw = draftScores[`${studentId}-${a.id}`]
      const val = raw !== undefined && raw !== '' ? Number(raw) : null
      if (val == null || Number.isNaN(val)) {
        missing++
      } else if (a.max_score > 0) {
        const pct = (val / a.max_score) * 100
        const w = a.weight > 0 ? a.weight : 100 / Math.max(1, activeClass.assessments.length)
        weightedSum += pct * (w / 100)
        totalWeight += w
      }
    }
    return { total: totalWeight > 0 ? Math.round(weightedSum * 10) / 10 : 0, missing }
  }

  const handleSaveDraftGrades = async () => {
    if (!activeClass) return
    setSavingDrafts(true)
    setError('')
    let updatedCount = 0
    try {
      for (const stu of activeClass.roster) {
        for (const ass of activeClass.assessments) {
          const existing = getGradeRow(stu.id, ass.id)
          if (isGradeProtected(existing)) continue // Never modify published or locked grades

          const raw = draftScores[`${stu.id}-${ass.id}`]
          if (raw === undefined || raw === '') continue
          const num = Number(raw)
          if (!Number.isFinite(num) || num < 0 || num > ass.max_score) {
            throw new Error(`Invalid score for ${stu.first_name} ${stu.last_name} in ${ass.title} (must be 0–${ass.max_score}).`)
          }
          if (existing && existing.score === num) continue

          let gradeId = existing?.grade_id
          if (!gradeId) {
            const ensured = await teacherApi.ensureGradeRow(activeClass.id, ass.id, stu.id)
            gradeId = ensured.gradeId
          }
          await teacherApi.updateGrade(gradeId, { score: num, lock: false })
          updatedCount++
        }
      }
      setSuccess(`Saved ${updatedCount} draft grade update(s).`)
      await loadClassGrades()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft grades.')
    } finally {
      setSavingDrafts(false)
    }
  }

  const handleSubmitForPublication = async () => {
    if (!activeClass) return
    setSavingDrafts(true)
    setError('')
    try {
      const unlockedGradeIds: number[] = []
      for (const g of grades) {
        if (!isGradeProtected(g) && g.score != null) {
          await teacherApi.updateGrade(g.grade_id, { score: Number(g.score), lock: true })
          unlockedGradeIds.push(g.grade_id)
        }
      }
      if (!unlockedGradeIds.length) {
        setSubmitConfirmOpen(false)
        setError('No unlocked graded entries available to submit for publication.')
        return
      }
      await teacherApi.submitResultBatch(activeClass.id, unlockedGradeIds)
      setSubmitConfirmOpen(false)
      setSuccess(`Submitted ${unlockedGradeIds.length} grade(s) for administrative approval and publication.`)
      await loadClassGrades()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit grades for publication.')
    } finally {
      setSavingDrafts(false)
    }
  }

  const handleSaveAssessment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeClass) return
    try {
      const payload = {
        title: assForm.title.trim(),
        assessment_type: assForm.assessment_type,
        max_score: Number(assForm.max_score),
        weight_percent: Number(assForm.weight_percent),
        due_date: assForm.due_date || null,
        published: assForm.published,
      }
      if (assEditId) await teacherApi.updateAssessment(assEditId, payload)
      else await teacherApi.createAssessment(activeClass.id, payload)
      setAssModalOpen(false)
      setSuccess('Assessment configuration saved.')
      await loadClasses()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save assessment.')
    }
  }

  const handleDeleteAssessment = async (id: number) => {
    try {
      await teacherApi.deleteAssessment(id)
      setSuccess('Assessment deleted.')
      await loadClasses()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete assessment.')
    }
  }

  const analytics = useMemo(() => {
    if (!activeClass) return { avg: 0, high: 0, low: 0, passRate: 0, failRate: 0, dist: [] as Array<{ label: string; value: number }>, perAss: [] as Array<{ label: string; value: number }> }
    const totals = activeClass.roster.map((s) => computeStudentWeightedTotal(s.id).total)
    const nonZero = totals.filter((t) => t > 0)
    const avg = nonZero.length ? Math.round(nonZero.reduce((a, b) => a + b, 0) / nonZero.length) : 0
    const high = nonZero.length ? Math.max(...nonZero) : 0
    const low = nonZero.length ? Math.min(...nonZero) : 0
    const passed = nonZero.filter((t) => t >= 50).length
    const passRate = nonZero.length ? Math.round((passed / nonZero.length) * 100) : 0
    const failRate = nonZero.length ? 100 - passRate : 0

    const buckets = { 'A (80-100)': 0, 'B (70-79)': 0, 'C (60-69)': 0, 'D (50-59)': 0, 'F (<50)': 0 }
    for (const t of nonZero) {
      if (t >= 80) buckets['A (80-100)']++
      else if (t >= 70) buckets['B (70-79)']++
      else if (t >= 60) buckets['C (60-69)']++
      else if (t >= 50) buckets['D (50-59)']++
      else buckets['F (<50)']++
    }

    const perAss = activeClass.assessments.map((a) => {
      const vals = grades.filter((g) => g.assessment_id === a.id && g.score != null).map((g) => Number(g.score))
      const aAvg = vals.length ? Math.round(vals.reduce((x, y) => x + y, 0) / vals.length) : 0
      return { label: a.title, value: aAvg }
    })

    return {
      avg,
      high,
      low,
      passRate,
      failRate,
      dist: Object.entries(buckets).map(([label, value]) => ({ label, value })),
      perAss,
    }
  }, [activeClass, draftScores, grades])

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Assessments & Grades"
          subtitle="Assessment configuration, spreadsheet grade entry, publication workflow, and grade analytics"
          actions={
            <div className="btn-list">
              <select
                className="form-select form-select-sm w-auto"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.course_code} · {c.course_title} (Sec {c.section})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!activeClass}
                onClick={() => {
                  setAssEditId(null)
                  setAssForm({ title: '', assessment_type: 'quiz', max_score: '100', weight_percent: '10', due_date: '', published: true })
                  setAssModalOpen(true)
                }}
              >
                <IconPlus size={15} className="me-1" /> New Assessment
              </button>
            </div>
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'gradebook' ? ' active' : ''}`} onClick={() => setTab('gradebook')}>
              Spreadsheet Gradebook
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'assessments' ? ' active' : ''}`} onClick={() => setTab('assessments')}>
              Assessment Configuration ({activeClass?.assessments.length ?? 0})
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'analytics' ? ' active' : ''}`} onClick={() => setTab('analytics')}>
              Grade Analytics
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : !activeClass ? (
          <div className="card"><div className="card-body text-secondary">No assigned classes available.</div></div>
        ) : tab === 'gradebook' ? (
          <div className="card">
            <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <h2 className="card-title mb-0">
                  {activeClass.course_code} · {activeClass.course_title} (Sec {activeClass.section})
                </h2>
                <div className="text-secondary small">
                  Published or submitted grades are locked (<IconLock size={12} />) and require administrative correction.
                </div>
              </div>
              <div className="btn-list">
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleSaveDraftGrades} disabled={savingDrafts}>
                  {savingDrafts ? 'Saving...' : 'Save Draft Grades'}
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setSubmitConfirmOpen(true)} disabled={savingDrafts}>
                  <IconSend size={14} className="me-1" /> Submit for Publication
                </button>
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-vcenter table-bordered card-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    {activeClass.assessments.map((a) => (
                      <th key={a.id} style={{ minWidth: 130 }}>
                        <div>{a.title}</div>
                        <div className="text-secondary dashboard-text-xs">
                          Max {a.max_score} · {a.weight}%
                        </div>
                      </th>
                    ))}
                    <th>Weighted Total</th>
                    <th>Missing</th>
                  </tr>
                </thead>
                <tbody>
                  {activeClass.roster.length ? (
                    activeClass.roster.map((stu) => {
                      const { total, missing } = computeStudentWeightedTotal(stu.id)
                      return (
                        <tr key={stu.id}>
                          <td>
                            <div className="fw-semibold">{stu.first_name} {stu.last_name}</div>
                            <div className="text-secondary small">{stu.student_number}</div>
                          </td>
                          {activeClass.assessments.map((a) => {
                            const row = getGradeRow(stu.id, a.id)
                            const locked = isGradeProtected(row)
                            const val = draftScores[`${stu.id}-${a.id}`] ?? ''
                            return (
                              <td key={a.id}>
                                <div className="input-group input-group-sm">
                                  <input
                                    type="number"
                                    min={0}
                                    max={a.max_score}
                                    step="0.5"
                                    disabled={locked}
                                    className={`form-control${val === '' ? ' border-warning' : ''}`}
                                    value={val}
                                    onChange={(e) =>
                                      setDraftScores((prev) => ({
                                        ...prev,
                                        [`${stu.id}-${a.id}`]: e.target.value,
                                      }))
                                    }
                                    title={locked ? `Locked (${row?.workflow_status ?? 'published'})` : `Enter 0–${a.max_score}`}
                                  />
                                  {locked && (
                                    <span className="input-group-text bg-light text-secondary" title="Published / Locked">
                                      <IconLock size={13} />
                                    </span>
                                  )}
                                </div>
                              </td>
                            )
                          })}
                          <td className="fw-bold">{total}%</td>
                          <td>
                            {missing > 0 ? (
                              <span className="badge bg-yellow-lt text-yellow">{missing} missing</span>
                            ) : (
                              <span className="badge bg-green-lt text-green">Complete</span>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  ) : (
                    <tr>
                      <td colSpan={activeClass.assessments.length + 3} className="text-center text-secondary py-4">
                        No students enrolled in this class.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'assessments' ? (
          <div className="row row-cards">
            <div className="col-lg-8">
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Configured Assessments</h2></div>
                <table className="table table-vcenter card-table">
                  <thead><tr><th>Title</th><th>Type</th><th>Max</th><th>Weight</th><th>Due</th><th></th></tr></thead>
                  <tbody>
                    {activeClass.assessments.length ? activeClass.assessments.map((a) => (
                      <tr key={a.id}>
                        <td className="fw-semibold">{a.title}</td>
                        <td className="text-uppercase">{a.type}</td>
                        <td>{a.max_score}</td>
                        <td>{a.weight}%</td>
                        <td>{formatDate(a.due_date)}</td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary me-1"
                            onClick={() => {
                              setAssEditId(a.id)
                              setAssForm({
                                title: a.title,
                                assessment_type: a.type,
                                max_score: String(a.max_score),
                                weight_percent: String(a.weight),
                                due_date: toInputDate(a.due_date),
                                published: a.published,
                              })
                              setAssModalOpen(true)
                            }}
                          >
                            <IconEdit size={14} />
                          </button>
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteAssessment(a.id)}>
                            <IconTrash size={14} />
                          </button>
                        </td>
                      </tr>
                    )) : <tr><td colSpan={6} className="text-center text-secondary py-4">No assessments configured yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="col-lg-4 d-flex flex-column gap-3">
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">College Standard Weights Reference</h2></div>
                <div className="card-body">
                  <div className="text-secondary small mb-2">Total configured weight for this class: <strong>{activeClass.assessments.reduce((s, a) => s + a.weight, 0)}%</strong></div>
                  <ul className="list-group list-group-flush">
                    {DEFAULT_GRADING_WEIGHTS_REFERENCE.map((w) => (
                      <li className="list-group-item d-flex justify-content-between px-0 py-1" key={w.component}>
                        <span>{w.component}</span>
                        <span className="fw-semibold">{w.weight}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {scales[0] && (
                <div className="card">
                  <div className="card-header"><h2 className="card-title mb-0">Grading Scale ({scales[0].scale_name})</h2></div>
                  <table className="table table-sm card-table">
                    <thead><tr><th>Grade</th><th>Range</th><th>GPA</th></tr></thead>
                    <tbody>
                      {scales[0].rules.map((r) => (
                        <tr key={r.rule_id}>
                          <td className="fw-bold">{r.letter_grade}</td>
                          <td>{r.minimum_score}–{r.maximum_score}</td>
                          <td>{r.grade_point}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="row row-cards">
            <div className="col-sm-6 col-lg-3"><StatCard label="Class Average" value={`${analytics.avg}%`} icon={IconAward} color="blue" /></div>
            <div className="col-sm-6 col-lg-3"><StatCard label="Highest / Lowest" value={`${analytics.high}% / ${analytics.low}%`} icon={IconAward} color="azure" /></div>
            <div className="col-sm-6 col-lg-3"><StatCard label="Pass Rate" value={`${analytics.passRate}%`} icon={IconCheck} color="green" /></div>
            <div className="col-sm-6 col-lg-3"><StatCard label="Fail Rate" value={`${analytics.failRate}%`} icon={IconAward} color="red" /></div>
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header"><h2 className="card-title mb-0">Grade Distribution</h2></div>
                <div className="card-body"><SimpleBarChart data={analytics.dist} unit=" students" color="#206bc4" /></div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card h-100">
                <div className="card-header"><h2 className="card-title mb-0">Average Score per Assessment</h2></div>
                <div className="card-body"><SimpleBarChart data={analytics.perAss} color="#2fb344" /></div>
              </div>
            </div>
          </div>
        )}

        {/* Assessment Create / Edit Modal */}
        <Modal
          open={assModalOpen}
          title={assEditId ? 'Edit Assessment' : 'Create Assessment'}
          onClose={() => setAssModalOpen(false)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setAssModalOpen(false)}>Cancel</button>
              <button type="submit" form="t-ass-form" className="btn btn-primary">Save Assessment</button>
            </>
          }
        >
          <form id="t-ass-form" onSubmit={handleSaveAssessment} className="row g-3">
            <div className="col-md-8">
              <label className="form-label required">Title</label>
              <input className="form-control" required value={assForm.title} onChange={(e) => setAssForm({ ...assForm, title: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label">Type</label>
              <select className="form-select" value={assForm.assessment_type} onChange={(e) => setAssForm({ ...assForm, assessment_type: e.target.value })}>
                <option value="quiz">Quiz</option>
                <option value="test">Test</option>
                <option value="assignment">Assignment</option>
                <option value="midterm">Midterm</option>
                <option value="exam">Final Exam</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label required">Max Score</label>
              <input type="number" className="form-control" required value={assForm.max_score} onChange={(e) => setAssForm({ ...assForm, max_score: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label required">Weight (%)</label>
              <input type="number" className="form-control" required value={assForm.weight_percent} onChange={(e) => setAssForm({ ...assForm, weight_percent: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label">Due Date</label>
              <input type="date" className="form-control" value={assForm.due_date} onChange={(e) => setAssForm({ ...assForm, due_date: e.target.value })} />
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={submitConfirmOpen}
          title="Submit Grades for Publication"
          message="Once submitted for publication, these grades will be locked and cannot be modified directly by you. Any future corrections must go through the administrative approval process. Proceed?"
          confirmLabel="Submit & Lock Grades"
          busy={savingDrafts}
          onCancel={() => setSubmitConfirmOpen(false)}
          onConfirm={handleSubmitForPublication}
        />
      </div>
    </div>
  )
}
