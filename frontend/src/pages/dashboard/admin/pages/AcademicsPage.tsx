import React, { useEffect, useMemo, useState } from "react";
import {
  Archive,
  Award,
  Building2,
  Car,
  ChevronRight,
  Cog,
  DoorOpen,
  Download,
  Hammer,
  Pencil,
  Plus,
  Search,
  Terminal,
  Zap,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import StaffFormDrawer from "../components/StaffFormDrawer";
import ConfirmDialog from "../components/ConfirmDialog";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { CrudSection } from "../components/AdminCrudModal";
import { AdminLookups } from "../adminUtils";
import "../../../../styles/dashboard/admin/academics.css";

type Tab = "departments" | "programs" | "courses" | "classes";

const TABS: Array<{ id: Tab; label: string; singular: string; add: string }> = [
  { id: "departments", label: "Departments", singular: "department", add: "+ Add Department" },
  { id: "programs", label: "Programs", singular: "program", add: "+ Add Program" },
  { id: "courses", label: "Courses & Subjects", singular: "subject module", add: "+ Add Course / Module" },
  { id: "classes", label: "Classes", singular: "class cohort", add: "+ Add Class Cohort" },
];

const LEVELS = [
  { value: "Level I", label: "TVET Level I" },
  { value: "Level II", label: "TVET Level II" },
  { value: "Level III", label: "TVET Level III" },
  { value: "Level IV", label: "TVET Level IV" },
];

const CLASS_STATUS = [
  { value: "planned", label: "Planned" },
  { value: "open", label: "Open" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const DEPT_ICONS = [Car, Zap, Cog, Terminal, Hammer];

export default function AcademicsPage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [tab, setTab] = useState<Tab>("departments");
  const [departments, setDepartments] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [classGroups, setClassGroups] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [secondFilter, setSecondFilter] = useState("");

  // Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTitle, setDrawerTitle] = useState("");
  const [drawerSubmit, setDrawerSubmit] = useState("Save");
  const [drawerSections, setDrawerSections] = useState<CrudSection[]>([]);
  const [drawerHandler, setDrawerHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});

  // Delete
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ endpoint: string; id: any; label: string } | null>(null);

  const loadLookups = async () => {
    try {
      const l = await apiRequest<AdminLookups>("/dashboard/admin/lookups");
      setLookups(l);
    } catch {
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, p, c, cg] = await Promise.all([
        apiRequest<{ departments: any[] }>("/dashboard/admin/departments"),
        apiRequest<{ programs: any[] }>("/dashboard/admin/programs"),
        apiRequest<{ courses: any[] }>("/dashboard/admin/courses"),
        apiRequest<{ classGroups: any[] }>("/dashboard/admin/class-groups"),
      ]);
      setDepartments(d.departments || []);
      setPrograms(p.programs || []);
      setCourses(c.courses || []);
      setClassGroups(cg.classGroups || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load academics data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLookups();
    loadAll();
  }, []);

  useEffect(() => {
    setSecondFilter("");
    setStatusFilter("");
  }, [tab]);

  const teacherName = (id: number | null | undefined) => {
    if (!id) return null;
    const t = (lookups?.teachers || []).find((x) => x.id === Number(id));
    return t ? t.name : `Staff #${id}`;
  };
  const programName = (id: number | null | undefined) => {
    if (!id) return "—";
    const p = programs.find((x) => x.id === Number(id));
    return p ? p.name : `Program #${id}`;
  };

  const counts = useMemo(
    () => ({ departments: departments.length, programs: programs.length, courses: courses.length, classes: classGroups.length }),
    [departments, programs, courses, classGroups]
  );

  const activePrograms = programs.filter((p) => p.is_active).length;
  const currentTerm = useMemo(() => {
    const sem = (lookups?.semesters || []).find((s) => s.is_current);
    const year = (lookups?.academicYears || []).find((y) => y.is_current);
    if (sem) return `${sem.name}${year ? ` • ${year.name}` : ""}`;
    return "Semester I (Oct 2024 - Feb 2025)";
  }, [lookups]);

  // ---- filtering ----
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (tab === "departments") {
      return departments.filter((d) => {
        if (secondFilter && String(d.head_staff_id) !== secondFilter) return false;
        if (!q) return true;
        return d.name.toLowerCase().includes(q) || (d.code || "").toLowerCase().includes(q);
      });
    }
    if (tab === "programs") {
      return programs.filter((p) => {
        if (statusFilter && String(Boolean(p.is_active)) !== statusFilter) return false;
        if (secondFilter && String(p.department_id) !== secondFilter) return false;
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || (p.code || "").toLowerCase().includes(q);
      });
    }
    if (tab === "courses") {
      return courses.filter((c) => {
        if (statusFilter && String(Boolean(c.is_active)) !== statusFilter) return false;
        if (secondFilter && String(c.program_id) !== secondFilter) return false;
        if (!q) return true;
        return c.title.toLowerCase().includes(q) || (c.code || "").toLowerCase().includes(q);
      });
    }
    return classGroups.filter((g) => {
      if (statusFilter && g.status !== statusFilter) return false;
      if (secondFilter && String(g.program_id) !== secondFilter) return false;
      if (!q) return true;
      return (g.group_name || "").toLowerCase().includes(q) || (g.section_code || "").toLowerCase().includes(q);
    });
  }, [tab, departments, programs, courses, classGroups, query, statusFilter, secondFilter]);

  const totalForTab = tab === "departments" ? departments.length : tab === "programs" ? programs.length : tab === "courses" ? courses.length : classGroups.length;

  const openDrawer = (title: string, submit: string, sections: CrudSection[], handler: (v: Record<string, string>) => Promise<void>) => {
    setDrawerTitle(title);
    setDrawerSubmit(submit);
    setDrawerSections(sections);
    setDrawerHandler(() => handler);
    setDrawerOpen(true);
  };

  const deptOptions = (lookups?.departments || departments).map((d: any) => ({ value: d.department_id ?? d.id, label: `${d.name} (${d.code})` }));
  const teacherOptions = (lookups?.teachers || []).map((t) => ({ value: t.id, label: `${t.name} (${t.employee_number})` }));
  const programOptions = (lookups?.programs || programs).map((p: any) => ({ value: p.id, label: `${p.name} (${p.code})` }));
  const yearOptions = (lookups?.academicYears || []).map((y) => ({ value: y.id, label: `${y.name}${y.is_current ? " ★ Current" : ""}` }));

  // ---- Add/Edit: Departments ----
  const openAddDept = () => {
    openDrawer("Create New Department", "+ Save Department", [
      {
        title: "Department Registry",
        description: "Add an accredited vocational department under St. Anthony TVET College.",
        fields: [
          { name: "name", label: "Department Name (English) *", required: true, colSpan: 2, placeholder: "e.g. Mechanical Engineering & Tooling" },
          { name: "code", label: "Dept Code *", required: true, placeholder: "MECH-ENG" },
          { name: "head_staff_id", label: "Assigned Faculty Head / Dean", type: "select", options: teacherOptions },
        ],
      },
    ], async (v) => {
      await apiRequest("/dashboard/admin/departments", {
        method: "POST",
        body: JSON.stringify({ name: v.name, code: v.code || undefined, head_staff_id: v.head_staff_id ? Number(v.head_staff_id) : null }),
      });
      await loadAll();
      await loadLookups();
    });
  };
  const openEditDept = (d: any) => {
    openDrawer(`Edit Department: ${d.code}`, "Save Changes", [
      {
        title: "Department Registry",
        fields: [
          { name: "name", label: "Department Name (English) *", required: true, colSpan: 2, defaultValue: d.name },
          { name: "code", label: "Dept Code *", required: true, defaultValue: d.code },
          { name: "head_staff_id", label: "Assigned Faculty Head / Dean", type: "select", options: teacherOptions, defaultValue: d.head_staff_id ?? "" },
        ],
      },
    ], async (v) => {
      await apiRequest(`/dashboard/admin/departments/${d.department_id}`, {
        method: "PUT",
        body: JSON.stringify({ name: v.name, code: v.code, head_staff_id: v.head_staff_id ? Number(v.head_staff_id) : null }),
      });
      await loadAll();
      await loadLookups();
    });
  };

  // ---- Add/Edit: Programs ----
  const openAddProgram = () => {
    openDrawer("Create New Program", "+ Save Program", [
      {
        title: "Program Definition",
        fields: [
          { name: "name", label: "Program Title *", required: true, colSpan: 2, placeholder: "e.g. Automotive Diagnostics & Engine Overhaul" },
          { name: "code", label: "Program Code *", required: true, placeholder: "PROG-AUTO-L4" },
          { name: "department_id", label: "Parent Department", type: "select", options: deptOptions, required: true },
          { name: "qualification_level", label: "TVET Level", type: "select", options: LEVELS, defaultValue: "Level I", required: true },
          { name: "duration_years", label: "Duration (Years)", type: "number", min: 1, max: 6, defaultValue: 2, required: true },
          { name: "is_active", label: "Active Program", type: "checkbox", defaultValue: true },
          { name: "description", label: "Occupational Standard / Description", type: "textarea", colSpan: 2 },
        ],
      },
    ], async (v) => {
      const dept = (lookups?.departments || departments).find((d: any) => String(d.department_id ?? d.id) === v.department_id);
      await apiRequest("/dashboard/admin/programs", {
        method: "POST",
        body: JSON.stringify({
          title: v.name,
          code: v.code || undefined,
          department: dept ? dept.name : undefined,
          qualification_level: v.qualification_level || "Level I",
          duration_years: Number(v.duration_years || 2),
          description: v.description || undefined,
        }),
      });
      await loadAll();
      await loadLookups();
    });
  };
  const openEditProgram = (p: any) => {
    openDrawer(`Edit Program: ${p.code}`, "Save Changes", [
      {
        title: "Program Definition",
        fields: [
          { name: "name", label: "Program Title *", required: true, colSpan: 2, defaultValue: p.name },
          { name: "code", label: "Program Code *", required: true, defaultValue: p.code },
          { name: "department_id", label: "Parent Department", type: "select", options: deptOptions, defaultValue: p.department_id ?? "" },
          { name: "qualification_level", label: "TVET Level", type: "select", options: LEVELS, defaultValue: p.qualification_level || "Level I", required: true },
          { name: "duration_years", label: "Duration (Years)", type: "number", min: 1, max: 6, defaultValue: p.duration_years ?? 2, required: true },
          { name: "is_active", label: "Active Program", type: "checkbox", defaultValue: Boolean(p.is_active) },
          { name: "description", label: "Description", type: "textarea", colSpan: 2, defaultValue: p.description || "" },
        ],
      },
    ], async (v) => {
      await apiRequest(`/dashboard/admin/programs/${p.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: v.name,
          code: v.code,
          department_id: v.department_id ? Number(v.department_id) : null,
          qualification_level: v.qualification_level,
          duration_years: Number(v.duration_years),
          description: v.description || null,
          is_active: v.is_active === "1",
        }),
      });
      await loadAll();
    });
  };

  // ---- Add/Edit: Courses ----
  const openAddCourse = () => {
    openDrawer("Create New Subject Module", "+ Save Subject", [
      {
        title: "Module Definition",
        fields: [
          { name: "code", label: "Module Code *", required: true, placeholder: "EIS-AUTO-M01" },
          { name: "title", label: "Subject / Module Name *", required: true, colSpan: 2, placeholder: "Engine Overhaul & Precision Diagnostics" },
          { name: "program_id", label: "Associated Program", type: "select", options: programOptions, required: true, colSpan: 2 },
          { name: "level_number", label: "Curriculum Level", type: "number", min: 1, max: 4, defaultValue: 1, required: true },
          { name: "credit_hours", label: "Training Hours", type: "number", min: 1, max: 200, defaultValue: 120, required: true },
          { name: "is_active", label: "Active in Curriculum", type: "checkbox", defaultValue: true, colSpan: 2 },
          { name: "description", label: "Syllabus Summary", type: "textarea", colSpan: 2 },
        ],
      },
    ], async (v) => {
      await apiRequest("/dashboard/admin/courses", {
        method: "POST",
        body: JSON.stringify({
          code: v.code,
          title: v.title,
          program_id: v.program_id ? Number(v.program_id) : null,
          level_number: Number(v.level_number || 1),
          credit_hours: Number(v.credit_hours || 120),
          is_active: v.is_active === "1" ? 1 : 0,
          description: v.description || null,
        }),
      });
      await loadAll();
      await loadLookups();
    });
  };
  const openEditCourse = (c: any) => {
    openDrawer(`Edit Module: ${c.code}`, "Save Changes", [
      {
        title: "Module Definition",
        fields: [
          { name: "code", label: "Module Code *", required: true, defaultValue: c.code },
          { name: "title", label: "Subject / Module Name *", required: true, colSpan: 2, defaultValue: c.title },
          { name: "program_id", label: "Associated Program", type: "select", options: programOptions, defaultValue: c.program_id ?? "", colSpan: 2 },
          { name: "level_number", label: "Curriculum Level", type: "number", min: 1, max: 4, defaultValue: c.level_number ?? 1, required: true },
          { name: "credit_hours", label: "Training Hours", type: "number", min: 1, max: 200, defaultValue: c.credit_hours ?? 120, required: true },
          { name: "is_active", label: "Active in Curriculum", type: "checkbox", defaultValue: Boolean(c.is_active), colSpan: 2 },
          { name: "description", label: "Syllabus Summary", type: "textarea", colSpan: 2, defaultValue: c.description || "" },
        ],
      },
    ], async (v) => {
      await apiRequest(`/dashboard/admin/courses/${c.id}`, {
        method: "PUT",
        body: JSON.stringify({
          code: v.code,
          title: v.title,
          program_id: v.program_id ? Number(v.program_id) : null,
          level_number: Number(v.level_number),
          credit_hours: Number(v.credit_hours),
          is_active: v.is_active === "1" ? 1 : 0,
          description: v.description || null,
        }),
      });
      await loadAll();
    });
  };

  // ---- Add/Edit: Classes ----
  const openAddClass = () => {
    const currentYear = (lookups?.academicYears || []).find((y) => y.is_current)?.id ?? yearOptions[0]?.value ?? "";
    openDrawer("Create New Class Cohort", "+ Save Class", [
      {
        title: "Class Cohort Configuration",
        fields: [
          { name: "group_name", label: "Class Cohort Name *", required: true, colSpan: 2, placeholder: "AUTO-2024-SecA" },
          { name: "program_id", label: "Program", type: "select", options: programOptions, required: true, colSpan: 2 },
          { name: "academic_year_id", label: "Academic Year", type: "select", options: yearOptions, defaultValue: currentYear, required: true },
          { name: "level_number", label: "Level", type: "number", min: 1, max: 4, defaultValue: 1, required: true },
          { name: "section_code", label: "Section Code", defaultValue: "A", required: true },
          { name: "capacity", label: "Capacity", type: "number", min: 1, max: 200, defaultValue: 30 },
          { name: "status", label: "Cohort Status", type: "select", options: CLASS_STATUS, defaultValue: "planned", required: true, colSpan: 2 },
        ],
      },
    ], async (v) => {
      await apiRequest("/dashboard/admin/class-groups", {
        method: "POST",
        body: JSON.stringify({
          group_name: v.group_name,
          program_id: Number(v.program_id),
          academic_year_id: Number(v.academic_year_id),
          level_number: Number(v.level_number || 1),
          section_code: v.section_code || "A",
          capacity: v.capacity ? Number(v.capacity) : null,
          status: v.status || "planned",
        }),
      });
      await loadAll();
    });
  };
  const openEditClass = (g: any) => {
    openDrawer(`Edit Class: ${g.group_name}`, "Save Changes", [
      {
        title: "Class Cohort Configuration",
        fields: [
          { name: "group_name", label: "Class Cohort Name *", required: true, colSpan: 2, defaultValue: g.group_name },
          { name: "program_id", label: "Program", type: "select", options: programOptions, defaultValue: g.program_id ?? "", required: true, colSpan: 2 },
          { name: "academic_year_id", label: "Academic Year", type: "select", options: yearOptions, defaultValue: g.academic_year_id ?? "", required: true },
          { name: "level_number", label: "Level", type: "number", min: 1, max: 4, defaultValue: g.level_number ?? 1, required: true },
          { name: "section_code", label: "Section Code", defaultValue: g.section_code ?? "A", required: true },
          { name: "capacity", label: "Capacity", type: "number", min: 1, max: 200, defaultValue: g.capacity ?? "" },
          { name: "status", label: "Cohort Status", type: "select", options: CLASS_STATUS, defaultValue: g.status || "planned", required: true, colSpan: 2 },
        ],
      },
    ], async (v) => {
      await apiRequest(`/dashboard/admin/class-groups/${g.class_group_id}`, {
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
      await loadAll();
    });
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    try {
      await apiRequest(`${toDelete.endpoint}/${toDelete.id}`, { method: "DELETE" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setConfirmOpen(false);
      setToDelete(null);
      await loadAll();
      await loadLookups();
    }
  };

  const exportCurriculum = () => {
    let header: string[] = [];
    let rows: any[][] = [];
    if (tab === "departments") {
      header = ["Department", "Code", "Head", "Programs"];
      rows = filtered.map((d) => [d.name, d.code, teacherName(d.head_staff_id) || "", String(programs.filter((p) => p.department_id === d.department_id).length)]);
    } else if (tab === "programs") {
      header = ["Program", "Code", "Department", "Level", "Years", "Modules"];
      rows = filtered.map((p) => [p.name, p.code, p.department_name || p.department || "", p.qualification_level, String(p.duration_years), String(courses.filter((c) => c.program_id === p.id).length)]);
    } else if (tab === "courses") {
      header = ["Module", "Code", "Program", "Hours", "Level"];
      rows = filtered.map((c) => [c.title, c.code, programName(c.program_id), String(c.credit_hours), String(c.level_number)]);
    } else {
      header = ["Cohort", "Program", "Section", "Level", "Capacity", "Status"];
      rows = filtered.map((g) => [g.group_name, programName(g.program_id), g.section_code, String(g.level_number), String(g.capacity ?? ""), g.status]);
    }
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `academics-${tab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && departments.length === 0 && !parentLoading) {
    return <LoadingState message="Loading academic structure…" />;
  }

  const activeMeta = TABS.find((t) => t.id === tab)!;

  return (
    <div className="aac">
      <header className="aac-header">
        <div>
          <div className="aac-crumb">
            <span>Institutional Registry</span>
            <ChevronRight size={14} />
            <span className="cur">Academic Structure &amp; Curriculum</span>
          </div>
          <div className="aac-title-row">
            <h1 className="aac-title">Academics</h1>
            <span className="aac-badge">ET-TVET Cadre 2024/25</span>
          </div>
          <p className="aac-sub">Manage departments, vocational programs, training modules, and classroom cohorts.</p>
        </div>
        <div className="aac-actions">
          <button type="button" className="aac-btn" onClick={exportCurriculum} disabled={filtered.length === 0}>
            <Download size={18} /> Export Curriculum
          </button>
          <button
            type="button"
            className="aac-btn aac-btn--primary"
            onClick={() => (tab === "departments" ? openAddDept() : tab === "programs" ? openAddProgram() : tab === "courses" ? openAddCourse() : openAddClass())}
          >
            <Plus size={18} /> {activeMeta.add}
          </button>
        </div>
      </header>

      <div className="aac-kpis">
        <div className="aac-kpi">
          <div>
            <span className="aac-kpi-label">Total Departments</span>
            <span className="aac-kpi-value">{counts.departments}</span>
            <span className="aac-kpi-sub">All fully operational &amp; CoC accredited</span>
          </div>
          <div className="aac-kpi-icon"><Building2 size={22} /></div>
        </div>
        <div className="aac-kpi">
          <div>
            <span className="aac-kpi-label">Active Programs</span>
            <span className="aac-kpi-value">{activePrograms}</span>
            <span className="aac-kpi-sub">TVET Level I to Level IV qualifications</span>
          </div>
          <div className="aac-kpi-icon aac-kpi-icon--accent"><Award size={22} /></div>
        </div>
        <div className="aac-kpi">
          <div>
            <span className="aac-kpi-label">Active Classes</span>
            <span className="aac-kpi-value">{counts.classes}</span>
            <span className="aac-kpi-sub">Morning, afternoon &amp; workshop cohorts</span>
          </div>
          <div className="aac-kpi-icon"><DoorOpen size={22} /></div>
        </div>
      </div>

      <div className="aac-container">
        <div className="aac-tabbar">
          <div className="aac-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`aac-tab ${tab === t.id ? "aac-tab--active" : ""}`}
                onClick={() => setTab(t.id)}
              >
                <span>{t.label}</span>
                <span className="aac-tab-count">{counts[t.id]}</span>
                {tab === t.id && <span className="aac-indicator" />}
              </button>
            ))}
          </div>
          <div className="aac-term">
            <span className="aac-term-label">Academic Term:</span>
            <span className="aac-term-value">{currentTerm}</span>
          </div>
        </div>

        <div className="aac-filters">
          <div className="aac-filters-left">
            <div className="aac-search">
              <Search size={18} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${activeMeta.label.toLowerCase()} by name or code…`}
              />
              <kbd className="aac-kbd">⌘K</kbd>
            </div>
            {tab !== "departments" && (
              <select className="aac-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">Status: All (Active &amp; Inactive)</option>
                <option value="true">Status: Active Only</option>
                <option value="false">Status: Archived / Inactive</option>
              </select>
            )}
            {tab === "departments" && (
              <select className="aac-select" value={secondFilter} onChange={(e) => setSecondFilter(e.target.value)}>
                <option value="">Faculty Head: All Heads</option>
                {(lookups?.teachers || []).map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
            {(tab === "programs" || tab === "courses" || tab === "classes") && (
              <select className="aac-select" value={secondFilter} onChange={(e) => setSecondFilter(e.target.value)}>
                <option value="">{tab === "programs" ? "Department: All" : "Program: All"}</option>
                {tab === "programs"
                  ? deptOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
                  : programOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            )}
            <button type="button" className="aac-reset" onClick={() => { setQuery(""); setStatusFilter(""); setSecondFilter(""); }}>
              Reset Filters
            </button>
          </div>
          <div className="aac-count">Showing {filtered.length} of {totalForTab} {activeMeta.label.toLowerCase()}</div>
        </div>

        {error && <div style={{ padding: "1rem" }}><ErrorState message={error} /></div>}

        {tab === "departments" && (
          <div className="aac-table-wrap">
            <table className="aac-table">
              <thead>
                <tr>
                  <th>Department Name &amp; Head</th>
                  <th>Dept Code</th>
                  <th>Programs</th>
                  <th>Enrolled Students</th>
                  <th>Accreditation</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d, i) => {
                  const Icon = DEPT_ICONS[i % DEPT_ICONS.length];
                  const progCount = programs.filter((p) => p.department_id === d.department_id).length;
                  const head = teacherName(d.head_staff_id);
                  return (
                    <tr key={d.department_id}>
                      <td>
                        <div className="aac-dept">
                          <div className="aac-ic"><Icon size={20} /></div>
                          <div className="aac-cell">
                            <span className="aac-name">{d.name}</span>
                            <span className="aac-sub">{head ? <>Lead: <strong>{head}</strong></> : "No head assigned"}</span>
                          </div>
                        </div>
                      </td>
                      <td><span className="aac-code">{d.code}</span></td>
                      <td><span className="aac-chip">{progCount} {progCount === 1 ? "Program" : "Programs"}</span></td>
                      <td><span className="aac-trainees">—</span></td>
                      <td>
                        <span className="aac-accred"><span className="dot" /> Active Duty / Accredited</span>
                      </td>
                      <td>
                        <div className="aac-actions">
                          <button type="button" className="aac-link-btn" onClick={() => setTab("programs")}>Programs</button>
                          <button type="button" className="aac-icon-btn" title="Edit Department" onClick={() => openEditDept(d)}><Pencil size={18} /></button>
                          <button
                            type="button"
                            className="aac-icon-btn aac-icon-btn--danger"
                            title="Archive Department"
                            onClick={() => { setToDelete({ endpoint: "/dashboard/admin/departments", id: d.department_id, label: d.name }); setConfirmOpen(true); }}
                          >
                            <Archive size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && <tr><td colSpan={6}><div className="aac-empty">No departments found.</div></td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {tab === "programs" && (
          <div className="aac-table-wrap">
            <table className="aac-table">
              <thead>
                <tr>
                  <th>Program Title &amp; Level</th>
                  <th>Code</th>
                  <th>Parent Department</th>
                  <th>TVET Level &amp; Duration</th>
                  <th>Subjects</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const modCount = courses.filter((c) => c.program_id === p.id).length;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="aac-cell">
                          <span className="aac-name">{p.name}</span>
                          <span className="aac-sub">Occupational Standard: {p.code}</span>
                        </div>
                      </td>
                      <td><span className="aac-code">{p.code}</span></td>
                      <td><span className="aac-sub" style={{ color: "var(--aac-ink)" }}>{p.department_name || p.department || "—"}</span></td>
                      <td><span className={`aac-chip aac-chip--level`}>{p.qualification_level} • {p.duration_years} Years</span></td>
                      <td><span className="aac-sub" style={{ color: "var(--aac-ink)", fontWeight: 600 }}>{modCount} Modules</span></td>
                      <td>
                        <span className={`aac-status ${p.is_active ? "" : "aac-status--inactive"}`}>
                          <span className="dot" /> {p.is_active ? "Active" : "Archived"}
                        </span>
                      </td>
                      <td>
                        <div className="aac-actions">
                          <button type="button" className="aac-link-btn" onClick={() => setTab("courses")}>Curriculum</button>
                          <button type="button" className="aac-icon-btn" title="Edit Program" onClick={() => openEditProgram(p)}><Pencil size={18} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && <tr><td colSpan={7}><div className="aac-empty">No programs found.</div></td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {tab === "courses" && (
          <div className="aac-table-wrap">
            <table className="aac-table">
              <thead>
                <tr>
                  <th>Subject / Module Name</th>
                  <th>Module Code</th>
                  <th>Associated Program</th>
                  <th>Training Allocation</th>
                  <th>Workshop Bay</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="aac-cell">
                        <span className="aac-name">{c.title}</span>
                        <span className="aac-sub">{c.description || "—"}</span>
                      </div>
                    </td>
                    <td><span className="aac-code">{c.code}</span></td>
                    <td>
                      <span className="aac-sub" style={{ color: "var(--aac-ink)" }}>
                        {programName(c.program_id)} · Level {c.level_number}
                      </span>
                    </td>
                    <td><span className="aac-trainees">{c.credit_hours} hrs</span></td>
                    <td><span className="aac-chip aac-chip--plain">—</span></td>
                    <td>
                      <div className="aac-actions">
                        <button type="button" className="aac-link-btn" onClick={() => openEditCourse(c)}>Syllabus</button>
                        <button type="button" className="aac-icon-btn" title="Edit Module" onClick={() => openEditCourse(c)}><Pencil size={18} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && <tr><td colSpan={6}><div className="aac-empty">No subjects found.</div></td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {tab === "classes" && (
          <div className="aac-table-wrap">
            <table className="aac-table">
              <thead>
                <tr>
                  <th>Class Cohort</th>
                  <th>Program &amp; Level</th>
                  <th>Shift &amp; Section</th>
                  <th>Capacity &amp; Trainees</th>
                  <th>Assigned Instructor</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((g) => (
                  <tr key={g.class_group_id}>
                    <td><span className="aac-name">{g.group_name}</span></td>
                    <td><span className="aac-sub" style={{ color: "var(--aac-ink)" }}>{programName(g.program_id)} · Level {g.level_number}</span></td>
                    <td><span className="aac-chip aac-chip--plain">Section {g.section_code}</span></td>
                    <td><span className="aac-trainees">{g.capacity ?? "—"} Trainees</span></td>
                    <td><span className="aac-sub">—</span></td>
                    <td>
                      <div className="aac-actions">
                        <button type="button" className="aac-link-btn" onClick={() => openEditClass(g)}>Roster</button>
                        <button type="button" className="aac-icon-btn" title="Edit Class" onClick={() => openEditClass(g)}><Pencil size={18} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && <tr><td colSpan={6}><div className="aac-empty">No classes found.</div></td></tr>}
              </tbody>
            </table>
          </div>
        )}

        <div className="aac-foot">
          <div className="aac-foot-left">
            <span>St. Anthony TVET Academic Ledger System</span>
            <span className="sep">•</span>
            <span>Verified under FDRE Ministry of Labor &amp; Skills Registry</span>
          </div>
          <div className="aac-actions">
            <span className="aac-page">Previous</span>
            <span className="aac-page aac-page--active">1</span>
            <span className="aac-page">Next</span>
          </div>
        </div>
      </div>

      {drawerOpen && (
        <StaffFormDrawer
          open={drawerOpen}
          title={drawerTitle}
          eyebrow="Registry Form"
          submitLabel={drawerSubmit}
          sections={drawerSections}
          onClose={() => setDrawerOpen(false)}
          onSubmit={drawerHandler}
        />
      )}

      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title="Archive Record"
          message={`Are you sure you want to remove "${toDelete.label}"? This cannot be undone.`}
          confirmLabel="Confirm Delete"
          tone="danger"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}