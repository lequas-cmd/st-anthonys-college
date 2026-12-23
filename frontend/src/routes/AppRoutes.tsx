import React, { useEffect, Suspense, lazy } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { Layout, PageIntro } from '../components/ui';
import Home from '../pages/public/Home';
import About from '../pages/public/About';
import Programs from '../pages/public/Programs';
import ProgramDetail from '../pages/public/ProgramDetail';
import Admissions from '../pages/public/Admissions';
import HowToApply from '../pages/public/HowToApply';
import StudentLife from '../pages/public/StudentLife';
import Announcements from '../pages/public/Announcements';
import NewsEvents from '../pages/public/NewsEvents';
import Resources from '../pages/public/Resources';
import Contact from '../pages/public/Contact';
import SearchPage from '../pages/public/Search';
import Portal from '../pages/public/Portal';
import NewsDetail from '../pages/public/NewsDetail';
import ProtectedRoute from '../components/ProtectedRoute';
import ErrorBoundary from '../components/ErrorBoundary';

const DashboardLayout = lazy(() => import('../layouts/DashboardLayout'));
const AdminOverview = lazy(() => import('../features/admin/pages/AdminOverview'));
const StudentsPage = lazy(() => import('../features/admin/pages/StudentsPage'));
const StaffPage = lazy(() => import('../features/admin/pages/StaffPage'));
const AcademicStructurePage = lazy(() => import('../features/admin/pages/AcademicStructurePage'));
const AcademicCalendarPage = lazy(() => import('../features/admin/pages/AcademicCalendarPage'));
const EnrollmentPage = lazy(() => import('../features/admin/pages/EnrollmentPage'));
const TimetablePage = lazy(() => import('../features/admin/pages/TimetablePage'));
const AttendancePage = lazy(() => import('../features/admin/pages/AttendancePage'));
const AssessmentsGradesPage = lazy(() => import('../features/admin/pages/AssessmentsGradesPage'));
const ResourcesDocumentsPage = lazy(() => import('../features/admin/pages/ResourcesDocumentsPage'));
const AnnouncementsPage = lazy(() => import('../features/admin/pages/AnnouncementsPage'));
const ReportsPage = lazy(() => import('../features/admin/pages/ReportsPage'));
const SystemAdminPage = lazy(() => import('../features/admin/pages/SystemAdminPage'));

const TeacherOverview = lazy(() => import('../features/teacher/pages/TeacherOverview'));
const TeacherClassesPage = lazy(() => import('../features/teacher/pages/TeacherClassesPage'));
const TeacherScheduleAttendancePage = lazy(() => import('../features/teacher/pages/TeacherScheduleAttendancePage'));
const TeacherAssessmentsGradesPage = lazy(() => import('../features/teacher/pages/TeacherAssessmentsGradesPage'));
const TeacherStudentsPage = lazy(() => import('../features/teacher/pages/TeacherStudentsPage'));
const TeacherReportsPage = lazy(() => import('../features/teacher/pages/TeacherReportsPage'));
const TeacherResourcesPage = lazy(() => import('../features/teacher/pages/TeacherResourcesPage'));
const TeacherAnnouncementsPage = lazy(() => import('../features/teacher/pages/TeacherAnnouncementsPage'));
const TeacherProfilePage = lazy(() => import('../features/teacher/pages/TeacherProfilePage'));

const StudentOverview = lazy(() => import('../features/student/pages/StudentOverview'));
const StudentCoursesPage = lazy(() => import('../features/student/pages/StudentCoursesPage'));
const StudentGradesPage = lazy(() => import('../features/student/pages/StudentGradesPage'));
const StudentSchedulePage = lazy(() => import('../features/student/pages/StudentSchedulePage'));
const StudentAttendancePage = lazy(() => import('../features/student/pages/StudentAttendancePage'));
const StudentResourcesPage = lazy(() => import('../features/student/pages/StudentResourcesPage'));
const StudentAnnouncementsPage = lazy(() => import('../features/student/pages/StudentAnnouncementsPage'));
const StudentProgressPage = lazy(() => import('../features/student/pages/StudentProgressPage'));
const StudentTranscriptPage = lazy(() => import('../features/student/pages/StudentTranscriptPage'));
const StudentProfilePage = lazy(() => import('../features/student/pages/StudentProfilePage'));
const StudentDocumentsPage = lazy(() => import('../features/student/pages/StudentDocumentsPage'));

import { getLocaleFromPathname, getLocaleAwarePath } from '../i18n/locale';
import { messages } from '../i18n/messages';

function SimpleInfo({ title, pending = false }: { title?: string; pending?: boolean }) {
  const location = useLocation();
  const locale = getLocaleFromPathname(location.pathname);
  const copy = messages[locale].notFound;

  return (
    <Layout>
      <main>
        <PageIntro eyebrow="College information" title={title || copy.title} description={pending ? copy.pending : copy.description} />
        <section className="section wrap article-body">
          <p>{pending ? copy.pending : copy.description}</p>
        </section>
      </main>
    </Layout>
  );
}

const publicRoutes = [
  { path: '/', element: <Home /> },
  { path: '/about', element: <About /> },
  { path: '/programs', element: <Programs /> },
  { path: '/programs/:slug', element: <ProgramDetail /> },
  { path: '/admissions', element: <Admissions /> },
  { path: '/how-to-apply', element: <HowToApply /> },
  { path: '/portal', element: <Portal /> },
  { path: '/login', element: <Portal /> },
  { path: '/student-life', element: <StudentLife /> },
  { path: '/announcements', element: <Announcements /> },
  { path: '/news-events', element: <NewsEvents /> },
  { path: '/news-events/:slug', element: <NewsDetail /> },
  { path: '/resources', element: <Resources /> },
  { path: '/contact', element: <Contact /> },
  { path: '/search', element: <SearchPage /> },
  { path: '/privacy', element: <SimpleInfo title="Privacy policy" pending /> },
  { path: '/accessibility', element: <SimpleInfo title="Accessibility" pending /> },
];

const adminChildRoutes = (
  <>
    <Route index element={<Navigate to="overview" replace />} />
    <Route path="overview" element={<Suspense fallback={<div className="container-xl py-5">Loading overview...</div>}><AdminOverview /></Suspense>} />
    <Route path="students" element={<Suspense fallback={<div className="container-xl py-5">Loading students...</div>}><StudentsPage /></Suspense>} />
    <Route path="staff" element={<Suspense fallback={<div className="container-xl py-5">Loading staff...</div>}><StaffPage /></Suspense>} />
    <Route path="academic-structure" element={<Suspense fallback={<div className="container-xl py-5">Loading academic structure...</div>}><AcademicStructurePage /></Suspense>} />
    <Route path="calendar" element={<Suspense fallback={<div className="container-xl py-5">Loading academic calendar...</div>}><AcademicCalendarPage /></Suspense>} />
    <Route path="enrollment" element={<Suspense fallback={<div className="container-xl py-5">Loading enrollment...</div>}><EnrollmentPage /></Suspense>} />
    <Route path="timetable" element={<Suspense fallback={<div className="container-xl py-5">Loading timetable...</div>}><TimetablePage /></Suspense>} />
    <Route path="attendance" element={<Suspense fallback={<div className="container-xl py-5">Loading attendance...</div>}><AttendancePage /></Suspense>} />
    <Route path="assessments" element={<Suspense fallback={<div className="container-xl py-5">Loading assessments &amp; grades...</div>}><AssessmentsGradesPage /></Suspense>} />
    <Route path="resources" element={<Suspense fallback={<div className="container-xl py-5">Loading resources...</div>}><ResourcesDocumentsPage /></Suspense>} />
    <Route path="announcements" element={<Suspense fallback={<div className="container-xl py-5">Loading announcements...</div>}><AnnouncementsPage /></Suspense>} />
    <Route path="reports" element={<Suspense fallback={<div className="container-xl py-5">Loading reports...</div>}><ReportsPage /></Suspense>} />
    <Route path="system" element={<Suspense fallback={<div className="container-xl py-5">Loading system administration...</div>}><SystemAdminPage /></Suspense>} />
  </>
);

const teacherChildRoutes = (
  <>
    <Route index element={<Navigate to="overview" replace />} />
    <Route path="overview" element={<Suspense fallback={<div className="container-xl py-5">Loading overview...</div>}><TeacherOverview /></Suspense>} />
    <Route path="classes" element={<Suspense fallback={<div className="container-xl py-5">Loading classes...</div>}><TeacherClassesPage /></Suspense>} />
    <Route path="classes/:classId" element={<Suspense fallback={<div className="container-xl py-5">Loading class detail...</div>}><TeacherClassesPage /></Suspense>} />
    <Route path="schedule-attendance" element={<Suspense fallback={<div className="container-xl py-5">Loading schedule &amp; attendance...</div>}><TeacherScheduleAttendancePage /></Suspense>} />
    <Route path="assessments" element={<Suspense fallback={<div className="container-xl py-5">Loading assessments &amp; grades...</div>}><TeacherAssessmentsGradesPage /></Suspense>} />
    <Route path="students" element={<Suspense fallback={<div className="container-xl py-5">Loading students...</div>}><TeacherStudentsPage /></Suspense>} />
    <Route path="reports" element={<Suspense fallback={<div className="container-xl py-5">Loading reports...</div>}><TeacherReportsPage /></Suspense>} />
    <Route path="resources" element={<Suspense fallback={<div className="container-xl py-5">Loading resources...</div>}><TeacherResourcesPage /></Suspense>} />
    <Route path="announcements" element={<Suspense fallback={<div className="container-xl py-5">Loading announcements...</div>}><TeacherAnnouncementsPage /></Suspense>} />
    <Route path="profile" element={<Suspense fallback={<div className="container-xl py-5">Loading profile...</div>}><TeacherProfilePage /></Suspense>} />
  </>
);

const studentChildRoutes = (
  <>
    <Route index element={<Navigate to="overview" replace />} />
    <Route path="overview" element={<Suspense fallback={<div className="container-xl py-5">Loading overview...</div>}><StudentOverview /></Suspense>} />
    <Route path="courses" element={<Suspense fallback={<div className="container-xl py-5">Loading courses...</div>}><StudentCoursesPage /></Suspense>} />
    <Route path="courses/:offeringId" element={<Suspense fallback={<div className="container-xl py-5">Loading course...</div>}><StudentCoursesPage /></Suspense>} />
    <Route path="grades" element={<Suspense fallback={<div className="container-xl py-5">Loading grades...</div>}><StudentGradesPage /></Suspense>} />
    <Route path="schedule" element={<Suspense fallback={<div className="container-xl py-5">Loading schedule...</div>}><StudentSchedulePage /></Suspense>} />
    <Route path="attendance" element={<Suspense fallback={<div className="container-xl py-5">Loading attendance...</div>}><StudentAttendancePage /></Suspense>} />
    <Route path="resources" element={<Suspense fallback={<div className="container-xl py-5">Loading resources...</div>}><StudentResourcesPage /></Suspense>} />
    <Route path="announcements" element={<Suspense fallback={<div className="container-xl py-5">Loading announcements...</div>}><StudentAnnouncementsPage /></Suspense>} />
    <Route path="progress" element={<Suspense fallback={<div className="container-xl py-5">Loading progress...</div>}><StudentProgressPage /></Suspense>} />
    <Route path="transcript" element={<Suspense fallback={<div className="container-xl py-5">Loading transcript...</div>}><StudentTranscriptPage /></Suspense>} />
    <Route path="profile" element={<Suspense fallback={<div className="container-xl py-5">Loading profile...</div>}><StudentProfilePage /></Suspense>} />
    <Route path="documents" element={<Suspense fallback={<div className="container-xl py-5">Loading documents...</div>}><StudentDocumentsPage /></Suspense>} />
  </>
);

export default function App() {
  const location = useLocation();
  const locale = getLocaleFromPathname(location.pathname);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <ErrorBoundary title="Dashboard unavailable">
      <Routes>
        {publicRoutes.flatMap((route) => {
          const englishPath = route.path;
          const amPath = getLocaleAwarePath(route.path, 'am');
          return [
            <Route key={`${route.path}-en`} path={englishPath} element={route.element} />,
            <Route key={`${route.path}-am`} path={amPath} element={route.element} />,
          ];
        })}

        <Route
          path="/dashboard/admin"
          element={
            <ProtectedRoute role="admin">
              <Suspense fallback={<div className="container-xl py-5">Loading dashboard...</div>}>
                <DashboardLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          {adminChildRoutes}
        </Route>

        <Route
          path="/am/dashboard/admin"
          element={
            <ProtectedRoute role="admin">
              <Suspense fallback={<div className="container-xl py-5">Loading dashboard...</div>}>
                <DashboardLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          {adminChildRoutes}
        </Route>

        <Route
          path="/dashboard/teacher"
          element={
            <ProtectedRoute role="teacher">
              <Suspense fallback={<div className="container-xl py-5">Loading dashboard...</div>}>
                <DashboardLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          {teacherChildRoutes}
        </Route>

        <Route
          path="/am/dashboard/teacher"
          element={
            <ProtectedRoute role="teacher">
              <Suspense fallback={<div className="container-xl py-5">Loading dashboard...</div>}>
                <DashboardLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          {teacherChildRoutes}
        </Route>

        <Route
          path="/dashboard/student"
          element={
            <ProtectedRoute role="student">
              <Suspense fallback={<div className="container-xl py-5">Loading dashboard...</div>}>
                <DashboardLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          {studentChildRoutes}
        </Route>

        <Route
          path="/am/dashboard/student"
          element={
            <ProtectedRoute role="student">
              <Suspense fallback={<div className="container-xl py-5">Loading dashboard...</div>}>
                <DashboardLayout />
              </Suspense>
            </ProtectedRoute>
          }
        >
          {studentChildRoutes}
        </Route>

        <Route path="*" element={<SimpleInfo />} />
      </Routes>
    </ErrorBoundary>
  );
}
