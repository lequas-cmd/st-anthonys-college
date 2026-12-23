import { useCallback, useEffect, useState } from 'react'
import { IconActivity, IconKey, IconPlus, IconSettings, IconShieldCheck, IconTrash, IconUsers } from '@tabler/icons-react'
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
import { adminApi, formatDateTime } from '../services/adminApi'

export default function SystemAdminPage() {
  const [tab, setTab] = useState<'users' | 'roles' | 'audit' | 'settings' | 'health'>('users')
  const [users, setUsers] = useState<any[]>([])
  const [roles, setRoles] = useState<any[]>([])
  const [permissions, setPermissions] = useState<any[]>([])
  const [rolePerms, setRolePerms] = useState<any[]>([])
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({})
  const [academicSettings, setAcademicSettings] = useState<Array<{ setting_key: string; setting_value: string; description?: string }>>([])
  const [sessions, setSessions] = useState<any[]>([])
  const [health, setHealth] = useState<{ status: string; database?: string; timestamp?: string } | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // User modal
  const [userModal, setUserModal] = useState(false)
  const [userForm, setUserForm] = useState({ username: '', password: '', role: 'admin', is_active: true })

  // Role modal
  const [roleModal, setRoleModal] = useState(false)
  const [roleForm, setRoleForm] = useState({ role_code: '', role_name: '', description: '' })

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [uRes, rRes, pRes, rpRes, alRes, ssRes, asRes, sessRes, hRes] = await Promise.all([
        adminApi.get<{ users: any[] }>('/users'),
        adminApi.get<{ roles: any[] }>('/roles'),
        adminApi.get<{ permissions: any[] }>('/permissions'),
        adminApi.get<{ mappings: any[] }>('/role-permission-map'),
        adminApi.get<{ auditLogs: any[] }>('/audit-logs?limit=100'),
        adminApi.get<{ settings: Array<{ setting_key: string; setting_value: string }> }>('/settings/site'),
        adminApi.get<{ settings: Array<{ setting_key: string; setting_value: string; description?: string }> }>('/settings/academic'),
        adminApi.get<{ sessions: any[] }>('/user-sessions').catch(() => ({ sessions: [] })),
        adminApi.getHealth().catch(() => ({ status: 'unreachable' })),
      ])
      setUsers(uRes.users)
      setRoles(rRes.roles)
      setPermissions(pRes.permissions)
      setRolePerms(rpRes.mappings)
      setAuditLogs(alRes.auditLogs)
      const siteMap: Record<string, string> = {}
      for (const s of ssRes.settings) siteMap[s.setting_key] = s.setting_value
      setSiteSettings(siteMap)
      setAcademicSettings(asRes.settings)
      setSessions(sessRes.sessions ?? [])
      setHealth(hRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load system administration data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await adminApi.post('/users', userForm)
      setUserModal(false)
      setUserForm({ username: '', password: '', role: 'admin', is_active: true })
      setSuccess('User account created.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user.')
    }
  }

  const handleToggleUserActive = async (u: any) => {
    try {
      await adminApi.patch(`/users/${u.id}`, { is_active: !u.is_active })
      setSuccess(`User ${u.username} ${u.is_active ? 'deactivated' : 'activated'}.`)
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.')
    }
  }

  const handleDeleteUser = async (id: number) => {
    try {
      await adminApi.delete(`/users/${id}`)
      setSuccess('User account deleted.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.')
    }
  }

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await adminApi.post('/roles', roleForm)
      setRoleModal(false)
      setRoleForm({ role_code: '', role_name: '', description: '' })
      setSuccess('Role created.')
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create role.')
    }
  }

  const handleTogglePermission = async (roleId: number, permissionId: number, assigned: boolean) => {
    try {
      if (assigned) await adminApi.delete('/role-permission-map', { role_id: roleId, permission_id: permissionId })
      else await adminApi.post('/role-permission-map', { role_id: roleId, permission_id: permissionId })
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role permission.')
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const acadPayload: Record<string, string> = {}
      for (const s of academicSettings) acadPayload[s.setting_key] = s.setting_value
      await Promise.all([
        adminApi.put('/settings/site', siteSettings),
        adminApi.put('/settings/academic', acadPayload),
      ])
      setSuccess('Institutional and academic settings saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.')
    }
  }

  const userCols: DataColumn<any>[] = [
    { key: 'username', label: 'Username', sortValue: (r) => r.username, exportValue: (r) => r.username, render: (r) => <span className="fw-semibold">{r.username}</span> },
    { key: 'role', label: 'Primary Role', sortValue: (r) => r.role, exportValue: (r) => r.role, render: (r) => <span className="badge bg-blue-lt text-blue text-uppercase">{r.role}</span> },
    { key: 'active', label: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'active' : 'inactive'} /> },
    { key: 'last_login', label: 'Last Login', render: (r) => formatDateTime(r.last_login_at) },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="btn-list flex-nowrap">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => handleToggleUserActive(r)}>
            {r.is_active ? 'Disable' : 'Enable'}
          </button>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteUser(r.id)}>
            <IconTrash size={14} />
          </button>
        </div>
      ),
    },
  ]

  const auditCols: DataColumn<any>[] = [
    { key: 'action', label: 'Action', sortValue: (r) => r.action, exportValue: (r) => r.action, render: (r) => <span className="fw-medium">{r.action}</span> },
    { key: 'entity', label: 'Entity', exportValue: (r) => `${r.entity_type ?? ''} #${r.entity_id ?? ''}`, render: (r) => (r.entity_type ? `${r.entity_type} #${r.entity_id ?? '—'}` : '—') },
    { key: 'actor', label: 'Actor', sortValue: (r) => r.actor_username ?? '', exportValue: (r) => r.actor_username ?? 'System', render: (r) => r.actor_username ?? 'System' },
    { key: 'ip', label: 'IP Address', render: (r) => r.ip_address ?? '—' },
    { key: 'date', label: 'Timestamp', sortValue: (r) => r.created_at, exportValue: (r) => formatDateTime(r.created_at), render: (r) => formatDateTime(r.created_at) },
  ]

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="System Administration"
          subtitle="User accounts, role-based access control, audit trail, institutional settings, and system health"
          actions={
            tab === 'roles' ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setRoleModal(true)}>
                <IconPlus size={16} className="me-1" /> New Role
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setUserModal(true)}>
                <IconPlus size={16} className="me-1" /> Create User
              </button>
            )
          }
        />

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <SuccessAlert message={success} onDismiss={() => setSuccess('')} />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-3">
            <StatCard label="User Accounts" value={users.length} icon={IconUsers} color="blue" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Defined Roles" value={roles.length} icon={IconShieldCheck} color="purple" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="Audit Log Entries" value={auditLogs.length} icon={IconKey} color="azure" />
          </div>
          <div className="col-sm-6 col-lg-3">
            <StatCard label="API & Database Health" value={health?.status ?? 'Unknown'} icon={IconActivity} color={health?.status === 'ok' ? 'green' : 'orange'} />
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          {([
            ['users', 'User Accounts'],
            ['roles', 'Roles & Permissions'],
            ['audit', 'Audit Logs'],
            ['settings', 'Institutional Settings'],
            ['health', 'System Health & Sessions'],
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
        ) : tab === 'users' ? (
          <DataTable rows={users} columns={userCols} rowKey={(r) => r.id} exportFileName="system-users.csv" />
        ) : tab === 'roles' ? (
          <div className="card">
            <div className="card-header"><h2 className="card-title mb-0">Role-Permission Matrix</h2></div>
            <div className="table-responsive">
              <table className="table table-sm table-vcenter card-table">
                <thead>
                  <tr>
                    <th>Permission</th>
                    {roles.map((r) => (
                      <th key={r.role_id} className="text-center">{r.role_name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((p) => (
                    <tr key={p.permission_id}>
                      <td>
                        <div className="fw-medium">{p.permission_code}</div>
                        <div className="text-secondary small">{p.resource} · {p.action}</div>
                      </td>
                      {roles.map((r) => {
                        const assigned = rolePerms.some((m) => m.role_id === r.role_id && m.permission_id === p.permission_id)
                        return (
                          <td key={r.role_id} className="text-center">
                            <input
                              type="checkbox"
                              className="form-check-input"
                              checked={assigned}
                              onChange={() => handleTogglePermission(r.role_id, p.permission_id, assigned)}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : tab === 'audit' ? (
          <DataTable rows={auditLogs} columns={auditCols} rowKey={(r) => r.audit_id} exportFileName="audit-logs.csv" />
        ) : tab === 'settings' ? (
          <form onSubmit={handleSaveSettings} className="row row-cards">
            <div className="col-lg-6">
              <div className="card h-100">
                <div className="card-header"><h2 className="card-title mb-0 d-flex align-items-center gap-2"><IconSettings size={18} /> Institutional Site Settings</h2></div>
                <div className="card-body d-flex flex-column gap-3">
                  {Object.entries(siteSettings).map(([key, value]) => (
                    <div key={key}>
                      <label className="form-label text-capitalize">{key.replace(/_/g, ' ')}</label>
                      <input
                        className="form-control"
                        value={value}
                        onChange={(e) => setSiteSettings({ ...siteSettings, [key]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="card h-100">
                <div className="card-header"><h2 className="card-title mb-0">Academic Policy Settings</h2></div>
                <div className="card-body d-flex flex-column gap-3">
                  {academicSettings.map((s, idx) => (
                    <div key={s.setting_key}>
                      <label className="form-label text-capitalize">{s.setting_key.replace(/_/g, ' ')}</label>
                      <input
                        className="form-control"
                        value={s.setting_value}
                        onChange={(e) => {
                          const next = [...academicSettings]
                          next[idx] = { ...s, setting_value: e.target.value }
                          setAcademicSettings(next)
                        }}
                      />
                      {s.description && <div className="form-hint">{s.description}</div>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="col-12 text-end">
              <button type="submit" className="btn btn-primary">Save Settings</button>
            </div>
          </form>
        ) : (
          <div className="row row-cards">
            <div className="col-lg-4">
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Service Health</h2></div>
                <div className="card-body">
                  <div className="datagrid">
                    <div className="datagrid-item">
                      <div className="datagrid-title">API Status</div>
                      <div className="datagrid-content"><StatusBadge status={health?.status === 'ok' ? 'active' : 'absent'} /></div>
                    </div>
                    <div className="datagrid-item">
                      <div className="datagrid-title">Database</div>
                      <div className="datagrid-content">{health?.database ?? 'Connected'}</div>
                    </div>
                    <div className="datagrid-item">
                      <div className="datagrid-title">Checked At</div>
                      <div className="datagrid-content">{formatDateTime(health?.timestamp ?? new Date().toISOString())}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="col-lg-8">
              <div className="card">
                <div className="card-header"><h2 className="card-title mb-0">Recent User Sessions</h2></div>
                <div className="table-responsive">
                  <table className="table table-sm table-vcenter card-table">
                    <thead><tr><th>User ID</th><th>IP Address</th><th>Login Time</th><th>Status</th></tr></thead>
                    <tbody>
                      {sessions.length ? sessions.slice(0, 15).map((s) => (
                        <tr key={s.session_id}>
                          <td>User #{s.user_id}</td>
                          <td>{s.ip_address ?? '—'}</td>
                          <td>{formatDateTime(s.login_at)}</td>
                          <td><StatusBadge status={s.revoked_at || s.logout_at ? 'inactive' : 'active'} /></td>
                        </tr>
                      )) : <tr><td colSpan={4} className="text-center text-secondary py-3">No recent sessions recorded.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create User Modal */}
        <Modal
          open={userModal}
          title="Create User Account"
          onClose={() => setUserModal(false)}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setUserModal(false)}>Cancel</button>
              <button type="submit" form="user-form" className="btn btn-primary">Create User</button>
            </>
          }
        >
          <form id="user-form" onSubmit={handleCreateUser} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Username</label>
              <input className="form-control" required value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label required">Password</label>
              <input type="password" className="form-control" required value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label">Role</label>
              <select className="form-select" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                <option value="admin">Admin</option>
                <option value="teacher">Teacher</option>
                <option value="student">Student</option>
              </select>
            </div>
          </form>
        </Modal>

        {/* Create Role Modal */}
        <Modal
          open={roleModal}
          title="Create Role"
          onClose={() => setRoleModal(false)}
          size="sm"
          footer={
            <>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setRoleModal(false)}>Cancel</button>
              <button type="submit" form="role-form" className="btn btn-primary">Create Role</button>
            </>
          }
        >
          <form id="role-form" onSubmit={handleCreateRole} className="row g-3">
            <div className="col-12">
              <label className="form-label required">Role Code</label>
              <input className="form-control" required placeholder="e.g. registrar" value={roleForm.role_code} onChange={(e) => setRoleForm({ ...roleForm, role_code: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label required">Role Name</label>
              <input className="form-control" required placeholder="e.g. Registrar" value={roleForm.role_name} onChange={(e) => setRoleForm({ ...roleForm, role_name: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label">Description</label>
              <input className="form-control" value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} />
            </div>
          </form>
        </Modal>
      </div>
    </div>
  )
}
