import { useEffect, useMemo, useState } from 'react'
import { IconDownload } from '@tabler/icons-react'
import { DataTable, ErrorAlert, LoadingState, PageHeader, SimpleBarChart, StatCard, StatusBadge } from '../../admin/components/AdminUI'
import { studentApi } from '../services/studentApi'
import type { StudentAttendanceResponse } from '../types/student'

export default function StudentAttendancePage() {
  const [data, setData] = useState<StudentAttendanceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    studentApi.getAttendance()
      .then((response) => active && setData(response))
      .catch((err) => active && setError(err instanceof Error ? err.message : 'Unable to load attendance'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const sessions = useMemo(() => data?.sessions.filter((record) =>
    `${record.course_code} ${record.course_title} ${record.topic ?? ''} ${record.status}`
      .toLowerCase().includes(search.toLowerCase())
  ) ?? [], [data, search])

  if (loading) return <div className="page-body"><div className="container-xl"><PageHeader title="Attendance" /><LoadingState /></div></div>

  const download = () => {
    const rows = [['Date','Course','Topic','Status'], ...sessions.map((record) => [record.session_date, record.course_code, record.topic ?? '', record.status])]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    link.download = 'attendance-report.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader title="Attendance" subtitle="Your own attendance records and institutional threshold status" actions={<button className="btn btn-outline-primary btn-sm" onClick={download}><IconDownload size={16} className="me-1" />Download report</button>} />
        <ErrorAlert message={error} />
        {data?.overall.below_threshold && <div className="alert alert-danger"><div className="fw-semibold">Attendance warning</div><div className="small">Your attendance is below the current institutional threshold of {data.threshold}%.</div></div>}
        <div className="row row-cards dashboard-kpis mb-3">
          <div className="col-sm-6 col-lg-3"><StatCard label="Overall Attendance" value={data?.overall.percentage != null ? `${data.overall.percentage.toFixed(1)}%` : 'No records'} icon={IconDownload} color={data?.overall.below_threshold ? 'red' : 'green'} hint={`Threshold ${data?.threshold ?? 75}%`} /></div>
          <div className="col-sm-6 col-lg-3"><StatCard label="Present" value={data?.overall.present ?? 0} icon={IconDownload} color="green" /></div>
          <div className="col-sm-6 col-lg-3"><StatCard label="Absent" value={data?.overall.absent ?? 0} icon={IconDownload} color="red" /></div>
          <div className="col-sm-6 col-lg-3"><StatCard label="Late / Excused" value={`${data?.overall.late ?? 0} / ${data?.overall.excused ?? 0}`} icon={IconDownload} color="orange" /></div>
        </div>
        <div className="row row-cards">
          <div className="col-lg-5">
            <div className="card h-100"><div className="card-header"><h2 className="card-title mb-0">Attendance by Course</h2></div><div className="card-body"><SimpleBarChart data={data?.by_class.map((course) => ({ label: `${course.course_code} · Sec ${course.section}`, value: course.percentage ?? 0 })) ?? []} unit="%" /></div></div>
          </div>
          <div className="col-lg-7">
            <DataTable rows={sessions} rowKey={(record) => `${record.course_code}-${record.session_date}-${record.topic ?? ''}-${record.status}`} searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search date, course or status..." exportFileName="attendance.csv" columns={[
              { key: 'date', label: 'Date', exportValue: (record) => record.session_date, render: (record) => record.session_date },
              { key: 'course', label: 'Course', exportValue: (record) => record.course_code, render: (record) => `${record.course_code} · ${record.course_title}` },
              { key: 'topic', label: 'Session', exportValue: (record) => record.topic ?? '', render: (record) => record.topic ?? '—' },
              { key: 'status', label: 'Status', exportValue: (record) => record.status, render: (record) => <StatusBadge status={record.status} /> },
            ]} />
          </div>
        </div>
      </div>
    </div>
  )
}
