import React from "react";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Calendar,
  Church,
  ClipboardCheck,
  Clock,
  FileText,
  MapPin,
  Megaphone,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
} from "lucide-react";
import type { TeacherDashboardResponse, TeacherTab } from "../TeacherDashboard";
import "../../../../styles/dashboard/teacher/overview.css";

type Props = {
  data: TeacherDashboardResponse | null;
  loading: boolean;
  onSelectTab?: (tab: TeacherTab) => void;
  onOpenGradebook?: (classId: number) => void;
  onRefresh?: () => void;
};

export default function OverviewPage({ data, loading, onSelectTab, onOpenGradebook }: Props) {
  const classes = data?.classes ?? [];
  const announcements = data?.announcements ?? [];
  const totals = data?.totals;
  const teacher = data?.teacher;

  const fullName = teacher ? [teacher.first_name, teacher.last_name].filter(Boolean).join(" ") : "Instructor";
  const firstName = teacher?.first_name || fullName;

  const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const todayShort = todayName.slice(0, 3).toLowerCase();
  const matchesToday = (d?: string) => !!d && (d.toLowerCase().startsWith(todayShort) || d.toLowerCase() === todayName.toLowerCase());

  const todaySlots = classes
    .map((c) => ({ c, slot: (c.timetable || []).find((s) => matchesToday(s.day)) }))
    .filter((x) => x.slot);
  const schedule = (todaySlots.length ? todaySlots.map((x) => ({ c: x.c, slot: x.slot! })) : classes.map((c) => ({ c, slot: (c.timetable || [])[0] }))).slice(0, 4);

  const studentsAssigned = classes.reduce((sum, c) => sum + (c.student_count || 0), 0);
  const attendancePending: number = 0; // not provided by the teacher API
  const toGrade = totals?.pending_grades ?? 0;
  const lowAttendance = totals?.low_attendance ?? 0;
  const bays = new Set(schedule.map((s) => s.slot?.room || s.c.room).filter(Boolean)).size;

  const dateLabel = new Date().toLocaleDateString("en-US", { weekday: "long", day: "2-digit", month: "short", year: "numeric" });
  const termLabel = classes[0]?.semester_name || "Current Term";

  const goGradebook = () => {
    if (classes[0]?.id != null && onOpenGradebook) onOpenGradebook(classes[0].id);
    else onSelectTab?.("gradebook");
  };

  if (loading) {
    return (
      <div className="tov">
        <div className="tov-banner"><div className="tov-banner-inner"><div style={{ color: "var(--tov-muted)" }}>Loading your teaching overview…</div></div></div>
      </div>
    );
  }

  return (
    <div className="tov">
      {/* Welcome banner */}
      <div className="tov-banner">
        <div className="tov-banner-inner">
          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", maxWidth: "42rem" }}>
            <div className="tov-badges">
              <span className="tov-chip tov-chip--date"><span className="dot" /> {dateLabel}</span>
              <span className="tov-chip tov-chip--term">{termLabel}</span>
            </div>
            <h1 className="tov-title">Welcome, Inst. {firstName}</h1>
            <p className="tov-lede">
              You have <strong>{schedule.length} workshop sessions</strong> scheduled today across {bays} {bays === 1 ? "bay" : "bays"}.{" "}
              <strong className="sec">{attendancePending} attendance roster{attendancePending === 1 ? "" : "s"}</strong> pending submission, and{" "}
              <strong>{toGrade} assessment{toGrade === 1 ? "" : "s"}</strong> require your grading.
            </p>
          </div>
          <div className="tov-banner-actions">
            <button type="button" className="tov-btn" onClick={() => onSelectTab?.("timetable")}>
              <Wrench size={18} /> Workshop Bay Log
            </button>
            <button type="button" className="tov-btn tov-btn--primary" onClick={() => onSelectTab?.("attendance")}>
              <ClipboardCheck size={18} /> + Record Attendance
            </button>
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="tov-kpis">
        <div className="tov-kpi">
          <div className="tov-kpi-top">
            <span className="tov-kpi-label">My Classes</span>
            <div className="tov-kpi-icon"><Users size={20} /></div>
          </div>
          <div>
            <div className="tov-kpi-value">{classes.length} <span className="tov-kpi-unit">Cohorts</span></div>
            <p className="tov-kpi-sub" title={classes.map((c) => `${c.course_title} Sec ${c.section}`).join(", ")}>
              {classes.slice(0, 3).map((c) => `${c.course_title} Sec ${c.section}`).join(", ") || "No assigned cohorts"}
            </p>
          </div>
        </div>

        <div className="tov-kpi">
          <div className="tov-kpi-top">
            <span className="tov-kpi-label">Students Assigned</span>
            <div className="tov-kpi-icon"><UserCheck size={20} /></div>
          </div>
          <div>
            <div className="tov-kpi-value">{studentsAssigned} <span className="tov-kpi-unit">Trainees</span></div>
            <p className="tov-kpi-sub">{classes[0]?.course_title ? `${classes[0].course_title} active registration` : "No active registration"}</p>
          </div>
        </div>

        <div className="tov-kpi">
          <div className="tov-kpi-top">
            <span className="tov-kpi-label">Attendance Pending</span>
            <span className="tov-kpi-badge tov-kpi-badge--action">{attendancePending > 0 ? "Action Required" : "Clear"}</span>
          </div>
          <div>
            <div className="tov-kpi-value tov-kpi-value--sec">{attendancePending} <span className="tov-kpi-unit">Roster</span></div>
            <p className="tov-kpi-sub">{attendancePending > 0 ? "Awaiting submission" : "No pending rosters reported"}</p>
          </div>
        </div>

        <div className="tov-kpi">
          <div className="tov-kpi-top">
            <span className="tov-kpi-label">Assessments to Grade</span>
            <span className="tov-kpi-badge tov-kpi-badge--gold">{toGrade > 0 ? "Pending" : "Clear"}</span>
          </div>
          <div>
            <div className="tov-kpi-value">{toGrade} <span className="tov-kpi-unit">Submissions</span></div>
            <p className="tov-kpi-sub">{classes[0] ? `${classes[0].course_code} Continuous Assessment` : "No assessments"}</p>
          </div>
        </div>
      </div>

      {/* 2-column workstation */}
      <div className="tov-grid">
        {/* Left column */}
        <div className="tov-col-left">
          {/* Today's schedule */}
          <section>
            <div className="tov-sec-head">
              <div className="tov-sec-title">
                <span className="ic"><Calendar size={22} /></span>
                <h2>Today's Schedule</h2>
              </div>
              <span className="tov-sec-meta">{schedule.length} Sessions Today</span>
            </div>
            <div className="tov-sessions">
              {schedule.length === 0 && <div className="tov-empty">No sessions scheduled.</div>}
              {schedule.map(({ c, slot }, i) => (
                <div key={`${c.id}-${i}`} className="tov-session">
                  <div className="tov-session-main">
                    <div className={`tov-time ${i === 1 ? "tov-time--next" : ""}`}>
                      <span className="tov-time-main">{slot?.time || "—"}</span>
                      <span className="tov-time-sub">{slot?.time ? "" : "TBD"}</span>
                    </div>
                    <div className="tov-session-body">
                      <div className="tov-session-top">
                        <span className="tov-cohort">{c.course_title} (Sec {c.section})</span>
                        <span className="tov-tag">{c.student_count} Trainees</span>
                        <span className="tov-tag tov-tag--ended">Scheduled</span>
                      </div>
                      <p className="tov-course">{c.course_code}: {c.course_title}</p>
                      <span className="tov-loc"><MapPin size={16} /> {slot?.room || c.room || "Room TBD"}</span>
                    </div>
                  </div>
                  <div className="tov-session-action">
                    <button
                      type="button"
                      className={`tov-btn tov-btn--sm ${i === 0 ? "tov-btn--primary" : ""}`}
                      onClick={() => (i === 1 ? onSelectTab?.("timetable") : onSelectTab?.("attendance"))}
                    >
                      <ClipboardCheck size={16} /> {i === 1 ? "Lesson Plan" : "Submit Attendance"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Pending work queue */}
          <section>
            <div className="tov-sec-head">
              <div className="tov-sec-title">
                <span className="ic"><AlertCircle size={22} /></span>
                <h2>Pending Work Queue</h2>
              </div>
              <span className="tov-sec-meta tov-sec-meta--action">{[toGrade > 0, lowAttendance > 0, classes.length > 0].filter(Boolean).length} Actions Required</span>
            </div>
            <div className="tov-tasks">
              {toGrade > 0 && (
                <div className="tov-task">
                  <div className="tov-task-main">
                    <div className="tov-task-icon tov-task-icon--gold"><FileText size={20} /></div>
                    <div className="tov-task-body">
                      <span className="tov-task-title">Grade Practical Rubric: {classes[0]?.course_code || "Continuous Assessment"}</span>
                      <p className="tov-task-sub">{toGrade} submission{toGrade === 1 ? "" : "s"} pending grade entry</p>
                      <span className="tov-task-note"><Clock size={14} /> Enter grades before final review</span>
                    </div>
                  </div>
                  <div className="tov-task-action"><button type="button" className="tov-btn tov-btn--sm" onClick={goGradebook}>Enter Grades</button></div>
                </div>
              )}

              {lowAttendance > 0 && (
                <div className="tov-task">
                  <div className="tov-task-main">
                    <div className="tov-task-icon tov-task-icon--action"><AlertCircle size={20} /></div>
                    <div className="tov-task-body">
                      <span className="tov-task-title">Attendance Follow-up Required</span>
                      <p className="tov-task-sub">{lowAttendance} trainee{lowAttendance === 1 ? "" : "s"} below the attendance threshold</p>
                      <span className="tov-task-note"><Clock size={14} /> Review and follow up</span>
                    </div>
                  </div>
                  <div className="tov-task-action"><button type="button" className="tov-btn tov-btn--sm tov-btn--primary" onClick={() => onSelectTab?.("attendance")}>Take Rollcall</button></div>
                </div>
              )}

              {classes.length > 0 && (
                <div className="tov-task">
                  <div className="tov-task-main">
                    <div className="tov-task-icon tov-task-icon--high"><BadgeCheck size={20} /></div>
                    <div className="tov-task-body">
                      <span className="tov-task-title">Class Roster Verification</span>
                      <p className="tov-task-sub">{classes.map((c) => `${c.course_title} (Sec ${c.section})`).slice(0, 2).join(" • ")}</p>
                      <span className="tov-task-note"><Calendar size={14} /> Confirm enrolled trainees for your sections</span>
                    </div>
                  </div>
                  <div className="tov-task-action"><button type="button" className="tov-btn tov-btn--sm" onClick={() => onSelectTab?.("classes")}>Verify List</button></div>
                </div>
              )}

              {toGrade === 0 && lowAttendance === 0 && classes.length === 0 && (
                <div className="tov-empty">You're all caught up — no pending actions.</div>
              )}
            </div>
          </section>

          {/* Department contact quick bar */}
          <div className="tov-deptbar">
            <div className="who">
              <div className="av"><Wrench size={18} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="t1">{teacher?.department ? `${teacher.department} Toolroom Support` : "Department Toolroom Support"}</div>
                <div className="t2">Storekeeper coordination for workshop bays</div>
              </div>
            </div>
            <div className="status">Tool Requisitions Open Until 15:00</div>
          </div>
        </div>

        {/* Right column */}
        <div className="tov-col-right">
          {/* Bay protocol note */}
          <section className="tov-bay">
            <div className="tov-bay-head">
              <div className="tov-bay-label"><ShieldCheck size={20} /><span>Bay Protocol</span></div>
              <span className="tov-bay-badge">Mandatory</span>
            </div>
            <h3 className="tov-bay-title">PPE &amp; Machine Safety Inspection Reminder</h3>
            <p className="tov-bay-text">
              Ensure all trainees entering <strong>{schedule[1]?.slot?.room || schedule[0]?.c.room || "the workshop bay"}</strong> have reinforced steel-toe boots and ANSI safety goggles before machine activation. Report any fluid seepage immediately.
            </p>
            <div className="tov-bay-foot">
              <span>Supervisor: Inst. {fullName}</span>
              <button type="button" className="tov-link" onClick={() => onSelectTab?.("classes")}>Full Compliance Log <ArrowRight size={14} /></button>
            </div>
          </section>

          {/* Institutional notices */}
          <section>
            <div className="tov-sec-head">
              <div className="tov-sec-title">
                <span className="ic"><Megaphone size={22} /></span>
                <h2>Institutional Notices</h2>
              </div>
              <button type="button" className="tov-link" onClick={() => onSelectTab?.("announcements")}>View All</button>
            </div>
            <div className="tov-notices">
              {announcements.length === 0 && <div className="tov-empty">No notices available.</div>}
              {announcements.slice(0, 3).map((a) => (
                <article key={a.id} className="tov-notice">
                  <div className="tov-notice-top">
                    <span className="tov-notice-src">{a.audience || "College"}</span>
                    <span className="tov-notice-date">{a.published_at ? new Date(a.published_at).toLocaleDateString() : ""}</span>
                  </div>
                  <h3 className="tov-notice-title">{a.title}</h3>
                  <p className="tov-notice-body">{a.body}</p>
                </article>
              ))}
            </div>
          </section>

          {/* Partnership card */}
          <div className="tov-partner">
            <div className="who">
              <div className="av"><Church size={22} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="t1">St. Anthony TVET College</div>
                <div className="t2">Ethiopian Catholic Church &amp; CRS Vocational Partnership</div>
              </div>
            </div>
            <span className="yr">2017 E.C.</span>
          </div>
        </div>
      </div>
    </div>
  );
}