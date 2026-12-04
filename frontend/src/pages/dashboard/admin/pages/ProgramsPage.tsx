import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudField, CrudSection } from "../components/AdminCrudModal";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { AdminLookups } from "../adminUtils";

type Tab = "programs" | "class_groups" | "departments";

export default function ProgramsPage({ data: _data }: { data?: any }) {
  const [tab, setTab] = useState<Tab>("programs");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [programs, setPrograms] = useState<any[]>([]);
  const [classGroups, setClassGroups] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("");

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ kind: Tab; id: number; label: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [pRes, cgRes, dRes, lRes] = await Promise.all([
        apiRequest<{ programs: any[] }>("/dashboard/admin/programs"),
        apiRequest<{ classGroups: any[] }>("/dashboard/admin/class-groups"),
        apiRequest<{ departments: any[] }>("/dashboard/admin/departments"),
        apiRequest<AdminLookups>("/dashboard/admin/lookups"),
      ]);
      setPrograms(pRes.programs || []);
      setClassGroups(cgRes.classGroups || []);
      setDepartments(dRes.departments || []);
      setLookups(lRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load programs and classes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Program handlers
  const openAddProgram = () => {
    const deptOptions = (lookups?.departments || departments).map((d) => ({
      value: d.department_id,
      label: `${d.name} (${d.code})`,
    }));

    setModalTitle("Add Academic Program");
    setModalSubmit("Create Program");
    setModalSections([
      {
        title: "Basic Program Information",
        description: "Specify program identifier and academic parameters.",
        fields: [
          { name: "code", label: "Program Code", placeholder: "e.g. ICT, ELI, AUT", required: true },
          { name: "name", label: "Program Name / Title", placeholder: "e.g. Information Technology", required: true },
          {
            name: "department_id",
            label: "Parent Department",
            type: "select",
            options: deptOptions,
            required: true,
          },
          {
            name: "qualification_level",
            label: "Qualification Level",
            type: "select",
            options: [
              { value: "Level I", label: "Level I" },
              { value: "Level II", label: "Level II" },
              { value: "Level III", label: "Level III" },
              { value: "Level IV", label: "Level IV" },
              { value: "Level I-IV", label: "Level I - IV (Comprehensive)" },
              { value: "Diploma", label: "Diploma" },
              { value: "Certificate", label: "Certificate" },
            ],
            defaultValue: "Level I-IV",
            required: true,
          },
          {
            name: "duration_years",
            label: "Duration (Years)",
            type: "number",
            min: 1,
            max: 5,
            defaultValue: 2,
            required: true,
          },
          {
            name: "is_active",
            label: "Active Program (Available for enrollment)",
            type: "checkbox",
            defaultValue: true,
          },
        ],
      },
      {
        title: "Description & Media",
        description: "Public descriptions and promotional imagery for prospective students.",
        fields: [
          { name: "image_url", label: "Banner Image URL", placeholder: "https://...", colSpan: 2 },
          { name: "description", label: "Program Overview & Curriculum Summary", type: "textarea", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      const selectedDept = departments.find((d) => String(d.department_id) === v.department_id);
      await apiRequest("/dashboard/admin/programs", {
        method: "POST",
        body: JSON.stringify({
          code: v.code,
          title: v.name,
          name: v.name,
          department_id: v.department_id ? Number(v.department_id) : null,
          department: selectedDept ? selectedDept.name : undefined,
          qualification_level: v.qualification_level,
          duration_years: Number(v.duration_years || 2),
          description: v.description,
          image_url: v.image_url || null,
        }),
      });
      await loadData();
    });
    setModalOpen(true);
  };

  const openEditProgram = (prog: any) => {
    const deptOptions = (lookups?.departments || departments).map((d) => ({
      value: d.department_id,
      label: `${d.name} (${d.code})`,
    }));

    setModalTitle(`Edit Program: ${prog.code}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Basic Program Information",
        fields: [
          { name: "code", label: "Program Code", defaultValue: prog.code, required: true },
          { name: "name", label: "Program Name / Title", defaultValue: prog.name, required: true },
          {
            name: "department_id",
            label: "Parent Department",
            type: "select",
            options: deptOptions,
            defaultValue: prog.department_id ?? "",
            required: true,
          },
          {
            name: "qualification_level",
            label: "Qualification Level",
            type: "select",
            options: [
              { value: "Level I", label: "Level I" },
              { value: "Level II", label: "Level II" },
              { value: "Level III", label: "Level III" },
              { value: "Level IV", label: "Level IV" },
              { value: "Level I-IV", label: "Level I - IV" },
              { value: "Diploma", label: "Diploma" },
              { value: "Certificate", label: "Certificate" },
            ],
            defaultValue: prog.qualification_level,
            required: true,
          },
          {
            name: "duration_years",
            label: "Duration (Years)",
            type: "number",
            min: 1,
            max: 5,
            defaultValue: prog.duration_years,
            required: true,
          },
          {
            name: "is_active",
            label: "Active Program",
            type: "checkbox",
            defaultValue: Boolean(prog.is_active),
          },
        ],
      },
      {
        title: "Description & Media",
        fields: [
          { name: "image_url", label: "Banner Image URL", defaultValue: prog.image_url || "", colSpan: 2 },
          { name: "description", label: "Overview", type: "textarea", defaultValue: prog.description || "", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      const selectedDept = departments.find((d) => String(d.department_id) === v.department_id);
      await apiRequest(`/dashboard/admin/programs/${prog.id}`, {
        method: "PUT",
        body: JSON.stringify({
          code: v.code,
          name: v.name,
          department_id: v.department_id ? Number(v.department_id) : null,
          department: selectedDept ? selectedDept.name : undefined,
          qualification_level: v.qualification_level,
          duration_years: Number(v.duration_years || 2),
          description: v.description,
          image_url: v.image_url || null,
          is_active: v.is_active === "1",
        }),
      });
      await loadData();
    });
    setModalOpen(true);
  };

  // Class group handlers
  const openAddClassGroup = () => {
    const progOptions = (lookups?.programs || programs).map((p) => ({
      value: p.id,
      label: `${p.name} (${p.code})`,
    }));
    const ayOptions = (lookups?.academicYears || []).map((ay) => ({
      value: ay.id,
      label: `${ay.name} ${ay.is_current ? "★ Current" : ""}`,
    }));

    setModalTitle("Add Class Group / Section");
    setModalSubmit("Create Class Group");
    setModalSections([
      {
        title: "Class Group Parameters",
        description: "Creates an identifiable cohort of students for attendance, timetabling, and assessments.",
        fields: [
          { name: "group_name", label: "Cohort / Class Name", placeholder: "e.g. ICT 2026 Year 1 - Section A", required: true, colSpan: 2 },
          { name: "program_id", label: "Program", type: "select", options: progOptions, required: true },
          { name: "academic_year_id", label: "Academic Year", type: "select", options: ayOptions, required: true },
          { name: "level_number", label: "Academic Level", type: "number", min: 1, max: 4, defaultValue: 1, required: true },
          { name: "section_code", label: "Section Code", placeholder: "e.g. A, B, Morning", defaultValue: "A", required: true },
          { name: "capacity", label: "Student Capacity", type: "number", min: 1, max: 200, defaultValue: 40 },
          {
            name: "status",
            label: "Cohort Status",
            type: "select",
            options: [
              { value: "planned", label: "Planned" },
              { value: "active", label: "Active" },
              { value: "completed", label: "Completed" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: "active",
            required: true,
          },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/class-groups", {
        method: "POST",
        body: JSON.stringify({
          group_name: v.group_name,
          program_id: Number(v.program_id),
          academic_year_id: Number(v.academic_year_id),
          level_number: Number(v.level_number || 1),
          section_code: v.section_code || "A",
          capacity: v.capacity ? Number(v.capacity) : null,
          status: v.status || "active",
        }),
      });
      await loadData();
    });
    setModalOpen(true);
  };

  const openEditClassGroup = (cg: any) => {
    const progOptions = (lookups?.programs || programs).map((p) => ({
      value: p.id,
      label: `${p.name} (${p.code})`,
    }));
    const ayOptions = (lookups?.academicYears || []).map((ay) => ({
      value: ay.id,
      label: `${ay.name} ${ay.is_current ? "★ Current" : ""}`,
    }));

    setModalTitle(`Edit Class Group: ${cg.group_name}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Class Group Parameters",
        fields: [
          { name: "group_name", label: "Cohort / Class Name", defaultValue: cg.group_name, required: true, colSpan: 2 },
          { name: "program_id", label: "Program", type: "select", options: progOptions, defaultValue: cg.program_id, required: true },
          { name: "academic_year_id", label: "Academic Year", type: "select", options: ayOptions, defaultValue: cg.academic_year_id, required: true },
          { name: "level_number", label: "Level Number", type: "number", min: 1, max: 4, defaultValue: cg.level_number, required: true },
          { name: "section_code", label: "Section Code", defaultValue: cg.section_code, required: true },
          { name: "capacity", label: "Capacity", type: "number", defaultValue: cg.capacity ?? 40 },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "planned", label: "Planned" },
              { value: "active", label: "Active" },
              { value: "completed", label: "Completed" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: cg.status,
            required: true,
          },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest(`/dashboard/admin/class-groups/${cg.class_group_id}`, {
        method: "PUT",
        body: JSON.stringify({
          group_name: v.group_name,
          program_id: Number(v.program_id),
          academic_year_id: Number(v.academic_year_id),
          level_number: Number(v.level_number),
          section_code: v.section_code,
          capacity: v.capacity ? Number(v.capacity) : null,
          status: v.status,
        }),
      });
      await loadData();
    });
    setModalOpen(true);
  };

  // Department handlers
  const openAddDepartment = () => {
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));

    setModalTitle("Add Academic Department");
    setModalSubmit("Create Department");
    setModalSections([
      {
        title: "Department Details",
        description: "Organizational unit that groups related programs, curriculum, and faculty.",
        fields: [
          { name: "name", label: "Department Name", placeholder: "e.g. Electrical & Electronics", required: true },
          { name: "code", label: "Department Code", placeholder: "e.g. ELEC, IT, MECH", required: true },
          {
            name: "head_staff_id",
            label: "Head of Department (Faculty Lead)",
            type: "select",
            options: teacherOptions,
            helperText: "Assigned faculty member responsible for oversight",
          },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/departments", {
        method: "POST",
        body: JSON.stringify({
          name: v.name,
          code: v.code,
          head_staff_id: v.head_staff_id ? Number(v.head_staff_id) : null,
        }),
      });
      await loadData();
    });
    setModalOpen(true);
  };

  const openEditDepartment = (dept: any) => {
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));

    setModalTitle(`Edit Department: ${dept.name}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Department Details",
        fields: [
          { name: "name", label: "Department Name", defaultValue: dept.name, required: true },
          { name: "code", label: "Department Code", defaultValue: dept.code, required: true },
          {
            name: "head_staff_id",
            label: "Head of Department",
            type: "select",
            options: teacherOptions,
            defaultValue: dept.head_staff_id ?? "",
          },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest(`/dashboard/admin/departments/${dept.department_id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: v.name,
          code: v.code,
          head_staff_id: v.head_staff_id ? Number(v.head_staff_id) : null,
        }),
      });
      await loadData();
    });
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    const { kind, id } = toDelete;
    if (kind === "programs") {
      await apiRequest(`/dashboard/admin/programs/${id}`, { method: "DELETE" });
    } else if (kind === "class_groups") {
      await apiRequest(`/dashboard/admin/class-groups/${id}`, { method: "DELETE" });
    } else if (kind === "departments") {
      await apiRequest(`/dashboard/admin/departments/${id}`, { method: "DELETE" });
    }
    setConfirmOpen(false);
    setToDelete(null);
    await loadData();
  };

  if (loading) return <LoadingState message="Loading programs, classes, and departments…" />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  // Filtered lists
  const filteredPrograms = programs.filter((p) => {
    const matchesSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.code.toLowerCase().includes(search.toLowerCase());
    const matchesDept = !deptFilter || String(p.department_id) === deptFilter || p.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  const programColumns: Column<any>[] = [
    { key: "code", label: "Code", sortable: true, render: (r) => <strong>{r.code}</strong> },
    { key: "name", label: "Program Name", sortable: true },
    { key: "department_name", label: "Department", render: (r) => r.department_name || r.department || "—" },
    { key: "qualification_level", label: "Level" },
    { key: "duration_years", label: "Duration", render: (r) => `${r.duration_years} Years` },
    {
      key: "is_active",
      label: "Status",
      render: (r) => (
        <StatusBadge label={r.is_active ? "Active" : "Inactive"} tone={r.is_active ? "success" : "neutral"} />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditProgram(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ kind: "programs", id: r.id, label: `${r.name} (${r.code})` });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  const classGroupColumns: Column<any>[] = [
    { key: "group_name", label: "Cohort / Class Name", sortable: true, render: (r) => <strong>{r.group_name}</strong> },
    { key: "program_name", label: "Program", render: (r) => r.program_name || r.program_code || "—" },
    { key: "academic_year_name", label: "Academic Year", render: (r) => r.academic_year_name || "—" },
    { key: "level_number", label: "Level", render: (r) => `Level ${r.level_number}` },
    { key: "section_code", label: "Section", render: (r) => <span className="sa-badge info">{r.section_code}</span> },
    { key: "capacity", label: "Capacity", render: (r) => r.capacity ? `${r.capacity} seats` : "Unlimited" },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === "active" ? "success" : r.status === "planned" ? "warning" : "neutral"}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditClassGroup(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ kind: "class_groups", id: r.class_group_id, label: r.group_name });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  const departmentColumns: Column<any>[] = [
    { key: "code", label: "Code", sortable: true, render: (r) => <strong>{r.code}</strong> },
    { key: "name", label: "Department Name", sortable: true },
    {
      key: "head_name",
      label: "Department Head",
      render: (r) => (r.head_name ? `${r.head_name} (${r.head_employee_number})` : <span style={{ color: "var(--ds-muted)" }}>Unassigned</span>),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditDepartment(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ kind: "departments", id: r.department_id, label: `${r.name} (${r.code})` });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  return (
    <div className="sa-st-report">
      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Programs, Classes & Departments</h3>
            <p>Define academic programs, student cohorts, section identifiers, and departmental structures.</p>
          </div>
          <div className="sa-inline-actions">
            {tab === "programs" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddProgram}>＋ Add Program</button>
            )}
            {tab === "class_groups" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddClassGroup}>＋ Add Class Group</button>
            )}
            {tab === "departments" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddDepartment}>＋ Add Department</button>
            )}
          </div>
        </div>

        <div className="sa-inline-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className={`sa-button ${tab === "programs" ? "sa-button-primary" : "sa-button-outline"}`}
            onClick={() => setTab("programs")}
          >
            Programs ({programs.length})
          </button>
          <button
            type="button"
            className={`sa-button ${tab === "class_groups" ? "sa-button-primary" : "sa-button-outline"}`}
            onClick={() => setTab("class_groups")}
          >
            Class Groups & Cohorts ({classGroups.length})
          </button>
          <button
            type="button"
            className={`sa-button ${tab === "departments" ? "sa-button-primary" : "sa-button-outline"}`}
            onClick={() => setTab("departments")}
          >
            Departments ({departments.length})
          </button>
        </div>
      </div>

      {tab === "programs" && (
        <div className="sa-panel">
          <div className="sa-panel-heading">
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", width: "100%", alignItems: "center" }}>
              <input
                type="search"
                placeholder="Search programs by name or code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ flex: 1, minWidth: 220 }}
              />
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
          <AdminDataTable
            rows={filteredPrograms}
            columns={programColumns}
            emptyLabel="No programs found."
            getRowId={(r) => r.id}
          />
        </div>
      )}

      {tab === "class_groups" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={classGroups}
            columns={classGroupColumns}
            emptyLabel="No class groups configured yet. Click 'Add Class Group' to establish a cohort."
            getRowId={(r) => r.class_group_id}
          />
        </div>
      )}

      {tab === "departments" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={departments}
            columns={departmentColumns}
            emptyLabel="No departments configured."
            getRowId={(r) => r.department_id}
          />
        </div>
      )}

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

      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title={`Delete ${toDelete.kind === "programs" ? "Program" : toDelete.kind === "class_groups" ? "Class Group" : "Department"}`}
          message={`Are you sure you want to delete "${toDelete.label}"? This action cannot be undone if there are no foreign-key dependencies.`}
          confirmLabel="Delete Record"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
