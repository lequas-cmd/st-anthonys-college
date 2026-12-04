import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  GraduationCap,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudSection } from "../components/AdminCrudModal";
import StaffFormDrawer from "../components/StaffFormDrawer";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { AdminLookups } from "../adminUtils";
import "../../../../styles/dashboard/admin/staff.css";

type Tab = "staff" | "qualifications" | "assignments" | "leave";

type Staff = {
  id: number;
  userId: number;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  name: string;
  department: string;
  departmentId: number | null;
  departmentName?: string;
  phone: string | null;
  email: string | null;
  hireDate: string | null;
  status: string;
  photoUrl?: string | null;
};

type Profile = {
  staff: Staff;
  qualifications: Array<{ id: number; qualification: string; fieldOfStudy: string | null; institution: string | null; yearCompleted: number | null; documentUrl?: string | null }>;
  assignments: Array<{ id: number; courseCode: string; courseTitle: string; section: string; semester: string; role: string; isActive: boolean }>;
  leaveRequests: Array<{ id: number; leaveType: string; startDate: string; endDate: string; status: string; reason: string | null }>;
  attendance: Array<{ id: number; date: string; status: string; checkIn: string | null; checkOut: string | null; remarks: string | null }>;
};

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on_leave", label: "On leave" },
];

const PAGE_SIZE = 7;

const statusLabel = (s: string) =>
  s === "on_leave" ? "On leave" : s ? s.charAt(0).toUpperCase() + s.slice(1) : "—";

const statusTone = (s: string): "success" | "warning" | "neutral" =>
  s === "active" ? "success" : s === "on_leave" ? "warning" : "neutral";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "?";

const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString() : "—");

export default function StaffPage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [tab, setTab] = useState<Tab>("staff");
  const [allStaff, setAllStaff] = useState<Staff[]>([]);
  const [qualifications, setQualifications] = useState<any[]>([]);
  const [teachingAssignments, setTeachingAssignments] = useState<any[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalKind, setModalKind] = useState<"staff" | "crud">("crud");
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ kind: Tab; id: any; label: string } | null>(null);

  // Profile dossier
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadLookups = async () => {
    try {
      const l = await apiRequest<AdminLookups>("/dashboard/admin/lookups");
      setLookups(l);
    } catch {
    }
  };

  const loadStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "200" });
      const res = await apiRequest<{ staff: any[]; total: number }>(`/dashboard/admin/staff?${params.toString()}`);
      setAllStaff(
        (res.staff || []).map((s) => ({
          id: s.id,
          userId: s.userId,
          employeeNumber: s.employeeNumber,
          firstName: s.firstName,
          lastName: s.lastName,
          name: s.name,
          department: s.department,
          departmentId: s.departmentId,
          departmentName: s.departmentName,
          phone: s.phone,
          email: s.email,
          hireDate: s.hireDate,
          status: s.status,
          photoUrl: s.photoUrl,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load staff.");
    } finally {
      setLoading(false);
    }
  };

  const loadQualifications = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ qualifications: any[] }>("/dashboard/admin/qualifications");
      setQualifications(res.qualifications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load qualifications.");
    } finally {
      setLoading(false);
    }
  };

  const loadTeachingAssignments = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ assignments: any[] }>("/dashboard/admin/teaching-assignments");
      setTeachingAssignments(res.assignments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load teaching assignments.");
    } finally {
      setLoading(false);
    }
  };

  const loadLeave = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ leaveRequests: any[] }>("/dashboard/admin/staff/leave-requests");
      setLeaveRequests(res.leaveRequests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load leave requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (tab === "staff") loadStaff();
    else if (tab === "qualifications") loadQualifications();
    else if (tab === "assignments") loadTeachingAssignments();
    else if (tab === "leave") loadLeave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, deptFilter]);

  // ---- client-side filtering + pagination ----
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allStaff.filter((s) => {
      if (statusFilter && s.status !== statusFilter) return false;
      if (deptFilter && String(s.departmentId) !== deptFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.employeeNumber.toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q)
      );
    });
  }, [allStaff, query, statusFilter, deptFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const kpis = useMemo(() => {
    const total = allStaff.length;
    const active = allStaff.filter((s) => s.status === "active").length;
    const onLeave = allStaff.filter((s) => s.status === "on_leave").length;
    const depts = new Set(allStaff.map((s) => s.department).filter(Boolean)).size;
    return { total, active, onLeave, depts };
  }, [allStaff]);

  // ---- Staff CRUD (role-safe: backend always creates role='teacher') ----
  const openAddStaff = () => {
    const deptOptions = (lookups?.departments || []).map((d) => ({
      value: d.department_id,
      label: `${d.name} (${d.code})`,
    }));
    const curYear = new Date().getFullYear();

    setModalKind("staff");
    setModalTitle("Register Faculty / Staff Member");
    setModalSubmit("Create Staff Profile");
    setModalSections([
      {
        title: "1. Personal Identification",
        fields: [
          { name: "first_name", label: "First Name", required: true },
          { name: "last_name", label: "Last Name", required: true },
          {
            name: "employee_number",
            label: "Employee Number",
            defaultValue: `EMP-${curYear}-${Math.floor(100 + Math.random() * 900)}`,
            required: true,
          },
          { name: "photo_url", label: "Profile Photo URL", placeholder: "https://..." },
        ],
      },
      {
        title: "2. Employment & Department Placement",
        fields: [
          {
            name: "department_id",
            label: "Assigned Department",
            type: "select",
            options: deptOptions,
            required: true,
          },
          { name: "hire_date", label: "Hire Date", type: "date", defaultValue: new Date().toISOString().slice(0, 10) },
          { name: "phone", label: "Phone Number", placeholder: "+2519..." },
          { name: "email", label: "Email Address", type: "email" },
          { name: "status", label: "Employment Status", type: "select", options: STATUS_OPTIONS, defaultValue: "active", required: true },
        ],
      },
      {
        title: "3. Account Credentials",
        description: "Creates a staff sign-in account with instructor privileges (not an administrator).",
        fields: [
          { name: "username", label: "Username", placeholder: "first.last (auto-generated if empty)" },
          { name: "password", label: "Initial Password", type: "password", defaultValue: "Faculty@2026", required: true },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      const selectedDept = lookups?.departments.find((d) => String(d.department_id) === v.department_id);
      await apiRequest("/dashboard/admin/teachers", {
        method: "POST",
        body: JSON.stringify({
          first_name: v.first_name,
          last_name: v.last_name,
          employee_number: v.employee_number,
          department_id: v.department_id ? Number(v.department_id) : null,
          department: selectedDept ? selectedDept.name : undefined,
          phone: v.phone || null,
          email: v.email || null,
          hire_date: v.hire_date || null,
          status: v.status || "active",
          photo_url: v.photo_url || null,
          username: v.username || undefined,
          password: v.password || "Faculty@2026",
        }),
      });
      await loadStaff();
      await loadLookups();
    });
    setModalOpen(true);
  };

  const openEditStaff = (s: Staff) => {
    const deptOptions = (lookups?.departments || []).map((d) => ({
      value: d.department_id,
      label: `${d.name} (${d.code})`,
    }));

    setModalKind("staff");
    setModalTitle(`Edit Staff Member: ${s.employeeNumber}`);
    setModalSubmit("Save Profile Changes");
    setModalSections([
      {
        title: "1. Personal Identification",
        fields: [
          { name: "first_name", label: "First Name", defaultValue: s.firstName, required: true },
          { name: "last_name", label: "Last Name", defaultValue: s.lastName, required: true },
          { name: "photo_url", label: "Photo URL", defaultValue: s.photoUrl || "" },
        ],
      },
      {
        title: "2. Employment & Department Placement",
        fields: [
          {
            name: "department_id",
            label: "Assigned Department",
            type: "select",
            options: deptOptions,
            defaultValue: s.departmentId ?? "",
            required: true,
          },
          { name: "hire_date", label: "Hire Date", type: "date", defaultValue: s.hireDate ? s.hireDate.slice(0, 10) : "" },
          { name: "phone", label: "Phone", defaultValue: s.phone || "" },
          { name: "email", label: "Email", type: "email", defaultValue: s.email || "" },
          { name: "status", label: "Status", type: "select", options: STATUS_OPTIONS, defaultValue: s.status, required: true },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      const selectedDept = lookups?.departments.find((d) => String(d.department_id) === v.department_id);
      await apiRequest(`/dashboard/admin/staff/${encodeURIComponent(s.employeeNumber)}`, {
        method: "PUT",
        body: JSON.stringify({
          first_name: v.first_name,
          last_name: v.last_name,
          department_id: v.department_id ? Number(v.department_id) : null,
          department: selectedDept ? selectedDept.name : undefined,
          phone: v.phone || null,
          email: v.email || null,
          hire_date: v.hire_date || null,
          status: v.status,
          photo_url: v.photo_url || null,
        }),
      });
      await loadStaff();
    });
    setModalOpen(true);
  };

  const openProfile = async (s: Staff) => {
    setProfile(null);
    setProfileOpen(true);
    setProfileLoading(true);
    try {
      const res = await apiRequest<Profile>(`/dashboard/admin/staff/${encodeURIComponent(s.employeeNumber)}`);
      setProfile(res);
    } catch {
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  };

  // Qualifications CRUD
  const openAddQualification = () => {
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));

    setModalKind("crud");
    setModalTitle("Record Teacher Qualification");
    setModalSubmit("Save Qualification");
    setModalSections([
      {
        title: "Academic & Professional Credential",
        description: "Verify and track degrees, vocational certifications, and specializations.",
        fields: [
          { name: "teacher_id", label: "Faculty Member", type: "select", options: teacherOptions, required: true, colSpan: 2 },
          { name: "qualification", label: "Qualification / Degree Title", placeholder: "e.g. BSc in Mechanical Engineering", required: true },
          { name: "field_of_study", label: "Field of Study / Specialization", placeholder: "e.g. Automotive Diagnostics" },
          { name: "institution", label: "Awarding University / Polytechnic", placeholder: "e.g. Addis Ababa University" },
          { name: "year_completed", label: "Year Completed", type: "number", min: 1970, max: 2030, defaultValue: 2020 },
          { name: "document_url", label: "Scanned Certificate URL", placeholder: "https://...", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/qualifications", {
        method: "POST",
        body: JSON.stringify({
          teacher_id: Number(v.teacher_id),
          qualification: v.qualification,
          field_of_study: v.field_of_study || null,
          institution: v.institution || null,
          year_completed: v.year_completed ? Number(v.year_completed) : null,
          document_url: v.document_url || null,
        }),
      });
      await loadQualifications();
    });
    setModalOpen(true);
  };

  const openEditQualification = (q: any) => {
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));

    setModalKind("crud");
    setModalTitle(`Edit Qualification for ${q.teacher_name}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Credential Details",
        fields: [
          { name: "teacher_id", label: "Faculty Member", type: "select", options: teacherOptions, defaultValue: q.teacher_id, required: true, colSpan: 2 },
          { name: "qualification", label: "Qualification", defaultValue: q.qualification, required: true },
          { name: "field_of_study", label: "Field of Study", defaultValue: q.field_of_study || "" },
          { name: "institution", label: "Institution", defaultValue: q.institution || "" },
          { name: "year_completed", label: "Year Completed", type: "number", defaultValue: q.year_completed ?? "" },
          { name: "document_url", label: "Certificate URL", defaultValue: q.document_url || "", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest(`/dashboard/admin/qualifications/${q.qualification_id}`, {
        method: "PUT",
        body: JSON.stringify({
          teacher_id: Number(v.teacher_id),
          qualification: v.qualification,
          field_of_study: v.field_of_study || null,
          institution: v.institution || null,
          year_completed: v.year_completed ? Number(v.year_completed) : null,
          document_url: v.document_url || null,
        }),
      });
      await loadQualifications();
    });
    setModalOpen(true);
  };

  // Teaching Assignments CRUD
  const openAddTeachingAssignment = () => {
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));
    const offeringOptions = (lookups?.offerings || []).map((o) => ({
      value: o.id,
      label: `${o.course_code} - ${o.course_title} (Sec ${o.section}, ${o.semester_name})`,
    }));

    setModalKind("crud");
    setModalTitle("Assign Teacher to Class Offering");
    setModalSubmit("Create Teaching Assignment");
    setModalSections([
      {
        title: "Assignment Details",
        description: "Allocates course instruction and gradebook authority to a teacher.",
        fields: [
          { name: "teacher_id", label: "Teacher", type: "select", options: teacherOptions, required: true, colSpan: 2 },
          { name: "offering_id", label: "Class Course Offering", type: "select", options: offeringOptions, required: true, colSpan: 2 },
          {
            name: "assignment_role",
            label: "Teaching Role",
            type: "select",
            options: [
              { value: "primary", label: "Primary Instructor" },
              { value: "assistant", label: "Teaching Assistant / Lab Tech" },
              { value: "substitute", label: "Substitute Teacher" },
            ],
            defaultValue: "primary",
            required: true,
          },
          { name: "is_active", label: "Active Instruction Responsibility", type: "checkbox", defaultValue: true },
          { name: "assigned_from", label: "Effective From Date", type: "date" },
          { name: "assigned_until", label: "Effective Until Date", type: "date" },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/teaching-assignments", {
        method: "POST",
        body: JSON.stringify({
          teacher_id: Number(v.teacher_id),
          offering_id: Number(v.offering_id),
          assignment_role: v.assignment_role || "primary",
          assigned_from: v.assigned_from || null,
          assigned_until: v.assigned_until || null,
          is_active: v.is_active === "1",
        }),
      });
      await loadTeachingAssignments();
    });
    setModalOpen(true);
  };

  const openEditTeachingAssignment = (ta: any) => {
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));
    const offeringOptions = (lookups?.offerings || []).map((o) => ({
      value: o.id,
      label: `${o.course_code} - ${o.course_title} (Sec ${o.section}, ${o.semester_name})`,
    }));

    setModalKind("crud");
    setModalTitle(`Edit Assignment: ${ta.teacher_name} - ${ta.course_code}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Assignment Details",
        fields: [
          { name: "teacher_id", label: "Teacher", type: "select", options: teacherOptions, defaultValue: ta.teacher_id, required: true, colSpan: 2 },
          { name: "offering_id", label: "Offering", type: "select", options: offeringOptions, defaultValue: ta.offering_id, required: true, colSpan: 2 },
          {
            name: "assignment_role",
            label: "Teaching Role",
            type: "select",
            options: [
              { value: "primary", label: "Primary Instructor" },
              { value: "assistant", label: "Teaching Assistant" },
              { value: "substitute", label: "Substitute Teacher" },
            ],
            defaultValue: ta.assignment_role,
            required: true,
          },
          { name: "is_active", label: "Active Responsibility", type: "checkbox", defaultValue: Boolean(ta.is_active) },
          { name: "assigned_from", label: "Assigned From", type: "date", defaultValue: ta.assigned_from ? ta.assigned_from.slice(0, 10) : "" },
          { name: "assigned_until", label: "Assigned Until", type: "date", defaultValue: ta.assigned_until ? ta.assigned_until.slice(0, 10) : "" },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest(`/dashboard/admin/teaching-assignments/${ta.assignment_id}`, {
        method: "PUT",
        body: JSON.stringify({
          teacher_id: Number(v.teacher_id),
          offering_id: Number(v.offering_id),
          assignment_role: v.assignment_role,
          assigned_from: v.assigned_from || null,
          assigned_until: v.assigned_until || null,
          is_active: v.is_active === "1",
        }),
      });
      await loadTeachingAssignments();
    });
    setModalOpen(true);
  };

  const handleReviewLeave = async (leaveId: number, status: "approved" | "rejected") => {
    try {
      await apiRequest(`/dashboard/admin/staff/leave/${leaveId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadLeave();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not review leave request.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    const { kind, id } = toDelete;
    try {
      if (kind === "staff") {
        await apiRequest(`/dashboard/admin/teachers/${encodeURIComponent(id)}`, { method: "DELETE" });
        await loadStaff();
      } else if (kind === "qualifications") {
        await apiRequest(`/dashboard/admin/qualifications/${id}`, { method: "DELETE" });
        await loadQualifications();
      } else if (kind === "assignments") {
        await apiRequest(`/dashboard/admin/teaching-assignments/${id}`, { method: "DELETE" });
        await loadTeachingAssignments();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setConfirmOpen(false);
      setToDelete(null);
    }
  };

  const exportRoster = () => {
    const header = ["Employee Number", "Name", "Department", "Email", "Phone", "Hire Date", "Status"];
    const rows = filtered.map((s) => [
      s.employeeNumber,
      s.name,
      s.department || "",
      s.email || "",
      s.phone || "",
      s.hireDate ? s.hireDate.slice(0, 10) : "",
      statusLabel(s.status),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "staff-roster.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // ---- secondary tab columns ----
  const qualificationColumns: Column<any>[] = [
    { key: "employee_number", label: "Emp #", sortable: true, render: (r) => <strong>{r.employee_number}</strong> },
    { key: "teacher_name", label: "Faculty Member", sortable: true },
    { key: "qualification", label: "Qualification", render: (r) => <strong>{r.qualification}</strong> },
    { key: "field_of_study", label: "Specialization", render: (r) => r.field_of_study || "—" },
    { key: "institution", label: "Institution", render: (r) => r.institution || "—" },
    { key: "year_completed", label: "Year", render: (r) => r.year_completed || "—" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditQualification(r)}><Pencil size={12} /> Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ kind: "qualifications", id: r.qualification_id, label: `${r.teacher_name} - ${r.qualification}` });
              setConfirmOpen(true);
            }}
          >
            <Trash2 size={12} /> Delete
          </button>
        </span>
      ),
    },
  ];

  const assignmentColumns: Column<any>[] = [
    { key: "teacher_name", label: "Instructor", sortable: true, render: (r) => <strong>{r.teacher_name}</strong> },
    { key: "course_code", label: "Course", render: (r) => `${r.course_code} - ${r.course_title}` },
    { key: "semester_name", label: "Semester", render: (r) => `${r.semester_name} (Sec ${r.section})` },
    { key: "assignment_role", label: "Role", render: (r) => <span className="sa-badge info">{r.assignment_role}</span> },
    {
      key: "is_active",
      label: "Active",
      render: (r) => <StatusBadge label={r.is_active ? "Active" : "Archived"} tone={r.is_active ? "success" : "neutral"} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditTeachingAssignment(r)}><Pencil size={12} /> Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ kind: "assignments", id: r.assignment_id, label: `${r.teacher_name} (${r.course_code})` });
              setConfirmOpen(true);
            }}
          >
            <Trash2 size={12} /> Delete
          </button>
        </span>
      ),
    },
  ];

  const leaveColumns: Column<any>[] = [
    { key: "staff_name", label: "Staff Member", sortable: true, render: (r) => <strong>{r.staff_name}</strong> },
    { key: "leave_type", label: "Leave Type" },
    { key: "start_date", label: "Start", render: (r) => fmtDate(r.start_date) },
    { key: "end_date", label: "End", render: (r) => fmtDate(r.end_date) },
    { key: "reason", label: "Reason", render: (r) => r.reason || "—" },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === "approved" ? "success" : r.status === "pending" ? "warning" : "neutral"}
        />
      ),
    },
    {
      key: "actions",
      label: "Review",
      render: (r) =>
        r.status === "pending" ? (
          <span className="sa-inline-actions">
            <button
              type="button"
              className="sa-button sa-button-primary"
              style={{ fontSize: "0.75rem", padding: "4px 8px" }}
              onClick={() => handleReviewLeave(r.leave_id, "approved")}
            >
              Approve
            </button>
            <button
              type="button"
              className="sa-button sa-button-outline"
              style={{ fontSize: "0.75rem", padding: "4px 8px", color: "var(--ds-bad)" }}
              onClick={() => handleReviewLeave(r.leave_id, "rejected")}
            >
              Reject
            </button>
          </span>
        ) : (
          <small style={{ color: "var(--ds-muted)" }}>{r.reviewer_username ? `By ${r.reviewer_username}` : "Processed"}</small>
        ),
    },
  ];

  if (loading && allStaff.length === 0 && tab === "staff" && !parentLoading) {
    return <LoadingState message="Loading staff and faculty records…" />;
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "staff", label: "Staff Directory" },
    { id: "qualifications", label: "Qualifications" },
    { id: "assignments", label: "Teaching Allocations" },
    { id: "leave", label: "Leave Requests" },
  ];

  return (
    <div className="asf">
      <header className="asf-header">
        <div>
          <div className="asf-crumb">
            <span>Administration</span>
            <ChevronRight size={12} />
            <span className="cur">Faculty &amp; Staff</span>
          </div>
          <h1 className="asf-title">Staff &amp; Faculty</h1>
          <p className="asf-sub">Manage faculty profiles, academic credentials, teaching allocations and leave.</p>
        </div>
        <div className="asf-actions">
          {tab === "staff" && (
            <button type="button" className="asf-btn" onClick={exportRoster} disabled={filtered.length === 0}>
              <Download size={15} /> Export Roster
            </button>
          )}
          {tab === "staff" && (
            <button type="button" className="asf-btn asf-btn--primary" onClick={openAddStaff}>
              <Plus size={15} /> Add Staff
            </button>
          )}
          {tab === "qualifications" && (
            <button type="button" className="asf-btn asf-btn--primary" onClick={openAddQualification}>
              <Plus size={15} /> Add Qualification
            </button>
          )}
          {tab === "assignments" && (
            <button type="button" className="asf-btn asf-btn--primary" onClick={openAddTeachingAssignment}>
              <Plus size={15} /> Assign Course Offering
            </button>
          )}
        </div>
      </header>

      <div className="asf-kpis">
        <div className="asf-kpi">
          <div className="asf-kpi-top">
            <div>
              <span className="asf-kpi-label">Total Personnel</span>
              <span className="asf-kpi-value">{kpis.total}</span>
            </div>
            <div className="asf-kpi-icon"><Users size={18} /></div>
          </div>
          <div className="asf-kpi-foot"><span className="dot" /> All staff &amp; faculty records</div>
        </div>
        <div className="asf-kpi asf-kpi--b">
          <div className="asf-kpi-top">
            <div>
              <span className="asf-kpi-label">Active Instructors</span>
              <span className="asf-kpi-value">{kpis.active}</span>
            </div>
            <div className="asf-kpi-icon"><UserCheck size={18} /></div>
          </div>
          <div className="asf-kpi-foot"><span className="dot" /> Currently serving</div>
        </div>
        <div className="asf-kpi asf-kpi--c">
          <div className="asf-kpi-top">
            <div>
              <span className="asf-kpi-label">Departments</span>
              <span className="asf-kpi-value">{kpis.depts}</span>
            </div>
            <div className="asf-kpi-icon"><Building2 size={18} /></div>
          </div>
          <div className="asf-kpi-foot"><span className="dot" /> Represented in roster</div>
        </div>
        <div className="asf-kpi asf-kpi--d">
          <div className="asf-kpi-top">
            <div>
              <span className="asf-kpi-label">On Leave / Study</span>
              <span className="asf-kpi-value">{kpis.onLeave}</span>
            </div>
            <div className="asf-kpi-icon"><CalendarClock size={18} /></div>
          </div>
          <div className="asf-kpi-foot"><span className="dot" /> Away from duty</div>
        </div>
      </div>

      <div className="asf-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`asf-tab ${tab === t.id ? "asf-tab--active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorState message={error} />}

      {tab === "staff" && (
        <div className="asf-panel">
          <div className="asf-toolbar">
            <div className="asf-toolbar-info">
              Showing <b>{filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}</b> to <b>{Math.min(currentPage * PAGE_SIZE, filtered.length)}</b> of <b>{filtered.length}</b> faculty and administrative records
            </div>
            <div className="asf-filters">
              <div className="asf-search">
                <span className="asf-search-icon"><Search size={14} /></span>
                <input
                  type="search"
                  placeholder="Search name, ID, email or phone…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <select className="asf-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <select className="asf-select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                <option value="">All departments</option>
                {(lookups?.departments || []).map((d) => (
                  <option key={d.department_id} value={d.department_id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          {pageRows.length === 0 ? (
            <div className="asf-empty">
              <strong>No staff found</strong>
              <span>Try adjusting your search or filters, or add a new staff member.</span>
            </div>
          ) : (
            <div className="asf-table-wrap">
              <table className="asf-table">
                <thead>
                  <tr>
                    <th>Staff Member</th>
                    <th>Staff ID</th>
                    <th>Department</th>
                    <th style={{ textAlign: "right" }}>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((s, i) => (
                    <tr key={s.id} onClick={() => openProfile(s)}>
                      <td>
                        <div className="asf-person">
                          {s.photoUrl ? (
                            <span className="asf-avatar">
                              <img src={s.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "var(--asf-r)" }} />
                            </span>
                          ) : (
                            <span className={`asf-avatar ${i % 3 === 1 ? "asf-avatar--alt" : i % 3 === 2 ? "asf-avatar--muted" : ""}`}>
                              {initials(s.name)}
                            </span>
                          )}
                          <span className="asf-person-info">
                            <span className="asf-person-name">{s.name}</span>
                            <span className="asf-person-sub">{s.email || "No email on file"}</span>
                          </span>
                        </div>
                      </td>
                      <td><span className="asf-id">{s.employeeNumber}</span></td>
                      <td><span className="asf-dept-chip">{s.department || "Unassigned"}</span></td>
                      <td style={{ textAlign: "right" }}>
                        <span className={`asf-status asf-status--${s.status}`}>
                          <span className="dot" /> {statusLabel(s.status)}
                        </span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="asf-row-actions">
                          <button type="button" className="asf-view-btn" onClick={() => openProfile(s)}>
                            <Eye size={12} /> View
                          </button>
                          <button type="button" className="asf-icon-btn" title="Edit" onClick={() => openEditStaff(s)}>
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="asf-icon-btn"
                            title="Delete"
                            style={{ color: "var(--ds-bad)" }}
                            onClick={() => {
                              setToDelete({ kind: "staff", id: s.employeeNumber, label: `${s.name} (${s.employeeNumber})` });
                              setConfirmOpen(true);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="asf-pagination">
            <div className="info">
              Page <b>{currentPage}</b> of <b>{totalPages}</b>
            </div>
            <div className="asf-page-btns">
              <button
                type="button"
                className="asf-page-btn"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: totalPages }).slice(0, 7).map((_, idx) => {
                const p = idx + 1;
                return (
                  <button
                    key={p}
                    type="button"
                    className={`asf-page-btn ${p === currentPage ? "is-active" : ""}`}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                type="button"
                className="asf-page-btn"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "qualifications" && (
        <div className="asf-panel">
          <AdminDataTable
            rows={qualifications}
            columns={qualificationColumns}
            emptyLabel="No qualifications recorded. Click 'Add Qualification' to record faculty credentials."
            getRowId={(r) => r.qualification_id}
          />
        </div>
      )}

      {tab === "assignments" && (
        <div className="asf-panel">
          <AdminDataTable
            rows={teachingAssignments}
            columns={assignmentColumns}
            emptyLabel="No teaching assignments allocated. Click 'Assign Course Offering' to connect teachers with class sections."
            getRowId={(r) => r.assignment_id}
          />
        </div>
      )}

      {tab === "leave" && (
        <div className="asf-panel">
          <AdminDataTable
            rows={leaveRequests}
            columns={leaveColumns}
            emptyLabel="No staff leave requests filed."
            getRowId={(r) => r.leave_id}
          />
        </div>
      )}

      {/* Staff dossier modal */}
      {profileOpen && (
        <div className="asd-backdrop" onClick={() => setProfileOpen(false)}>
          <div className="asd" onClick={(e) => e.stopPropagation()}>
            <div className="asd-accent" />
            <header className="asd-header">
              <div className="asd-id">
                <div className="asd-avatar-wrap">
                  <div className="asd-avatar">
                    {profile?.staff.photoUrl ? (
                      <img src={profile.staff.photoUrl} alt="" />
                    ) : (
                      initials(profile?.staff.name || "?")
                    )}
                  </div>
                  <span className="asd-verified" title="Verified staff record"><UserCheck size={13} /></span>
                </div>
                <div className="asd-info">
                  <div className="asd-title-row">
                    <h2 className="asd-name">{profile ? profile.staff.name : "Staff Profile"}</h2>
                    {profile && (
                      <span className={`asd-status-pill asd-status-pill--${profile.staff.status}`}>
                        <span className="dot" /> {statusLabel(profile.staff.status)}
                      </span>
                    )}
                  </div>
                  {profile && (
                    <div className="asd-sub">
                      <span className="asd-idchip">{profile.staff.employeeNumber}</span>
                      <span className="asd-dot">•</span>
                      <span className="asd-roleline">
                        {profile.staff.department || "Unassigned"}
                        {profile.assignments[0] ? ` — ${profile.assignments[0].role}` : ""}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="asd-actions">
                <button type="button" className="asd-btn" onClick={() => window.print()} title="Print Dossier / Profile">
                  <Printer size={16} /> <span>Print Dossier</span>
                </button>
                <button
                  type="button"
                  className="asd-btn asd-btn--primary"
                  disabled={!profile}
                  title="Edit Staff Details"
                  onClick={() => {
                    if (!profile) return;
                    setProfileOpen(false);
                    openEditStaff(profile.staff);
                  }}
                >
                  <Pencil size={16} /> <span>Edit Staff</span>
                </button>
                <div className="asd-divider" />
                <button type="button" className="asd-close" title="Close modal" onClick={() => setProfileOpen(false)}>
                  <X size={20} />
                </button>
              </div>
            </header>

            <div className="asd-body">
              {profileLoading && <div className="asf-loading">Loading profile…</div>}

              {!profileLoading && !profile && (
                <div className="asf-empty">
                  <strong>Could not load profile</strong>
                  <span>The staff record may have been removed. Close and try again.</span>
                </div>
              )}

              {!profileLoading && profile && (
                <div className="asd-grid">
                  <div className="asd-card">
                    <div className="asd-card-head">
                      <GraduationCap size={20} className="asd-card-icon" />
                      <h3 className="asd-card-title">1. Personal &amp; Contact Details</h3>
                    </div>
                    <dl className="asd-dl">
                      <div className="asd-span2">
                        <dt className="asd-dt">Full Name &amp; Title</dt>
                        <dd className="asd-dd">{profile.staff.name}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Department</dt>
                        <dd className="asd-dd">{profile.staff.department || "Unassigned"}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Status</dt>
                        <dd className="asd-dd">
                          <span className={`asd-status-pill asd-status-pill--${profile.staff.status}`}>
                            <span className="dot" /> {statusLabel(profile.staff.status)}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Phone Number</dt>
                        <dd className="asd-dd asd-mono">{profile.staff.phone || "—"}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Institutional Email</dt>
                        <dd className="asd-dd">{profile.staff.email || "—"}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Hire Date</dt>
                        <dd className="asd-dd">{fmtDate(profile.staff.hireDate)}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Staff ID</dt>
                        <dd className="asd-dd asd-mono">{profile.staff.employeeNumber}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="asd-card">
                    <div className="asd-card-head">
                      <Building2 size={20} className="asd-card-icon" />
                      <h3 className="asd-card-title">2. Employment &amp; Institutional Record</h3>
                    </div>
                    <dl className="asd-dl">
                      <div>
                        <dt className="asd-dt">Appointment Date</dt>
                        <dd className="asd-dd">{fmtDate(profile.staff.hireDate)}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Department</dt>
                        <dd className="asd-dd">{profile.staff.department || "Unassigned"}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Employment Status</dt>
                        <dd className="asd-dd">
                          <span className={`asd-status-pill asd-status-pill--${profile.staff.status}`}>
                            <span className="dot" /> {statusLabel(profile.staff.status)}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Highest Qualification</dt>
                        <dd className="asd-dd">{profile.qualifications[0]?.qualification || "—"}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Staff ID</dt>
                        <dd className="asd-dd asd-mono">{profile.staff.employeeNumber}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Institutional Email</dt>
                        <dd className="asd-dd">{profile.staff.email || "—"}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="asd-card">
                    <div className="asd-card-head asd-card-head--split">
                      <div className="asd-card-head-left">
                        <Wrench size={20} className="asd-card-icon" />
                        <h3 className="asd-card-title">3. Assigned Classes &amp; Workshops</h3>
                      </div>
                      <span className="asd-chip">{profile.assignments.filter((a) => a.isActive).length} active</span>
                    </div>
                    {profile.assignments.length === 0 ? (
                      <p className="asf-list-empty">No teaching offerings assigned.</p>
                    ) : (
                      <div className="asd-table-wrap">
                        <table className="asd-table">
                          <thead>
                            <tr>
                              <th>Course &amp; Level</th>
                              <th>Cohort</th>
                              <th>Schedule &amp; Room</th>
                              <th>Type</th>
                            </tr>
                          </thead>
                          <tbody>
                            {profile.assignments.map((a) => (
                              <tr key={a.id}>
                                <td>
                                  <div className="asd-cell-stack">
                                    <span className="asd-mono asd-cell-code">{a.courseCode}</span>
                                    <span className="asd-cell-title">{a.courseTitle}</span>
                                  </div>
                                </td>
                                <td>
                                  <div className="asd-cell-stack">
                                    <span className="asd-cell-main">{a.section ? `Section ${a.section}` : "—"}</span>
                                    <span className="asd-cell-sub">{a.semester}</span>
                                  </div>
                                </td>
                                <td>
                                  <div className="asd-cell-stack">
                                    <span className="asd-cell-main">{a.semester}</span>
                                    <span className="asd-cell-sub">{a.isActive ? "Active" : "Archived"}</span>
                                  </div>
                                </td>
                                <td>
                                  <span className={`asd-type ${a.isActive ? "asd-type--active" : ""}`}>{a.role}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="asd-card">
                    <div className="asd-card-head">
                      <UserCheck size={20} className="asd-card-icon" />
                      <h3 className="asd-card-title">4. System Account &amp; Permissions</h3>
                    </div>
                    <dl className="asd-dl">
                      <div>
                        <dt className="asd-dt">Username</dt>
                        <dd className="asd-dd asd-mono">{profile.staff.userId ? `User #${profile.staff.userId}` : "—"}</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">System Privileges</dt>
                        <dd className="asd-dd">Instructor</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">2FA / Security Status</dt>
                        <dd className="asd-dd">—</dd>
                      </div>
                      <div>
                        <dt className="asd-dt">Last Workstation Login</dt>
                        <dd className="asd-dd">—</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Staff Add/Edit drawer (Stitch "Add Staff Member" drawer) */}
      {modalOpen && modalKind === "staff" && (
        <StaffFormDrawer
          open={modalOpen}
          title={modalTitle}
          eyebrow={modalTitle.startsWith("Register") ? "New Institutional Record" : "Edit Institutional Record"}
          submitLabel={modalSubmit}
          sections={modalSections}
          onClose={() => setModalOpen(false)}
          onSubmit={modalHandler}
        />
      )}

      {/* Qualifications / Assignments CRUD modal */}
      {modalOpen && modalKind === "crud" && (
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
          title={`Delete ${toDelete.kind === "staff" ? "Staff Profile" : toDelete.kind === "qualifications" ? "Qualification" : "Assignment"}`}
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