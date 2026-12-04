// =============================================================================
// Saint Anthony's – Student Schedule & Attendance
// Migration of stitch-exports/student/schedule&attendance.html into React + TS.
// Data: GET /dashboard/student/attendance, /dashboard/student/timetable,
//       /dashboard/student/home (context + academic term).
// Read-only: no attendance record is ever created or modified here.
// Styles scoped under .sar (schedule-attendance.css). No Tailwind.
// =============================================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarX,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Info,
  MapPin,
  Printer,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import SkeletonLoader from "../../../../components/SkeletonLoader";
import {
  StudentAttendanceResponse,
  StudentHomeResponse,
  StudentTimetableResponse,
  formatDate,
  formatPercent,
  formatShortDate,
  formatTimeRange,
  parseDate,
} from "../../student/utils/studentPortal";
import "../../../../styles/dashboard-v2/student/schedule-attendance.css";

type Props = { studentId: number; studentName: string };

type TTEntry = StudentTimetableResponse["entries"][number];
type AttSession = StudentAttendanceResponse["sessions"][number];
type StatusKey = "present" | "late" | "absent" | "excused" | "scheduled" | "not_recorded";
type ViewMode = "day" | "week" | "month" | "year";

type CalEvent = { entry: TTEntry; date: Date; status: StatusKey; session?: AttSession };

/* ---------- date helpers ---------- */
const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);
/** Monday = 1 … Sunday = 7 */
const weekdayIndex = (d: Date) => ((d.getDay() + 6) % 7) + 1;
const startOfWeek = (d: Date) => addDays(startOfDay(d), -(weekdayIndex(d) - 1));
const isSameDay = (a: Date, b: Date) => toISO(a) === toISO(b);
const isFutureDay = (d: Date) => startOfDay(d).getTime() > startOfDay(new Date()).getTime();

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/* ---------- status ---------- */
function statusMeta(status: StatusKey): { label: string; cls: string; dot: string } {
  switch (status) {
    case "present":
      return { label: "Present", cls: "sar-status--present", dot: "sar-dot-present" };
    case "late":
      return { label: "Late", cls: "sar-status--late", dot: "sar-dot-late" };
    case "absent":
      return { label: "Absent", cls: "sar-status--absent", dot: "sar-dot-absent" };
    case "excused":
      return { label: "Excused", cls: "sar-status--excused", dot: "sar-dot-excused" };
    case "scheduled":
      return { label: "Scheduled", cls: "sar-status--scheduled", dot: "sar-dot-scheduled" };
    default:
      return { label: "Not Recorded", cls: "sar-status--not_recorded", dot: "sar-dot-scheduled" };
  }
}

function StatusPill({ status }: { status: StatusKey }) {
  const m = statusMeta(status);
  return (
    <span className={`sar-status ${m.cls}`}>
      <span className="dot" aria-hidden="true" />
      {m.label}
    </span>
  );
}

/* ---------- read-only session modal ---------- */
function SessionModal({ event, onClose }: { event: CalEvent; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const { entry, date, status, session } = event;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="sar-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sar-modal" role="dialog" aria-modal="true" aria-labelledby="sar-modal-title">
        <div className="sar-modal-header">
          <div>
            <div className="sar-modal-code">{entry.course_code}</div>
            <h2 className="sar-modal-title" id="sar-modal-title">{entry.course_title}</h2>
          </div>
          <button ref={closeRef} type="button" className="sar-modal-close" aria-label="Close session details" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="sar-modal-body">
          <div className="sar-modal-meta">
            <div>
              <div className="label">Teacher</div>
              <div className="value"><UserRound size={14} /> {entry.teacher ?? "Not assigned"}</div>
            </div>
            <div>
              <div className="label">Location</div>
              <div className="value"><MapPin size={14} /> {entry.room ?? "Not assigned"}</div>
            </div>
            <div>
              <div className="label">Date</div>
              <div className="value"><CalendarDays size={14} /> {formatDate(toISO(date))}</div>
            </div>
            <div>
              <div className="label">Session Time</div>
              <div className="value"><Clock size={14} /> {formatTimeRange(entry.starts_at, entry.ends_at)}</div>
            </div>
            <div>
              <div className="label">Section</div>
              <div className="value">{entry.section || "—"}</div>
            </div>
            <div>
              <div className="label">Attendance Status</div>
              <div className="value"><StatusPill status={status} /></div>
            </div>
          </div>

          {session?.topic ? (
            <div>
              <div className="label" style={{ fontSize: "0.625rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sar-muted-light)" }}>Session Topic</div>
              <div style={{ marginTop: 4, fontSize: "0.875rem", color: "var(--sar-ink)" }}>{session.topic}</div>
            </div>
          ) : null}

          {session?.recorded_at ? (
            <div style={{ fontSize: "0.75rem", color: "var(--sar-muted)" }}>
              Recorded {formatDate(session.recorded_at)}
            </div>
          ) : null}

          <div className="sar-readonly-note">
            <Info size={14} aria-hidden="true" />
            Read-only view. Attendance records are set by instructors and cannot be edited here.
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- main page ---------- */
export default function AttendancePage({ studentName }: Props) {
  const [attendance, setAttendance] = useState<StudentAttendanceResponse | null>(null);
  const [timetable, setTimetable] = useState<StudentTimetableResponse | null>(null);
  const [home, setHome] = useState<StudentHomeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("week");
  const [anchor, setAnchor] = useState<Date>(() => startOfDay(new Date()));
  const [selected, setSelected] = useState<CalEvent | null>(null);

  const [dateRange, setDateRange] = useState<"all" | "7" | "30" | "month">("all");
  const [subject, setSubject] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | StatusKey>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [att, tt, hm] = await Promise.all([
          apiRequest<StudentAttendanceResponse>("/dashboard/student/attendance"),
          apiRequest<StudentTimetableResponse>("/dashboard/student/timetable"),
          apiRequest<StudentHomeResponse>("/dashboard/student/home").catch(() => null),
        ]);
        if (!active) return;
        setAttendance(att);
        setTimetable(tt);
        setHome(hm);
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load your schedule and attendance.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const entries = timetable?.entries ?? [];
  const sessions = attendance?.sessions ?? [];

  /* Build calendar events for a given date from the weekly timetable + records. */
  const eventsForDate = useMemo(() => {
    return (date: Date): CalEvent[] => {
      const wd = weekdayIndex(date);
      const iso = toISO(date);
      return entries
        .filter((e) => e.weekday === wd)
        .map((entry) => {
          const session = sessions.find(
            (s) => s.course_code === entry.course_code && s.section === entry.section && toISO(parseDate(s.session_date) ?? new Date()) === iso,
          );
          let status: StatusKey;
          if (session) status = (session.status as StatusKey) ?? "not_recorded";
          else status = isFutureDay(date) ? "scheduled" : "not_recorded";
          return { entry, date, status, session };
        })
        .sort((a, b) => String(a.entry.starts_at).localeCompare(String(b.entry.starts_at)));
    };
  }, [entries, sessions]);

  /* ---- navigation ---- */
  const step = (dir: number) => {
    setAnchor((cur) => {
      if (view === "day") return addDays(cur, dir);
      if (view === "week") return addDays(cur, dir * 7);
      if (view === "month") return addMonths(cur, dir);
      return new Date(cur.getFullYear() + dir, cur.getMonth(), 1);
    });
  };
  const goToday = () => setAnchor(startOfDay(new Date()));

  /* ---- range label ---- */
  const rangeLabel = useMemo(() => {
    if (view === "day") return formatDate(toISO(anchor));
    if (view === "week") {
      const s = startOfWeek(anchor);
      const e = addDays(s, 6);
      return `${formatShortDate(toISO(s))} – ${formatShortDate(toISO(e))}`;
    }
    if (view === "month") return `${MONTHS[anchor.getMonth()]} ${anchor.getFullYear()}`;
    return String(anchor.getFullYear());
  }, [view, anchor]);

  /* ---- history filtering + pagination ---- */
  const filteredSessions = useMemo(() => {
    const today = startOfDay(new Date());
    return sessions
      .filter((s) => {
        const d = parseDate(s.session_date) ?? new Date(0);
        if (dateRange === "7" && d.getTime() < addDays(today, -6).getTime()) return false;
        if (dateRange === "30" && d.getTime() < addDays(today, -29).getTime()) return false;
        if (dateRange === "month" && (d.getMonth() !== today.getMonth() || d.getFullYear() !== today.getFullYear())) return false;
        if (subject !== "all" && s.course_code !== subject) return false;
        if (statusFilter !== "all" && s.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hay = `${s.course_code} ${s.course_title} ${s.section} ${s.topic ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (parseDate(b.session_date)?.getTime() ?? 0) - (parseDate(a.session_date)?.getTime() ?? 0));
  }, [sessions, dateRange, subject, statusFilter, search]);

  useEffect(() => { setPage(1); }, [dateRange, subject, statusFilter, search]);

  const pageCount = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const pageRows = filteredSessions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sessions) map.set(s.course_code, s.course_title);
    return Array.from(map.entries());
  }, [sessions]);

  /* teacher/time/room enrichment for a history row from the timetable */
  const enrich = (s: AttSession) => {
    const d = parseDate(s.session_date);
    const wd = d ? weekdayIndex(d) : 0;
    const entry = entries.find((e) => e.weekday === wd && e.course_code === s.course_code && e.section === s.section)
      ?? entries.find((e) => e.weekday === wd && e.course_code === s.course_code);
    return { teacher: entry?.teacher ?? null, time: entry ? formatTimeRange(entry.starts_at, entry.ends_at) : null, room: entry?.room ?? null };
  };

  if (loading) return <SkeletonLoader />;
  if (error) {
    return (
      <div className="sar">
        <div className="sar-empty"><strong>Live data unavailable:</strong> {error}</div>
      </div>
    );
  }
  if (!attendance) return null;

  const overall = attendance.overall;
  const threshold = attendance.threshold;
  const pct = overall.percentage;
  const eligible = pct != null && pct >= threshold;

  const student = home?.student;
  const traineeName = student?.full_name ?? studentName;
  const traineeId = student?.student_number ?? "—";
  const programLine = `${student?.program ?? "Program"} • ${student?.year_label ?? student?.qualification_level ?? ""}`.trim();
  const term = home?.term;

  return (
    <div className="sar">
      {/* Header */}
      <header className="sar-header">
        <div>
          <div className="sar-eyebrow">
            <span>Academic Portal</span>
            <span className="sep">/</span>
            <span className="muted">Student Workspace</span>
          </div>
          <h1 className="sar-title">My Schedule &amp; Attendance</h1>
          <p className="sar-desc">
            View your class timetable, weekly workshop rotations, and official attendance records verified by instructors.
          </p>
        </div>
        <div className="sar-idcard">
          <div className="sar-idcard-icon" aria-hidden="true"><GraduationCap size={18} /></div>
          <div>
            <div className="sar-idcard-name">
              {traineeName}
              <span className="sar-idcard-id">{traineeId}</span>
            </div>
            <div className="sar-idcard-sub">{programLine}</div>
          </div>
        </div>
      </header>

      {/* KPI summary */}
      <section aria-label="Attendance summary">
        <div className="sar-section-label">
          <h2>Term Verification Overview</h2>
          <span className="note">Future and unrecorded sessions are excluded from rate calculations.</span>
        </div>
        <div className="sar-kpis" style={{ marginTop: 12 }}>
          <div className="sar-kpi">
            <div className="sar-kpi-top">
              <div>
                <span className="sar-kpi-label">Overall Rate</span>
                <span className="sar-kpi-value">{formatPercent(pct)}</span>
              </div>
              <div className="sar-kpi-icon" aria-hidden="true"><CheckCircle size={20} /></div>
            </div>
            <div>
              <div className="sar-bar"><div className="sar-bar-fill" style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} /></div>
              <div className={`sar-kpi-eligible ${eligible ? "" : "sar-kpi-eligible--warn"}`} style={{ marginTop: 6 }}>
                <CheckCircle size={14} aria-hidden="true" />
                {eligible ? `Eligible for National CoC Exam (Min ${threshold}%)` : `Below ${threshold}% minimum`}
              </div>
            </div>
          </div>

          <div className="sar-kpi sar-kpi--present">
            <div className="sar-kpi-top">
              <div>
                <span className="sar-kpi-label">Present Sessions</span>
                <span className="sar-kpi-value">{overall.present}</span>
              </div>
              <div className="sar-kpi-icon" aria-hidden="true"><CheckCircle size={20} /></div>
            </div>
            <p className="sar-kpi-sub">Out of <strong>{overall.total_sessions}</strong> conducted sessions</p>
          </div>

          <div className="sar-kpi sar-kpi--absent">
            <div className="sar-kpi-top">
              <div>
                <span className="sar-kpi-label">Absent (Unexcused)</span>
                <span className="sar-kpi-value sar-kpi-value--bad">{overall.absent}</span>
              </div>
              <div className="sar-kpi-icon" aria-hidden="true"><CalendarX size={20} /></div>
            </div>
            <p className="sar-kpi-sub">Only submitted absence records</p>
          </div>

          <div className="sar-kpi sar-kpi--late">
            <div className="sar-kpi-top">
              <div>
                <span className="sar-kpi-label">Late</span>
                <span className="sar-kpi-value">{overall.late}</span>
              </div>
              <div className="sar-kpi-icon" aria-hidden="true"><Clock size={20} /></div>
            </div>
            <p className="sar-kpi-sub">{overall.excused} excused record{overall.excused === 1 ? "" : "s"} in history</p>
          </div>
        </div>
      </section>

      {/* Calendar controls */}
      <section className="sar-controls" aria-label="Calendar controls">
        <div className="sar-controls-left">
          <span className="sar-chip">
            <GraduationCap size={16} aria-hidden="true" />
            <span className="muted">Academic Year:</span>
            <strong>{term?.academic_year ?? "—"}</strong>
          </span>
          <span className="sar-chip">
            <CalendarDays size={16} aria-hidden="true" />
            <span className="muted">Semester:</span>
            <strong>{term?.name ?? "—"}</strong>
          </span>
          <div className="sar-nav">
            <button type="button" onClick={() => step(-1)} aria-label={`Previous ${view}`} title={`Previous ${view}`}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={goToday}>Today</button>
            <button type="button" onClick={() => step(1)} aria-label={`Next ${view}`} title={`Next ${view}`}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="sar-controls-right">
          <span className="sar-range">
            <CalendarDays size={18} aria-hidden="true" />
            <strong>{rangeLabel}</strong>
          </span>
          <div className="sar-seg" role="tablist" aria-label="Calendar view">
            {(["day", "week", "month", "year"] as ViewMode[]).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                className={view === v ? "active" : ""}
                onClick={() => setView(v)}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <button type="button" className="sar-btn" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            Print
          </button>
        </div>
      </section>

      {/* Calendar */}
      <section className="sar-cal" aria-label="Class timetable">
        <div className="sar-cal-head">
          <div className="sar-cal-title">
            <CalendarDays size={18} aria-hidden="true" />
            {view === "week" ? "Weekly Workshop & Lecture Timetable" : view === "day" ? "Daily Schedule" : view === "month" ? "Monthly Schedule" : "Yearly Overview"}
          </div>
          <div className="sar-legend">
            <span className="sar-legend-item"><span className="sar-legend-dot sar-dot-present" /> Present</span>
            <span className="sar-legend-item"><span className="sar-legend-dot sar-dot-late" /> Late</span>
            <span className="sar-legend-item"><span className="sar-legend-dot sar-dot-excused" /> Excused</span>
            <span className="sar-legend-item"><span className="sar-legend-dot sar-dot-absent" /> Absent</span>
            <span className="sar-legend-item"><span className="sar-legend-dot sar-dot-scheduled" /> Scheduled / Not Recorded</span>
          </div>
        </div>

        {entries.length === 0 ? (
          <p className="sar-empty">No classes are scheduled for your enrolled courses.</p>
        ) : (
          <CalendarViews view={view} anchor={anchor} eventsForDate={eventsForDate} onSelect={setSelected} />
        )}

        <div className="sar-cal-foot">
          <span className="hint">
            <Info size={16} aria-hidden="true" />
            Click any class session to inspect read-only instructor sign-off details.
          </span>
          <span className="sar-td-muted" style={{ fontSize: "0.6875rem" }}>Synced with the Registrar master roster</span>
        </div>
      </section>

      {/* Attendance history */}
      <section className="sar-history" aria-label="Attendance history">
        <div className="sar-history-head">
          <div>
            <h2 className="sar-history-title">Attendance History</h2>
            <p className="sar-history-sub">Chronological log of submitted attendance records certified by instructors.</p>
          </div>
          <span className="sar-count-chip">{filteredSessions.length} record{filteredSessions.length === 1 ? "" : "s"}</span>
        </div>

        <div className="sar-filters">
          <div className="sar-field">
            <label htmlFor="sar-range">Date Span</label>
            <div className="sar-select-wrap">
              <select id="sar-range" className="sar-select" value={dateRange} onChange={(e) => setDateRange(e.target.value as typeof dateRange)}>
                <option value="all">All records</option>
                <option value="30">Past 30 days</option>
                <option value="7">Past 7 days</option>
                <option value="month">This month</option>
              </select>
              <span className="chev" aria-hidden="true"><ChevronRight size={16} style={{ transform: "rotate(90deg)" }} /></span>
            </div>
          </div>

          <div className="sar-field">
            <label htmlFor="sar-subject">Subject</label>
            <div className="sar-select-wrap">
              <select id="sar-subject" className="sar-select" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="all">All modules</option>
                {subjectOptions.map(([code, title]) => (
                  <option key={code} value={code}>{title} ({code})</option>
                ))}
              </select>
              <span className="chev" aria-hidden="true"><ChevronRight size={16} style={{ transform: "rotate(90deg)" }} /></span>
            </div>
          </div>

          <div className="sar-field">
            <label htmlFor="sar-status">Attendance Status</label>
            <div className="sar-select-wrap">
              <select id="sar-status" className="sar-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                <option value="all">All statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="excused">Excused</option>
                <option value="absent">Absent</option>
              </select>
              <span className="chev" aria-hidden="true"><ChevronRight size={16} style={{ transform: "rotate(90deg)" }} /></span>
            </div>
          </div>

          <div className="sar-field">
            <label htmlFor="sar-search">Search</label>
            <input
              id="sar-search"
              className="sar-input"
              type="text"
              placeholder="Search course, code, topic…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {pageRows.length === 0 ? (
          <p className="sar-empty sar-empty--sm">No attendance records match your filters.</p>
        ) : (
          <div className="sar-table-scroll">
            <table className="sar-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Class / Session</th>
                  <th scope="col">Teacher</th>
                  <th scope="col">Session Time</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((s, i) => {
                  const info = enrich(s);
                  return (
                    <tr key={`${s.course_code}-${s.session_date}-${i}`}>
                      <td className="sar-nowrap">
                        <span className="sar-td-strong">{formatShortDate(s.session_date)}</span>
                      </td>
                      <td>
                        <span className="sar-td-strong">{s.course_title}</span>
                        <span className="sar-td-sub">{s.course_code}</span>
                      </td>
                      <td className="sar-td-muted sar-nowrap">{s.topic ?? `Section ${s.section}`}</td>
                      <td className="sar-nowrap">{info.teacher ?? "—"}</td>
                      <td className="sar-td-muted sar-nowrap">{info.time ?? "—"}</td>
                      <td className="sar-nowrap"><StatusPill status={(s.status as StatusKey) ?? "not_recorded"} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pageCount > 1 ? (
          <div className="sar-pagination">
            <span className="info">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredSessions.length)} of {filteredSessions.length}
            </span>
            <div className="sar-page-btns">
              <button type="button" className="sar-page-btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                Previous
              </button>
              <span className="info">Page {page} of {pageCount}</span>
              <button type="button" className="sar-page-btn" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={page >= pageCount}>
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {selected ? <SessionModal event={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

/* ---------- calendar view switch ---------- */
function CalendarViews({
  view,
  anchor,
  eventsForDate,
  onSelect,
}: {
  view: ViewMode;
  anchor: Date;
  eventsForDate: (d: Date) => CalEvent[];
  onSelect: (e: CalEvent) => void;
}) {
  if (view === "day") return <DayView anchor={anchor} eventsForDate={eventsForDate} onSelect={onSelect} />;
  if (view === "week") return <WeekView anchor={anchor} eventsForDate={eventsForDate} onSelect={onSelect} />;
  if (view === "month") return <MonthView anchor={anchor} eventsForDate={eventsForDate} onSelect={onSelect} />;
  return <YearView anchor={anchor} eventsForDate={eventsForDate} onSelect={onSelect} />;
}

function EventCard({ event, onSelect }: { event: CalEvent; onSelect: (e: CalEvent) => void }) {
  const m = statusMeta(event.status);
  return (
    <button
      type="button"
      className={`sar-event sar-event--${event.status}${isSameDay(event.date, new Date()) ? " sar-event--today" : ""}`}
      onClick={() => onSelect(event)}
    >
      <span className="sar-event-title">{event.entry.course_title}</span>
      <StatusPill status={event.status} />
      <span className="sar-event-meta"><UserRound size={12} aria-hidden="true" /><span>{event.entry.teacher ?? "TBA"}</span></span>
      <span className="sar-event-meta"><MapPin size={12} aria-hidden="true" /><span>{event.entry.room ?? "TBA"}</span></span>
      <span className="sar-event-meta"><Clock size={12} aria-hidden="true" /><span>{formatTimeRange(event.entry.starts_at, event.entry.ends_at)}</span></span>
      <span className="sar-event-code">{event.entry.course_code}</span>
      <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{m.label}</span>
    </button>
  );
}

function DayView({ anchor, eventsForDate, onSelect }: { anchor: Date; eventsForDate: (d: Date) => CalEvent[]; onSelect: (e: CalEvent) => void }) {
  const events = eventsForDate(anchor);
  return (
    <div className="sar-cal-scroll">
      <div className="sar-grid sar-grid-body sar-grid-body--day" style={{ display: "block" }}>
        <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--sar-primary)" }}>
            {formatDate(toISO(anchor))}
          </div>
          {events.length === 0 ? (
            <p className="sar-empty sar-empty--sm">No classes scheduled for this day.</p>
          ) : (
            events.map((e, i) => <EventCard key={i} event={e} onSelect={onSelect} />)
          )}
        </div>
      </div>
    </div>
  );
}

function WeekView({ anchor, eventsForDate, onSelect }: { anchor: Date; eventsForDate: (d: Date) => CalEvent[]; onSelect: (e: CalEvent) => void }) {
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="sar-cal-scroll">
      <div className="sar-grid sar-grid--week">
        <div className="sar-grid-head">
          <div>Week</div>
          {days.map((d) => {
            const today = isSameDay(d, new Date());
            return (
              <div key={toISO(d)} className={today ? "today" : ""}>
                <span className="dow">{DOW[weekdayIndex(d) - 1]}</span>
                <span className="dom">{d.getDate()}</span>
              </div>
            );
          })}
        </div>
        <div className="sar-grid-body">
          <div className="sar-timecol">
            <span style={{ fontWeight: 700, color: "var(--sar-primary)" }}>{start.getDate()} {MONTHS[start.getMonth()].slice(0, 3)}</span>
          </div>
          {days.map((d) => {
            const today = isSameDay(d, new Date());
            const events = eventsForDate(d);
            return (
              <div key={toISO(d)} className={`sar-daycol${today ? " sar-daycol--today" : ""}`}>
                {events.length === 0 ? (
                  <span style={{ fontSize: "0.625rem", color: "var(--sar-muted-light)", textAlign: "center", marginTop: 8 }}>—</span>
                ) : (
                  events.map((e, i) => <EventCard key={i} event={e} onSelect={onSelect} />)
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MonthView({ anchor, eventsForDate, onSelect }: { anchor: Date; eventsForDate: (d: Date) => CalEvent[]; onSelect: (e: CalEvent) => void }) {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const first = new Date(year, month, 1);
  const offset = weekdayIndex(first) - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ date: Date | null }> = [];
  for (let i = 0; i < offset; i += 1) cells.push({ date: null });
  for (let d = 1; d <= daysInMonth; d += 1) cells.push({ date: new Date(year, month, d) });
  while (cells.length % 7 !== 0) cells.push({ date: null });

  return (
    <div className="sar-cal-scroll">
      <div className="sar-month">
        <div className="sar-month-grid">
          {DOW.map((d) => <div key={d} className="sar-month-dow">{d}</div>)}
          {cells.map((cell, idx) => {
            if (!cell.date) return <div key={idx} className="sar-month-cell" />;
            const d = cell.date;
            const today = isSameDay(d, new Date());
            const events = eventsForDate(d);
            return (
              <div key={idx} className={`sar-month-cell${today ? " sar-month-cell--today" : ""}`}>
                <span className={`sar-month-num${today ? " sar-month-num--today" : ""}`}>{d.getDate()}</span>
                {events.slice(0, 2).map((e, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`sar-month-event sar-month-event--${e.status}`}
                    onClick={() => onSelect(e)}
                    title={`${e.entry.course_title} · ${formatTimeRange(e.entry.starts_at, e.entry.ends_at)}`}
                  >
                    {e.entry.course_title}
                  </button>
                ))}
                {events.length > 2 ? <span className="sar-month-more">+{events.length - 2} more</span> : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function YearView({ anchor, eventsForDate, onSelect }: { anchor: Date; eventsForDate: (d: Date) => CalEvent[]; onSelect: (e: CalEvent) => void }) {
  const year = anchor.getFullYear();
  return (
    <div className="sar-cal-scroll">
      <div className="sar-year">
        {MONTHS.map((name, m) => {
          const daysInMonth = new Date(year, m + 1, 0).getDate();
          const offset = weekdayIndex(new Date(year, m, 1)) - 1;
          const cells: Array<number | null> = [];
          for (let i = 0; i < offset; i += 1) cells.push(null);
          for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
          return (
            <div key={name} className="sar-mini">
              <div className="sar-mini-title">{name}</div>
              <div className="sar-mini-grid">
                {DOW.map((d) => <span key={d} className="sar-mini-dow">{d[0]}</span>)}
                {cells.map((day, i) => {
                  if (day == null) return <span key={i} className="sar-mini-day" />;
                  const date = new Date(year, m, day);
                  const has = eventsForDate(date).length > 0;
                  const today = isSameDay(date, new Date());
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`sar-mini-day${has ? " sar-mini-day--has" : ""}${today ? " sar-mini-day--today" : ""}`}
                      onClick={() => {
                        const ev = eventsForDate(date)[0];
                        if (ev) onSelect(ev);
                      }}
                      disabled={!has}
                      style={{ border: 0, background: "transparent", cursor: has ? "pointer" : "default", fontFamily: "inherit" }}
                      title={has ? `${day} ${name} — ${eventsForDate(date).length} class(es)` : undefined}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}