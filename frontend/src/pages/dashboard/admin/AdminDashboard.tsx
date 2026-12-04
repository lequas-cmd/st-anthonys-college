import React, { useEffect, useState } from "react";
import {
  BookOpenText,
  BriefcaseBusiness,
  ClipboardCheck,
  LayoutDashboard,
  Users,
} from "lucide-react";
import { apiRequest } from "../../../services/api";
import DashboardShell, { ShellNavGroup } from "../shared/DashboardShell";
import { AdminDashboardResponse, AdminTab } from "./adminUtils";
import OverviewPage from "./pages/OverviewPage";
import StudentsPage from "./pages/StudentsPage";
import StaffPage from "./pages/StaffPage";
import ProgramsPage from "./pages/ProgramsPage";
import AcademicsPage from "./pages/AcademicsPage";
import AttendancePage from "./pages/AttendancePage";
import ExamsPage from "./pages/ExamsPage";
import DocumentsPage from "./pages/DocumentsPage";
import UsersRolesPage from "./pages/UsersRolesPage";
import ReportsPage from "./pages/ReportsPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import SettingsPage from "./pages/SettingsPage";

const NAV_GROUPS: Array<ShellNavGroup<AdminTab>> = [
  {
    items: [{ id: "overview", label: "Overview", icon: <LayoutDashboard size={16} /> }],
  },
  {
    label: "People",
    items: [
      { id: "students", label: "Students", icon: <Users size={16} /> },
      { id: "faculty", label: "Faculty & staff", icon: <BriefcaseBusiness size={16} /> },
    ],
  },
  {
    label: "Academics",
    items: [
      { id: "academics", label: "Academics", icon: <BookOpenText size={16} /> },
      { id: "attendance", label: "Attendance", icon: <ClipboardCheck size={16} /> },
    ],
  },
];

const TAB_INTRO: Record<AdminTab, string> = {
  overview: "The state of the college at a glance: headcounts, upcoming exams and events, and recent activity.",
  students: "Student records, enrollment details and registrations.",
  faculty: "Teaching staff profiles and their departments.",
  usersroles: "User accounts and the roles that control what each person can do.",
  programs: "Programs and departments, and the classes offered under them.",
  academics: "Terms, courses, sections and enrollment.",
  attendance: "Attendance sessions and rates across classes.",
  exams: "Exam schedules, assessments and grade review.",
  reports: "Academic summaries for review.",
  documents: "Official documents and files kept by the college.",
  announcements: "Notices published to students and staff.",
  settings: "Your account and system preferences.",
};

export default function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [query, setQuery] = useState("");
  const [summary, setSummary] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      try {
        const data = await apiRequest<AdminDashboardResponse>("/dashboard/admin");
        if (active) {
          setSummary(data);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load dashboard data.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDashboard();
    return () => { active = false; };
  }, []);

  const handleDeleteStudent = async (studentNumber: string) => {
    await apiRequest(`/dashboard/admin/students/${encodeURIComponent(studentNumber)}`, { method: "DELETE" });
    setSummary((current) => current ? {
      ...current,
      totals: { ...current.totals, students: Math.max(0, current.totals.students - 1) },
      students: current.students.filter((student) => student.student_number !== studentNumber),
    } : current);
  };

  const renderPage = () => {
    if (tab === "overview") {
      return <OverviewPage data={summary} loading={loading} />;
    }
    if (tab === "students") {
      return <StudentsPage data={summary} loading={loading} query={query} setQuery={setQuery} onDelete={handleDeleteStudent} />;
    }
    if (tab === "faculty") {
      return <StaffPage data={summary} loading={loading} />;
    }
    if (tab === "academics") {
      return <AcademicsPage data={summary} loading={loading} />;
    }
    if (tab === "attendance") {
      return <AttendancePage data={summary} loading={loading} />;
    }
    if (tab === "exams") {
      return <ExamsPage data={summary} loading={loading} />;
    }
    if (tab === "documents") {
      return <DocumentsPage data={summary} loading={loading} />;
    }
    if (tab === "usersroles") {
      return <UsersRolesPage data={summary} loading={loading} />;
    }
    if (tab === "programs") {
      return <ProgramsPage data={summary} />;
    }
    if (tab === "reports") {
      return <ReportsPage data={summary} />;
    }
    if (tab === "announcements") {
      return <AnnouncementsPage data={summary} />;
    }
    return <SettingsPage />;
  };

  return (
    <DashboardShell
      roleLabel="Administration"
      roleBadge="Administrator"
      eyebrow="Institutional oversight"
      groups={NAV_GROUPS}
      activeId={tab}
      onSelect={setTab}
      description={TAB_INTRO[tab]}
      supportTitle="System support"
      supportCaption="Administration help desk"
      error={error}
      loading={loading}
    >
      {renderPage()}
    </DashboardShell>
  );
}
