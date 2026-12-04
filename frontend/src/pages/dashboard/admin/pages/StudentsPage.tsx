import React, { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  Download,
  GraduationCap,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  User,
  Users,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudSection } from "../components/AdminCrudModal";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { AdminLookups } from "../adminUtils";
import "../../../../styles/dashboard/admin/students.css";

type Tab = "students" | "academic_enrollments" | "admissions" | "import";

type Student = {
  id: number;
  studentNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  name: string;
  program: string;
  programId: number | null;
  departmentId: number | null;
  departmentName: string | null;
  enrollmentYear: number | null;
  classGroupId: number | null;
  classGroupName: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: string;
  photoUrl: string | null;
};

type Profile = {
  student: Student;
  academicEnrollments: Array<{
    id: number;
    programName: string | null;
    academicYearName: string | null;
    classGroupName: string | null;
    levelNumber: number;
    enrollmentStatus: string;
    startDate: string | null;
    endDate: string | null;
    notes: string | null;
  }>;
};

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "graduated", label: "Graduated" },
  { value: "suspended", label: "Suspended" },
  { value: "withdrawn", label: "Withdrawn" },
];

const PAGE_SIZE = 6;

function initialsOf(s: Student): string {
  const a = s.firstName?.[0] ?? "";
  const b = s.lastName?.[0] ?? "";
  return `${a}${b}`.toUpperCase() || "SA";
}
function statusLabel(status: string): string {
  const map: Record<string, string> = { on_leave: "On Leave", in_progress: "In Progress" };
  return map[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
}
function statusClass(status: string): string {
  return `ast-status--${status}`;
}
const deptKey = (s: Student) => `${s.departmentId ?? "x"}|${s.departmentName || "Unassigned"}`;
const classKey = (s: Student) => `${s.classGroupId ?? "x"}|${s.classGroupName || s.program || "Unassigned"}`;

export default function StudentsPage({
  data: _data,
  loading: parentLoading,
  query,
  setQuery,
  onDelete,
}: {
  data: any;
  loading: boolean;
  query: string;
  setQuery: (v: string) => void;
  onDelete: (sn: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<Tab>("students");
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [academicEnrollments, setAcademicEnrollments] = useState<any[]>([]);
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters (client-side)
  const [deptFilter, setDeptFilter] = useState(""); // departmentId
  const [programFilter, setProgramFilter] = useState(""); // programId
  const [classFilter, setClassFilter] = useState(""); // classGroupId
  const [statusFilter, setStatusFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [treeFilter, setTreeFilter] = useState("");
  const [expandedDepts, setExpandedDepts] = useState<Set<string>>(new Set());
  const [selectedDeptKey, setSelectedDeptKey] = useState<string | null>(null);
  const [selectedClassKey, setSelectedClassKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ kind: Tab; id: any; label: string } | null>(null);

  // Student profile modal
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  // Import
  const [importRows, setImportRows] = useState("");
  const [importResult, setImportResult] = useState<any>(null);
  const [importing, setImporting] = useState(false);

  const loadLookups = async () => {
    try {
      const l = await apiRequest<AdminLookups>("/dashboard/admin/lookups");
      setLookups(l);
    } catch {
    }
  };

  const loadStudents = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ students: any[]; total: number }>("/dashboard/admin/students?limit=200");
      setStudents(
        (res.students || []).map((s) => ({
          id: s.id,
          studentNumber: s.studentNumber,
          firstName: s.firstName,
          middleName: s.middleName,
          lastName: s.lastName,
          name: s.name,
          program: s.program,
          programId: s.programId,
          departmentId: s.departmentId ?? null,
          departmentName: s.departmentName ?? null,
          enrollmentYear: s.enrollmentYear,
          classGroupId: s.classGroupId,
          classGroupName: s.classGroupName,
          dateOfBirth: s.dateOfBirth,
          gender: s.gender,
          phone: s.phone,
          email: s.email,
          address: s.address,
          status: s.status,
          photoUrl: s.photoUrl || null,
        })),
      );
      setTotal(res.total ?? (res.students || []).length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load students.");
    } finally {
      setLoading(false);
    }
  };

  const loadAcademicEnrollments = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ enrollments: any[] }>("/dashboard/admin/academic-enrollments");
      setAcademicEnrollments(res.enrollments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load academic enrollments.");
    } finally {
      setLoading(false);
    }
  };

  const loadAdmissions = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ admissions: any[] }>("/dashboard/admin/admissions");
      setAdmissions(res.admissions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load admissions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLookups();
    loadStudents();
  }, []);

  useEffect(() => {
    if (activeTab === "academic_enrollments") loadAcademicEnrollments();
    else if (activeTab === "admissions") loadAdmissions();
  }, [activeTab]);

  useEffect(() => {
    setPage(1);
  }, [query, deptFilter, programFilter, classFilter, statusFilter, genderFilter, selectedDeptKey, selectedClassKey]);

  // Student CRUD
  const openAddStudent = () => {
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));
    const currentYear = new Date().getFullYear();

    setModalTitle("Register New Student");
    setModalSubmit("Create Student Record");
    setModalSections([
      {
        title: "1. Personal Identification",
        description: "Student identity and basic personal records.",
        fields: [
          { name: "first_name", label: "First Name", required: true },
          { name: "middle_name", label: "Middle Name / Father's Name" },
          { name: "last_name", label: "Last Name / Grandfather's Name", required: true },
          { name: "student_number", label: "Student ID Number", placeholder: `SA-${currentYear}-XXXX`, required: true, defaultValue: `SA-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}` },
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
      await loadStudents();
      await loadLookups();
    });
    setModalOpen(true);
  };

  const openEditStudent = (s: Student) => {
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle(`Edit Student: ${s.studentNumber}`);
    setModalSubmit("Save Student Changes");
    setModalSections([
      {
        title: "1. Personal Identification",
        fields: [
          { name: "first_name", label: "First Name", defaultValue: s.firstName, required: true },
          { name: "middle_name", label: "Middle Name", defaultValue: s.middleName || "" },
          { name: "last_name", label: "Last Name", defaultValue: s.lastName, required: true },
          { name: "student_number", label: "Student Number", defaultValue: s.studentNumber, required: true },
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
            defaultValue: s.gender || "",
          },
          { name: "date_of_birth", label: "Date of Birth", type: "date", defaultValue: s.dateOfBirth ? s.dateOfBirth.slice(0, 10) : "" },
          { name: "photo_url", label: "Photo URL", defaultValue: s.photoUrl || "", colSpan: 2 },
        ],
      },
      {
        title: "2. Contact Details",
        fields: [
          { name: "phone", label: "Phone", defaultValue: s.phone || "" },
          { name: "email", label: "Email", type: "email", defaultValue: s.email || "" },
          { name: "address", label: "Address", type: "textarea", defaultValue: s.address || "", colSpan: 2 },
        ],
      },
      {
        title: "3. Academic Placement",
        fields: [
          { name: "program_id", label: "Program", type: "select", options: progOptions, defaultValue: s.programId ?? "" },
          { name: "enrollment_year", label: "Enrollment Year", type: "number", defaultValue: s.enrollmentYear ?? "" },
          { name: "class_group_id", label: "Class Cohort Group", type: "select", options: cgOptions, defaultValue: s.classGroupId ?? "" },
          { name: "status", label: "Status", type: "select", options: STATUS_OPTIONS, defaultValue: s.status, required: true },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      const prog = lookups?.programs.find((p) => String(p.id) === v.program_id);
      await apiRequest(`/dashboard/admin/students/${encodeURIComponent(s.studentNumber)}`, {
        method: "PUT",
        body: JSON.stringify({
          first_name: v.first_name,
          middle_name: v.middle_name || null,
          last_name: v.last_name,
          student_number: v.student_number,
          program_id: v.program_id ? Number(v.program_id) : null,
          program: prog ? prog.name : undefined,
          enrollment_year: v.enrollment_year ? Number(v.enrollment_year) : null,
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
          date_of_birth: v.date_of_birth || null,
          gender: v.gender || null,
          phone: v.phone || null,
          email: v.email || null,
          address: v.address || null,
          status: v.status,
          photo_url: v.photo_url || null,
        }),
      });
      await loadStudents();
    });
    setModalOpen(true);
  };

  const openProfile = async (s: Student) => {
    setProfileOpen(true);
    setProfileLoading(true);
    setProfile(null);
    try {
      const res = await apiRequest<Profile>(`/dashboard/admin/students/${encodeURIComponent(s.studentNumber)}`);
      setProfile(res);
    } catch {
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  };

  // Academic Enrollments CRUD
  const openAddAcademicEnrollment = () => {
    const studentOptions = (lookups?.students || students).map((s) => ({
      value: s.id,
      label: `${(s as any).student_number || (s as any).studentNumber} – ${s.name || `${(s as any).firstName} ${(s as any).lastName}`}`,
    }));
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
    const ayOptions = (lookups?.academicYears || []).map((ay) => ({ value: ay.id, label: `${ay.name} ${ay.is_current ? "★ Current" : ""}` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle("Enroll Student to Academic Program & Year");
    setModalSubmit("Create Academic Enrollment");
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
      await loadAcademicEnrollments();
    });
    setModalOpen(true);
  };

  const openEditAcademicEnrollment = (ae: any) => {
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));
    const ayOptions = (lookups?.academicYears || []).map((ay) => ({ value: ay.id, label: `${ay.name} ${ay.is_current ? "★ Current" : ""}` }));
    const cgOptions = (lookups?.classGroups || []).map((cg) => ({ value: cg.class_group_id, label: `${cg.group_name} (${cg.section_code})` }));

    setModalTitle(`Edit Academic Enrollment for ${ae.student_name}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Enrollment Details",
        fields: [
          { name: "program_id", label: "Program", type: "select", options: progOptions, defaultValue: ae.program_id, required: true },
          { name: "academic_year_id", label: "Academic Year", type: "select", options: ayOptions, defaultValue: ae.academic_year_id, required: true },
          { name: "class_group_id", label: "Class Cohort Group", type: "select", options: cgOptions, defaultValue: ae.class_group_id ?? "" },
          { name: "level_number", label: "Academic Level", type: "number", min: 1, max: 4, defaultValue: ae.level_number, required: true },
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
            defaultValue: ae.enrollment_status,
            required: true,
          },
          { name: "start_date", label: "Start Date", type: "date", defaultValue: ae.start_date ? ae.start_date.slice(0, 10) : "" },
          { name: "end_date", label: "End Date", type: "date", defaultValue: ae.end_date ? ae.end_date.slice(0, 10) : "" },
          { name: "notes", label: "Notes", type: "textarea", defaultValue: ae.notes || "", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest(`/dashboard/admin/academic-enrollments/${ae.academic_enrollment_id}`, {
        method: "PUT",
        body: JSON.stringify({
          program_id: Number(v.program_id),
          academic_year_id: Number(v.academic_year_id),
          class_group_id: v.class_group_id ? Number(v.class_group_id) : null,
          level_number: Number(v.level_number),
          enrollment_status: v.enrollment_status,
          start_date: v.start_date || null,
          end_date: v.end_date || null,
          notes: v.notes || null,
        }),
      });
      await loadAcademicEnrollments();
    });
    setModalOpen(true);
  };

  // Admissions CRUD
  const openAddAdmission = () => {
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));

    setModalTitle("Record Prospective Student Application");
    setModalSubmit("Save Application");
    setModalSections([
      {
        title: "Applicant Information",
        fields: [
          { name: "first_name", label: "First Name", required: true },
          { name: "last_name", label: "Last Name", required: true },
          { name: "phone", label: "Phone Number", required: true },
          { name: "email", label: "Email Address", type: "email" },
          { name: "date_of_birth", label: "Date of Birth", type: "date" },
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
          },
          { name: "address", label: "Residential Address", type: "textarea", colSpan: 2 },
        ],
      },
      {
        title: "Academic Background & Program Choice",
        fields: [
          { name: "program_id", label: "Desired Program", type: "select", options: progOptions, required: true },
          { name: "previous_education", label: "Previous Education / High School", placeholder: "e.g. Grade 10 / Grade 12 completed" },
          {
            name: "application_status",
            label: "Application Status",
            type: "select",
            options: [
              { value: "submitted", label: "Submitted" },
              { value: "under_review", label: "Under Review" },
              { value: "accepted", label: "Accepted" },
              { value: "rejected", label: "Rejected" },
              { value: "enrolled", label: "Enrolled" },
            ],
            defaultValue: "submitted",
            required: true,
          },
          { name: "review_note", label: "Reviewer Note / Admission Comments", type: "textarea", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest("/dashboard/admin/admissions", {
        method: "POST",
        body: JSON.stringify({
          first_name: v.first_name,
          last_name: v.last_name,
          phone: v.phone,
          email: v.email || null,
          date_of_birth: v.date_of_birth || null,
          gender: v.gender || null,
          address: v.address || null,
          program_id: Number(v.program_id),
          previous_education: v.previous_education || null,
          application_status: v.application_status || "submitted",
          review_note: v.review_note || null,
        }),
      });
      await loadAdmissions();
    });
    setModalOpen(true);
  };

  const openEditAdmission = (adm: any) => {
    const progOptions = (lookups?.programs || []).map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }));

    setModalTitle(`Review Application: ${adm.application_number}`);
    setModalSubmit("Save Application Status");
    setModalSections([
      {
        title: "Applicant Information",
        fields: [
          { name: "first_name", label: "First Name", defaultValue: adm.first_name, required: true },
          { name: "last_name", label: "Last Name", defaultValue: adm.last_name, required: true },
          { name: "phone", label: "Phone", defaultValue: adm.phone, required: true },
          { name: "email", label: "Email", defaultValue: adm.email || "" },
          { name: "date_of_birth", label: "Date of Birth", type: "date", defaultValue: adm.date_of_birth ? adm.date_of_birth.slice(0, 10) : "" },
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
            defaultValue: adm.gender || "",
          },
          { name: "address", label: "Address", type: "textarea", defaultValue: adm.address || "", colSpan: 2 },
        ],
      },
      {
        title: "Admission Evaluation",
        fields: [
          { name: "program_id", label: "Program", type: "select", options: progOptions, defaultValue: adm.program_id, required: true },
          { name: "previous_education", label: "Previous Education", defaultValue: adm.previous_education || "" },
          {
            name: "application_status",
            label: "Status",
            type: "select",
            options: [
              { value: "submitted", label: "Submitted" },
              { value: "under_review", label: "Under Review" },
              { value: "accepted", label: "Accepted" },
              { value: "rejected", label: "Rejected" },
              { value: "enrolled", label: "Enrolled" },
            ],
            defaultValue: adm.application_status,
            required: true,
          },
          { name: "review_note", label: "Review Note", type: "textarea", defaultValue: adm.review_note || "", colSpan: 2 },
        ],
      },
    ]);

    setModalHandler(() => async (v: Record<string, string>) => {
      await apiRequest(`/dashboard/admin/admissions/${adm.id}`, {
        method: "PUT",
        body: JSON.stringify({
          first_name: v.first_name,
          last_name: v.last_name,
          phone: v.phone,
          email: v.email || null,
          date_of_birth: v.date_of_birth || null,
          gender: v.gender || null,
          address: v.address || null,
          program_id: Number(v.program_id),
          previous_education: v.previous_education || null,
          application_status: v.application_status,
          review_note: v.review_note || null,
        }),
      });
      await loadAdmissions();
    });
    setModalOpen(true);
  };

  // Deletion confirm
  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    const { kind, id } = toDelete;
    if (kind === "students") {
      onDelete(id);
      await apiRequest(`/dashboard/admin/students/${encodeURIComponent(id)}`, { method: "DELETE" });
      await loadStudents();
    } else if (kind === "academic_enrollments") {
      await apiRequest(`/dashboard/admin/academic-enrollments/${id}`, { method: "DELETE" });
      await loadAcademicEnrollments();
    } else if (kind === "admissions") {
      await apiRequest(`/dashboard/admin/admissions/${id}`, { method: "DELETE" });
      await loadAdmissions();
    }
    setConfirmOpen(false);
    setToDelete(null);
  };

  // CSV Import handler
  const handleExecuteImport = async () => {
    if (!importRows.trim()) return;
    setImporting(true);
    setImportResult(null);
    try {
      const lines = importRows.split("\n").filter((l) => l.trim().length > 0);
      const rows = lines.map((line) => {
        const parts = line.split(",").map((p) => p.trim());
        return {
          first_name: parts[0] || "",
          last_name: parts[1] || "",
          student_number: parts[2] || `SA-2026-${Math.floor(1000 + Math.random() * 9000)}`,
          program: parts[3] || undefined,
          enrollment_year: parts[4] ? Number(parts[4]) : 2026,
          gender: parts[5] || undefined,
          email: parts[6] || undefined,
          phone: parts[7] || undefined,
        };
      });
      const res = await apiRequest<any>("/dashboard/admin/students/import", {
        method: "POST",
        body: JSON.stringify({ rows, dryRun: false }),
      });
      setImportResult(res);
      await loadStudents();
    } catch (err: any) {
      setImportResult({ error: err.message });
    } finally {
      setImporting(false);
    }
  };

  // ---- derived: departments / classes hierarchy ----
  const hierarchy = useMemo(() => {
    const map = new Map<string, { id: number | null; name: string; count: number; classes: Map<string, { id: number | null; name: string; count: number }> }>();
    for (const s of students) {
      const dKey = deptKey(s);
      if (!map.has(dKey)) {
        map.set(dKey, { id: s.departmentId, name: s.departmentName || "Unassigned", count: 0, classes: new Map() });
      }
      const d = map.get(dKey)!;
      d.count += 1;
      const cKey = classKey(s);
      if (!d.classes.has(cKey)) {
        d.classes.set(cKey, { id: s.classGroupId, name: s.classGroupName || s.program || "Unassigned", count: 0 });
      }
      d.classes.get(cKey)!.count += 1;
    }
    return Array.from(map.entries())
      .map(([key, v]) => ({ key, ...v, classes: Array.from(v.classes.entries()).map(([ck, cv]) => ({ key: ck, ...cv })) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [students]);

  const deptCount = hierarchy.length;
  const classCount = useMemo(() => new Set(students.map((s) => s.classGroupId ?? classKey(s))).size, [students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (deptFilter && String(s.departmentId ?? "") !== deptFilter && (s.departmentName || "Unassigned") !== deptFilter) return false;
      if (programFilter && String(s.programId ?? "") !== programFilter) return false;
      if (classFilter && String(s.classGroupId ?? "") !== classFilter && (s.classGroupName || s.program || "Unassigned") !== classFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (genderFilter && (s.gender || "") !== genderFilter) return false;
      if (selectedDeptKey && deptKey(s) !== selectedDeptKey) return false;
      if (selectedClassKey && classKey(s) !== selectedClassKey) return false;
      if (q) {
        const hay = `${s.studentNumber} ${s.name} ${s.email ?? ""} ${s.phone ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, query, deptFilter, programFilter, classFilter, statusFilter, genderFilter, selectedDeptKey, selectedClassKey]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const selectedDeptName = selectedDeptKey ? selectedDeptKey.split("|")[1] : null;
  const selectedClassName = selectedClassKey ? selectedClassKey.split("|")[1] : null;

  const toggleDept = (key: string) => {
    setExpandedDepts((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectClass = (dKey: string, cKey: string) => {
    setSelectedClassKey((prev) => (prev === cKey ? null : cKey));
    setSelectedDeptKey(dKey);
  };

  const clearDirectoryFilters = () => {
    setQuery("");
    setDeptFilter("");
    setProgramFilter("");
    setClassFilter("");
    setStatusFilter("");
    setGenderFilter("");
    setSelectedDeptKey(null);
    setSelectedClassKey(null);
  };

  const exportRoster = () => {
    const header = ["Student ID", "Name", "Gender", "Phone", "Email", "Program", "Class", "Status"];
    const lines = filtered.map((s) =>
      [s.studentNumber, s.name, s.gender ?? "", s.phone ?? "", s.email ?? "", s.program, s.classGroupName ?? "", s.status]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `section-roster-${selectedClassName ?? "all"}.csv`.replace(/\s+/g, "-");
    a.click();
    URL.revokeObjectURL(url);
  };

  // Other-tab columns (unchanged behaviour)
  const academicEnrollmentColumns: Column<any>[] = [
    { key: "student_number", label: "Student ID", sortable: true, render: (r) => <strong>{r.student_number}</strong> },
    { key: "student_name", label: "Student Name", sortable: true },
    { key: "program_name", label: "Program", render: (r) => r.program_name || r.program_code },
    { key: "academic_year_name", label: "Academic Year" },
    { key: "class_group_name", label: "Class Group", render: (r) => r.class_group_name || "—" },
    { key: "level_number", label: "Level", render: (r) => `Level ${r.level_number}` },
    { key: "enrollment_status", label: "Status", render: (r) => <StatusBadge label={r.enrollment_status} tone={r.enrollment_status === "active" ? "success" : r.enrollment_status === "completed" ? "info" : "neutral"} /> },
    { key: "start_date", label: "Start Date", render: (r) => r.start_date ? new Date(r.start_date).toLocaleDateString() : "—" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditAcademicEnrollment(r)}>Edit</button>
          <button type="button" className="sa-button sa-button-outline" style={{ color: "var(--ds-bad)" }} onClick={() => { setToDelete({ kind: "academic_enrollments", id: r.academic_enrollment_id, label: `${r.student_name} (${r.program_name})` }); setConfirmOpen(true); }}>Delete</button>
        </span>
      ),
    },
  ];

  const admissionColumns: Column<any>[] = [
    { key: "application_number", label: "Application #", sortable: true, render: (r) => <strong>{r.application_number}</strong> },
    { key: "applicant_name", label: "Applicant Name", sortable: true },
    { key: "phone", label: "Phone" },
    { key: "program_name", label: "Program Applied" },
    { key: "application_status", label: "Status", render: (r) => <StatusBadge label={r.application_status} tone={r.application_status === "accepted" || r.application_status === "enrolled" ? "success" : r.application_status === "under_review" ? "warning" : "neutral"} /> },
    { key: "submitted_at", label: "Submitted", render: (r) => r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : "—" },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditAdmission(r)}>Review / Edit</button>
          <button type="button" className="sa-button sa-button-outline" style={{ color: "var(--ds-bad)" }} onClick={() => { setToDelete({ kind: "admissions", id: r.id, label: `${r.applicant_name} (${r.application_number})` }); setConfirmOpen(true); }}>Delete</button>
        </span>
      ),
    },
  ];

  if (loading && students.length === 0 && !profileOpen && activeTab === "students") {
    return <LoadingState message="Loading student records…" />;
  }

  return (
    <div className="ast">
      {/* Header */}
      <div className="ast-header">
        <div>
          <div className="ast-crumb">
            <span>Institutional Registry</span>
            <ChevronRight size={14} aria-hidden="true" />
            <span className="cur">Trainee Records</span>
          </div>
          <h1 className="ast-title">Students</h1>
          <p className="ast-sub">Manage student records, vocational tracking, and academic enrollment.</p>
        </div>
        <div className="ast-actions">
          <div className="ast-search">
            <span className="ast-search-icon" aria-hidden="true"><Search size={18} /></span>
            <input
              type="search"
              placeholder="Global search across all departments…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search students"
            />
          </div>
          <button type="button" className="ast-btn ast-btn--primary" onClick={openAddStudent}>
            <Plus size={18} aria-hidden="true" /> Register Student
          </button>
        </div>
      </div>

      {/* KPI strip (students tab only) */}
      {activeTab === "students" && (
        <div className="ast-kpis">
          <div className="ast-kpi">
            <div>
              <span className="ast-kpi-label">Total Students</span>
              <span className="ast-kpi-value">{total.toLocaleString()}</span>
              <span className="ast-kpi-sub">Regular TVET programs</span>
            </div>
            <div className="ast-kpi-icon" aria-hidden="true"><GraduationCap size={24} /></div>
          </div>
          <div className="ast-kpi">
            <div>
              <span className="ast-kpi-label">Vocational Departments</span>
              <span className="ast-kpi-value">{deptCount}</span>
              <span className="ast-kpi-sub">Active faculties</span>
            </div>
            <div className="ast-kpi-icon" aria-hidden="true"><Building2 size={24} /></div>
          </div>
          <div className="ast-kpi">
            <div>
              <span className="ast-kpi-label">Active Cohort Classes</span>
              <span className="ast-kpi-value">{classCount}</span>
              <span className="ast-kpi-sub">Levels I through IV</span>
            </div>
            <div className="ast-kpi-icon" aria-hidden="true"><Users size={24} /></div>
          </div>
        </div>
      )}

      {/* Secondary registry tabs */}
      <div className="ast-tabs" role="tablist" aria-label="Student registries">
        {([
          ["students", `Students (${students.length})`],
          ["academic_enrollments", `Program Enrollments (${academicEnrollments.length})`],
          ["admissions", `Admissions (${admissions.length})`],
          ["import", "Batch CSV Import"],
        ] as Array<[Tab, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            className={`ast-tab${activeTab === id ? " ast-tab--active" : ""}`}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <ErrorState message={error} />}

      {/* Students explorer */}
      {activeTab === "students" && (
        <div className="ast-explorer">
          {/* Left: hierarchy browser */}
          <aside className="ast-tree" aria-label="Academic structure">
            <div className="ast-tree-head">
              <div className="ast-tree-titlewrap">
                <div className="ast-tree-title">
                  <SlidersHorizontal size={18} aria-hidden="true" />
                  Academic Structure
                </div>
                <span className="ast-tree-count">{deptCount} Depts</span>
              </div>
              <div className="ast-tree-filter">
                <span className="ast-tree-filter-icon" aria-hidden="true"><Search size={16} /></span>
                <input
                  type="text"
                  placeholder="Filter depts or classes…"
                  value={treeFilter}
                  onChange={(e) => setTreeFilter(e.target.value)}
                  aria-label="Filter departments or classes"
                />
              </div>
            </div>

            <div className="ast-tree-body">
              {hierarchy.length === 0 ? (
                <p className="ast-empty" style={{ padding: "1rem" }}>No departments to show.</p>
              ) : (
                hierarchy
                  .filter((d) => {
                    if (!treeFilter.trim()) return true;
                    const q = treeFilter.trim().toLowerCase();
                    return d.name.toLowerCase().includes(q) || d.classes.some((c) => c.name.toLowerCase().includes(q));
                  })
                  .map((d) => {
                    const open = expandedDepts.has(d.key) || !!treeFilter.trim();
                    const visibleClasses = d.classes.filter((c) => !treeFilter.trim() || d.name.toLowerCase().includes(treeFilter.trim().toLowerCase()) || c.name.toLowerCase().includes(treeFilter.trim().toLowerCase()));
                    return (
                      <div className="ast-dept" key={d.key}>
                        <button
                          type="button"
                          className={`ast-dept-btn${open ? " is-open" : ""}`}
                          onClick={() => toggleDept(d.key)}
                          aria-expanded={open}
                        >
                          <span className="ast-dept-name">
                            {open ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
                            <span className="label">{d.name}</span>
                          </span>
                          <span className="ast-dept-count">{d.count}</span>
                        </button>
                        {open && (
                          <div className="ast-classes">
                            {visibleClasses.map((c) => {
                              const active = selectedClassKey === c.key;
                              return (
                                <button
                                  key={c.key}
                                  type="button"
                                  className={`ast-class${active ? " is-active" : ""}`}
                                  onClick={() => selectClass(d.key, c.key)}
                                >
                                  <span className="ast-class-name">{c.name}</span>
                                  <span className="ast-class-count">{c.count}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>

            <div className="ast-tree-foot">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <ShieldCheck size={16} aria-hidden="true" /> Federal MoLS Standard
              </span>
              <span className="reg">{new Date().getFullYear()}/{String(new Date().getFullYear() + 1).slice(2)} Reg.</span>
            </div>
          </aside>

          {/* Right: directory */}
          <section className="ast-directory" aria-label="Student directory">
            <div className="ast-dir-head">
              <div className="ast-dir-topline">
                <div className="ast-dir-crumb">
                  <span className="cur">{selectedDeptName || "All Departments"}</span>
                  {selectedClassName ? (
                    <>
                      <ChevronRight size={14} aria-hidden="true" />
                      <span className="cur">{selectedClassName}</span>
                    </>
                  ) : (
                    <>
                      <ChevronRight size={14} aria-hidden="true" />
                      <span>All Classes</span>
                    </>
                  )}
                </div>
                <div className="ast-dir-actions">
                  <button type="button" className="ast-btn ast-btn--sm" onClick={exportRoster} title="Export section roster">
                    <Download size={16} aria-hidden="true" /> Export Roster
                  </button>
                  <button type="button" className="ast-btn ast-btn--sm" onClick={() => window.print()} title="Print class sheet">
                    <Printer size={16} aria-hidden="true" /> Print Sheet
                  </button>
                </div>
              </div>
              <div className="ast-ribbon">
                <span className="ast-ribbon-item ast-ribbon-item--strong">
                  <Users size={16} aria-hidden="true" /> {filtered.length} Trainee{filtered.length === 1 ? "" : "s"}
                </span>
                {selectedClassName ? (
                  <span className="ast-ribbon-item ast-ribbon-item--strong">
                    <BookOpen size={16} aria-hidden="true" /> {selectedDeptName}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="ast-filters">
              <div className="ast-search">
                <span className="ast-search-icon" aria-hidden="true"><Search size={16} /></span>
                <input
                  type="search"
                  placeholder="Search trainee name or ID…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search within directory"
                />
              </div>
              <div className="ast-filter-group">
                <span className="ast-filter-pill">
                  Status:
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                    <option value="">All Statuses</option>
                    {STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </span>
                <span className="ast-filter-pill">
                  Gender:
                  <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} aria-label="Filter by gender">
                    <option value="">All Trainees</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="undisclosed">Undisclosed</option>
                  </select>
                </span>
                <span className="ast-filter-pill">
                  Program:
                  <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} aria-label="Filter by program">
                    <option value="">All Programs</option>
                    {(lookups?.programs || []).map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </span>
                {(query || deptFilter || programFilter || classFilter || statusFilter || genderFilter || selectedDeptKey || selectedClassKey) ? (
                  <button type="button" className="ast-btn ast-btn--sm" onClick={clearDirectoryFilters}>Clear</button>
                ) : null}
              </div>
            </div>

            {pageRows.length === 0 ? (
              <div className="ast-empty">
                <Search size={28} aria-hidden="true" />
                <strong>No student records found</strong>
                <span>Try adjusting the search or filters, or select a different class from the academic structure.</span>
              </div>
            ) : (
              <div className="ast-table-wrap">
                <table className="ast-table">
                  <thead>
                    <tr>
                      <th scope="col">Student ID</th>
                      <th scope="col">Trainee Name</th>
                      <th scope="col">Gender</th>
                      <th scope="col">Phone Number</th>
                      <th scope="col">Status</th>
                      <th scope="col" style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((s, i) => (
                      <tr key={s.id} onClick={() => openProfile(s)}>
                        <td className="ast-id">{s.studentNumber}</td>
                        <td>
                          <div className="ast-person">
                            <div className={`ast-avatar${i % 3 === 1 ? " ast-avatar--alt" : i % 3 === 2 ? " ast-avatar--muted" : ""}`} aria-hidden="true">
                              {s.photoUrl ? <img src={s.photoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "var(--ast-r)" }} /> : initialsOf(s)}
                            </div>
                            <div className="ast-person-info">
                              <span className="ast-person-name">{s.name}</span>
                              <span className="ast-person-addr">{s.address || s.program || "—"}</span>
                            </div>
                          </div>
                        </td>
                        <td>{s.gender ? s.gender.charAt(0).toUpperCase() + s.gender.slice(1) : "—"}</td>
                        <td className="ast-phone">{s.phone || "—"}</td>
                        <td><span className={`ast-status ${statusClass(s.status)}`}><span className="dot" aria-hidden="true" />{statusLabel(s.status)}</span></td>
                        <td>
                          <div className="ast-row-actions" onClick={(e) => e.stopPropagation()}>
                            <button type="button" className="ast-view-btn" onClick={() => openProfile(s)}>
                              <BadgeCheck size={14} aria-hidden="true" /> View
                            </button>
                            <button type="button" className="ast-icon-btn" title="Edit student" aria-label={`Edit ${s.name}`} onClick={() => openEditStudent(s)}>
                              <Pencil size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="ast-pagination">
              <span className="info">
                Showing <b>{filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)}</b> of <b>{filtered.length}</b> trainee{filtered.length === 1 ? "" : "s"}
                {selectedClassName ? ` in ${selectedClassName}` : ""}
              </span>
              <div className="ast-page-btns">
                <button type="button" className="ast-page-btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}>Previous</button>
                {Array.from({ length: pageCount }, (_, i) => i + 1)
                  .filter((n) => n === 1 || n === pageCount || Math.abs(n - currentPage) <= 1)
                  .map((n, idx, arr) => (
                    <React.Fragment key={n}>
                      {idx > 0 && n - arr[idx - 1] > 1 ? <span className="info" style={{ padding: "0 4px" }}>…</span> : null}
                      <button type="button" className={`ast-page-btn${n === currentPage ? " is-active" : ""}`} onClick={() => setPage(n)}>{n}</button>
                    </React.Fragment>
                  ))}
                <button type="button" className="ast-page-btn" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={currentPage >= pageCount}>Next</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {activeTab === "academic_enrollments" && (
        <div className="sa-panel">
          <div className="sa-panel-heading">
            <div>
              <h3>Program &amp; Cohort Enrollments</h3>
              <p>Assign students to programs, academic years, and cohort sections.</p>
            </div>
            <button type="button" className="sa-button sa-button-primary" onClick={openAddAcademicEnrollment}>＋ New Academic Enrollment</button>
          </div>
          <AdminDataTable rows={academicEnrollments} columns={academicEnrollmentColumns} emptyLabel="No program enrollments found. Click 'New Academic Enrollment' to assign a student to a program cohort." getRowId={(r) => r.academic_enrollment_id} />
        </div>
      )}

      {activeTab === "admissions" && (
        <div className="sa-panel">
          <div className="sa-panel-heading">
            <div>
              <h3>Admissions &amp; Applications</h3>
              <p>Prospective trainee applications and their review status.</p>
            </div>
            <button type="button" className="sa-button sa-button-primary" onClick={openAddAdmission}>＋ New Application</button>
          </div>
          <AdminDataTable rows={admissions} columns={admissionColumns} emptyLabel="No admissions applications recorded." getRowId={(r) => r.id} />
        </div>
      )}

      {activeTab === "import" && (
        <div className="sa-panel" style={{ padding: "24px" }}>
          <h4>Batch Student CSV Import</h4>
          <p style={{ color: "var(--ds-muted)", fontSize: "0.85rem", marginBottom: 16 }}>
            Paste comma-separated rows in the following format:
            <br />
            <code>First Name, Last Name, Student ID (optional), Program Code (optional), Enrollment Year, Gender, Email, Phone</code>
          </p>
          <textarea
            value={importRows}
            onChange={(e) => setImportRows(e.target.value)}
            rows={8}
            placeholder={`Amanuel, Tadesse, SA-2026-9001, ICT, 2026, male, amanuel@example.edu, +251911223344\nBethelhem, Girma, SA-2026-9002, ELI, 2026, female, betty@example.edu, +251922334455`}
            style={{ width: "100%", fontFamily: "monospace", padding: 12, fontSize: "0.85rem" }}
          />
          <div style={{ marginTop: 16, display: "flex", gap: 12, alignItems: "center" }}>
            <button type="button" className="sa-button sa-button-primary" disabled={importing || !importRows.trim()} onClick={handleExecuteImport}>
              {importing ? "Processing Import…" : "Run Batch Import"}
            </button>
            <button type="button" className="sa-button sa-button-outline" onClick={() => setImportRows("")}>Clear</button>
          </div>
          {importResult && (
            <div style={{ marginTop: 20, padding: 16, background: "var(--ds-paper-warm)", borderRadius: "var(--r-lg)" }}>
              <h5>Import Result</h5>
              {importResult.error ? (
                <div style={{ color: "var(--ds-bad)" }}>Error: {importResult.error}</div>
              ) : (
                <div>
                  <p>Total processed: <strong>{importResult.totalProcessed ?? 0}</strong></p>
                  <p>Inserted students: <strong>{importResult.inserted ?? 0}</strong></p>
                  <p>Duplicates/Skipped: <strong>{importResult.duplicates ?? 0}</strong></p>
                  {importResult.errors && importResult.errors.length > 0 && (
                    <div style={{ marginTop: 8, color: "var(--ds-bad)" }}>
                      Errors:
                      <ul>
                        {importResult.errors.map((e: any, idx: number) => (<li key={idx}>Row {e.row}: {e.message}</li>))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Student details modal */}
      {profileOpen && (
        <div className="ast-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setProfileOpen(false)}>
          <div className="ast-modal" role="dialog" aria-modal="true" aria-label="Student record">
            <div className="ast-modal-accent" />
            {profileLoading || !profile ? (
              <div className="ast-loading">Loading student record…</div>
            ) : (
              <>
                <div className="ast-modal-head">
                  <div className="ast-modal-id">
                    <div className="ast-modal-avatar">
                      {profile.student.photoUrl ? <img src={profile.student.photoUrl} alt="" /> : initialsOf(profile.student)}
                      <span className="verified" title="Verified trainee"><BadgeCheck size={13} /></span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h2 className="ast-modal-title">{profile.student.name}</h2>
                      <div className="ast-modal-sub">
                        <span className="mono">ID: {profile.student.studentNumber}</span>
                        <span>•</span>
                        <span>{profile.student.program}{profile.student.enrollmentYear ? ` (Level ${profile.student.enrollmentYear})` : ""}</span>
                        {profile.student.classGroupName ? (
                          <>
                            <span>•</span>
                            <span className="cur" style={{ color: "var(--ast-accent)", fontWeight: 600 }}>{profile.student.classGroupName}</span>
                          </>
                        ) : null}
                        <span className={`ast-status ${statusClass(profile.student.status)}`} style={{ marginLeft: 4 }}><span className="dot" aria-hidden="true" />{statusLabel(profile.student.status)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="ast-modal-head-actions">
                    <button type="button" className="ast-btn ast-btn--accent" onClick={() => { const s = students.find((x) => x.studentNumber === profile.student.studentNumber); setProfileOpen(false); if (s) openEditStudent(s); }}>
                      <Pencil size={16} aria-hidden="true" /> Edit Record
                    </button>
                    <button type="button" className="ast-modal-close" aria-label="Close" onClick={() => setProfileOpen(false)}>✕</button>
                  </div>
                </div>

                <div className="ast-modal-body">
                  <div className="ast-info-grid">
                    {/* Personal */}
                    <div className="ast-info-card">
                      <div className="ast-info-title"><User size={18} aria-hidden="true" /> 1. Personal Information</div>
                      <dl className="ast-dl">
                        <div><dt className="ast-dt">Full Name</dt><dd className="ast-dd">{profile.student.name}</dd></div>
                        <div><dt className="ast-dt">Gender</dt><dd className="ast-dd">{profile.student.gender ? profile.student.gender.charAt(0).toUpperCase() + profile.student.gender.slice(1) : "—"}</dd></div>
                        <div><dt className="ast-dt">Date of Birth</dt><dd className="ast-dd">{profile.student.dateOfBirth ? new Date(profile.student.dateOfBirth).toLocaleDateString() : "—"}</dd></div>
                        <div><dt className="ast-dt">Student ID</dt><dd className="ast-dd mono">{profile.student.studentNumber}</dd></div>
                      </dl>
                    </div>

                    {/* Contact */}
                    <div className="ast-info-card">
                      <div className="ast-info-title"><Phone size={18} aria-hidden="true" /> 2. Contact Information</div>
                      <dl className="ast-dl ast-dl--one">
                        <div><dt className="ast-dt">Mobile Phone</dt><dd className="ast-dd mono">{profile.student.phone || "—"}</dd></div>
                        <div><dt className="ast-dt">Email</dt><dd className="ast-dd">{profile.student.email || "—"}</dd></div>
                        <div><dt className="ast-dt">Residential Address</dt><dd className="ast-dd">{profile.student.address || "—"}</dd></div>
                      </dl>
                    </div>

                    {/* Academic */}
                    <div className="ast-info-card">
                      <div className="ast-info-title"><GraduationCap size={18} aria-hidden="true" /> 3. Academic Enrollment</div>
                      <dl className="ast-dl">
                        <div><dt className="ast-dt">Department</dt><dd className="ast-dd">{profile.student.departmentName || "—"}</dd></div>
                        <div><dt className="ast-dt">Program</dt><dd className="ast-dd">{profile.student.program}</dd></div>
                        <div><dt className="ast-dt">Class / Cohort</dt><dd className="ast-dd">{profile.student.classGroupName || "—"}</dd></div>
                        <div><dt className="ast-dt">Enrollment Year</dt><dd className="ast-dd">{profile.student.enrollmentYear ?? "—"}</dd></div>
                      </dl>
                      <div className="ast-history">
                        <div className="ast-history-title">Enrollment History</div>
                        {profile.academicEnrollments.length === 0 ? (
                          <p style={{ fontSize: "0.75rem", color: "var(--ast-muted)", margin: 0 }}>No academic enrollment records linked.</p>
                        ) : (
                          <div className="ast-history-list">
                            {profile.academicEnrollments.map((ae) => (
                              <div className="ast-history-row" key={ae.id}>
                                <div>
                                  <div className="main">{ae.programName || "—"}</div>
                                  <div className="meta">{ae.academicYearName || "—"} · {ae.classGroupName || "No cohort"}</div>
                                </div>
                                <span className={`ast-status ${ae.enrollmentStatus === "active" ? "ast-status--active" : "ast-status--graduated"}`}>{statusLabel(ae.enrollmentStatus)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Institutional metrics (unavailable from this endpoint) */}
                    <div className="ast-info-card">
                      <div className="ast-info-title"><ShieldCheck size={18} aria-hidden="true" /> 4. Institutional Metrics</div>
                      <p style={{ fontSize: "0.75rem", color: "var(--ast-muted)", margin: "0 0 0.5rem" }}>
                        Attendance, GPA and practical-bay metrics are not provided by the student record endpoint.
                      </p>
                      <div className="ast-metrics">
                        <div className="ast-metric"><span className="label">Attendance</span><span className="value">—</span><span className="sub">Unavailable</span></div>
                        <div className="ast-metric"><span className="label">Current GPA</span><span className="value">—</span><span className="sub">Unavailable</span></div>
                        <div className="ast-metric"><span className="label">Practical</span><span className="value">—</span><span className="sub">Unavailable</span></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="ast-modal-foot">
                  <button
                    type="button"
                    className="ast-btn ast-btn--danger"
                    onClick={() => {
                      setToDelete({ kind: "students", id: profile.student.studentNumber, label: `${profile.student.name} (${profile.student.studentNumber})` });
                      setProfileOpen(false);
                      setConfirmOpen(true);
                    }}
                  >
                    Delete Record
                  </button>
                  <div className="right">
                    <button type="button" className="ast-btn" onClick={() => setProfileOpen(false)}>Close</button>
                    <button type="button" className="ast-btn ast-btn--primary" onClick={() => { const s = students.find((x) => x.studentNumber === profile.student.studentNumber); setProfileOpen(false); if (s) openEditStudent(s); }}>
                      <Pencil size={16} aria-hidden="true" /> Edit Record
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* CRUD Modal */}
      {modalOpen && (
        <AdminCrudModal open={modalOpen} title={modalTitle} submitLabel={modalSubmit} sections={modalSections} size="wide" onClose={() => setModalOpen(false)} onSubmit={modalHandler} />
      )}

      {/* Confirm Dialog */}
      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title={`Delete ${toDelete.kind === "students" ? "Student Record" : toDelete.kind === "academic_enrollments" ? "Academic Enrollment" : "Application"}`}
          message={`Are you sure you want to delete "${toDelete.label}"? All dependent attendance records and grade submissions may be affected.`}
          confirmLabel="Confirm Deletion"
          tone="danger"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}