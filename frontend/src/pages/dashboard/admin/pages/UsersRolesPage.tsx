import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudField, CrudSection } from "../components/AdminCrudModal";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";

export default function UsersRolesPage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [tab, setTab] = useState<"users" | "roles" | "permissions" | "map" | "userroles" | "sessions">("users");
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [mappings, setMappings] = useState<any[]>([]);
  const [userRoles, setUserRoles] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ endpoint: string; id: any; label: string } | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, r, p, m, ur, s] = await Promise.all([
        apiRequest<{ users: any[] }>("/dashboard/admin/users"),
        apiRequest<{ roles: any[] }>("/dashboard/admin/roles"),
        apiRequest<{ permissions: any[] }>("/dashboard/admin/permissions"),
        apiRequest<{ mappings: any[] }>("/dashboard/admin/role-permission-map"),
        apiRequest<{ userRoles: any[] }>("/dashboard/admin/user-roles"),
        apiRequest<{ sessions: any[] }>("/dashboard/admin/user-sessions"),
      ]);
      setUsers(u.users || []);
      setRoles(r.roles || []);
      setPermissions(p.permissions || []);
      setMappings(m.mappings || []);
      setUserRoles(ur.userRoles || []);
      setSessions(s.sessions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load access control entities.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // 1. Users CRUD
  const openAddUser = () => {
    setModalTitle("Create User Account");
    setModalSubmit("Create User");
    setModalSections([
      {
        title: "Account Credentials",
        fields: [
          { name: "username", label: "Username / Login ID", placeholder: "e.g. j.doe", required: true },
          { name: "password", label: "Password", type: "password", defaultValue: "User@2026", required: true },
          {
            name: "role",
            label: "Primary System Role",
            type: "select",
            options: [
              { value: "admin", label: "Administrator (Full Access)" },
              { value: "teacher", label: "Teacher / Faculty" },
              { value: "student", label: "Student" },
              { value: "registrar", label: "Registrar" },
              { value: "department_head", label: "Department Head" },
              { value: "academic_coordinator", label: "Academic Coordinator" },
            ],
            defaultValue: "student",
            required: true,
          },
          { name: "is_active", label: "Account Enabled", type: "checkbox", defaultValue: true },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/users", {
        method: "POST",
        body: JSON.stringify({
          username: v.username,
          password: v.password,
          role: v.role,
          is_active: v.is_active === "1",
        }),
      });
      await load();
    });
    setModalOpen(true);
  };

  const openEditUser = (u: any) => {
    setModalTitle(`Edit User: ${u.username}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "User Account Details",
        fields: [
          { name: "username", label: "Username", defaultValue: u.username, required: true },
          {
            name: "role",
            label: "Primary Role",
            type: "select",
            options: [
              { value: "admin", label: "Administrator" },
              { value: "teacher", label: "Teacher" },
              { value: "student", label: "Student" },
              { value: "registrar", label: "Registrar" },
              { value: "department_head", label: "Department Head" },
              { value: "academic_coordinator", label: "Academic Coordinator" },
            ],
            defaultValue: u.role,
            required: true,
          },
          { name: "is_active", label: "Account Active", type: "checkbox", defaultValue: Boolean(u.is_active) },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          role: v.role,
          is_active: v.is_active === "1",
        }),
      });
      await load();
    });
    setModalOpen(true);
  };

  // 2. Roles CRUD
  const openAddRole = () => {
    setModalTitle("Create Access Role");
    setModalSubmit("Create Role");
    setModalSections([
      {
        title: "Role Specification",
        fields: [
          { name: "role_code", label: "Role Code", placeholder: "e.g. dean, lab_assistant", required: true },
          { name: "role_name", label: "Role Display Name", placeholder: "e.g. Academic Dean", required: true },
          { name: "description", label: "Role Responsibilities / Description", type: "textarea", colSpan: 2 },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/roles", {
        method: "POST",
        body: JSON.stringify({
          role_code: v.role_code,
          role_name: v.role_name,
          description: v.description || null,
        }),
      });
      await load();
    });
    setModalOpen(true);
  };

  // 3. Role-Permission Mapping
  const openAddMapping = () => {
    const roleOptions = roles.map((r) => ({ value: r.role_id, label: `${r.role_name} (${r.role_code})` }));
    const permOptions = permissions.map((p) => ({
      value: p.permission_id,
      label: `${p.resource}:${p.action} – ${p.description || p.permission_code}`,
    }));

    setModalTitle("Grant Permission to Role");
    setModalSubmit("Assign Permission");
    setModalSections([
      {
        title: "Permission Grant",
        fields: [
          { name: "role_id", label: "Select Role", type: "select", options: roleOptions, required: true, colSpan: 2 },
          { name: "permission_id", label: "Select Permission Rule", type: "select", options: permOptions, required: true, colSpan: 2 },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/role-permission-map", {
        method: "POST",
        body: JSON.stringify({
          role_id: Number(v.role_id),
          permission_id: Number(v.permission_id),
        }),
      });
      await load();
    });
    setModalOpen(true);
  };

  // 4. User-Role Assignment
  const openAssignUserRole = () => {
    const userOptions = users.map((u) => ({ value: u.id, label: `${u.username} (${u.role})` }));
    const roleOptions = roles.map((r) => ({ value: r.role_id, label: `${r.role_name} (${r.role_code})` }));

    setModalTitle("Assign Role to User");
    setModalSubmit("Assign Role");
    setModalSections([
      {
        title: "User Role Assignment",
        fields: [
          { name: "user_id", label: "User Account", type: "select", options: userOptions, required: true, colSpan: 2 },
          { name: "role_id", label: "Assigned Role", type: "select", options: roleOptions, required: true, colSpan: 2 },
          { name: "is_default", label: "Set as Default Active Role for this User", type: "checkbox", defaultValue: true },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/user-roles", {
        method: "POST",
        body: JSON.stringify({
          user_id: Number(v.user_id),
          role_id: Number(v.role_id),
          is_default: v.is_default === "1",
        }),
      });
      await load();
    });
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    await apiRequest(`${toDelete.endpoint}/${toDelete.id}`, { method: "DELETE" });
    setConfirmOpen(false);
    setToDelete(null);
    await load();
  };

  if (loading && users.length === 0) return <LoadingState message="Loading users & roles…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="sa-st-report">
      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Users, Roles & Security Permissions</h3>
            <p>Administer login accounts, custom role definitions, granular permissions, and active sessions.</p>
          </div>
          <div className="sa-inline-actions">
            {tab === "users" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddUser}>＋ Add User Account</button>
            )}
            {tab === "roles" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddRole}>＋ Add Role</button>
            )}
            {tab === "map" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddMapping}>＋ Grant Permission</button>
            )}
            {tab === "userroles" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAssignUserRole}>＋ Assign Role to User</button>
            )}
          </div>
        </div>

        <div className="sa-inline-actions" style={{ marginTop: 8 }}>
          <button type="button" className={`sa-button ${tab === "users" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("users")}>
            User Accounts ({users.length})
          </button>
          <button type="button" className={`sa-button ${tab === "roles" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("roles")}>
            Roles ({roles.length})
          </button>
          <button type="button" className={`sa-button ${tab === "permissions" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("permissions")}>
            System Permissions ({permissions.length})
          </button>
          <button type="button" className={`sa-button ${tab === "map" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("map")}>
            Role-Permission Mapping ({mappings.length})
          </button>
          <button type="button" className={`sa-button ${tab === "userroles" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("userroles")}>
            User-Role Assignments ({userRoles.length})
          </button>
          <button type="button" className={`sa-button ${tab === "sessions" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("sessions")}>
            Active Sessions ({sessions.length})
          </button>
        </div>
      </div>

      {tab === "users" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={users}
            columns={[
              { key: "id", label: "User ID", sortable: true },
              { key: "username", label: "Username / Login ID", sortable: true, render: (r) => <strong>{r.username}</strong> },
              { key: "role", label: "System Role", render: (r) => <span className="sa-badge info">{r.role}</span> },
              { key: "role_names", label: "Granted Roles", render: (r) => r.role_names || "—" },
              {
                key: "is_active",
                label: "Account Status",
                render: (r) => <StatusBadge label={r.is_active ? "Active" : "Disabled"} tone={r.is_active ? "success" : "critical"} />,
              },
              { key: "last_login_at", label: "Last Login", render: (r) => r.last_login_at ? new Date(r.last_login_at).toLocaleString() : "Never" },
              {
                key: "actions",
                label: "Actions",
                render: (r) => (
                  <span className="sa-inline-actions">
                    <button type="button" className="sa-button sa-button-outline" onClick={() => openEditUser(r)}>Edit</button>
                    <button
                      type="button"
                      className="sa-button sa-button-outline"
                      style={{ color: "var(--ds-bad)" }}
                      onClick={() => {
                        setToDelete({ endpoint: "/dashboard/admin/users", id: r.id, label: r.username });
                        setConfirmOpen(true);
                      }}
                    >
                      Delete
                    </button>
                  </span>
                ),
              },
            ]}
            emptyLabel="No user accounts found."
            getRowId={(r) => r.id}
          />
        </div>
      )}

      {tab === "roles" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={roles}
            columns={[
              { key: "role_code", label: "Code", sortable: true, render: (r) => <strong>{r.role_code}</strong> },
              { key: "role_name", label: "Role Display Name", sortable: true },
              { key: "description", label: "Description", render: (r) => r.description || "—" },
              {
                key: "is_system_role",
                label: "Classification",
                render: (r) => <span className="sa-badge info">{r.is_system_role ? "Built-in System" : "Custom"}</span>,
              },
              {
                key: "is_active",
                label: "Status",
                render: (r) => <StatusBadge label={r.is_active ? "Active" : "Disabled"} tone={r.is_active ? "success" : "neutral"} />,
              },
            ]}
            emptyLabel="No roles configured."
            getRowId={(r) => r.role_id}
          />
        </div>
      )}

      {tab === "permissions" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={permissions}
            columns={[
              { key: "permission_code", label: "Permission Code", sortable: true, render: (r) => <strong>{r.permission_code}</strong> },
              { key: "resource", label: "Resource Area", sortable: true },
              { key: "action", label: "Permitted Action", render: (r) => <span className="sa-badge info">{r.action}</span> },
              { key: "description", label: "Scope Description", render: (r) => r.description || "—" },
            ]}
            emptyLabel="No permissions defined."
            getRowId={(r) => r.permission_id}
          />
        </div>
      )}

      {tab === "map" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={mappings}
            columns={[
              { key: "role_name", label: "Role", sortable: true, render: (r) => <strong>{r.role_name}</strong> },
              { key: "resource", label: "Resource" },
              { key: "action", label: "Action", render: (r) => <span className="sa-badge info">{r.action}</span> },
              { key: "permission_code", label: "Code", render: (r) => r.permission_code },
              {
                key: "actions",
                label: "Revoke",
                render: (r) => (
                  <button
                    type="button"
                    className="sa-button sa-button-outline"
                    style={{ color: "var(--ds-bad)", fontSize: "0.75rem", padding: "4px 8px" }}
                    onClick={async () => {
                      await apiRequest("/dashboard/admin/role-permission-map", {
                        method: "DELETE",
                        body: JSON.stringify({ role_id: r.role_id, permission_id: r.permission_id }),
                      });
                      await load();
                    }}
                  >
                    Revoke Grant
                  </button>
                ),
              },
            ]}
            emptyLabel="No role-permission mappings established."
            getRowId={(r) => `${r.role_id}-${r.permission_id}`}
          />
        </div>
      )}

      {tab === "userroles" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={userRoles}
            columns={[
              { key: "username", label: "User Account", sortable: true, render: (r) => <strong>{r.username}</strong> },
              { key: "role_name", label: "Assigned Role", render: (r) => r.role_name },
              { key: "role_code", label: "Role Code", render: (r) => <span className="sa-badge info">{r.role_code}</span> },
              { key: "is_default", label: "Default Role", render: (r) => r.is_default ? "Yes" : "No" },
              { key: "assigned_at", label: "Assigned Date", render: (r) => new Date(r.assigned_at).toLocaleDateString() },
            ]}
            emptyLabel="No user-role assignments."
            getRowId={(r) => r.user_role_id}
          />
        </div>
      )}

      {tab === "sessions" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={sessions}
            columns={[
              { key: "session_id", label: "Session ID" },
              { key: "user_id", label: "User ID" },
              { key: "ip_address", label: "IP Address", render: (r) => r.ip_address || "Local" },
              { key: "login_at", label: "Login Timestamp", render: (r) => new Date(r.login_at).toLocaleString() },
              { key: "logout_at", label: "Logout", render: (r) => r.logout_at ? new Date(r.logout_at).toLocaleString() : "Active" },
            ]}
            emptyLabel="No recorded user sessions."
            getRowId={(r) => r.session_id}
          />
        </div>
      )}

      {/* CRUD Modal */}
      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={modalTitle}
          submitLabel={modalSubmit}
          sections={modalSections}
          size="wide"
          onClose={() => setModalOpen(false)}
          onSubmit={modalHandler}
        />
      )}

      {/* Confirm Dialog */}
      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title="Confirm Deletion"
          message={`Are you sure you want to delete "${toDelete.label}"?`}
          confirmLabel="Delete User Account"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
