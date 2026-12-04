import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  CheckCircle,
  ClipboardCheck,
  FilePlus,
  History,
  Megaphone,
  School,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import { AdminLookups } from "../adminUtils";
import AdminCrudModal, { CrudSection } from "../components/AdminCrudModal";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import "../../../../styles/dashboard/admin/overview.css";

type Overview = {
  kpis: { students: number; staff: number; activeCourses: number; todayAttendanceRate: number | null };
  upcomingExams: Array<{
    scheduleId: number;
    examDate: string;
    startsAt: string;
    endsAt: string;
    status: string;
    assessmentTitle: string;
    assessmentType: string;
    courseCode: string;
    courseTitle: string;
    room: string | null;
  }>;
  upcomingEvents: Array<{
    eventId: number;
    title: string;
    eventType: string;
    startsAt: string;
    endsAt: string;
    location: string | null;
  }>;
  recentActivity: Array<{
    id: number;
    action: string;
    entityType: string;
    entityId: number | null;
    createdAt: string;
    actor: string | null;
  }>;
};

type Props = { data: any; loading: boolean };

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
  { value: "graduated", label: "Graduated" },
  { value: "withdrawn", label: "Withdrawn" },
];

const STAFF_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "on_leave", label: "On Leave" },
  { value: "inactive", label: "Inactive" },
  { value: "retired", label: "Retired" },
];

/* ---------- small date helpers (local, no shared coupling) ---------- */
function parseAny(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
function fmtTime(value?: string | null): string {
  if (!value) return "—";
  return String(value).slice(0, 5);
}
function fmtTimeRange(start?: string | null, end?: string | null): string {
  if (!start) return "—";
  return end ? `${fmtTime(start)}–${fmtTime(end)}` : fmtTime(start);
}
function fmtDate(value?: string | null): string {
  const d = parseAny(value);
  if (!d) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
function durationLabel(start?: string | null, end?: string | null): string {
  const a = parseAny(start);
  const b = parseAny(end);
  if (!a || !b) return "";
  const mins = Math.round((b.getTime() - a.getTime()) / 60000);
  if (mins <= 0) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} hr ${m} min`;
  if (h) return `${h} hour${h === 1 ? "" : "s"}`;
  return `${m} min`;
}
function relativeTime(value?: string | null): string {
  const d = parseAny(value);
  if (!d) return "";
  const diff = Date.now() - d.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return fmtDate(value);
}

type ScheduleItem = {
  key: string;
  start: string;
  end: string;
  dateLabel: string;
  title: string;
  meta: string;
  status: string;
  statusKind: "scheduled" | "exam" | "progress";
};

function activityIcon(entityType: string, action: string): { icon: React.ReactNode; tone: string } {
  const hay = `${entityType} ${action}`.toLowerCase();
  if (hay.includes("student") || hay.includes("enroll") || hay.includes("regist")) {
    return { icon: <UserPlus size={15} />, tone: "accent" };
  }
  if (hay.includes("grade") || hay.includes("mark") || hay.includes("approv")) {
    return { icon: <CheckCircle size={15} />, tone: "gold" };
  }
  if (hay.includes("teacher") || hay.includes("instructor") || hay.includes("assign")) {
    return { icon: <ArrowLeftRight size={15} />, tone: "" };
  }
  if (hay.includes("announce") || hay.includes("notice") || hay.includes("post")) {
    return { icon: <FilePlus size={15} />, tone: "" };
  }
  return { icon: <History size={15} />, tone: "" };
}

export default function OverviewPage({ loading: parentLoading }: Props) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalSize, setModalSize] = useState<"normal" | "large" | "wide">("large");
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(() => async () => {});

  const loadData = async () => {
    try {
      const [ov, lk] = await Promise.all([
        apiRequest<Overview>("/dashboard/admin/overview"),
        apiRequest<AdminLookups>("/dashboard/admin/lookups").catch(() => null),
      ]);
      setOverview(ov);
      if (lk) setLookups(lk);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load overview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading || parentLoading) return <LoadingState message="Loading dashboard…" />;
  if (error) return <ErrorState message={error} />;
  if (!overview) return <ErrorState message="No overview data." />;

  const { kpis, upcomingExams, upcomingEvents, recentActivity } = overview;

  const openAddStudent = () => {
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));
    const currentYear = new Date().getFullYear();

    setModalTitle("Register New Student");
    setModalSubmit("Create Student Record");
    setModalSize("large");
    setModalSections([
      {
        title: "1. Personal Identification",
        description: "Student identity and basic personal records.",
        fields: [
          { name: "first_name", label: "First Name", required: true },
          { name: "middle_name", label: "Middle Name / Father's Name" },
          { name: "last_name", label: "Last Name / Grandfather's Name", required: true },
          {
            name: "student_number",
            label: "Student ID Number",
            placeholder: `SA-${currentYear}-XXXX`,
            required: true,
            defaultValue: `SA-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`,
          },
          {
            name: "gender",
            label: "Gender",
            type: "select",
            options: [
              { value: "female", label: "Female" },
              { value: "male", label: "Male" },
              { value: "other", label: "Other" },
              { value: "undisclosed", label: "Undisclosed" },
            ],
            defaultValue: "female",
          },
          { name: "date_of_birth", label: "Date of Birth", type: "date" },
          { name: "photo_url", label: "Student Photo URL", placeholder: "https://...", colSpan: 2 },
        ],
      },
      {
        title: "2. Contact Details",
        description: "Communication channels and residential address.",
        fields: [
          { name: "phone", label: "Primary Phone Number", placeholder: "+2519..." },
          { name: "email", label: "Email Address", type: "email" },
          { name: "address", label: "Current Residential Address", type: "textarea", colSpan: 2 },
        ],
      },
      {
        title: "3. Academic Placement",
        description: "Assign program, enrollment year, cohort class group, and active standing.",
        fields: [
          { name: "program_id", label: "Academic Program", type: "select", options: progOptions, required: true },
          { name: "enrollment_year", label: "Enrollment Year", type: "number", min: 2000, max: 2100, defaultValue: currentYear, required: true },
          { name: "class_group_id", label: "Class Cohort Group", type: "select", options: cgOptions },
          { name: "status", label: "Enrollment Status", type: "select", options: STATUS_OPTIONS, defaultValue: "active", required: true },
        ],
      },
      {
        title: "4. Portal Login Credentials",
        description: "Account creation credentials for student portal authentication.",
        fields: [
          { name: "username", label: "Portal Username", placeholder: "first.last (leave blank to auto-generate)" },
          { name: "password", label: "Initial Password", type: "password", defaultValue: "College@2026", required: true },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      const prog = lookups?.programs.find((p) => String(p.id) === v.program_id);
      await apiRequest("/dashboard/admin/students", {
        method: "POST",
        body: JSON.stringify({
          first_name: v.first_name,
          middle_name: v.middle_name || null,
          last_name: v.last_name,
          student_number: v.student_number,
          program_id: v.program_id ? Number(v.program_id) : undefined,
          program: prog ? prog.name : undefined,
          enrollment_year: v.enrollment_year ? Number(v.enrollment_year) : currentYear,
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
          date_of_birth: v.date_of_birth || null,
          gender: v.gender || null,
          phone: v.phone || null,
          email: v.email || null,
          address: v.address || null,
          status: v.status || "active",
          photo_url: v.photo_url || null,
          username: v.username || undefined,
          password: v.password || "College@2026",
        }),
      });
      setNotice(`Registered student ${v.first_name} ${v.last_name} (${v.student_number}).`);
      await loadData();
    });
    setModalOpen(true);
  };

  const openAddStaff = () => {
    const deptOptions = (lookups?.departments || []).map((d) => ({
      value: d.department_id,
      label: `${d.name} (${d.code})`,
    }));
    const curYear = new Date().getFullYear();

    setModalTitle("Register Faculty / Staff Member");
    setModalSubmit("Create Staff Profile");
    setModalSize("large");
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
          { name: "status", label: "Employment Status", type: "select", options: STAFF_STATUS_OPTIONS, defaultValue: "active", required: true },
        ],
      },
      {
        title: "3. Account Credentials",
        description: "Creates an admin/teacher account for system sign-in.",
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
      setNotice(`Registered staff member ${v.first_name} ${v.last_name} (${v.employee_number}).`);
      await loadData();
    });
    setModalOpen(true);
  };

  const openPublishNotice = () => {
    const deptOptions = (lookups?.departments || []).map((d) => ({ value: d.department_id, label: `${d.name} (${d.code})` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle("Post Official Announcement");
    setModalSubmit("Publish Announcement");
    setModalSize("large");
    setModalSections([
      {
        title: "Announcement Header & Scope",
        fields: [
          { name: "title", label: "Announcement Title", placeholder: "e.g. Workshop schedule revision for Semester 1", required: true, colSpan: 2 },
          {
            name: "audience",
            label: "Target Audience",
            type: "select",
            options: [
              { value: "everyone", label: "Everyone (Public & Campus)" },
              { value: "students", label: "Students Only" },
              { value: "teachers", label: "Faculty / Teachers Only" },
              { value: "staff", label: "Administrative Staff" },
            ],
            defaultValue: "everyone",
            required: true,
          },
          {
            name: "status",
            label: "Publication Status",
            type: "select",
            options: [
              { value: "draft", label: "Draft" },
              { value: "published", label: "Published (Live)" },
              { value: "archived", label: "Archived" },
            ],
            defaultValue: "published",
            required: true,
          },
          { name: "department_id", label: "Target Department (Optional filter)", type: "select", options: deptOptions },
          { name: "class_group_id", label: "Target Class Cohort (Optional filter)", type: "select", options: cgOptions },
          { name: "published_at", label: "Published Date", type: "datetime-local", defaultValue: new Date().toISOString().slice(0, 16) },
          { name: "expires_at", label: "Expiration Date", type: "datetime-local" },
          { name: "body", label: "Announcement Body Text", type: "textarea", required: true, colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/announcements", {
        method: "POST",
        body: JSON.stringify({
          title: v.title,
          body: v.body,
          audience: v.audience,
          status: v.status,
          published_at: v.published_at || null,
          expires_at: v.expires_at || null,
          department_id: v.department_id ? Number(v.department_id) : null,
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
        }),
      });
      setNotice(`Published announcement "${v.title}".`);
      await loadData();
    });
    setModalOpen(true);
  };

  const openManualEnrollment = () => {
    const studentOptions = (lookups?.students || []).map((s) => ({
      value: s.id,
      label: `${s.student_number} – ${s.name}`,
    }));
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
    const ayOptions = (lookups?.academicYears || []).map((ay) => ({ value: ay.id, label: `${ay.name} ${ay.is_current ? "★ Current" : ""}` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle("Enroll Student to Academic Program & Year");
    setModalSubmit("Create Academic Enrollment");
    setModalSize("large");
    setModalSections([
      {
        title: "Academic Enrollment Details",
        description: "Establishes a student's formal enrollment in an academic program, academic year, and cohort section.",
        fields: [
          { name: "student_id", label: "Student", type: "select", options: studentOptions, required: true, colSpan: 2 },
          { name: "program_id", label: "Program", type: "select", options: progOptions, required: true },
          { name: "academic_year_id", label: "Academic Year", type: "select", options: ayOptions, required: true },
          { name: "class_group_id", label: "Class Cohort Group", type: "select", options: cgOptions },
          { name: "level_number", label: "Academic Level", type: "number", min: 1, max: 4, defaultValue: 1, required: true },
          {
            name: "enrollment_status",
            label: "Enrollment Status",
            type: "select",
            options: [
              { value: "active", label: "Active" },
              { value: "completed", label: "Completed" },
              { value: "transferred", label: "Transferred" },
              { value: "withdrawn", label: "Withdrawn" },
              { value: "suspended", label: "Suspended" },
            ],
            defaultValue: "active",
            required: true,
          },
          { name: "start_date", label: "Start Date", type: "date" },
          { name: "end_date", label: "End Date", type: "date" },
          { name: "notes", label: "Enrollment Notes", type: "textarea", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/academic-enrollments", {
        method: "POST",
        body: JSON.stringify({
          student_id: Number(v.student_id),
          program_id: Number(v.program_id),
          academic_year_id: Number(v.academic_year_id),
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
          level_number: Number(v.level_number || 1),
          enrollment_status: v.enrollment_status || "active",
          start_date: v.start_date || null,
          end_date: v.end_date || null,
          notes: v.notes || null,
        }),
      });
      setNotice("Created student academic enrollment.");
      await loadData();
    });
    setModalOpen(true);
  };

  const quickActions = [
    { id: "add-student", label: "Register Student", subtitle: "New trainee admission & profile", icon: <UserPlus size={22} />, tone: "", onClick: openAddStudent },
    { id: "register-staff", label: "Register Staff", subtitle: "Create faculty or staff profile", icon: <BriefcaseBusiness size={22} />, tone: "alt", onClick: openAddStaff },
    { id: "manual-enrollment", label: "Manual Enrollment", subtitle: "Enroll student in program & year", icon: <ClipboardCheck size={22} />, tone: "alt", onClick: openManualEnrollment },
    { id: "publish-notice", label: "Create Announcement", subtitle: "Publish college-wide notice", icon: <Megaphone size={22} />, tone: "accent", onClick: openPublishNotice },
  ];

  /* Combine exams + events into one chronological schedule list. */
  const schedule: ScheduleItem[] = [
    ...upcomingEvents.map((ev) => ({
      key: `ev-${ev.eventId}`,
      start: ev.startsAt,
      end: ev.endsAt,
      dateLabel: fmtDate(ev.startsAt),
      title: ev.title,
      meta: [ev.eventType, ev.location].filter(Boolean).join(" • ") || "Academic calendar",
      status: "Scheduled",
      statusKind: "scheduled" as const,
    })),
    ...upcomingExams.map((ex) => ({
      key: `ex-${ex.scheduleId}`,
      start: `${ex.examDate}T${fmtTime(ex.startsAt)}`,
      end: `${ex.examDate}T${fmtTime(ex.endsAt)}`,
      dateLabel: fmtDate(ex.examDate),
      title: `${ex.courseCode} — ${ex.assessmentTitle}`,
      meta: [ex.courseTitle, ex.room].filter(Boolean).join(" • ") || "Exam",
      status: ex.status ? ex.status.charAt(0).toUpperCase() + ex.status.slice(1) : "Scheduled",
      statusKind: "exam" as const,
    })),
  ].sort((a, b) => (parseAny(a.start)?.getTime() ?? 0) - (parseAny(b.start)?.getTime() ?? 0));

  const todayLong = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="aov">
      {notice ? <div className="aov-notice" role="status">{notice}</div> : null}

      {/* Welcome banner */}
      <header className="aov-banner">
        <div className="aov-banner-main">
          <div className="aov-banner-eyebrow">
            <BadgeCheck size={18} aria-hidden="true" />
            TVET Operational Cockpit
          </div>
          <h1 className="aov-banner-title">Welcome, Administrator</h1>
          <p className="aov-banner-sub">Here's what's happening at your college.</p>
        </div>
        <div className="aov-ledger">
          <span className="aov-ledger-icon" aria-hidden="true"><CalendarDays size={22} /></span>
          <div>
            <span className="aov-ledger-label">Current Academic Ledger</span>
            <span className="aov-ledger-value">{todayLong}</span>
          </div>
        </div>
      </header>

      {/* KPI cards */}
      <section className="aov-kpis" aria-label="Institutional metrics">
        <article className="aov-kpi aov-kpi--a">
          <div className="aov-kpi-top">
            <div>
              <span className="aov-kpi-label">Total Students</span>
              <span className="aov-kpi-value">{kpis.students.toLocaleString()}</span>
            </div>
            <div className="aov-kpi-icon" aria-hidden="true"><Users size={22} /></div>
          </div>
          <div className="aov-kpi-foot">
            <span className="aov-kpi-chip">Active trainees</span>
            <span className="aov-kpi-sub">Total enrolled</span>
          </div>
        </article>

        <article className="aov-kpi aov-kpi--b">
          <div className="aov-kpi-top">
            <div>
              <span className="aov-kpi-label">Active Teachers</span>
              <span className="aov-kpi-value">{kpis.staff.toLocaleString()}</span>
            </div>
            <div className="aov-kpi-icon" aria-hidden="true"><BriefcaseBusiness size={22} /></div>
          </div>
          <div className="aov-kpi-foot">
            <span className="aov-kpi-chip">Teaching staff</span>
            <span className="aov-kpi-sub">Full &amp; adjunct</span>
          </div>
        </article>

        <article className="aov-kpi aov-kpi--c">
          <div className="aov-kpi-top">
            <div>
              <span className="aov-kpi-label">Active Courses</span>
              <span className="aov-kpi-value">{kpis.activeCourses.toLocaleString()}</span>
            </div>
            <div className="aov-kpi-icon" aria-hidden="true"><BookOpen size={22} /></div>
          </div>
          <div className="aov-kpi-foot">
            <span className="aov-kpi-chip">Open offerings</span>
            <span className="aov-kpi-sub">Active course offerings</span>
          </div>
        </article>

        <article className="aov-kpi aov-kpi--d">
          <div className="aov-kpi-top">
            <div>
              <span className="aov-kpi-label">Attendance Today</span>
              <span className="aov-kpi-value">{kpis.todayAttendanceRate == null ? "—" : `${kpis.todayAttendanceRate}%`}</span>
            </div>
            <div className="aov-kpi-icon" aria-hidden="true"><CalendarCheck size={22} /></div>
          </div>
          <div className="aov-kpi-foot">
            <span className="aov-kpi-chip">Today's rate</span>
            <span className="aov-kpi-sub">Across today's sessions</span>
          </div>
        </article>
      </section>

      {/* Quick actions */}
      <section aria-label="Administrative commands">
        <div className="aov-actions-head">
          <span>Administrative Commands</span>
          <span className="sep">•</span>
          <strong>Priority Operations</strong>
        </div>
        <div className="aov-action-grid">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`aov-action${action.tone ? ` aov-action--${action.tone}` : ""}`}
              onClick={action.onClick}
            >
              <span className="aov-action-icon" aria-hidden="true">{action.icon}</span>
              <span className="aov-action-body">
                <span className="aov-action-title">{action.label}</span>
                <span className="aov-action-sub">{action.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Two-column content */}
      <div className="aov-grid">
        <div className="aov-col aov-col--left">
          {/* Pending administrative attention (no data source in overview feed) */}
          <section className="aov-panel" aria-labelledby="aov-pending">
            <div className="aov-panel-head">
              <div className="aov-panel-titlewrap">
                <span className="aov-panel-icon" aria-hidden="true"><AlertCircle size={20} /></span>
                <h2 className="aov-panel-title" id="aov-pending">Pending Administrative Attention</h2>
              </div>
              <span className="aov-panel-meta">Action Items</span>
            </div>
            <div className="aov-empty">
              <span className="aov-empty-icon" aria-hidden="true"><CheckCircle size={24} /></span>
              <strong>No pending items in the current feed</strong>
              <span>The overview endpoint does not expose an administrative action queue. Pending sign-offs and compliance tasks are managed in their respective modules.</span>
            </div>
          </section>

          {/* Schedule */}
          <section className="aov-panel" aria-labelledby="aov-schedule">
            <div className="aov-panel-head">
              <div className="aov-panel-titlewrap">
                <span className="aov-panel-icon aov-panel-icon--espresso" aria-hidden="true"><CalendarDays size={20} /></span>
                <h2 className="aov-panel-title" id="aov-schedule">Academic &amp; Workshop Schedule</h2>
              </div>
              <span className="aov-panel-meta">{schedule.length} Session{schedule.length === 1 ? "" : "s"}</span>
            </div>
            {schedule.length === 0 ? (
              <div className="aov-empty">
                <span className="aov-empty-icon" aria-hidden="true"><CalendarDays size={24} /></span>
                <strong>No upcoming sessions</strong>
                <span>Scheduled classes, exams and calendar events will appear here.</span>
              </div>
            ) : (
              <div className="aov-sched">
                {schedule.map((item) => {
                  const dur = durationLabel(item.start, item.end);
                  const isAccent = item.statusKind === "progress";
                  return (
                    <div className="aov-sched-row" key={item.key}>
                      <div className="aov-sched-left">
                        <div className={`aov-sched-when${isAccent ? " aov-sched-when--accent" : ""}`}>
                          <span className="aov-sched-time">{fmtTimeRange(item.start.slice(11, 19) || item.start, item.end.slice(11, 19) || item.end)}</span>
                          {dur ? <span className="aov-sched-dur">{dur}</span> : null}
                        </div>
                        <div className="aov-sched-main">
                          <span className="aov-sched-title">{item.title}</span>
                          <span className="aov-sched-meta">{item.dateLabel}{item.meta ? ` • ${item.meta}` : ""}</span>
                        </div>
                      </div>
                      <div className="aov-sched-status">
                        <span className={`aov-pill aov-pill--${item.statusKind}`}>
                          {isAccent ? <span className="aov-pill-dot" aria-hidden="true" /> : null}
                          {item.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="aov-col aov-col--right">
          {/* Official notices (no data source in overview feed) */}
          <section className="aov-panel" aria-labelledby="aov-notices">
            <div className="aov-panel-head">
              <div className="aov-panel-titlewrap">
                <span className="aov-panel-icon" aria-hidden="true"><Megaphone size={20} /></span>
                <h2 className="aov-panel-title" id="aov-notices">Official College Notices</h2>
              </div>
              <span className="aov-panel-meta">Notices</span>
            </div>
            <div className="aov-empty">
              <span className="aov-empty-icon" aria-hidden="true"><Megaphone size={24} /></span>
              <strong>No notices in the overview feed</strong>
              <span>Published announcements are available in the Announcements module; the overview endpoint does not include notice content.</span>
            </div>
          </section>

          {/* Recent administrative activity */}
          <section className="aov-panel" aria-labelledby="aov-activity">
            <div className="aov-panel-head">
              <div className="aov-panel-titlewrap">
                <span className="aov-panel-icon aov-panel-icon--espresso" aria-hidden="true"><History size={20} /></span>
                <h2 className="aov-panel-title" id="aov-activity">Recent Administrative Activity</h2>
              </div>
              <span className="aov-panel-meta">Audit Stream</span>
            </div>
            {recentActivity.length === 0 ? (
              <div className="aov-empty">
                <span className="aov-empty-icon" aria-hidden="true"><History size={24} /></span>
                <strong>No recent activity</strong>
                <span>The audit log is empty.</span>
              </div>
            ) : (
              <div className="aov-activity">
                {recentActivity.map((a) => {
                  const { icon, tone } = activityIcon(a.entityType, a.action);
                  const detail = `${a.entityType}${a.entityId ? ` #${a.entityId}` : ""}${a.actor ? ` · ${a.actor}` : ""}`;
                  return (
                    <div className="aov-activity-row" key={a.id}>
                      <div className={`aov-activity-icon${tone ? ` aov-activity-icon--${tone}` : ""}`} aria-hidden="true">{icon}</div>
                      <div className="aov-activity-body">
                        <span className="aov-activity-title">{a.action}</span>
                        <span className="aov-activity-text">{detail}</span>
                        <span className="aov-activity-time">{relativeTime(a.createdAt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Compliance badge (static institutional mark) */}
          <div className="aov-compliance">
            <div className="aov-compliance-left">
              <span className="aov-compliance-icon" aria-hidden="true"><School size={24} /></span>
              <div>
                <div className="aov-compliance-title">National TVET Framework Compliance</div>
                <div className="aov-compliance-sub">Ethiopian Occupational Standard (EOS) Level I–IV certified</div>
              </div>
            </div>
            <span className="aov-compliance-verified" aria-hidden="true"><ShieldCheck size={20} /></span>
          </div>
        </div>
      </div>

      <AdminCrudModal
        open={modalOpen}
        title={modalTitle}
        submitLabel={modalSubmit}
        sections={modalSections}
        size={modalSize}
        onClose={() => setModalOpen(false)}
        onSubmit={modalHandler}
      />
    </div>
  );
}