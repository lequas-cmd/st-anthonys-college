import { useEffect, useMemo, useState } from 'react'
import { IconAlertTriangle, IconBooks, IconCheck, IconClock } from '@tabler/icons-react'
import { ErrorAlert, LoadingState, PageHeader, SimpleLineChart, StatCard } from '../../admin/components/AdminUI'
import { studentApi } from '../services/studentApi'
import type { StudentGradesResponse } from '../types/student'

export default function StudentProgressPage() {
  const [data, setData] = useState<StudentGradesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    studentApi
      .getGrades()
      .then((r) => active && setData(r))
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Unable to load academic progress'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const passed = useMemo(() => data?.courses.filter((c) => c.is_pass === true).length || 0, [data])
  const failed = useMemo(() => data?.courses.filter((c) => c.is_pass === false).length || 0, [data])
  const incomplete = useMemo(() => data?.courses.filter((c) => c.is_pass === null).length || 0, [data])
  const trend = useMemo(
    () => data?.courses.map((c) => ({ label: c.course_code, value: Number(c.percent) || 0 })) || [],
    [data],
  )
  const flaggedCourses = useMemo(
    () => data?.courses.filter((c) => c.is_pass === false || (Number(c.percent) || 0) < 50) || [],
    [data],
  )

  if (loading) {
    return (
      <div className="page-body">
        <div className="container-xl">
          <PageHeader title="Academic Progress" />
          <LoadingState />
        </div>
      </div>
    )
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Academic Progress"
          subtitle="Published course performance and institutional progression summary"
        />
        <ErrorAlert message={error} />
        <div className="row row-cards dashboard-kpis mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Passed Courses" value={passed} icon={IconCheck} color="green" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Failed Courses" value={failed} icon={IconAlertTriangle} color="red" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Incomplete" value={incomplete} icon={IconClock} color="orange" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Published Courses" value={data?.courses.length || 0} icon={IconBooks} color="blue" />
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title mb-0">Published Course Performance</h2>
          </div>
          <div className="card-body">
            <SimpleLineChart data={trend} unit="%" />
          </div>
        </div>
        <div className="card mt-3">
          <div className="card-header">
            <h2 className="card-title mb-0">Courses Requiring Improvement</h2>
          </div>
          <div className="table-responsive">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {flaggedCourses.length ? (
                  flaggedCourses.map((c) => (
                    <tr key={c.offering_id}>
                      <td>
                        <div className="fw-medium">{c.course_code}</div>
                        <div className="text-secondary small">{c.course_title}</div>
                      </td>
                      <td>{c.percent != null && Number.isFinite(Number(c.percent)) ? `${Number(c.percent).toFixed(1)}%` : 'N/A'}</td>
                      <td>{c.is_pass === false ? 'Failed' : 'Needs review'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="text-secondary text-center py-4">
                      No courses currently flagged by published results.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
