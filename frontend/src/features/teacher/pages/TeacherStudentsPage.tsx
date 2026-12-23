import { useEffect, useMemo, useState } from 'react'
import { IconAlertTriangle, IconEye, IconSchool, IconUsers } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PlaceholderBanner,
  StatCard,
  type DataColumn,
} from '../../admin/components/AdminUI'
import { teacherApi } from '../services/teacherApi'
import type { TeacherClassSummary, TeacherRosterStudent } from '../types/teacher'

type EnrichedStudent = TeacherRosterStudent & {
  classId: number
  courseCode: string
  courseTitle: string
  section: string
  missingAssessments: number
  alerts: string[]
}

export default function TeacherStudentsPage() {
  const [tab, setTab] = useState<'directory' | 'warnings'>('directory')
  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [classFilter, setClassFilter] = useState('')
  const [selectedStudent, setSelectedStudent] = useState<EnrichedStudent | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    teacherApi
      .getDashboard()
      .then((res) => {
        if (active) setClasses(res.classes)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load assigned students.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const rows: EnrichedStudent[] = useMemo(() => {
    const list: EnrichedStudent[] = []
    for (const cls of classes) {
      if (classFilter && String(cls.id) !== classFilter) continue
      for (const stu of cls.roster) {
        const missing = cls.assessments.filter((a) => stu.grades[a.id]?.value == null).length
        const alerts: string[] = []
        if (stu.attendance_pct < 75) alerts.push('Low Attendance (<75%)')
        if (stu.current_grade_value != null && stu.current_grade_value > 0 && stu.current_grade_value < 50) {
          alerts.push('Failing Average (<50%)')
        }
        if (missing > 0) alerts.push(`${missing} Missing Assessment(s)`)
        list.push({
          ...stu,
          classId: cls.id,
          courseCode: cls.course_code,
          courseTitle: cls.course_title,
          section: cls.section,
          missingAssessments: missing,
          alerts,
        })
      }
    }
    return list
  }, [classes, classFilter])

  const warningRows = useMemo(() => rows.filter((r) => r.alerts.length > 0), [rows])

  const columns: DataColumn<EnrichedStudent>[] = [
    {
      key: 'name',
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
    {
      key: 'class',
      label: 'Assigned Class',
      sortValue: (r) => r.courseCode,
      exportValue: (r) => `${r.courseCode} (Sec ${r.section})`,
      render: (r) => `${r.courseCode} · Sec ${r.section}`,
    },
    {
      key: 'program',
      label: 'Program',
      exportValue: (r) => r.program,
      render: (r) => r.program,
    },
    {
      key: 'attendance',
      label: 'Attendance',
      sortValue: (r) => r.attendance_pct,
      exportValue: (r) => `${r.attendance_pct}%`,
      render: (r) => (
        <span className={`badge ${r.attendance_pct < 75 ? 'bg-red-lt text-red' : 'bg-green-lt text-green'}`}>
          {r.attendance_pct}%
        </span>
      ),
    },
    {
      key: 'grade',
      label: 'Performance',
      sortValue: (r) => r.current_grade_value ?? -1,
      exportValue: (r) => r.current_grade,
      render: (r) => <span className="fw-semibold">{r.current_grade}</span>,
    },
    {
      key: 'alerts',
      label: 'Early Warning',
      render: (r) =>
        r.alerts.length ? (
          <span className="badge bg-yellow-lt text-yellow">{r.alerts.length} flag(s)</span>
        ) : (
          <span className="badge bg-green-lt text-green">On Track</span>
        ),
    },
    {
      key: 'actions',
      label: 'Profile',
      render: (r) => (
        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setSelectedStudent(r)}>
          <IconEye size={14} className="me-1" /> View
        </button>
      ),
    },
  ]

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Student Monitoring"
          subtitle="Students enrolled in your assigned classes, academic progress, and early-warning indicators"
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Assigned Enrollments" value={rows.length} icon={IconUsers} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Assigned Classes" value={classes.length} icon={IconSchool} color="green" />
          </div>
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Early-Warning Flags" value={warningRows.length} icon={IconAlertTriangle} color="orange" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'directory' ? ' active' : ''}`} onClick={() => setTab('directory')}>
              Assigned Student Directory
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === 'warnings' ? ' active' : ''}`} onClick={() => setTab('warnings')}>
              Early-Warning Indicators ({warningRows.length})
            </button>
          </li>
        </ul>

        {loading ? (
          <LoadingState />
        ) : (
          <DataTable
            rows={tab === 'directory' ? rows : warningRows}
            columns={columns}
            rowKey={(r) => `${r.classId}-${r.id}`}
            exportFileName="teacher-assigned-students.csv"
            filterSlot={
              <div className="row g-2">
                <div className="col-md-4">
                  <select className="form-select form-select-sm" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                    <option value="">All Assigned Classes</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.course_code} · {c.course_title} (Sec {c.section})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            }
          />
        )}

        <Modal
          open={Boolean(selectedStudent)}
          title={selectedStudent ? `${selectedStudent.first_name} ${selectedStudent.last_name} (${selectedStudent.student_number})` : ''}
          onClose={() => setSelectedStudent(null)}
          size="lg"
        >
          {selectedStudent && (
            <div className="d-flex flex-column gap-3">
              <div className="datagrid">
                <div className="datagrid-item"><div className="datagrid-title">Program</div><div className="datagrid-content">{selectedStudent.program}</div></div>
                <div className="datagrid-item"><div className="datagrid-title">Course</div><div className="datagrid-content">{selectedStudent.courseCode} · Sec {selectedStudent.section}</div></div>
                <div className="datagrid-item"><div className="datagrid-title">Attendance</div><div className="datagrid-content">{selectedStudent.attendance_pct}%</div></div>
                <div className="datagrid-item"><div className="datagrid-title">Overall Grade</div><div className="datagrid-content">{selectedStudent.current_grade}</div></div>
              </div>

              {selectedStudent.alerts.length > 0 && (
                <div className="alert alert-warning mb-0">
                  <strong>Early-Warning Indicators:</strong> {selectedStudent.alerts.join(' · ')}
                </div>
              )}

              <div>
                <h4 className="mb-2">Assessment Breakdown</h4>
                <table className="table table-sm table-vcenter">
                  <thead><tr><th>Assessment</th><th>Score</th><th>Max Score</th></tr></thead>
                  <tbody>
                    {classes
                      .find((c) => c.id === selectedStudent.classId)
                      ?.assessments.map((a) => {
                        const g = selectedStudent.grades[a.id]
                        return (
                          <tr key={a.id}>
                            <td>{a.title}</td>
                            <td>{g?.value ?? 'Missing'}</td>
                            <td>{a.max_score}</td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>

              <PlaceholderBanner
                title="Academic Intervention Notes"
                message="Saving private teacher intervention notes is not yet supported by a backend endpoint. Please coordinate formal student follow-ups through the Academic Office."
              />
            </div>
          )}
        </Modal>
      </div>
    </div>
  )
}
