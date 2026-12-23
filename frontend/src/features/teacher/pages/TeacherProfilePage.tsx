import { useEffect, useState } from 'react'
import { IconKey, IconUser } from '@tabler/icons-react'
import { ErrorAlert, LoadingState, PageHeader, StatusBadge, SuccessAlert } from '../../admin/components/AdminUI'
import { teacherApi } from '../services/teacherApi'
import type { TeacherClassSummary, TeacherProfile } from '../types/teacher'

export default function TeacherProfilePage() {
  const [profile, setProfile] = useState<TeacherProfile | null>(null)
  const [classes, setClasses] = useState<TeacherClassSummary[]>([])
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    teacherApi
      .getDashboard()
      .then((res) => {
        if (!active) return
        setProfile(res.teacher)
        setClasses(res.classes)
        setEmail(res.teacher.email ?? '')
        setPhone(res.teacher.phone ?? '')
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await teacherApi.updateProfile({ email: email.trim() || null, phone: phone.trim() || null })
      setSuccess('Contact details updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update contact details.')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await teacherApi.changePassword(newPassword)
      setNewPassword('')
      setConfirmPassword('')
      setSuccess('Password updated successfully.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="page-body">
        <div className="container-xl">
          <PageHeader title="My Profile" />
          <LoadingState />
        </div>
      </div>
    )
  }

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Teacher Profile"
          subtitle="Staff identification, department, assigned teaching load, and account settings"
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards">
          <div className="col-lg-6 d-flex flex-column gap-3">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title mb-0 d-flex align-items-center gap-2">
                  <IconUser size={18} /> Personal &amp; Employment Information
                </h2>
              </div>
              <div className="card-body">
                <div className="datagrid">
                  <div className="datagrid-item"><div className="datagrid-title">Full Name</div><div className="datagrid-content">{profile?.first_name} {profile?.last_name}</div></div>
                  <div className="datagrid-item"><div className="datagrid-title">Employee Number</div><div className="datagrid-content">{profile?.employee_number}</div></div>
                  <div className="datagrid-item"><div className="datagrid-title">Department</div><div className="datagrid-content">{profile?.department}</div></div>
                  <div className="datagrid-item"><div className="datagrid-title">Status</div><div className="datagrid-content"><StatusBadge status={profile?.status} /></div></div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h2 className="card-title mb-0">Assigned Courses &amp; Teaching Workload</h2></div>
              <table className="table table-sm table-vcenter card-table">
                <thead><tr><th>Course</th><th>Section</th><th>Semester</th><th>Students</th></tr></thead>
                <tbody>
                  {classes.length ? classes.map((c) => (
                    <tr key={c.id}>
                      <td className="fw-medium">{c.course_code} · {c.course_title}</td>
                      <td>{c.section}</td>
                      <td>{c.semester_name}</td>
                      <td>{c.student_count}</td>
                    </tr>
                  )) : <tr><td colSpan={4} className="text-center text-secondary py-3">No assigned courses.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div className="col-lg-6 d-flex flex-column gap-3">
            <form onSubmit={handleSaveContact} className="card">
              <div className="card-header"><h2 className="card-title mb-0">Contact Information</h2></div>
              <div className="card-body row g-3">
                <div className="col-12">
                  <label className="form-label">Email Address</label>
                  <input type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="col-12">
                  <label className="form-label">Phone Number</label>
                  <input className="form-control" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <div className="card-footer text-end">
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>Save Contact Info</button>
              </div>
            </form>

            <form onSubmit={handleChangePassword} className="card">
              <div className="card-header">
                <h2 className="card-title mb-0 d-flex align-items-center gap-2">
                  <IconKey size={18} /> Change Password
                </h2>
              </div>
              <div className="card-body row g-3">
                <div className="col-12">
                  <label className="form-label required">New Password (min 8 chars)</label>
                  <input type="password" className="form-control" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                <div className="col-12">
                  <label className="form-label required">Confirm New Password</label>
                  <input type="password" className="form-control" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </div>
              </div>
              <div className="card-footer text-end">
                <button type="submit" className="btn btn-outline-primary btn-sm" disabled={saving}>Update Password</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
