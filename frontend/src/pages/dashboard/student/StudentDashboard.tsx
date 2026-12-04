// =============================================================================
// Saint Anthony's – Student Dashboard v2
// New shell for student dashboard using dashboard-v2 CSS system.
// Preserves all existing API calls, data flow, and DashboardShell component.
// =============================================================================

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpenText,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  House,
  LayoutDashboard,
  Megaphone,
  UserRound,
} from "lucide-react";
import { apiRequest } from "../../../services/api";
import "../../../styles/dashboard-v2/index.css";
import StudentDashboardShell, { ShellNavGroup } from "../shared/StudentDashboardShell";
import { StudentHomeResponse, StudentTab } from "./utils/studentPortal";
import HomePage from "./pages/HomePage";
import CoursesPage from "./pages/CoursesPage";
import GradesPage from "./pages/GradesPage";
import AttendancePage from "./pages/AttendancePage";
import TimetablePage from "./pages/TimetablePage";
import ExamsPage from "./pages/ExamsPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import TranscriptPage from "./pages/TranscriptPage";
import ProfilePage from "./pages/ProfilePage";

const NAV_GROUPS: Array<ShellNavGroup<StudentTab>> = [
  {
    items: [
      { id: "home", label: "Overview", icon: <LayoutDashboard size={16} /> },
      { id: "grades", label: "Grade Report", icon: <FileText size={16} /> },
      { id: "attendance", label: "Schedule & Attendance", icon: <CalendarDays size={16} /> },
      { id: "courses", label: "Learning Resources", icon: <BookOpenText size={16} /> },
    ],
  },
];

const TAB_INTRO: Record<StudentTab, string> = {
  home: "Your classes, results and notices at a glance.",
  courses: "Registrar-enrolled classes with instructor, room and schedule. Each class opens its attendance and grades.",
  grades: "Assessment marks, totals and letter grades for published results, plus your GPA by term.",
  attendance: "Attendance rate for each class, with the sessions you missed.",
  timetable: "Your weekly class schedule.",
  exams: "Upcoming exam dates, times and rooms.",
  announcements: "College, department and class notices, with unread markers.",
  transcript: "Published terms only, with a printable official transcript.",
  profile: "Your details, plus changes to phone, email and password.",
};

export default function StudentDashboard() {
  const [tab, setTab] = useState<StudentTab>("home");
  const [home, setHome] = useState<StudentHomeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadHome = async () => {
      try {
        const payload = await apiRequest<StudentHomeResponse>("/dashboard/student/home");
        if (active) {
          setHome(payload);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load your student dashboard.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadHome();
    return () => {
      active = false;
    };
  }, []);

  const selectTab = (next: StudentTab) => setTab(next);

  const studentId = home?.student.id ?? null;
  const studentName = home?.student.full_name ?? "Student";
  const eyebrow = home?.term ? `Student Portal / ${home.term.academic_year}` : "Student Portal";
  const unreadCount = home?.totals?.unread_announcements ?? 0;

  const navGroups: Array<ShellNavGroup<StudentTab>> = [
    {
      items: [
        { id: "home", label: "Overview", icon: <LayoutDashboard size={16} /> },
        { id: "grades", label: "Grade Report", icon: <FileText size={16} /> },
        { id: "attendance", label: "Schedule & Attendance", icon: <CalendarDays size={16} /> },
        { id: "courses", label: "Learning Resources", icon: <BookOpenText size={16} /> },
      ],
    },
  ];

  const renderPage = () => {
    if (tab === "home") {
      if (!home) return <div className="sv-alert-panel">Your dashboard could not load.</div>;
      return <HomePage data={home} onNavigate={selectTab} />;
    }
    if (tab === "courses") return <CoursesPage />;
    if (tab === "grades") return <GradesPage studentId={studentId ?? 0} studentName={studentName} />;
    if (tab === "attendance") return <AttendancePage studentId={studentId ?? 0} studentName={studentName} />;
    if (tab === "timetable") return <TimetablePage studentId={studentId ?? 0} studentName={studentName} />;
    if (tab === "exams") return <ExamsPage studentId={studentId ?? 0} studentName={studentName} />;
    if (tab === "announcements") return <AnnouncementsPage studentId={studentId ?? 0} studentName={studentName} />;
    if (tab === "transcript") return <TranscriptPage studentId={studentId ?? 0} studentName={studentName} />;
    if (tab === "profile") return <ProfilePage studentId={studentId ?? 0} studentName={studentName} />;
    return null;
  };

  return (
    <StudentDashboardShell
      roleLabel="Student portal"
      roleBadge="Student"
      eyebrow={eyebrow}
      groups={navGroups}
      activeId={tab}
      onSelect={selectTab}
      description={TAB_INTRO[tab]}
      userName={home?.student.full_name ?? null}
      supportTitle="Student support"
      supportCaption="Academic help desk"
      error={error}
      loading={loading}
      unreadCount={unreadCount}
    >
      {renderPage()}
    </StudentDashboardShell>
  );
}
