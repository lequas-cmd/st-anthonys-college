import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Hand,
  HeartPulse,
  ListChecks,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  UserX,
  X,
} from "lucide-react";
import { apiRequest } from "../../../../services/api";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { AdminLookups } from "../adminUtils";
import "../../../../styles/dashboard/admin/attendance.css";

type CacheEntry = { records: any[]; roster: any[] };

const todayISO = () => new Date().toISOString().slice(0, 10);

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "?";

export default function AttendancePage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [lookups, setLookups] = useState<AdminLookups | null>(null);
  const [offerings, setOfferings] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [cache, setCache] = useState<Record<number, CacheEntry>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [query, setQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [instFilter, setInstFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSessionId, setDrawerSessionId] = useState<number | null>(null);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);

  const loadBase = async () => {
    setLoading(true);
    setError(null);
    try {
      const [l, o, s] = await Promise.all([
        apiRequest<AdminLookups>("/dashboard/admin/lookups"),
        apiRequest<{ offerings: any[] }>("/dashboard/admin/offerings"),
        apiRequest<{ sessions: any[] }>("/dashboard/admin/attendance/sessions"),
      ]);
      setLookups(l);
      setOfferings(o.offerings || []);
      setSessions(s.sessions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load attendance data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBase();
  }, []);

  // lookup maps
  const offeringById = useMemo(() => {
    const m = new Map<number, any>();
    for (const o of offerings) m.set(o.id, o);
    return m;
  }, [offerings]);
  const courseById = useMemo(() => {
    const m = new Map<number, any>();
    for (const c of lookups?.courses || []) m.set(c.id, c);
    return m;
  }, [lookups]);
  const programById = useMemo(() => {
    const m = new Map<number, any>();
    for (const p of lookups?.programs || []) m.set(p.id, p);
    return m;
  }, [lookups]);

  // representative session per offering for the selected date
  const reps = useMemo(() => {
    const day = sessions.filter((s) => String(s.session_date || "").slice(0, 10) === selectedDate);
    const map = new Map<number, any>();
    for (const s of day) {
      const cur = map.get(s.offering_id);
      if (!cur || s.id > cur.id) map.set(s.offering_id, s);
    }
    return [...map.values()];
  }, [sessions, selectedDate]);

  // fetch records for representative sessions not yet cached
  useEffect(() => {
    let cancelled = false;
    const missing = reps.filter((r) => !cache[r.id]);
    if (!missing.length) return;
    (async () => {
      const res = await Promise.all(
        missing.map((r) =>
          apiRequest<CacheEntry>(`/dashboard/admin/attendance/sessions/${r.id}/records`)
            .then((x): [number, CacheEntry] => [r.id, x])
            .catch((): [number, CacheEntry] => [r.id, { records: [], roster: [] }])
        )
      );
      if (cancelled) return;
      setCache((prev) => {
        const n = { ...prev };
        for (const [id, val] of res) n[id] = val;
        return n;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [reps, cache]);

  const rows = useMemo(() => {
    return reps.map((rep) => {
      const info = cache[rep.id] || { records: [], roster: [] };
      const records: any[] = info.records || [];
      const roster: any[] = info.roster || [];
      const counts = { present: 0, absent: 0, late: 0, excused: 0 };
      for (const r of records) {
        const st = r.status as string;
        if (st === "present" || st === "absent" || st === "late" || st === "excused") counts[st]++;
      }
      const marked = records.length;
      let status = "pending";
      let statusLabel = "Pending Rollcall";
      let time = "";
      if (marked > 0 && roster.length > 0 && marked < roster.length) {
        status = "incomplete";
        statusLabel = `Incomplete (${roster.length - marked} Unmarked)`;
      } else if (marked > 0) {
        status = "submitted";
        const t = records[records.length - 1]?.marked_at;
        if (t) time = new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        statusLabel = `Submitted${time ? ` (${time})` : ""}`;
      }
      const offering = offeringById.get(rep.offering_id);
      const course = offering ? courseById.get(offering.course_id) : null;
      const program = course && course.program_id ? programById.get(course.program_id) : null;
      const instructor = offering ? `${offering.teacher_first || ""} ${offering.teacher_last || ""}`.trim() : "";
      return {
        rep,
        info,
        counts,
        marked,
        roster,
        status,
        statusLabel,
        department: program?.department || "—",
        level: program?.qualification_level || "—",
        instructor: instructor || "—",
        room: offering?.room_name || offering?.room || "—",
        cohort: `${rep.course_code} (Sec ${rep.section})`,
        sub: `${offering?.room_name || offering?.room || "—"} • ${offering?.semester_name || "Current Term"}`,
      };
    });
  }, [reps, cache, offeringById, courseById, programById]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (deptFilter && r.department !== deptFilter) return false;
      if (levelFilter && r.level !== levelFilter) return false;
      if (instFilter && r.instructor !== instFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.cohort.toLowerCase().includes(q) ||
        r.room.toLowerCase().includes(q) ||
        r.instructor.toLowerCase().includes(q) ||
        (r.rep.course_title || "").toLowerCase().includes(q)
      );
    });
  }, [rows, query, deptFilter, levelFilter, instFilter, statusFilter]);

  const deptOptions = useMemo(() => [...new Set(rows.map((r) => r.department).filter((d) => d && d !== "—"))], [rows]);
  const levelOptions = useMemo(() => [...new Set(rows.map((r) => r.level).filter((l) => l && l !== "—"))], [rows]);
  const instOptions = useMemo(() => [...new Set(rows.map((r) => r.instructor).filter((i) => i && i !== "—"))], [rows]);

  // KPIs from filtered rows (real submitted records only)
  const kpi = useMemo(() => {
    const scheduled = filtered.length;
    const submitted = filtered.filter((r) => r.status === "submitted").length;
    const pending = filtered.filter((r) => r.status === "pending").length;
    let present = 0,
      absent = 0,
      late = 0,
      excused = 0;
    for (const r of filtered) {
      present += r.counts.present;
      absent += r.counts.absent;
      late += r.counts.late;
      excused += r.counts.excused;
    }
    const marked = present + absent + late + excused;
    return {
      scheduled,
      submitted,
      pending,
      submitPct: scheduled ? Math.round((submitted / scheduled) * 100) : 0,
      present,
      presentRate: marked ? Math.round((present / marked) * 100) : 0,
      absent,
      excused,
    };
  }, [filtered]);

  const resetFilters = () => {
    setQuery("");
    setDeptFilter("");
    setLevelFilter("");
    setInstFilter("");
    setStatusFilter("");
  };

  const openDrawer = async (sessionId: number) => {
    setDrawerSessionId(sessionId);
    setDrawerOpen(true);
    setMarks({});
    if (!cache[sessionId]) {
      try {
        const res = await apiRequest<CacheEntry>(`/dashboard/admin/attendance/sessions/${sessionId}/records`);
        setCache((prev) => ({ ...prev, [sessionId]: res }));
        const m: Record<number, string> = {};
        for (const r of res.records || []) m[r.student_id] = r.status;
        setMarks(m);
      } catch {
        /* ignore */
      }
    } else {
      const m: Record<number, string> = {};
      for (const r of cache[sessionId].records || []) m[r.student_id] = r.status;
      setMarks(m);
    }
  };

  const drawerInfo = drawerSessionId ? cache[drawerSessionId] : null;
  const drawerMarks = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const v of Object.values(marks)) {
      if (v === "present" || v === "absent" || v === "late" || v === "excused") c[v]++;
    }
    return c;
  }, [marks]);

  const saveMarks = async () => {
    if (!drawerSessionId) return;
    setSaving(true);
    try {
      const recs = Object.entries(marks)
        .filter(([, v]) => v)
        .map(([sid, status]) => ({ student_id: Number(sid), status }));
      await apiRequest(`/dashboard/admin/attendance/sessions/${drawerSessionId}/records`, {
        method: "PUT",
        body: JSON.stringify({ records: recs }),
      });
      setCache((prev) => {
        const n = { ...prev };
        delete n[drawerSessionId];
        return n;
      });
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save attendance.");
    } finally {
      setSaving(false);
    }
  };

  const exportRegister = () => {
    const header = ["Class & Section", "Department", "Level", "Instructor", "Present", "Absent", "Late", "Excused", "Status"];
    const data = filtered.map((r) => [
      r.cohort,
      r.department,
      r.level,
      r.instructor,
      r.marked ? String(r.counts.present) : "",
      r.marked ? String(r.counts.absent) : "",
      r.marked ? String(r.counts.late) : "",
      r.marked ? String(r.counts.excused) : "",
      r.statusLabel,
    ]);
    const csv = [header, ...data].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || parentLoading) return <LoadingState message="Loading attendance ledger…" />;

  const dateObj = new Date(selectedDate + "T00:00:00");
  const dateLabel = dateObj.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  const weekday = dateObj.toLocaleDateString(undefined, { weekday: "long" });

  return (
    <div className="aat">
      <header className="aat-header">
        <div>
          <div className="aat-crumb">
            <span>Administrator</span>
            <ChevronRight size={14} />
            <span className="cur">Attendance</span>
          </div>
          <div className="aat-title-row">
            <h1 className="aat-title">Attendance</h1>
            <span className="aat-amh">የዕለት ተገኝነት መዝገብ</span>
          </div>
          <p className="aat-sub">Monitor and review attendance rosters, workshop compliance, and rollcall submissions across TVET departments and classes.</p>
        </div>
        <div className="aat-actions">
          <div className="aat-datecard">
            <span className="cal"><Calendar size={18} /></span>
            <div className="txt">
              <span className="d1">{dateLabel}</span>
              <span className="d2">{weekday}</span>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayISO())}
              title="Change attendance date"
            />
          </div>
          <button type="button" className="aat-btn" onClick={exportRegister} disabled={filtered.length === 0}>
            <Download size={18} /> Export Daily Register
          </button>
          <button
            type="button"
            className="aat-btn aat-btn--primary"
            disabled={filtered.length === 0}
            onClick={() => filtered[0] && openDrawer(filtered[0].rep.id)}
          >
            <ShieldCheck size={18} /> Take Admin Rollcall / Override
          </button>
        </div>
      </header>

      <section className="aat-kpis">
        <div className="aat-kpi">
          <div className="aat-kpi-head">
            <span className="aat-kpi-label">Classes Scheduled Today</span>
            <div className="aat-kpi-icon"><ListChecks size={18} /></div>
          </div>
          <div className="aat-kpi-value"><span className="num">{kpi.scheduled}</span><span className="unit">Cohorts</span></div>
          <div className="aat-kpi-foot"><span>Morning &amp; Afternoon Sessions</span><span className="pos">{kpi.scheduled} Active</span></div>
        </div>
        <div className="aat-kpi">
          <div className="aat-kpi-head">
            <span className="aat-kpi-label">Attendance Submitted</span>
            <span className="aat-kpi-badge aat-kpi-badge--gold">{kpi.submitPct}% Recorded</span>
          </div>
          <div className="aat-kpi-value">
            <span className="num">{kpi.submitted} <span className="muted">/ {kpi.scheduled}</span></span>
            {kpi.pending > 0 && <span className="unit" style={{ color: "var(--aat-secondary)", fontWeight: 600 }}>{kpi.pending} Pending</span>}
          </div>
          <div className="aat-bar"><div className="aat-bar-fill" style={{ width: `${kpi.submitPct}%` }} /></div>
          <div className="aat-kpi-foot" style={{ background: "transparent", padding: 0 }}><span>{kpi.pending} rosters awaiting instructor signature</span></div>
        </div>
        <div className="aat-kpi">
          <div className="aat-kpi-head">
            <span className="aat-kpi-label">Students Present</span>
            <span className="aat-kpi-badge">{kpi.presentRate}% Rate</span>
          </div>
          <div className="aat-kpi-value"><span className="num">{kpi.present}</span><span className="unit">Trainees</span></div>
          <div className="aat-kpi-foot"><span>Across recorded sessions</span><span className="pos">Live</span></div>
        </div>
        <div className="aat-kpi">
          <div className="aat-kpi-head">
            <span className="aat-kpi-label">Students Absent</span>
            <div className="aat-kpi-icon aat-kpi-icon--bad"><UserX size={18} /></div>
          </div>
          <div className="aat-kpi-value"><span className="num num--bad">{kpi.absent}</span><span className="unit">Absent</span></div>
          <div className="aat-kpi-foot"><span>{kpi.excused} Excused</span><span style={{ color: "var(--aat-bad)", fontWeight: 600 }}>{kpi.absent} Unexcused</span></div>
        </div>
      </section>

      <section className="aat-filters">
        <div className="aat-search">
          <span className="ic"><Search size={18} /></span>
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search cohort, room, bay, or instructor..." />
        </div>
        <select className="aat-select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
          <option value="">All Departments</option>
          {deptOptions.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="aat-select" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
          <option value="">All TVET Levels</option>
          {levelOptions.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <select className="aat-select" value={instFilter} onChange={(e) => setInstFilter(e.target.value)}>
          <option value="">All Instructors</option>
          {instOptions.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
        <select className="aat-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Submission Statuses</option>
          <option value="submitted">Submitted (Complete)</option>
          <option value="pending">Pending Rollcall</option>
          <option value="incomplete">Incomplete / Warning</option>
        </select>
        <button type="button" className="aat-reset" onClick={resetFilters}>
          <RotateCcw size={16} /> Reset Filters
        </button>
      </section>

      {error && <ErrorState message={error} />}

      <section className="aat-panel">
        <div className="aat-panel-head">
          <div className="left">
            <h2 className="aat-panel-title">Active Cohorts &amp; Workshops</h2>
            <span className="aat-count-chip">Showing {filtered.length} Rosters</span>
          </div>
          <div className="aat-hint"><Hand size={16} /><span className="hidden sm:inline">Click any row to inspect rollcall dossier</span></div>
        </div>
        {filtered.length === 0 ? (
          <div className="aat-empty">No attendance sessions for {dateLabel}. Choose another date or create a session.</div>
        ) : (
          <div className="aat-table-wrap">
            <table className="aat-table">
              <thead>
                <tr>
                  <th>Class &amp; Section</th>
                  <th>Department &amp; Level</th>
                  <th>Assigned Instructor</th>
                  <th className="center">Present</th>
                  <th className="center">Absent</th>
                  <th className="center">Late</th>
                  <th>Submission Status</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => {
                  const dotClass = r.status === "pending" ? "aat-dot--pending" : r.status === "incomplete" ? "aat-dot--bad" : "";
                  const statusText = r.status === "submitted" ? "Submitted" : r.status === "pending" ? "Pending Rollcall" : "Incomplete";
                  const StatusIcon = r.status === "submitted" ? CheckCircle2 : r.status === "pending" ? Clock : AlertTriangle;
                  const actionLabel = r.status === "pending" ? "Prompt / Inspect" : r.status === "incomplete" ? "Resolve Rollcall" : "Inspect Roster";
                  return (
                    <tr key={r.rep.id} onClick={() => openDrawer(r.rep.id)}>
                      <td>
                        <div className="aat-cohort">
                          <span className={`aat-dot ${dotClass}`} />
                          <span className="aat-name">{r.cohort}</span>
                        </div>
                        <span className="aat-sub">{r.sub}</span>
                      </td>
                      <td>
                        <span className="aat-dept">{r.department}</span>
                        <span className="aat-level">TVET {r.level}</span>
                      </td>
                      <td>
                        <span className="aat-inst">
                          <span className={`aat-avatar ${i % 2 ? "aat-avatar--alt" : ""}`}>{initials(r.instructor === "—" ? "?" : r.instructor)}</span>
                          <span className="aat-inst-name">Inst. {r.instructor}</span>
                        </span>
                      </td>
                      <td className="center">
                        <span className={`aat-pill ${r.marked ? "aat-pill--present" : "aat-pill--zero"}`}>
                          {r.marked ? `${r.counts.present} / ${r.roster.length}` : `— / ${r.roster.length}`}
                        </span>
                      </td>
                      <td className="center">
                        {r.marked && r.counts.absent > 0 ? <span className="aat-pill aat-pill--absent">{r.counts.absent}</span> : <span className="aat-pill aat-pill--zero">{r.marked ? "0" : "—"}</span>}
                      </td>
                      <td className="center">
                        {r.marked && r.counts.late > 0 ? <span className="aat-pill aat-pill--late">{r.counts.late}</span> : <span className="aat-pill aat-pill--zero">{r.marked ? "0" : "—"}</span>}
                      </td>
                      <td>
                        <span className={`aat-status aat-status--${r.status}`}>
                          <StatusIcon size={15} /> <span>{statusText}{r.status === "submitted" && r.statusLabel.includes("(") ? ` ${r.statusLabel.slice(r.statusLabel.indexOf("("))}` : ""}{r.status === "incomplete" ? ` (${r.roster.length - r.marked} Unmarked)` : ""}</span>
                        </span>
                      </td>
                      <td className="right">
                        <button
                          type="button"
                          className="aat-row-btn"
                          onClick={(e) => { e.stopPropagation(); openDrawer(r.rep.id); }}
                        >
                          {actionLabel} <ArrowRight size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="aat-foot">
          <span>Displaying {filtered.length} of {rows.length} Scheduled Vocational Cohorts · {dateLabel}</span>
          <span className="sync">All attendance feeds synced</span>
        </div>
      </section>

      <section className="aat-info-grid">
        <div className="aat-info">
          <div className="aat-info-icon"><ShieldCheck size={20} /></div>
          <div>
            <h3 className="aat-info-title">PPE &amp; Workshop Compliance</h3>
            <p className="aat-info-text">Trainees marked 'Late' or arriving without prescribed safety boots/goggles in Bays 1–4 are barred from lathe operations per TVET safety code 2024.</p>
          </div>
        </div>
        <div className="aat-info">
          <div className="aat-info-icon aat-info-icon--gold"><HeartPulse size={20} /></div>
          <div>
            <h3 className="aat-info-title">Excused Medical Slips</h3>
            <p className="aat-info-text">{kpi.excused} excused absence{kpi.excused === 1 ? "" : "s"} recorded. Valid medical slips preserve stipend eligibility under CRS apprenticeships.</p>
          </div>
        </div>
        <div className="aat-info">
          <div className="aat-info-icon aat-info-icon--high"><RefreshCw size={20} /></div>
          <div>
            <h3 className="aat-info-title">Daily Registry Lock</h3>
            <p className="aat-info-text">Daily attendance registers permanently seal at 17:30 EAT. Late modifications require formal written authorization from the Dean.</p>
          </div>
        </div>
      </section>

      {drawerOpen && (
        <div className="aatd-overlay" role="dialog" aria-modal="true" onMouseDown={() => setDrawerOpen(false)}>
          <aside className="aatd" onMouseDown={(e) => e.stopPropagation()}>
            <div className="aatd-head">
              <div className="aatd-top">
                <div className="aatd-badge">Active Cohort Dossier</div>
                <button type="button" className="aatd-close" onClick={() => setDrawerOpen(false)} title="Close panel"><X size={22} /></button>
              </div>
              <h2 className="aatd-title">{rows.find((r) => r.rep.id === drawerSessionId)?.cohort || "Attendance"} — Attendance Dossier</h2>
              <p className="aatd-sub">{rows.find((r) => r.rep.id === drawerSessionId)?.rep.course_title || ""} • {rows.find((r) => r.rep.id === drawerSessionId)?.room || ""}</p>
              <div className="aatd-meta">
                <span className="m m--strong"><Calendar size={16} /> {dateLabel}</span>
                <span className="m"><ShieldCheck size={16} /> Inst. {rows.find((r) => r.rep.id === drawerSessionId)?.instructor || "—"}</span>
              </div>
              <div className="aatd-pills">
                <div className="aatd-pill"><span className="l">Enrolled</span><span className="v">{drawerInfo?.roster.length ?? 0}</span></div>
                <div className="aatd-pill aatd-pill--present"><span className="l">Present</span><span className="v">{drawerMarks.present}</span></div>
                <div className="aatd-pill aatd-pill--absent"><span className="l">Absent</span><span className="v">{drawerMarks.absent}</span></div>
                <div className="aatd-pill aatd-pill--late"><span className="l">Late</span><span className="v">{drawerMarks.late}</span></div>
              </div>
            </div>

            <div className="aatd-body">
              <div className="aatd-body-head">
                <span className="aatd-body-title">Individual Trainee Rollcall Sheet ({drawerInfo?.roster.length ?? 0} Students)</span>
                <span className="aatd-body-hint">Interactive Admin Verification Mode</span>
              </div>
              <div className="aatd-list">
                {(drawerInfo?.roster || []).map((st) => {
                  const active = marks[st.student_id] || "";
                  return (
                    <div key={st.student_id} className="aatd-row">
                      <div className="who">
                        <span className="aat-avatar">{initials(`${st.first_name} ${st.last_name}`)}</span>
                        <div style={{ minWidth: 0 }}>
                          <div className="nm">{st.first_name} {st.last_name}</div>
                          <div className="meta"><span className="mono">{st.student_number}</span></div>
                        </div>
                      </div>
                      <div className="aatd-toggles">
                        {(["present", "absent", "late", "excused"] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            className={`aatd-toggle ${active === s ? `aatd-toggle--${s}` : ""}`}
                            onClick={() => setMarks((prev) => ({ ...prev, [st.student_id]: active === s ? "" : s }))}
                          >
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {(drawerInfo?.roster || []).length === 0 && <div className="aat-empty">No enrolled trainees for this cohort.</div>}
              </div>
            </div>

            <div className="aatd-foot">
              <span className="note"><ShieldCheck size={16} /> All updates logged to Admin Audit Trail</span>
              <div className="btns">
                <button type="button" className="aatd-btn" onClick={() => window.print()}><Printer size={18} /> Print Rollcall Slip</button>
                <button type="button" className="aatd-btn aatd-btn--primary" onClick={saveMarks} disabled={saving}>
                  <Save size={18} /> {saving ? "Updating…" : "Update Verification"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}