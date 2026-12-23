import { useCallback, useEffect, useState } from 'react'
import { IconBooks, IconBuildingCommunity, IconEdit, IconHierarchy, IconPlus, IconSchool, IconTrash, IconUsersGroup } from '@tabler/icons-react'
import {
  DataTable,
  ErrorAlert,
  LoadingState,
  Modal,
  PageHeader,
  PlaceholderBanner,
  StatCard,
  StatusBadge,
  SuccessAlert,
  type DataColumn,
} from '../components/AdminUI'
import { PLACEHOLDER_PREREQUISITES } from '../data/placeholders'
import { adminApi } from '../services/adminApi'
import type { AcademicYear, ClassGroup, CourseItem, LookupDepartment, LookupProgram } from '../types/admin'

export default function AcademicStructurePage() {
  const [tab, setTab] = useState<'departments' | 'programs' | 'courses' | 'cohorts' | 'prerequisites'>('departments')
  const [departments, setDepartments] = useState<LookupDepartment[]>([])
  const [programs, setPrograms] = useState<LookupProgram[]>([])
  const [courses, setCourses] = useState<CourseItem[]>([])
  const [classGroups, setClassGroups] = useState<ClassGroup[]>([])
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Generic modal state per entity
  const [modalType, setModalType] = useState<'department' | 'program' | 'course' | 'cohort' | null>(null)
  const [editId, setEditId] = useState<number | null>(null)
  const [formState, setFormState] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dRes, pRes, cRes, cgRes, ayRes] = await Promise.all([
        adminApi.get<{ departments: LookupDepartment[] }>('/departments'),
        adminApi.get<{ programs: LookupProgram[] }>('/programs'),
        adminApi.get<{ courses: CourseItem[] }>('/courses'),
        adminApi.get<{ classGroups: ClassGroup[] }>('/class-groups'),
        adminApi.get<{ academicYears: AcademicYear[] }>('/academic-years'),
      ])
      setDepartments(dRes.departments)
      setPrograms(pRes.programs)
      setCourses(cRes.courses)
      setClassGroups(cgRes.classGroups)
      setAcademicYears(ayRes.academicYears)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load academic structure.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openModal = (type: 'department' | 'program' | 'course' | 'cohort', initial: Record<string, string> = {}, id: number | null = null) => {
    setModalType(type)
    setEditId(id)
    setFormState(initial)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!modalType) return
    setSaving(true)
    setError('')
    try {
      if (modalType === 'department') {
        const payload = { name: formState.name, code: formState.code }
        if (editId) await adminApi.put(`/departments/${editId}`, payload)
        else await adminApi.post('/departments', payload)
        setSuccess('Department saved.')
      } else if (modalType === 'program') {
        const dept = departments.find((d) => String(d.department_id) === formState.department_id)
        const payload = {
          code: formState.code,
          name: formState.name,
          department_id: formState.department_id ? Number(formState.department_id) : null,
          department: dept?.name ?? null,
          qualification_level: formState.qualification_level || 'Bachelor',
          duration_years: Number(formState.duration_years || 3),
          is_active: formState.is_active === '0' ? 0 : 1,
        }
        if (editId) await adminApi.put(`/programs/${editId}`, payload)
        else await adminApi.post('/programs', payload)
        setSuccess('Program saved.')
      } else if (modalType === 'course') {
        const payload = {
          code: formState.code,
          title: formState.title,
          credit_hours: Number(formState.credit_hours || 3),
          program_id: formState.program_id ? Number(formState.program_id) : null,
          level_number: Number(formState.level_number || 1),
          description: formState.description || null,
          is_active: formState.is_active === '0' ? 0 : 1,
        }
        if (editId) await adminApi.put(`/courses/${editId}`, payload)
        else await adminApi.post('/courses', payload)
        setSuccess('Course saved.')
      } else if (modalType === 'cohort') {
        const payload = {
          program_id: Number(formState.program_id),
          academic_year_id: Number(formState.academic_year_id),
          level_number: Number(formState.level_number || 1),
          section_code: formState.section_code || 'A',
          group_name: formState.group_name,
          capacity: formState.capacity ? Number(formState.capacity) : null,
          status: formState.status || 'active',
        }
        if (editId) await adminApi.put(`/class-groups/${editId}`, payload)
        else await adminApi.post('/class-groups', payload)
        setSuccess('Class cohort saved.')
      }
      setModalType(null)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save record.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (endpoint: string, label: string) => {
    try {
      await adminApi.delete(endpoint)
      setSuccess(`${label} deleted.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to delete ${label.toLowerCase()}.`)
    }
  }

  const deptCols: DataColumn<LookupDepartment>[] = [
    { key: 'code', label: 'Code', sortValue: (r) => r.code, exportValue: (r) => r.code, render: (r) => <span className="badge bg-blue-lt text-blue">{r.code}</span> },
    { key: 'name', label: 'Department Name', sortValue: (r) => r.name, exportValue: (r) => r.name, render: (r) => <span className="fw-semibold">{r.name}</span> },
    {
      key: 'programs',
      label: 'Programs',
      render: (r) => programs.filter((p) => p.department_id === r.department_id).length,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => openModal('department', { name: r.name, code: r.code }, r.department_id)}>
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(`/departments/${r.department_id}`, 'Department')}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const progCols: DataColumn<LookupProgram>[] = [
    { key: 'code', label: 'Code', sortValue: (r) => r.code, exportValue: (r) => r.code, render: (r) => <span className="badge bg-azure-lt text-azure">{r.code}</span> },
    { key: 'name', label: 'Program Name', sortValue: (r) => r.name, exportValue: (r) => r.name, render: (r) => <span className="fw-semibold">{r.name}</span> },
    { key: 'dept', label: 'Department', exportValue: (r) => r.department_name ?? r.department ?? '', render: (r) => r.department_name ?? r.department ?? '—' },
    { key: 'level', label: 'Level & Duration', render: (r) => `${r.qualification_level ?? '—'} (${r.duration_years ?? '—'} yrs)` },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() =>
              openModal(
                'program',
                {
                  code: r.code,
                  name: r.name,
                  department_id: r.department_id ? String(r.department_id) : '',
                  qualification_level: r.qualification_level ?? 'Bachelor',
                  duration_years: String(r.duration_years ?? 3),
                  is_active: String(r.is_active),
                },
                r.id,
              )
            }
          >
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(`/programs/${r.id}`, 'Program')}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const courseCols: DataColumn<CourseItem>[] = [
    { key: 'code', label: 'Course Code', sortValue: (r) => r.code, exportValue: (r) => r.code, render: (r) => <span className="badge bg-purple-lt text-purple">{r.code}</span> },
    { key: 'title', label: 'Course Title', sortValue: (r) => r.title, exportValue: (r) => r.title, render: (r) => <span className="fw-semibold">{r.title}</span> },
    {
      key: 'program',
      label: 'Program',
      render: (r) => programs.find((p) => p.id === r.program_id)?.name ?? 'General',
    },
    { key: 'credits', label: 'Credits / Level', render: (r) => `${r.credit_hours} cr · Year ${r.level_number ?? 1}` },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() =>
              openModal(
                'course',
                {
                  code: r.code,
                  title: r.title,
                  credit_hours: String(r.credit_hours),
                  program_id: r.program_id ? String(r.program_id) : '',
                  level_number: String(r.level_number ?? 1),
                  description: r.description ?? '',
                  is_active: String(r.is_active),
                },
                r.id,
              )
            }
          >
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(`/courses/${r.id}`, 'Course')}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const cohortCols: DataColumn<ClassGroup>[] = [
    { key: 'name', label: 'Cohort / Group Name', sortValue: (r) => r.group_name, exportValue: (r) => r.group_name, render: (r) => <span className="fw-semibold">{r.group_name}</span> },
    { key: 'program', label: 'Program', render: (r) => programs.find((p) => p.id === r.program_id)?.name ?? `Program #${r.program_id}` },
    { key: 'year', label: 'Academic Year', render: (r) => academicYears.find((y) => y.id === r.academic_year_id)?.name ?? `Year #${r.academic_year_id}` },
    { key: 'level', label: 'Level / Section', render: (r) => `Year ${r.level_number} · Sec ${r.section_code}` },
    { key: 'capacity', label: 'Capacity', render: (r) => r.capacity ?? '—' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() =>
              openModal(
                'cohort',
                {
                  program_id: String(r.program_id),
                  academic_year_id: String(r.academic_year_id),
                  level_number: String(r.level_number),
                  section_code: r.section_code,
                  group_name: r.group_name,
                  capacity: r.capacity ? String(r.capacity) : '',
                  status: r.status ?? 'active',
                },
                r.class_group_id,
              )
            }
          >
            <IconEdit size={14} />
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(`/class-groups/${r.class_group_id}`, 'Class cohort')}>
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
          title="Academic Structure"
          subtitle="Manage institutional departments, degree/diploma programs, courses, class cohorts, and curriculum prerequisites"
          actions={
            tab !== 'prerequisites' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  openModal(
                    tab === 'departments'
                      ? 'department'
                      : tab === 'programs'
                        ? 'program'
                        : tab === 'courses'
                          ? 'course'
                          : 'cohort',
                  )
                }
              >
                <IconPlus size={16} className="me-1" />
                {tab === 'departments'
                  ? 'Add Department'
                  : tab === 'programs'
                    ? 'Add Program'
                    : tab === 'courses'
                      ? 'Add Course'
                      : 'Add Class Cohort'}
              </button>
            )
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Departments" value={departments.length} icon={IconBuildingCommunity} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Programs" value={programs.length} icon={IconSchool} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Courses / Modules" value={courses.length} icon={IconBooks} color="purple" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Class Cohorts" value={classGroups.length} icon={IconUsersGroup} color="green" />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          {([
            ['departments', 'Departments'],
            ['programs', 'Programs'],
            ['courses', 'Courses & Modules'],
            ['cohorts', 'Classes & Cohorts'],
            ['prerequisites', 'Curriculum Prerequisites'],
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
        ) : tab === 'departments' ? (
          <DataTable rows={departments} columns={deptCols} rowKey={(r) => r.department_id} exportFileName="departments.csv" />
        ) : tab === 'programs' ? (
          <DataTable rows={programs} columns={progCols} rowKey={(r) => r.id} exportFileName="programs.csv" />
        ) : tab === 'courses' ? (
          <DataTable rows={courses} columns={courseCols} rowKey={(r) => r.id} exportFileName="courses.csv" />
        ) : tab === 'cohorts' ? (
          <DataTable rows={classGroups} columns={cohortCols} rowKey={(r) => r.class_group_id} exportFileName="class-cohorts.csv" />
        ) : (
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h2 className="card-title mb-0 d-flex align-items-center gap-2">
                <IconHierarchy size={18} /> Curriculum &amp; Course Prerequisites
              </h2>
              <span className="badge bg-yellow-lt text-yellow">Placeholder Data</span>
            </div>
            <div className="card-body">
              <PlaceholderBanner message="Course prerequisite dependency rules do not yet have a dedicated backend table/endpoint. The sample rules below illustrate the curriculum validation matrix; editing is disabled until the backend schema is added." />
              <table className="table table-vcenter">
                <thead>
                  <tr>
                    <th>Target Course</th>
                    <th>Required Prerequisites</th>
                    <th>Minimum Passing Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {PLACEHOLDER_PREREQUISITES.map((rule) => (
                    <tr key={rule.courseCode}>
                      <td>
                        <span className="fw-semibold">{rule.courseCode}</span> · {rule.courseTitle}
                      </td>
                      <td>
                        {rule.prerequisiteCodes.map((code) => (
                          <span key={code} className="badge bg-blue-lt text-blue me-1">
                            {code}
                          </span>
                        ))}
                      </td>
                      <td>{rule.minGrade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <Modal
          open={Boolean(modalType)}
          title={`${editId ? 'Edit' : 'Add'} ${modalType ?? ''}`}
          onClose={() => setModalType(null)}
          size="md"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setModalType(null)}>
                Cancel
              </button>
              <button type="submit" form="structure-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </>
          }
        >
          <form id="structure-form" onSubmit={handleSave} className="row g-3">
            {modalType === 'department' && (
              <>
                <div className="col-md-4">
                  <label className="form-label required">Code</label>
                  <input className="form-control" required value={formState.code ?? ''} onChange={(e) => setFormState({ ...formState, code: e.target.value })} />
                </div>
                <div className="col-md-8">
                  <label className="form-label required">Department Name</label>
                  <input className="form-control" required value={formState.name ?? ''} onChange={(e) => setFormState({ ...formState, name: e.target.value })} />
                </div>
              </>
            )}
            {modalType === 'program' && (
              <>
                <div className="col-md-4">
                  <label className="form-label required">Code</label>
                  <input className="form-control" required value={formState.code ?? ''} onChange={(e) => setFormState({ ...formState, code: e.target.value })} />
                </div>
                <div className="col-md-8">
                  <label className="form-label required">Program Name</label>
                  <input className="form-control" required value={formState.name ?? ''} onChange={(e) => setFormState({ ...formState, name: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Department</label>
                  <select className="form-select" value={formState.department_id ?? ''} onChange={(e) => setFormState({ ...formState, department_id: e.target.value })}>
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.department_id} value={d.department_id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Level</label>
                  <input className="form-control" value={formState.qualification_level ?? 'Bachelor'} onChange={(e) => setFormState({ ...formState, qualification_level: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Duration (yrs)</label>
                  <input type="number" className="form-control" value={formState.duration_years ?? '3'} onChange={(e) => setFormState({ ...formState, duration_years: e.target.value })} />
                </div>
              </>
            )}
            {modalType === 'course' && (
              <>
                <div className="col-md-4">
                  <label className="form-label required">Course Code</label>
                  <input className="form-control" required value={formState.code ?? ''} onChange={(e) => setFormState({ ...formState, code: e.target.value })} />
                </div>
                <div className="col-md-8">
                  <label className="form-label required">Course Title</label>
                  <input className="form-control" required value={formState.title ?? ''} onChange={(e) => setFormState({ ...formState, title: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Program</label>
                  <select className="form-select" value={formState.program_id ?? ''} onChange={(e) => setFormState({ ...formState, program_id: e.target.value })}>
                    <option value="">General / All</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Credit Hours</label>
                  <input type="number" className="form-control" value={formState.credit_hours ?? '3'} onChange={(e) => setFormState({ ...formState, credit_hours: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Level / Year</label>
                  <input type="number" className="form-control" value={formState.level_number ?? '1'} onChange={(e) => setFormState({ ...formState, level_number: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label">Description</label>
                  <textarea className="form-control" rows={2} value={formState.description ?? ''} onChange={(e) => setFormState({ ...formState, description: e.target.value })} />
                </div>
              </>
            )}
            {modalType === 'cohort' && (
              <>
                <div className="col-md-6">
                  <label className="form-label required">Group Name</label>
                  <input className="form-control" required placeholder="e.g. CS-2025-A" value={formState.group_name ?? ''} onChange={(e) => setFormState({ ...formState, group_name: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <label className="form-label required">Program</label>
                  <select className="form-select" required value={formState.program_id ?? ''} onChange={(e) => setFormState({ ...formState, program_id: e.target.value })}>
                    <option value="">Select program...</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label required">Academic Year</label>
                  <select className="form-select" required value={formState.academic_year_id ?? ''} onChange={(e) => setFormState({ ...formState, academic_year_id: e.target.value })}>
                    <option value="">Select year...</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>{y.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label">Level</label>
                  <input type="number" className="form-control" value={formState.level_number ?? '1'} onChange={(e) => setFormState({ ...formState, level_number: e.target.value })} />
                </div>
                <div className="col-md-2">
                  <label className="form-label">Section</label>
                  <input className="form-control" value={formState.section_code ?? 'A'} onChange={(e) => setFormState({ ...formState, section_code: e.target.value })} />
                </div>
                <div className="col-md-2">
                  <label className="form-label">Capacity</label>
                  <input type="number" className="form-control" value={formState.capacity ?? ''} onChange={(e) => setFormState({ ...formState, capacity: e.target.value })} />
                </div>
              </>
            )}
          </form>
        </Modal>
      </div>
    </div>
  )
}
