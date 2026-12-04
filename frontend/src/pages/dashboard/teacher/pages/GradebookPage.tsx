import React, { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../../../../services/api";
import { TeacherClass, TeacherRosterStudent, TeacherAssessment } from "../TeacherDashboard";
import AdminCrudModal, { CrudField } from "../../admin/components/AdminCrudModal";
import ConfirmDialog from "../../admin/components/ConfirmDialog";
import LoadingState from "../../admin/components/LoadingState";
import ErrorState from "../../admin/components/ErrorState";
import EmptyState from "../../admin/components/EmptyState";
import { Wrench, Upload, Download, Printer, Plus, Search, Save, Send, Lock, ArrowLeftRight, School, Users, ClipboardList, CalendarClock } from "lucide-react";
import "../../../../styles/dashboard/teacher/gradebook.css";

type Props = {
  classes: TeacherClass[];
  selectedClassId: number | null;
  loading: boolean;
  onSelectClass: (id: number) => void;
  onRefresh?: () => void;
};

type CellState = "idle" | "saving" | "saved" | "error";

function letterGrade(score: number | null, scale: any): string {
  if (score == null) return "—";
  if (!scale?.rules?.length) return score >= 50 ? "Pass" : "Fail";
  const rule = scale.rules.find((r: any) => score >= Number(r.minimum_score) && score <= Number(r.maximum_score));
  return rule ? rule.letter_grade : "—";
}

function gradePillClass(grade: string, failing: boolean): string {
  if (failing) return "tgb-pill tgb-pill--fail";
  const g = grade.toUpperCase();
  if (g.startsWith("A")) return "tgb-pill tgb-pill--a";
  if (g.startsWith("B")) return "tgb-pill tgb-pill--b";
  return "tgb-pill";
}

function cellTotal(student: TeacherRosterStudent, assessments: TeacherAssessment[]): number | null {
  let weighted = 0;
  let weightSum = 0;
  let hasAny = false;
  for (const a of assessments) {
    const cell = student.grades?.[a.id];
    const v = cell?.value;
    if (v == null) continue;
    hasAny = true;
    const pct = (v / (cell.max_score || a.max_score || 100)) * 100;
    weighted += pct * (a.weight || 0);
    weightSum += a.weight || 0;
  }
  if (!hasAny) return null;
  if (weightSum === 0) {
    const vals = assessments.map((a) => student.grades?.[a.id]?.value).filter((x) => x != null) as number[];
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }
  return weighted / weightSum;
}

export default function GradebookPage({ classes, selectedClassId, loading: parentLoading, onSelectClass, onRefresh }: Props) {
  const [cls, setCls] = useState<TeacherClass | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scale, setScale] = useState<any>(null);
  const [cellStates, setCellStates] = useState<Record<string, CellState>>({});
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [activeCell, setActiveCell] = useState<{ row: number; col: number } | null>(null);
  const [filter, setFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalFields, setModalFields] = useState<CrudField[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmMsg, setConfirmMsg] = useState("");
  const [confirmAction, setConfirmAction] = useState<() => Promise<void>>(() => async () => {});
  const [submitting, setSubmitting] = useState(false);

  const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const selected = classes.find((c) => c.id === selectedClassId) ?? classes[0] ?? null;

  const loadClass = async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<any>(`/dashboard/teacher/classes/${id}`);
      const roster: TeacherRosterStudent[] = (res.roster || []).map((s: any) => ({
        id: s.student_id,
        student_number: s.student_number,
        first_name: s.first_name,
        last_name: s.last_name,
        program: s.program || "—",
        attendance_pct: 0,
        current_grade_value: null,
        current_grade: "—",
        grades: {},
      }));
      const gres = await apiRequest<any>(`/dashboard/teacher/grades?offering_id=${id}`);
      const gradesByStudent: Record<number, Record<number, any>> = {};
      for (const g of gres.grades || []) {
        if (!gradesByStudent[g.student_id]) gradesByStudent[g.student_id] = {};
        gradesByStudent[g.student_id][g.assessment_id] = {
          grade_id: g.grade_id,
          value: g.score == null ? null : Number(g.score),
          locked_at: g.locked_at,
          max_score: Number(g.max_score),
        };
      }
      for (const s of roster) s.grades = gradesByStudent[s.id] || {};
      const nextCls: TeacherClass = {
        id: res.id,
        course_code: res.course_code,
        course_title: res.course_title,
        section: res.section,
        room: res.room,
        semester_name: res.semester_name,
        student_count: roster.length,
        next_class: "",
        pending_grades: 0,
        roster,
        assessments: (res.assessments || []).map((a: any) => ({
          id: a.assessment_id ?? a.id,
          title: a.title,
          type: a.assessment_type ?? a.type,
          max_score: Number(a.max_score),
          weight: Number(a.weight_percent ?? a.weight ?? 0),
          due_date: a.due_date,
          published: Boolean(a.published),
        })),
        announcements: [],
        timetable: [],
      };
      setCls(nextCls);
      setEdits({});
      setFilter("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load class.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selected?.id) loadClass(selected.id);
    apiRequest<any>("/dashboard/teacher/grading-scales")
      .then((r) => {
        const scales = r.gradingScales || [];
        setScale(scales.find((s: any) => s.is_default) || scales[0] || null);
      })
      .catch(() => {});
  }, [selected?.id]);

  const openModal = (title: string, submitLabel: string, fields: CrudField[], handler: (v: Record<string, string>) => Promise<void>) => {
    setModalTitle(title);
    setModalSubmit(submitLabel);
    setModalFields(fields);
    setModalHandler(() => handler);
    setModalOpen(true);
  };

  const ensureGradeRow = async (studentId: number, assessmentId: number): Promise<number | null> => {
    if (!selected) return null;
    const res = await apiRequest<any>(`/dashboard/teacher/classes/${selected.id}/grades`, {
      method: "POST",
      body: JSON.stringify({ student_id: studentId, assessment_id: assessmentId }),
    });
    return res.gradeId;
  };

  const saveCell = async (studentId: number, assessmentId: number, raw: string) => {
    const key = `${studentId}-${assessmentId}`;
    const assessment = cls?.assessments.find((a) => a.id === assessmentId);
    const max = assessment?.max_score ?? 100;
    const student = cls?.roster.find((s) => s.id === studentId);
    const cell = student?.grades?.[assessmentId];

    const trimmed = raw.trim();
    let value: number | null = null;
    if (trimmed === "" || trimmed.toLowerCase() === "a" || trimmed.toLowerCase() === "absent" || trimmed.toLowerCase() === "e" || trimmed.toLowerCase() === "excused") {
      value = null;
    } else {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n < 0 || n > max) {
        setCellStates((p) => ({ ...p, [key]: "error" }));
        return;
      }
      value = n;
    }

    if ((cell?.value ?? null) === value && edits[key] === undefined) {
      return;
    }

    setCellStates((p) => ({ ...p, [key]: "saving" }));
    try {
      let gradeId = cell?.grade_id ?? null;
      if (!gradeId) gradeId = await ensureGradeRow(studentId, assessmentId);
      if (!gradeId) throw new Error("No grade row");
      await apiRequest(`/dashboard/grades/${gradeId}`, {
        method: "PUT",
        body: JSON.stringify({ score: value, feedback: null }),
      });
      setCls((prev) => {
        if (!prev) return prev;
        const roster = prev.roster.map((s) => {
          if (s.id !== studentId) return s;
          const grades = { ...s.grades };
          grades[assessmentId] = { grade_id: gradeId, value, locked_at: null, max_score: max };
          return { ...s, grades };
        });
        return { ...prev, roster };
      });
      setEdits((p) => {
        const next = { ...p };
        delete next[key];
        return next;
      });
      setCellStates((p) => ({ ...p, [key]: "saved" }));
      setTimeout(() => setCellStates((p) => ({ ...p, [key]: "idle" })), 1200);
    } catch {
      setCellStates((p) => ({ ...p, [key]: "error" }));
    }
  };

  const flushEdits = async () => {
    const entries = Object.entries(edits);
    for (const [key, val] of entries) {
      const [sid, aid] = key.split("-").map(Number);
      await saveCell(sid, aid, val);
    }
  };

  const openAddAssessment = () => {
    if (!selected) return;
    openModal(
      "Configure New Assessment",
      "Create Assessment",
      [
        { name: "title", label: "Assessment Title", required: true, colSpan: 2 },
        {
          name: "type",
          label: "Type",
          type: "select",
          options: [
            { value: "quiz", label: "Quiz" },
            { value: "assignment", label: "Assignment" },
            { value: "midterm", label: "Midterm" },
            { value: "final", label: "Final" },
            { value: "practical", label: "Practical" },
            { value: "project", label: "Project" },
            { value: "other", label: "Other" },
          ],
          defaultValue: "assignment",
          required: true,
        },
        { name: "max_score", label: "Max Score", type: "number", min: 1, max: 1000, defaultValue: 100, required: true },
        { name: "weight", label: "Weight (%)", type: "number", min: 0, max: 100, defaultValue: 20 },
        { name: "due_date", label: "Due Date", type: "date" },
      ],
      async (v) => {
        await apiRequest(`/dashboard/teacher/classes/${selected.id}/assessments`, {
          method: "POST",
          body: JSON.stringify({
            title: v.title,
            assessment_type: v.type,
            max_score: Number(v.max_score || 100),
            weight_percent: Number(v.weight || 0),
            due_date: v.due_date || null,
            published: true,
          }),
        });
        setNotice(`Created assessment "${v.title}".`);
        await loadClass(selected.id);
        onRefresh?.();
      }
    );
  };

  const openEditAssessment = (a: TeacherAssessment) => {
    if (!selected) return;
    openModal(
      `Edit Assessment: ${a.title}`,
      "Save Changes",
      [
        { name: "title", label: "Assessment Title", defaultValue: a.title, required: true, colSpan: 2 },
        {
          name: "type",
          label: "Type",
          type: "select",
          options: [
            { value: "quiz", label: "Quiz" },
            { value: "assignment", label: "Assignment" },
            { value: "midterm", label: "Midterm" },
            { value: "final", label: "Final" },
            { value: "practical", label: "Practical" },
            { value: "project", label: "Project" },
            { value: "other", label: "Other" },
          ],
          defaultValue: a.type,
          required: true,
        },
        { name: "max_score", label: "Max Score", type: "number", min: 1, max: 1000, defaultValue: a.max_score, required: true },
        { name: "weight", label: "Weight (%)", type: "number", min: 0, max: 100, defaultValue: a.weight },
        { name: "due_date", label: "Due Date", type: "date", defaultValue: a.due_date ? a.due_date.slice(0, 10) : "" },
        { name: "published", label: "Published to students", type: "checkbox", defaultValue: a.published },
      ],
      async (v) => {
        await apiRequest(`/dashboard/teacher/assessments/${a.id}`, {
          method: "PUT",
          body: JSON.stringify({
            title: v.title,
            assessment_type: v.type,
            max_score: Number(v.max_score || 100),
            weight_percent: Number(v.weight || 0),
            due_date: v.due_date || null,
            published: v.published === "1",
          }),
        });
        setNotice(`Updated assessment "${v.title}".`);
        await loadClass(selected.id);
        onRefresh?.();
      }
    );
  };

  const confirmDeleteAssessment = (a: TeacherAssessment) => {
    if (!selected) return;
    setConfirmTitle("Delete Assessment");
    setConfirmMsg(`Permanently delete "${a.title}" and all student scores recorded under it?`);
    setConfirmAction(() => async () => {
      await apiRequest(`/dashboard/teacher/assessments/${a.id}`, { method: "DELETE" });
      setConfirmOpen(false);
      setNotice(`Deleted assessment "${a.title}".`);
      await loadClass(selected.id);
      onRefresh?.();
    });
    setConfirmOpen(true);
  };

  const confirmSubmitFinal = () => {
    if (!selected || !cls) return;
    setConfirmTitle("Submit Final Grades");
    setConfirmMsg(`Lock all grades for ${cls.course_code} (${cls.section}) and submit them to the registrar for final approval? Locked grades cannot be edited without registrar unlock.`);
    setConfirmAction(() => async () => {
      setConfirmOpen(false);
      setSubmitting(true);
      try {
        for (const a of cls.assessments) {
          for (const s of cls.roster) {
            const cell = s.grades?.[a.id];
            if (cell?.grade_id && cell.value != null) {
              await apiRequest(`/dashboard/grades/${cell.grade_id}`, { method: "PUT", body: JSON.stringify({ score: cell.value, lock: true }) });
            }
          }
        }
        await apiRequest("/dashboard/teacher/result-approval-batches", {
          method: "POST",
          body: JSON.stringify({ offering_id: selected.id, status: "submitted" }),
        });
        setNotice("Submitted and locked final grades for registrar approval.");
        await loadClass(selected.id);
        onRefresh?.();
      } finally {
        setSubmitting(false);
      }
    });
    setConfirmOpen(true);
  };

  const exportCsv = () => {
    if (!cls) return;
    const headers = ["Student ID", "Name", ...cls.assessments.map((a) => a.title), "Total", "Grade"];
    const rows = cls.roster.map((s) => {
      const cells = cls.assessments.map((a) => {
        const v = s.grades?.[a.id]?.value;
        return v == null ? "" : String(v);
      });
      const total = cellTotal(s, cls.assessments);
      return [s.student_number, `${s.first_name} ${s.last_name}`, ...cells, total == null ? "" : total.toFixed(2), letterGrade(total, scale)];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cls.course_code}-gradebook.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTemplate = () => {
    if (!cls) return;
    const headers = ["student_number", ...cls.assessments.map((a) => a.title)];
    const csv = headers.join(",");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cls.course_code}-import-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async (file: File) => {
    const text = await file.text();
    const lines = text.trim().split(/\r?\n/);
    const header = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    const idIdx = header.indexOf("student_number");
    if (idIdx < 0) {
      setError("CSV must include a student_number column.");
      return;
    }
    const assessmentCols = header.map((h, i) => ({ name: h, index: i })).filter((c) => c.index !== idIdx);
    let updatedCount = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const sn = cols[idIdx];
      const student = cls?.roster.find((s) => s.student_number === sn);
      if (!student) continue;
      for (const col of assessmentCols) {
        const a = cls?.assessments.find((x) => x.title === col.name);
        if (!a) continue;
        const raw = cols[col.index];
        if (raw === "") continue;
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0 || n > a.max_score) continue;
        await saveCell(student.id, a.id, String(n));
        updatedCount++;
      }
    }
    setNotice(`Imported ${updatedCount} grade cells from CSV.`);
    if (selected) await loadClass(selected.id);
  };

  const focusCell = (row: number, col: number) => {
    const target = cellRefs.current[`${row}-${col}`];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const stats = useMemo(() => {
    if (!cls) return null;
    const totals = cls.roster.map((s) => ({ s, t: cellTotal(s, cls.assessments) })).filter((x) => x.t != null) as { s: TeacherRosterStudent; t: number }[];
    if (totals.length === 0) return null;
    const avg = totals.reduce((a, b) => a + b.t, 0) / totals.length;
    const top = totals.reduce((a, b) => (b.t > a.t ? b : a));
    const low = totals.reduce((a, b) => (b.t < a.t ? b : a));
    const pass = totals.filter((x) => x.t >= 50).length;
    const passRate = Math.round((pass / totals.length) * 100);
    const totalCells = cls.roster.length * cls.assessments.length;
    const filledCells = cls.roster.reduce((acc, s) => acc + cls.assessments.filter((a) => s.grades?.[a.id]?.value != null).length, 0);
    return {
      avg: avg.toFixed(1),
      high: top.t.toFixed(1),
      highName: `${top.s.first_name} ${top.s.last_name.charAt(0)}.`,
      low: low.t.toFixed(1),
      lowName: `${low.s.first_name} ${low.s.last_name.charAt(0)}.`,
      passRate,
      completed: totals.length,
      total: cls.roster.length,
      filledCells,
      totalCells,
    };
  }, [cls]);

  if (parentLoading) return <LoadingState message="Loading gradebook…" />;
  if (loading) return <LoadingState message="Loading class…" />;
  if (error) return <ErrorState message={error} />;
  if (!cls) return <EmptyState message="Select a class to view the gradebook." />;

  const locked = cls.roster.some((s) => Object.values(s.grades ?? {}).some((c: any) => c?.locked_at));
  const query = filter.trim().toLowerCase();
  const visibleRoster = cls.roster.filter((s) => {
    if (!query) return true;
    return `${s.first_name} ${s.last_name} ${s.student_number}`.toLowerCase().includes(query);
  });
  const scaleLine = scale?.rules?.length
    ? scale.rules.map((r: any) => `${r.letter_grade}: ${r.minimum_score}–${r.maximum_score}`).join("  |  ")
    : null;

  const totalTrainees = classes.reduce((acc, c) => acc + (c.student_count || 0), 0);
  const pendingRegisters = classes.filter((c) => (c.pending_grades || 0) > 0).length;
  const dueDates = (cls?.assessments || [])
    .map((a) => a.due_date)
    .filter((d): d is string => !!d)
    .sort();
  const nextDue = dueDates.length
    ? new Date(dueDates[0]).toLocaleDateString(undefined, { day: "numeric", month: "short" })
    : "—";

  return (
    <div className="tgb">
      {notice ? <div className="tgb-toast" role="status">{notice}</div> : null}

      <div className="tgb-pagehead">
        <div className="tgb-eyebrow">
          <span>Teacher Workspace</span>
          <span className="sep">›</span>
          <span className="cur">Continuous Assessment &amp; Grading</span>
        </div>
        <div className="tgb-h1-row">
          <h1 className="tgb-h1">Assessments &amp; Grades</h1>
          <span className="tgb-amh">(ምዘና እና ውጤት መዝገብ)</span>
        </div>
        <p className="tgb-desc">
          Manage vocational continuous evaluations, practical workshop rubrics, and publish verified semester grade registries for TVET Level I–IV candidates.
        </p>
      </div>

      <div className="tgb-kpis">
        <div className="tgb-kpi tgb-kpi--a">
          <div className="tgb-kpi-icon"><School size={22} /></div>
          <div className="tgb-kpi-text">
            <div className="tgb-kpi-value">{classes.length} Classes</div>
            <div className="tgb-kpi-label">Assigned</div>
          </div>
        </div>
        <div className="tgb-kpi tgb-kpi--b">
          <div className="tgb-kpi-icon"><Users size={22} /></div>
          <div className="tgb-kpi-text">
            <div className="tgb-kpi-value">{totalTrainees} Trainees</div>
            <div className="tgb-kpi-label">Active Enrolled Roster</div>
          </div>
        </div>
        <div className="tgb-kpi tgb-kpi--c">
          <div className="tgb-kpi-icon"><ClipboardList size={22} /></div>
          <div className="tgb-kpi-text">
            <div className="tgb-kpi-value">{pendingRegisters} Pending</div>
            <div className="tgb-kpi-label">Grade Registers</div>
          </div>
        </div>
        <div className="tgb-kpi tgb-kpi--d">
          <div className="tgb-kpi-icon"><CalendarClock size={22} /></div>
          <div className="tgb-kpi-text">
            <div className="tgb-kpi-value">{nextDue}</div>
            <div className="tgb-kpi-label">Next Registry Due</div>
          </div>
        </div>
      </div>

      <div className="tgb-shell">
        <div className="tgb-cohorts-head">
          <div className="tgb-cohorts-title">
            <ArrowLeftRight size={16} />
            <span>Assigned Teaching Classes &amp; Cohorts ({classes.length})</span>
          </div>
          <span className="tgb-cohorts-hint">Select cohort to view &amp; input continuous grades</span>
        </div>
        <div className="tgb-cohorts">
          {classes.map((c) => {
            const isActive = c.id === selected?.id;
            return (
              <button
                key={c.id}
                type="button"
                className={`tgb-cohort${isActive ? " tgb-cohort--active" : ""}`}
                onClick={() => onSelectClass(c.id)}
              >
                <span className="tgb-cohort-dot" />
                <span className="tgb-cohort-text">
                  <span className="tgb-cohort-line">
                    <span className="tgb-cohort-name">{c.section ? `TVET • Sec ${c.section}` : c.course_code}</span>
                    <span className="tgb-cohort-code">{c.course_code}</span>
                  </span>
                  <span className="tgb-cohort-sub">{c.course_title || c.course_code} • {c.student_count} Trainees</span>
                </span>
                {isActive ? <span className="tgb-cohort-badge">Active</span> : null}
              </button>
            );
          })}
        </div>
        <header className="tgb-head">
          <div className="tgb-head-id">
            <div className="tgb-badge-icon"><Wrench size={22} /></div>
            <div className="tgb-head-text">
              <div className="tgb-eyebrow-row">
                <span className="tgb-level">{cls.section ? `Section ${cls.section}` : "Cohort"}{cls.semester_name ? ` • ${cls.semester_name}` : ""}</span>
                <span className="tgb-code">CODE: {cls.course_code}</span>
                {cls.room ? <span className="tgb-room">• {cls.room}</span> : null}
              </div>
              <h2 className="tgb-title">{cls.course_title || cls.course_code} — Gradebook Registry</h2>
              <div className="tgb-meta">
                <span>{cls.semester_name || "Current Term"}</span>
                <span>•</span>
                <span>{cls.roster.length} enrolled candidates</span>
                <span>•</span>
                <span className="lead">Lead Evaluator: Inst. —</span>
              </div>
            </div>
          </div>
          <div className="tgb-head-controls">
            <div className="tgb-draft"><span className="pulse" /> Draft • {Object.keys(edits).length > 0 ? "Unsaved edits" : "Auto-saved"}</div>
            <button type="button" className="tgb-btn" onClick={downloadTemplate}><Download size={15} /> Template</button>
            <label className="tgb-btn">
              <Upload size={15} /> Import CSV
              <input type="file" accept=".csv" style={{ display: "none" }} onChange={(e) => { if (e.target.files?.[0]) importCsv(e.target.files[0]); e.target.value = ""; }} />
            </label>
            <button type="button" className="tgb-btn" onClick={exportCsv}><Download size={15} /> Export CSV</button>
            <button type="button" className="tgb-icon-btn" title="Print Grade Registry" onClick={() => window.print()}><Printer size={18} /></button>
          </div>
        </header>

        <div className="tgb-toolbar">
          <div className="tgb-search">
            <span className="tgb-search-icon"><Search size={15} /></span>
            <input
              id="traineeFilterInput"
              type="text"
              placeholder="Filter trainee ID or name…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") { setFilter(""); (e.target as HTMLInputElement).blur(); } }}
            />
            <span className="esc">ESC</span>
          </div>
          <div className="tgb-metrics">
            <div className="tgb-metric">Class Average: <b>{stats ? stats.avg : "—"}</b><span className="u">/ 100</span></div>
            <div className="tgb-metric tgb-metric--top">Top: <b>{stats ? stats.high : "—"}</b><span className="u">{stats ? `(${stats.highName})` : ""}</span></div>
            <div className="tgb-metric tgb-metric--low">Lowest: <b>{stats ? stats.low : "—"}</b><span className="u">{stats ? `(${stats.lowName})` : ""}</span></div>
            <div className="tgb-metric tgb-metric--done">Completed: <b>{stats ? `${stats.completed}/${stats.total}` : "—"}</b></div>
            {scaleLine ? <div className="tgb-metric" style={{ maxWidth: "22rem", overflow: "hidden", textOverflow: "ellipsis" }}>Scale: {scaleLine}</div> : null}
          </div>
        </div>

        {locked && <div className="tgb-toast" style={{ background: "var(--tgb-bad-bg)", color: "var(--tgb-bad)", borderColor: "color-mix(in srgb, var(--tgb-bad) 30%, transparent)" }}>Grade sheet is locked. Changes require registrar unlock.</div>}

        <div className="tgb-canvas">
          <table className="tgb-table">
            <thead>
              <tr>
                <th className="tgb-frozen-idx">#</th>
                <th className="tgb-frozen-id">Student ID</th>
                <th className="tgb-frozen-name">Trainee Full Name</th>
                {cls.assessments.map((a) => (
                  <th key={a.id} className="num">
                    <span className="tgb-col-title">{a.title}</span>
                    <span className="tgb-col-max">/{a.max_score}</span>
                    {!locked && (
                      <span className="tgb-assess-actions">
                        <button type="button" className="tgb-link" onClick={() => openEditAssessment(a)}>Edit</button>
                        <button type="button" className="tgb-link tgb-link--danger" onClick={() => confirmDeleteAssessment(a)}>Delete</button>
                      </span>
                    )}
                  </th>
                ))}
                <th className="num tgb-th-total">
                  <span className="tgb-col-title">Total Mark</span>
                  <span className="tgb-col-max" style={{ color: "var(--tgb-muted)" }}>/ 100</span>
                </th>
                <th className="tgb-th-grade">Grade</th>
              </tr>
            </thead>
            <tbody>
              {visibleRoster.map((s) => {
                const rowIdx = cls.roster.findIndex((x) => x.id === s.id);
                const total = cellTotal(s, cls.assessments);
                const grade = letterGrade(total, scale);
                const failing = total != null && total < 50;
                return (
                  <tr key={s.id} className={failing ? "tgb-row-failing" : undefined}>
                    <td className="tgb-frozen-idx tgb-idx">{String(rowIdx + 1).padStart(2, "0")}</td>
                    <td className="tgb-frozen-id tgb-sid">{s.student_number}</td>
                    <td className="tgb-frozen-name">
                      <span className="tgb-name">{s.first_name} {s.last_name}</span>
                      <span className="tgb-name-sub">{cls.section ? `Sec ${cls.section}` : ""}{s.program && s.program !== "—" ? ` • ${s.program}` : ""}</span>
                    </td>
                    {cls.assessments.map((a, colIdx) => {
                      const cell = s.grades?.[a.id];
                      const key = `${s.id}-${a.id}`;
                      const state = cellStates[key] || "idle";
                      const lockedCell = !!cell?.locked_at;
                      const raw = edits[key] ?? (cell?.value == null ? "" : String(cell.value));
                      const isActive = activeCell?.row === rowIdx && activeCell?.col === colIdx;
                      return (
                        <td
                          key={a.id}
                          className={`tgb-cell${isActive ? " is-active" : ""}${state === "error" ? " is-error" : ""}${state === "saved" ? " is-saved" : ""}`}
                        >
                          <input
                            ref={(el) => { cellRefs.current[`${rowIdx}-${colIdx}`] = el; }}
                            className="tgb-input"
                            value={raw}
                            disabled={locked || lockedCell}
                            aria-label={`${s.first_name} ${s.last_name} ${a.title}`}
                            onFocus={() => setActiveCell({ row: rowIdx, col: colIdx })}
                            onChange={(e) => setEdits((p) => ({ ...p, [key]: e.target.value }))}
                            onBlur={() => saveCell(s.id, a.id, edits[key] ?? raw)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === "ArrowDown") {
                                e.preventDefault();
                                saveCell(s.id, a.id, edits[key] ?? raw);
                                if (rowIdx + 1 < cls.roster.length) focusCell(rowIdx + 1, colIdx);
                              } else if (e.key === "ArrowUp") {
                                e.preventDefault();
                                saveCell(s.id, a.id, edits[key] ?? raw);
                                if (rowIdx - 1 >= 0) focusCell(rowIdx - 1, colIdx);
                              } else if (e.key === "ArrowRight" && (e.currentTarget.selectionStart === e.currentTarget.value.length)) {
                                if (colIdx + 1 < cls.assessments.length) {
                                  e.preventDefault();
                                  focusCell(rowIdx, colIdx + 1);
                                }
                              } else if (e.key === "ArrowLeft" && (e.currentTarget.selectionStart === 0)) {
                                if (colIdx - 1 >= 0) {
                                  e.preventDefault();
                                  focusCell(rowIdx, colIdx - 1);
                                }
                              } else if (e.key === "Escape") {
                                setEdits((p) => {
                                  const next = { ...p };
                                  delete next[key];
                                  return next;
                                });
                                e.currentTarget.blur();
                              }
                            }}
                          />
                        </td>
                      );
                    })}
                    <td className="tgb-total">{total == null ? "—" : total.toFixed(1)}</td>
                    <td className="tgb-grade"><span className={gradePillClass(grade, failing)}>{grade}</span></td>
                  </tr>
                );
              })}
              {visibleRoster.length === 0 && (
                <tr><td colSpan={cls.assessments.length + 3} className="tgb-empty">No trainees match “{filter}”.</td></tr>
              )}
            </tbody>
            {stats && (
              <tfoot>
                <tr>
                  <td className="tgb-frozen-idx">Σ</td>
                  <td className="tgb-frozen-id">class Stat</td>
                  <td className="tgb-frozen-name">AVERAGES</td>
                  {cls.assessments.map((a) => {
                    const vals = cls.roster.map((s) => s.grades?.[a.id]?.value).filter((x) => x != null) as number[];
                    const avg = vals.length ? (vals.reduce((x, y) => x + y, 0) / vals.length) : null;
                    return (
                      <td key={a.id} className="tgb-stat-cell">
                        {avg == null ? "—" : avg.toFixed(1)} <span className="u">/{a.max_score}</span>
                      </td>
                    );
                  })}
                  <td className="tgb-stat-cell tgb-stat-total">{stats.avg} <span className="u">/100</span></td>
                  <td className="tgb-stat-grade"><span className="tgb-pill tgb-pill--b">{stats.passRate}%</span></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <footer className="tgb-foot">
          <div className="tgb-notice">
            <Lock size={18} />
            <p style={{ margin: 0 }}>
              <b>Official Academic Notice:</b> Submitting marks permanently logs results to the national TVET assessment registry. Corrections post-publication mandate written Dean authorization.
            </p>
          </div>
          <div className="tgb-foot-actions">
            <button type="button" className="tgb-btn" onClick={openAddAssessment} disabled={locked}><Plus size={15} /> Assessment</button>
            <button
              type="button"
              className="tgb-btn"
              onClick={() => { setEdits({}); setActiveCell(null); setNotice("Unsaved edits discarded."); }}
              disabled={Object.keys(edits).length === 0}
            >
              Discard / Close
            </button>
            <button
              type="button"
              className="tgb-btn"
              onClick={async () => { await flushEdits(); setNotice("Cohort continuous assessment draft saved."); }}
              disabled={locked}
            >
              <Save size={15} /> Save Draft
            </button>
            <button
              type="button"
              className="tgb-btn tgb-btn--accent"
              onClick={confirmSubmitFinal}
              disabled={submitting || locked}
            >
              <Send size={15} /> {submitting ? "Submitting…" : locked ? "Locked" : "Submit / Publish Official Grades"}
            </button>
          </div>
        </footer>
      </div>

      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={modalTitle}
          submitLabel={modalSubmit}
          fields={modalFields}
          onClose={() => setModalOpen(false)}
          onSubmit={async (v) => {
            await modalHandler(v);
            setModalOpen(false);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={confirmTitle}
        message={confirmMsg}
        confirmLabel="Confirm"
        onConfirm={confirmAction}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}