// =============================================================================
// Saint Anthony's – Student Overview (Home)
// Migration of stitch-exports/student/overview.html into React + TypeScript.
// Data is the live StudentHomeResponse already loaded by StudentDashboard.
// Styles are scoped under .sov (./overview.css) so other pages are unaffected.
// =============================================================================

import React, { useMemo } from "react";
import {
  Award,
  BadgeCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  MapPin,
  Megaphone,
  School,
  ShieldCheck,
  Star,
  UserRound,
  Wrench,
  ArrowRight,
} from "lucide-react";
import {
  StudentHomeResponse,
  StudentTab,
  formatDate,
  formatPercent,
  formatShortDate,
  formatTimeRange,
  initialsOf,
  scopeLabel,
} from "../utils/studentPortal";
import "../../../../styles/dashboard-v2/student/overview.css";

type Props = {
  data: StudentHomeResponse;
  onNavigate: (tab: StudentTab) => void;
};

/* ---------- helpers ---------- */

function gpaValue(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return Number(value).toFixed(2);
}

function attendanceToneClass(below: boolean): string {
  return below ? "sov-chip--warn" : "sov-chip--good";
}

function classStatusMeta(status: string): { label: string; cls: string } {
  const s = String(status || "").toLowerCase();
  if (s === "present") return { label: "Present", cls: "sov-chip--good" };
  if (s === "late") return { label: "Late", cls: "sov-chip--warn" };
  if (s === "absent") return { label: "Absent", cls: "sov-chip--bad" };
  if (s === "excused") return { label: "Excused", cls: "sov-chip--info" };
  return { label: "Scheduled", cls: "sov-chip--neutral" };
}

function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr.slice(0, 10));
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function dueLabel(dateStr: string | null | undefined): string {
  const days = daysUntil(dateStr);
  if (days == null) return "Scheduled";
  if (days < 0) return "Past due";
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

/* ---------- 1. Welcome header ---------- */
function WelcomeHeader({ data }: { data: StudentHomeResponse }) {
  const { student, term } = data;
  const academicYear = term?.academic_year ?? "—";

  return (
    <section className="sov-card sov-welcome" aria-label="Trainee profile">
      <div className="sov-welcome-bar">
        <div className="sov-welcome-bar-left">
          <span className="sov-welcome-crest" aria-hidden="true">
            <School size={16} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="sov-welcome-college">
              St. Anthony's Technical &amp; Vocational College
            </div>
            <div className="sov-welcome-partner">
              Archdiocese of Addis Ababa &amp; CRS Partner
            </div>
          </div>
        </div>
        <span className="sov-id-chip">
          <BadgeCheck size={14} aria-hidden="true" />
          Official Trainee ID • {academicYear}
        </span>
      </div>

      <div className="sov-welcome-body">
        <div className="sov-welcome-id">
          <div className="sov-avatar">
            {student.photo_url ? (
              <img src={student.photo_url} alt={`${student.full_name} portrait`} />
            ) : (
              <span className="sov-avatar-initials" aria-hidden="true">
                {initialsOf(student)}
              </span>
            )}
          </div>
          <span className="sov-id-caption">Trainee</span>
        </div>

        <div className="sov-welcome-info">
          <div>
            <h2 className="sov-welcome-name">{student.full_name}</h2>
            <p className="sov-welcome-sub">
              {student.program}
              {student.qualification_level ? ` · ${student.qualification_level}` : ""}
            </p>
          </div>

          <div className="sov-detail-grid">
            <div>
              <div className="sov-detail-label">Student No.</div>
              <div className="sov-detail-value">{student.student_number}</div>
            </div>
            <div>
              <div className="sov-detail-label">Program</div>
              <div className="sov-detail-value">{student.program}</div>
            </div>
            <div>
              <div className="sov-detail-label">Level</div>
              <div className="sov-detail-value">
                {student.year_label ?? student.qualification_level ?? "—"}
              </div>
            </div>
            <div>
              <div className="sov-detail-label">Department</div>
              <div className="sov-detail-value">{student.department ?? "—"}</div>
            </div>
          </div>
        </div>

        <div className="sov-term-chip">
          <CalendarDays size={18} aria-hidden="true" />
          <div>
            <div className="sov-term-label">Current Term</div>
            <div className="sov-term-value">
              {term ? `${term.name} · ${term.academic_year}` : "No active term"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- 2. KPI cards ---------- */
function KpiRow({ data, onNavigate }: Props) {
  const { attendance, gpa, totals, settings, next_exam } = data;

  const gpaMain = gpa?.cumulative ?? gpa?.current_term ?? null;
  const maxGpa = Number(settings?.max_gpa ?? 4);
  const gpaPct = gpaMain != null && maxGpa > 0 ? Math.min(100, (gpaMain / maxGpa) * 100) : 0;
  const gpaDistinction = gpaMain != null && gpaMain >= 3.75;

  const attendancePct = attendance?.percentage ?? null;
  const threshold = attendance?.threshold ?? settings?.attendance_threshold ?? 75;

  const moduleCount = totals?.courses ?? 0;
  const segments = Math.min(moduleCount, 5);

  return (
    <section className="sov-kpis" aria-label="Key performance metrics">
      {/* Attendance */}
      <button
        type="button"
        className="sov-card sov-kpi"
        onClick={() => onNavigate("attendance")}
      >
        <div className="sov-kpi-top">
          <span className="sov-kpi-label">Attendance Rate</span>
          <span className={`sov-kpi-badge ${attendance?.below_threshold ? "sov-kpi-badge--secondary" : "sov-kpi-badge--good"}`}>
            <BadgeCheck size={14} aria-hidden="true" />
            {attendance?.below_threshold ? "Review" : "Compliant"}
          </span>
        </div>
        <div>
          <div className="sov-kpi-value">{formatPercent(attendancePct)}</div>
          <p className="sov-kpi-sub">
            {attendance?.present ?? 0} of {attendance?.total_sessions ?? 0} sessions • Threshold &gt;{threshold}%
          </p>
        </div>
        <div className="sov-bar">
          <div
            className="sov-bar-fill"
            style={{ width: `${Math.min(100, Math.max(0, attendancePct ?? 0))}%` }}
          />
        </div>
      </button>

      {/* GPA */}
      <button
        type="button"
        className="sov-card sov-kpi"
        onClick={() => onNavigate("grades")}
      >
        <div className="sov-kpi-top">
          <span className="sov-kpi-label">Cumulative GPA</span>
          <span className={`sov-kpi-badge ${gpaDistinction ? "sov-kpi-badge--gold" : "sov-kpi-badge--good"}`}>
            <Star size={14} aria-hidden="true" />
            {gpaDistinction ? "Distinction" : "On Track"}
          </span>
        </div>
        <div>
          <div className="sov-kpi-value-wrap">
            <span className="sov-kpi-value">{gpaValue(gpaMain)}</span>
            <span className="sov-kpi-value-max">/ {maxGpa.toFixed(2)}</span>
          </div>
          <p className="sov-kpi-sub">Cumulative Grade Point Average</p>
        </div>
        <div className="sov-bar">
          <div className="sov-bar-fill sov-bar-fill--secondary" style={{ width: `${gpaPct}%` }} />
        </div>
      </button>

      {/* Modules */}
      <button
        type="button"
        className="sov-card sov-kpi"
        onClick={() => onNavigate("courses")}
      >
        <div className="sov-kpi-top">
          <span className="sov-kpi-label">Enrolled Modules</span>
          <span className="sov-kpi-badge">
            {data.term ? `Active ${data.term.name}` : "Active"}
          </span>
        </div>
        <div>
          <div className="sov-kpi-value">{moduleCount} Modules</div>
          <p className="sov-kpi-sub">{data.student.program}</p>
        </div>
        <div className="sov-segments" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className={`sov-seg${i < segments ? "" : " sov-seg--off"}`} />
          ))}
        </div>
      </button>

      {/* Assessments */}
      <button
        type="button"
        className="sov-card sov-kpi"
        onClick={() => onNavigate("exams")}
      >
        <div className="sov-kpi-top">
          <span className="sov-kpi-label">Assessments</span>
          <span className="sov-kpi-badge sov-kpi-badge--secondary">
            {next_exam ? `Next: ${formatShortDate(next_exam.exam_date)}` : "None"}
          </span>
        </div>
        <div>
          <div className="sov-kpi-value sov-kpi-value--secondary">
            {totals?.upcoming_exams ?? 0} Due
          </div>
          <p className="sov-kpi-sub">
            {next_exam ? next_exam.assessment_title : "No upcoming assessments"}
          </p>
        </div>
        <div className="sov-kpi-foot">
          <span>{next_exam ? next_exam.course_code : "All clear"}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </div>
      </button>
    </section>
  );
}

/* ---------- 3. Today's schedule ---------- */
function TodaySchedule({ data }: { data: StudentHomeResponse }) {
  const today = data.today;
  const classes = today?.classes ?? [];
  const dateLabel = today?.date
    ? formatDate(today.date)
    : new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

  return (
    <section className="sov-card sov-section" aria-label="Today's class schedule">
      <div className="sov-section-head">
        <div className="sov-section-title-wrap">
          <span className="sov-section-icon" aria-hidden="true">
            <Wrench size={24} />
          </span>
          <h2 className="sov-section-title">Today's Class Schedule</h2>
        </div>
        <div className="sov-term-chip" style={{ padding: "4px 12px" }}>
          <CalendarDays size={16} aria-hidden="true" />
          <span className="sov-term-value">{dateLabel}</span>
        </div>
      </div>

      {classes.length === 0 ? (
        <p className="sov-empty">No classes scheduled for today.</p>
      ) : (
        <div className="sov-schedule-list">
          {classes.map((slot) => {
            const meta = classStatusMeta(slot.status);
            const active = meta.cls === "sov-chip--secondary";
            return (
              <div
                key={slot.id}
                className={`sov-class${active ? " sov-class--active" : ""}`}
              >
                <div className="sov-class-top">
                  <div className="sov-class-meta">
                    <span className="sov-class-time">
                      {formatTimeRange(slot.starts_at, slot.ends_at)}
                    </span>
                    <span className="sov-class-code">{slot.course_code}</span>
                  </div>
                  <span className={`sov-chip ${meta.cls}`}>
                    <span className="sov-dot" aria-hidden="true" />
                    {meta.label}
                  </span>
                </div>
                <h3 className="sov-class-title">{slot.course_title}</h3>
                <div className="sov-class-meta-row">
                  <span>
                    <UserRound size={16} aria-hidden="true" />
                    {slot.teacher ?? "Instructor not assigned"}
                  </span>
                  <span>
                    <MapPin size={16} aria-hidden="true" />
                    {slot.room ?? "Room not assigned"}
                  </span>
                  <span>
                    <Clock size={16} aria-hidden="true" />
                    Section {slot.section}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ---------- 4. Module progress ---------- */
type ModuleRow = {
  code: string;
  title: string;
  avg: number | null;
  letter: string;
  count: number;
  section: string | null;
};

function ModuleProgress({ data, onNavigate }: Props) {
  const latestGrades = data.latest_grades ?? [];
  const attendanceByClass = data.attendance_by_class ?? [];
  const gpa = data.gpa;
  const student = data.student;

  const modules = useMemo<ModuleRow[]>(() => {
    const map = new Map<string, { code: string; title: string; percents: number[]; letter: string; count: number }>();
    for (const g of latestGrades) {
      const key = g.course_code || g.course_title;
      if (!map.has(key)) {
        map.set(key, { code: g.course_code, title: g.course_title, percents: [], letter: g.letter_grade, count: 0 });
      }
      const row = map.get(key)!;
      if (g.percent != null && Number.isFinite(Number(g.percent))) row.percents.push(Number(g.percent));
      if (g.letter_grade) row.letter = g.letter_grade;
      row.count += 1;
    }
    const sectionByCode = new Map<string, string>();
    for (const c of attendanceByClass) sectionByCode.set(c.course_code, c.section);

    return Array.from(map.values()).map((row) => ({
      code: row.code,
      title: row.title,
      avg: row.percents.length ? row.percents.reduce((a, b) => a + b, 0) / row.percents.length : null,
      letter: row.letter,
      count: row.count,
      section: sectionByCode.get(row.code) ?? null,
    }));
  }, [latestGrades, attendanceByClass]);

  const overallAvg = useMemo(() => {
    const values = modules.map((m) => m.avg).filter((v): v is number => v != null);
    if (!values.length) return null;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }, [modules]);

  const standing = gpa?.cumulative ?? gpa?.current_term ?? null;

  return (
    <section className="sov-card sov-section" aria-label="Academic progress and grade overview">
      <div className="sov-section-head">
        <div>
          <h2 className="sov-section-title">Academic Progress &amp; Grade Overview</h2>
          <p className="sov-section-sub">Continuous Assessment Breakdown</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="sov-module-title">
            Semester Average: {overallAvg != null ? formatPercent(overallAvg) : "—"}
          </div>
          <p className="sov-section-sub" style={{ color: "var(--sov-secondary)" }}>
            {gpaDistinctionLabel(standing)}
          </p>
        </div>
      </div>

      <div className="sov-standing">
        <div className="sov-standing-left">
          <Award size={20} aria-hidden="true" style={{ color: "var(--sov-gold)" }} />
          <span className="sov-standing-label">
            {student.year_label ?? student.qualification_level ?? "Level"} Candidate Evaluation Status
          </span>
        </div>
        <span className="sov-standing-badge">National CoC Ready</span>
      </div>

      {modules.length === 0 ? (
        <p className="sov-empty">No graded results published yet.</p>
      ) : (
        <div className="sov-modules">
          {modules.map((m) => (
            <div key={m.code} className="sov-module">
              <div className="sov-module-top">
                <div>
                  <span className="sov-module-code">{m.code}</span>
                  <span className="sov-module-title">{m.title}</span>
                </div>
                <div className="sov-module-score">
                  <span className="sov-module-pct">{m.avg != null ? formatPercent(m.avg) : "—"}</span>
                  {m.letter ? (
                    <span className="sov-chip sov-chip--neutral">{m.letter}</span>
                  ) : null}
                </div>
              </div>
              <div className="sov-bar">
                <div
                  className={`sov-bar-fill${m.avg != null && m.avg < 80 ? " sov-bar-fill--secondary" : ""}`}
                  style={{ width: `${Math.min(100, Math.max(0, m.avg ?? 0))}%` }}
                />
              </div>
              <div className="sov-module-foot">
                <span>{m.section ? `Section ${m.section}` : "Section —"}</span>
                <span className="truncate">{m.count} assessment{m.count === 1 ? "" : "s"} graded</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <button type="button" className="sov-viewall" onClick={() => onNavigate("grades")}>
          View full grade report →
        </button>
      </div>
    </section>
  );
}

function gpaDistinctionLabel(standing: number | null): string {
  if (standing == null) return "Academic Standing";
  if (standing >= 3.75) return "Excellent Standing";
  if (standing >= 3.0) return "Good Standing";
  if (standing >= 2.0) return "Satisfactory Standing";
  return "Needs Improvement";
}

/* ---------- 5. Upcoming assessments ---------- */
function UpcomingAssessments({ data, onNavigate }: Props) {
  const { next_exam } = data;
  const taskCount = data.totals?.upcoming_exams ?? 0;

  return (
    <section className="sov-card sov-section" aria-label="Upcoming assessments">
      <div className="sov-section-head">
        <div className="sov-section-title-wrap">
          <span className="sov-section-icon" aria-hidden="true">
            <ClipboardList size={22} />
          </span>
          <h2 className="sov-section-title">Upcoming Assessments</h2>
        </div>
        <span className="sov-chip sov-chip--secondary">{taskCount} Tasks</span>
      </div>

      {!next_exam ? (
        <p className="sov-empty">No upcoming assessments.</p>
      ) : (
        <div className="sov-assess-list">
          <div className="sov-assess sov-assess--urgent">
            <div className="sov-assess-top">
              <span className="sov-assess-due">{dueLabel(next_exam.exam_date)}</span>
              <span className="sov-assess-date">{formatShortDate(next_exam.exam_date)}</span>
            </div>
            <div>
              <h3 className="sov-assess-title">{next_exam.assessment_title}</h3>
              <p className="sov-assess-course">
                {next_exam.course_code} • {next_exam.assessment_type}
              </p>
            </div>
            <div className="sov-assess-foot">
              <span>{next_exam.room ?? `Section ${next_exam.section}`}</span>
              <span className="weight">{formatTimeRange(next_exam.starts_at, next_exam.ends_at)}</span>
            </div>
            <button type="button" className="sov-viewall" onClick={() => onNavigate("exams")}>
              View exam schedule →
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- 6. Notices ---------- */
function Notices({ data, onNavigate }: Props) {
  const announcements = data.announcements ?? [];

  return (
    <section className="sov-card sov-section" aria-label="Trainee notices">
      <div className="sov-section-head">
        <div className="sov-section-title-wrap">
          <span className="sov-section-icon" aria-hidden="true">
            <Megaphone size={22} />
          </span>
          <h2 className="sov-section-title">Trainee Notices</h2>
        </div>
        <button type="button" className="sov-viewall" onClick={() => onNavigate("announcements")}>
          View All ({announcements.length})
        </button>
      </div>

      {announcements.length === 0 ? (
        <p className="sov-empty">No notices at this time.</p>
      ) : (
        <div className="sov-notices">
          {announcements.slice(0, 3).map((a) => (
            <article key={a.id} className="sov-notice">
              <div className="sov-notice-top">
                <span className="sov-notice-author">{scopeLabel(a.scope)}</span>
                <span className="sov-notice-date">{formatShortDate(a.published_at)}</span>
              </div>
              <h3
                className="sov-notice-title"
                onClick={() => onNavigate("announcements")}
              >
                {a.title}
              </h3>
              <p className="sov-notice-body">{a.body}</p>
              <button type="button" className="sov-notice-link" onClick={() => onNavigate("announcements")}>
                Read full announcement
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------- Footer patronage ---------- */
function PatronageCard() {
  return (
    <div className="sov-patronage">
      <div className="sov-patronage-icon" aria-hidden="true">
        <ShieldCheck size={20} />
      </div>
      <div>
        <div className="sov-patronage-title">St. Anthony's TVET Excellence</div>
        <p className="sov-patronage-text">
          Catholic Archdiocese of Addis Ababa &amp; Catholic Relief Services (CRS)
          Vocational Partnership.
        </p>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */
export default function HomePage({ data, onNavigate }: Props) {
  return (
    <div className="sov">
      <WelcomeHeader data={data} />
      <KpiRow data={data} onNavigate={onNavigate} />
      <div className="sov-grid">
        <div className="sov-col-left">
          <TodaySchedule data={data} />
          <ModuleProgress data={data} onNavigate={onNavigate} />
        </div>
        <div className="sov-col-right">
          <UpcomingAssessments data={data} onNavigate={onNavigate} />
          <Notices data={data} onNavigate={onNavigate} />
          <PatronageCard />
        </div>
      </div>
    </div>
  );
}