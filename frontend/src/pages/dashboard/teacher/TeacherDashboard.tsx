import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  BookOpenText,
  CalendarDays,
  ClipboardCheck,
  FileText,
  House,
  LayoutDashboard,
  Megaphone,
  UserRound,
} from "lucide-react";
import { apiRequest } from "../../../services/api";
import DashboardShell, { ShellNavGroup } from "../shared/DashboardShell";
import OverviewPage from "./pages/OverviewPage";
import ClassesPage from "./pages/ClassesPage";
import GradebookPage from "./pages/GradebookPage";
import AttendancePage from "./pages/AttendancePage";
import ResourcesPage from "./pages/ResourcesPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import ProfilePage from "./pages/ProfilePage";

export type TeacherRecord = {
  id?: number;
  employee_number?: string;
  first_name?: string;
  last_name?: string;
  department?: string | null;
  status?: string | null;
};

export type TeacherGradeCell = {
  grade_id: number | null;
  value: number | null;
  locked_at: string | null;
  max_score: number;
};

export type TeacherRosterStudent = {
  id: number;
  student_number: string;
  first_name: string;
  last_name: string;
  program: string;
  attendance_pct: number;
  current_grade_value: number | null;
  current_grade: string;
  grades: Record<number, TeacherGradeCell>;
};

export type TeacherAssessment = {
  id: number;
  title: string;
  type: string;
  max_score: number;
  weight: number;
  due_date: string | null;
  published: boolean;
};

export type TeacherClass = {
  id: number;
  course_code: string;
  course_title: string;
  section: string;
  room: string;
  semester_name: string;
  student_count: number;
  next_class: string;
  pending_grades: number;
  roster: TeacherRosterStudent[];
  assessments: TeacherAssessment[];
  announcements: Array<{ id: number; title: string; body: string; audience: string; published_at: string; link_url?: string }>;
  timetable: Array<{ day: string; time: string; room: string; course_title: string }>;
};

export type TeacherDashboardResponse = {
  teacher: { id: number; employee_number: string; first_name: string; last_name: string; department: string; status: string };
  totals: { courses: number; pending_grades: number; low_attendance: number; announcements: number };
  classes: TeacherClass[];
  announcements: Array<{ id: number; title: string; body: string; audience: string; published_at: string; link_url?: string }>;
};

export type TeacherTab = "overview" | "classes" | "gradebook" | "attendance" | "timetable" | "announcements" | "profile";

const NAV_GROUPS: Array<ShellNavGroup<TeacherTab>> = [
  {
    items: [
      { id: "overview", label: "Overview", icon: <LayoutDashboard size={16} /> },
      { id: "gradebook", label: "Assessments & Grades", icon: <FileText size={16} /> },
      { id: "attendance", label: "Schedule & Attendance", icon: <CalendarDays size={16} /> },
    ],
  },
];

const TAB_INTRO: Record<TeacherTab, string> = {
  overview: "Your classes, pending grades and notices for today.",
  classes: "Classes and sections assigned to you. Open a class to enter grades.",
  gradebook: "Enter assessment scores and publish results. Published grades cannot be changed.",
  attendance: "Record and review attendance for your classes.",
  timetable: "Your weekly teaching schedule.",
  announcements: "Notices for your classes and the college.",
  profile: "Your staff details.",
};

export default function TeacherDashboard() {
  const [tab, setTab] = useState<TeacherTab>("overview");
  const [summary, setSummary] = useState<TeacherDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const navigate = useNavigate();
  const params = useParams<{ section?: string; classId?: string }>();

  useEffect(() => {
    const section = params.section ?? "overview";
    if (["overview", "classes", "gradebook", "attendance", "timetable", "announcements", "profile"].includes(section)) {
      setTab(section as TeacherTab);
    }
  }, [params.section]);

  const loadDashboard = async (activeCheck = () => true) => {
    try {
      const data = await apiRequest<TeacherDashboardResponse>("/dashboard/teacher");
      if (activeCheck()) {
        setSummary(data);
        const classList = data.classes ?? [];
        if (classList.length) {
          const targetClassId = Number(params.classId ?? classList[0].id);
          const nextId = Number.isFinite(targetClassId) ? targetClassId : classList[0].id;
          const exists = classList.some((cls) => cls.id === nextId);
          setSelectedClassId(exists ? nextId : classList[0].id);
        } else {
          setSelectedClassId(null);
        }
      }
    } catch (err) {
      if (activeCheck()) setError(err instanceof Error ? err.message : "Could not load teacher dashboard data.");
    } finally {
      if (activeCheck()) setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    loadDashboard(() => active);
    return () => { active = false; };
  }, [params.classId]);

  const refreshDashboard = () => {
    loadDashboard();
  };

  const dashboardClasses = summary?.classes ?? [];

  const handleSelectClass = (nextClassId: number) => {
    setSelectedClassId(nextClassId);
    setTab("gradebook");
    navigate(`/dashboard/teacher/gradebook/${nextClassId}`);
  };

  const renderPage = () => {
    if (tab === "overview") {
      return (
        <OverviewPage
          data={summary}
          loading={loading}
          onSelectTab={setTab}
          onOpenGradebook={handleSelectClass}
          onRefresh={refreshDashboard}
        />
      );
    }
    if (tab === "classes") return <ClassesPage data={summary} loading={loading} onOpenGradebook={handleSelectClass} />;
    if (tab === "gradebook") return <GradebookPage classes={dashboardClasses} selectedClassId={selectedClassId} loading={loading} onSelectClass={handleSelectClass} onRefresh={refreshDashboard} />;
    if (tab === "attendance") return <AttendancePage data={summary} loading={loading} onRefresh={refreshDashboard} />;
    if (tab === "timetable") return <ResourcesPage data={summary} loading={loading} />;
    if (tab === "announcements") return <AnnouncementsPage data={summary} loading={loading} onRefresh={refreshDashboard} />;
    return <ProfilePage data={summary} loading={loading} onRefresh={refreshDashboard} />;
  };

  const teacherName = summary?.teacher
    ? [summary.teacher.first_name, summary.teacher.last_name].filter(Boolean).join(" ")
    : null;

  return (
    <DashboardShell
      roleLabel="Faculty workspace"
      roleBadge="Teacher"
      eyebrow="Teaching"
      groups={NAV_GROUPS}
      activeId={tab}
      onSelect={setTab}
      description={TAB_INTRO[tab]}
      userName={teacherName || null}
      supportTitle="Faculty support"
      supportCaption="Teaching & learning office"
      error={error}
      loading={loading}
    >
      {renderPage()}
    </DashboardShell>
  );
}
