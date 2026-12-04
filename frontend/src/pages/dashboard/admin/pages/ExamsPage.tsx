import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudField, CrudSection } from "../components/AdminCrudModal";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import EmptyState from "../components/EmptyState";
import { AdminLookups } from "../adminUtils";

type Tab = "schedules" | "assessments" | "grades" | "scales" | "batches";

export default function ExamsPage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [tab, setTab] = useState<Tab>("schedules");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [examSchedules, setExamSchedules] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [offerings, setOfferings] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [gradingScales, setGradingScales] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  // Selected offering for grades
  const [selectedOffering, setSelectedOffering] = useState<number | null>(null);
  const [gradeEdits, setGradeEdits] = useState<Record<number, { score: string; feedback: string; lock: boolean }>>({});

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [modalSubmit, setModalSubmit] = useState("Save");
  const [modalSections, setModalSections] = useState<CrudSection[]>([]);
  const [modalHandler, setModalHandler] = useState<(v: Record<string, string>) => Promise<void>>(async () => {});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ endpoint: string; id: any; label: string } | null>(null);

  const loadLookups = async () => {
    try {
      const l = await apiRequest<AdminLookups>("/dashboard/admin/lookups");
      setLookups(l);
    } catch (e) {
    }
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [es, as, off, gs, ba] = await Promise.all([
        apiRequest<{ examSchedules: any[] }>("/dashboard/admin/exam-schedules"),
        apiRequest<{ assessments: any[] }>("/dashboard/admin/assessments"),
        apiRequest<{ offerings: any[] }>("/dashboard/admin/offerings"),
        apiRequest<{ gradingScales: any[] }>("/dashboard/admin/grading-scales"),
        apiRequest<{ batches: any[] }>("/dashboard/admin/result-approval-batches"),
      ]);
      setExamSchedules(es.examSchedules || []);
      setAssessments(as.assessments || []);
      setOfferings(off.offerings || []);
      setGradingScales(gs.gradingScales || []);
      setBatches(ba.batches || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load examination data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLookups();
    loadAll();
  }, []);

  const loadGradesForOffering = async (offeringId: number) => {
    setSelectedOffering(offeringId);
    try {
      const res = await apiRequest<{ grades: any[] }>(`/dashboard/admin/grades?offering_id=${offeringId}`);
      const list = res.grades || [];
      setGrades(list);
      const edits: Record<number, { score: string; feedback: string; lock: boolean }> = {};
      for (const g of list) {
        edits[g.grade_id] = {
          score: g.score == null ? "" : String(g.score),
          feedback: g.feedback || "",
          lock: Boolean(g.locked_at),
        };
      }
      setGradeEdits(edits);
    } catch (err) {
      alert("Failed to load grades for offering: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const saveGradeItem = async (gradeId: number) => {
    const edit = gradeEdits[gradeId];
    if (!edit) return;
    try {
      await apiRequest(`/dashboard/grades/${gradeId}`, {
        method: "PUT",
        body: JSON.stringify({
          score: edit.score !== "" ? Number(edit.score) : null,
          feedback: edit.feedback,
          lock: edit.lock,
        }),
      });
      if (selectedOffering) await loadGradesForOffering(selectedOffering);
    } catch (err) {
      alert("Error saving grade: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  // Exam Schedules CRUD
  const openAddSchedule = () => {
    const assessmentOptions = (lookups?.assessments || assessments).map((a) => ({
      value: a.id,
      label: `${a.title} (${a.course_code || "Course"}, Max: ${a.max_score})`,
    }));
    const roomOptions = (lookups?.rooms || []).map((r) => ({
      value: r.room_id,
      label: `${r.room_name} (${r.room_code})`,
    }));
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));

    setModalTitle("Schedule Examination Session");
    setModalSubmit("Post Exam Schedule");
    setModalSections([
      {
        title: "Examination Logistics",
        fields: [
          { name: "assessment_id", label: "Assessment Component", type: "select", options: assessmentOptions, required: true, colSpan: 2 },
          { name: "exam_date", label: "Examination Date", type: "date", required: true },
          { name: "starts_at", label: "Start Time (HH:MM:SS)", defaultValue: "09:00:00", required: true },
          { name: "ends_at", label: "End Time (HH:MM:SS)", defaultValue: "12:00:00", required: true },
          { name: "room_id", label: "Exam Hall / Room Venue", type: "select", options: roomOptions },
          { name: "invigilator_teacher_id", label: "Invigilator / Proctor", type: "select", options: teacherOptions },
          {
            name: "status",
            label: "Exam Status",
            type: "select",
            options: [
              { value: "scheduled", label: "Scheduled" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
              { value: "postponed", label: "Postponed" },
            ],
            defaultValue: "scheduled",
            required: true,
          },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/exam-schedules", {
        method: "POST",
        body: JSON.stringify({
          assessment_id: Number(v.assessment_id),
          exam_date: v.exam_date,
          starts_at: v.starts_at,
          ends_at: v.ends_at,
          room_id: v.room_id ? Number(v.room_id) : null,
          invigilator_teacher_id: v.invigilator_teacher_id ? Number(v.invigilator_teacher_id) : null,
          status: v.status || "scheduled",
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  const openEditSchedule = (es: any) => {
    const assessmentOptions = (lookups?.assessments || assessments).map((a) => ({
      value: a.id,
      label: `${a.title} (${a.course_code || "Course"})`,
    }));
    const roomOptions = (lookups?.rooms || []).map((r) => ({
      value: r.room_id,
      label: `${r.room_name} (${r.room_code})`,
    }));
    const teacherOptions = (lookups?.teachers || []).map((t) => ({
      value: t.id,
      label: `${t.name} (${t.employee_number})`,
    }));

    setModalTitle(`Edit Exam Schedule: ${es.assessment_title}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Examination Logistics",
        fields: [
          { name: "assessment_id", label: "Assessment", type: "select", options: assessmentOptions, defaultValue: es.assessment_id, required: true, colSpan: 2 },
          { name: "exam_date", label: "Date", type: "date", defaultValue: es.exam_date ? es.exam_date.slice(0, 10) : "", required: true },
          { name: "starts_at", label: "Start Time", defaultValue: es.starts_at, required: true },
          { name: "ends_at", label: "End Time", defaultValue: es.ends_at, required: true },
          { name: "room_id", label: "Room", type: "select", options: roomOptions, defaultValue: es.room_id ?? "" },
          { name: "invigilator_teacher_id", label: "Invigilator", type: "select", options: teacherOptions, defaultValue: es.invigilator_teacher_id ?? "" },
          {
            name: "status",
            label: "Status",
            type: "select",
            options: [
              { value: "scheduled", label: "Scheduled" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
              { value: "postponed", label: "Postponed" },
            ],
            defaultValue: es.status,
            required: true,
          },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/exam-schedules/${es.schedule_id}`, {
        method: "PUT",
        body: JSON.stringify({
          assessment_id: Number(v.assessment_id),
          exam_date: v.exam_date,
          starts_at: v.starts_at,
          ends_at: v.ends_at,
          room_id: v.room_id ? Number(v.room_id) : null,
          invigilator_teacher_id: v.invigilator_teacher_id ? Number(v.invigilator_teacher_id) : null,
          status: v.status,
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // Assessments CRUD
  const openAddAssessment = () => {
    const offeringOptions = (lookups?.offerings || offerings).map((o) => ({
      value: o.id,
      label: `${o.course_code} - ${o.course_title} (Sec ${o.section})`,
    }));

    setModalTitle("Create Assessment Component");
    setModalSubmit("Save Assessment");
    setModalSections([
      {
        title: "Assessment Specification",
        fields: [
          { name: "offering_id", label: "Class Offering", type: "select", options: offeringOptions, required: true, colSpan: 2 },
          { name: "title", label: "Assessment Title", placeholder: "e.g. Midterm Practical Exam, Final Project", required: true, colSpan: 2 },
          {
            name: "assessment_type",
            label: "Type",
            type: "select",
            options: [
              { value: "test", label: "Written Test" },
              { value: "project", label: "Practical Project" },
              { value: "midterm", label: "Midterm Exam" },
              { value: "final", label: "Final Exam" },
              { value: "practical", label: "Workshop Practical" },
              { value: "quiz", label: "Quiz" },
              { value: "other", label: "Other" },
            ],
            defaultValue: "final",
            required: true,
          },
          { name: "max_score", label: "Maximum Score Points", type: "number", min: 1, max: 1000, defaultValue: 100, required: true },
          { name: "weight_percent", label: "Weight (% of Final Grade)", type: "number", min: 0, max: 100, defaultValue: 40, required: true },
          { name: "due_date", label: "Due / Submission Date", type: "datetime-local" },
          { name: "published", label: "Published to Students", type: "checkbox", defaultValue: true },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/assessments", {
        method: "POST",
        body: JSON.stringify({
          offering_id: Number(v.offering_id),
          title: v.title,
          assessment_type: v.assessment_type,
          max_score: Number(v.max_score || 100),
          weight_percent: Number(v.weight_percent || 0),
          due_date: v.due_date || null,
          published: v.published === "1",
        }),
      });
      await loadAll();
      await loadLookups();
    });
    setModalOpen(true);
  };

  const openEditAssessment = (a: any) => {
    const offeringOptions = (lookups?.offerings || offerings).map((o) => ({
      value: o.id,
      label: `${o.course_code} - ${o.course_title} (Sec ${o.section})`,
    }));

    setModalTitle(`Edit Assessment: ${a.title}`);
    setModalSubmit("Save Changes");
    setModalSections([
      {
        title: "Assessment Specification",
        fields: [
          { name: "offering_id", label: "Class Offering", type: "select", options: offeringOptions, defaultValue: a.offering_id, required: true, colSpan: 2 },
          { name: "title", label: "Assessment Title", defaultValue: a.title, required: true, colSpan: 2 },
          {
            name: "assessment_type",
            label: "Type",
            type: "select",
            options: [
              { value: "test", label: "Written Test" },
              { value: "project", label: "Project" },
              { value: "midterm", label: "Midterm Exam" },
              { value: "final", label: "Final Exam" },
              { value: "practical", label: "Workshop Practical" },
              { value: "quiz", label: "Quiz" },
              { value: "other", label: "Other" },
            ],
            defaultValue: a.assessment_type,
            required: true,
          },
          { name: "max_score", label: "Max Score", type: "number", defaultValue: a.max_score, required: true },
          { name: "weight_percent", label: "Weight (%)", type: "number", defaultValue: a.weight_percent, required: true },
          { name: "due_date", label: "Due Date", type: "datetime-local", defaultValue: a.due_date ? a.due_date.slice(0, 16) : "" },
          { name: "published", label: "Published to Students", type: "checkbox", defaultValue: Boolean(a.published) },
        ],
      },
    ]);

    setModalHandler(() => async (v) => {
      await apiRequest(`/dashboard/admin/assessments/${a.id}`, {
        method: "PUT",
        body: JSON.stringify({
          offering_id: Number(v.offering_id),
          title: v.title,
          assessment_type: v.assessment_type,
          max_score: Number(v.max_score),
          weight_percent: Number(v.weight_percent),
          due_date: v.due_date || null,
          published: v.published === "1",
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // Grading Scales CRUD
  const openAddScale = () => {
    setModalTitle("Create Institutional Grading Scale");
    setModalSubmit("Create Scale");
    setModalSections([
      {
        title: "Grading Scale Definition",
        fields: [
          { name: "scale_name", label: "Scale Name", placeholder: "e.g. Standard TVET 4.0 Scale", required: true },
          { name: "max_gpa", label: "Maximum GPA", type: "number", step: "0.01", defaultValue: 4.0, required: true },
          { name: "is_default", label: "Set as Default College Scale", type: "checkbox", defaultValue: true },
          { name: "is_active", label: "Active", type: "checkbox", defaultValue: true },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/grading-scales", {
        method: "POST",
        body: JSON.stringify({
          scale_name: v.scale_name,
          max_gpa: Number(v.max_gpa || 4.0),
          is_default: v.is_default === "1",
          is_active: v.is_active === "1",
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  const openAddScaleRule = (scaleId: number) => {
    setModalTitle("Add Letter Grade Rule");
    setModalSubmit("Add Grade Rule");
    setModalSections([
      {
        title: "Score Thresholds & Letter Grade",
        fields: [
          { name: "letter_grade", label: "Letter Grade Symbol", placeholder: "e.g. A, B+, C", required: true },
          { name: "grade_point", label: "Grade Point Value (GPA)", type: "number", step: "0.01", defaultValue: 4.0, required: true },
          { name: "minimum_score", label: "Minimum Percentage Score", type: "number", defaultValue: 85, required: true },
          { name: "maximum_score", label: "Maximum Percentage Score", type: "number", defaultValue: 100, required: true },
          { name: "is_pass", label: "Counted as Passing Grade", type: "checkbox", defaultValue: true },
        ],
      },
    ]);
    setModalHandler(() => async (v) => {
      await apiRequest("/dashboard/admin/grading-scale-rules", {
        method: "POST",
        body: JSON.stringify({
          scale_id: scaleId,
          letter_grade: v.letter_grade,
          grade_point: Number(v.grade_point),
          minimum_score: Number(v.minimum_score),
          maximum_score: Number(v.maximum_score),
          is_pass: v.is_pass === "1",
        }),
      });
      await loadAll();
    });
    setModalOpen(true);
  };

  // Delete handler
  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    await apiRequest(`${toDelete.endpoint}/${toDelete.id}`, { method: "DELETE" });
    setConfirmOpen(false);
    setToDelete(null);
    await loadAll();
    await loadLookups();
  };

  if (loading && examSchedules.length === 0) return <LoadingState message="Loading exams & grading…" />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  // Columns
  const scheduleColumns: Column<any>[] = [
    { key: "course_code", label: "Course", sortable: true, render: (r) => <strong>{r.course_code}</strong> },
    { key: "assessment_title", label: "Assessment", render: (r) => r.assessment_title },
    { key: "exam_date", label: "Date", render: (r) => new Date(r.exam_date).toLocaleDateString() },
    { key: "time", label: "Time Slot", render: (r) => `${r.starts_at} – ${r.ends_at}` },
    { key: "room_name", label: "Venue", render: (r) => r.room_name || "—" },
    { key: "invigilator_name", label: "Invigilator", render: (r) => r.invigilator_name || "—" },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === "completed" ? "success" : r.status === "scheduled" ? "info" : "critical"}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditSchedule(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ endpoint: "/dashboard/admin/exam-schedules", id: r.schedule_id, label: `${r.assessment_title} Exam` });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  const assessmentColumns: Column<any>[] = [
    { key: "title", label: "Assessment Title", sortable: true, render: (r) => <strong>{r.title}</strong> },
    { key: "course_code", label: "Course", render: (r) => `${r.course_code} (Sec ${r.section})` },
    { key: "assessment_type", label: "Type", render: (r) => <span className="sa-badge info">{r.assessment_type}</span> },
    { key: "max_score", label: "Max Score", render: (r) => `${r.max_score} pts` },
    { key: "weight_percent", label: "Weight", render: (r) => `${r.weight_percent}%` },
    { key: "due_date", label: "Due Date", render: (r) => r.due_date ? new Date(r.due_date).toLocaleString() : "—" },
    {
      key: "published",
      label: "Visibility",
      render: (r) => <StatusBadge label={r.published ? "Published" : "Draft"} tone={r.published ? "success" : "neutral"} />,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <span className="sa-inline-actions">
          <button type="button" className="sa-button sa-button-outline" onClick={() => openEditAssessment(r)}>Edit</button>
          <button
            type="button"
            className="sa-button sa-button-outline"
            style={{ color: "var(--ds-bad)" }}
            onClick={() => {
              setToDelete({ endpoint: "/dashboard/admin/assessments", id: r.id, label: r.title });
              setConfirmOpen(true);
            }}
          >
            Delete
          </button>
        </span>
      ),
    },
  ];

  return (
    <div className="sa-st-report">
      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Exams, Assessments & Grade Entry</h3>
            <p>Administer exam timetables, assessment components, official grade entries, and grading scale policies.</p>
          </div>
          <div className="sa-inline-actions">
            {tab === "schedules" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddSchedule}>＋ Schedule Exam</button>
            )}
            {tab === "assessments" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddAssessment}>＋ Add Assessment</button>
            )}
            {tab === "scales" && (
              <button type="button" className="sa-button sa-button-primary" onClick={openAddScale}>＋ Add Grading Scale</button>
            )}
          </div>
        </div>

        <div className="sa-inline-actions" style={{ marginTop: 8 }}>
          <button type="button" className={`sa-button ${tab === "schedules" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("schedules")}>
            Exam Schedules ({examSchedules.length})
          </button>
          <button type="button" className={`sa-button ${tab === "assessments" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("assessments")}>
            Assessments ({assessments.length})
          </button>
          <button type="button" className={`sa-button ${tab === "grades" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("grades")}>
            Grade Entry & Review
          </button>
          <button type="button" className={`sa-button ${tab === "scales" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("scales")}>
            Grading Scales ({gradingScales.length})
          </button>
          <button type="button" className={`sa-button ${tab === "batches" ? "sa-button-primary" : "sa-button-outline"}`} onClick={() => setTab("batches")}>
            Approval Batches ({batches.length})
          </button>
        </div>
      </div>

      {tab === "schedules" && (
        <div className="sa-panel">
          <AdminDataTable rows={examSchedules} columns={scheduleColumns} emptyLabel="No exams scheduled." getRowId={(r) => r.schedule_id} />
        </div>
      )}

      {tab === "assessments" && (
        <div className="sa-panel">
          <AdminDataTable rows={assessments} columns={assessmentColumns} emptyLabel="No assessments defined." getRowId={(r) => r.id} />
        </div>
      )}

      {tab === "grades" && (
        <div className="sa-st-grid2" style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 20 }}>
          <div className="sa-panel">
            <div className="sa-panel-heading">
              <h4>Class Offerings</h4>
            </div>
            <div className="sa-task-list" style={{ maxHeight: 600, overflowY: "auto" }}>
              {offerings.map((o) => (
                <div
                  key={o.id}
                  className="sa-task-row"
                  style={{
                    cursor: "pointer",
                    background: selectedOffering === o.id ? "var(--ds-paper-warm)" : "transparent",
                    padding: "10px 12px",
                    borderRadius: "var(--r-md)",
                  }}
                  onClick={() => loadGradesForOffering(o.id)}
                >
                  <div className="sa-task-info">
                    <strong>{o.course_code} (Sec {o.section})</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--ds-muted)" }}>{o.course_title}</span>
                  </div>
                  <button type="button" className="sa-button sa-button-outline" style={{ fontSize: "0.75rem", padding: "4px 8px" }}>
                    Select
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="sa-panel">
            <div className="sa-panel-heading">
              <h4>Grade Sheet {selectedOffering ? `(Offering #${selectedOffering})` : "— Select an offering on the left"}</h4>
            </div>
            {!selectedOffering ? (
              <EmptyState message="Please choose a course offering from the left to load its student gradebook." />
            ) : grades.length === 0 ? (
              <EmptyState message="No recorded grades found for this offering. Students enrolled in this section will appear once evaluated." />
            ) : (
              <div className="sa-table-wrap">
                <table className="sa-table sa-admin-table" style={{ width: "100%" }}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Assessment</th>
                      <th style={{ width: 100 }}>Score</th>
                      <th>Feedback</th>
                      <th>Status</th>
                      <th>Locked</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grades.map((g) => {
                      const e = gradeEdits[g.grade_id] || { score: "", feedback: "", lock: false };
                      return (
                        <tr key={g.grade_id}>
                          <td>
                            <strong>{g.first_name} {g.last_name}</strong>
                            <div style={{ fontSize: "0.75rem", color: "var(--ds-muted)" }}>{g.student_number}</div>
                          </td>
                          <td>
                            {g.assessment_title}
                            <span style={{ fontSize: "0.75rem", color: "var(--ds-muted)", display: "block" }}>/{g.max_score} pts</span>
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.1"
                              value={e.score}
                              disabled={e.lock}
                              onChange={(ev) => setGradeEdits({ ...gradeEdits, [g.grade_id]: { ...e, score: ev.target.value } })}
                              style={{ width: "100%", padding: "4px 8px", fontSize: "0.85rem" }}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              value={e.feedback}
                              disabled={e.lock}
                              placeholder="Feedback..."
                              onChange={(ev) => setGradeEdits({ ...gradeEdits, [g.grade_id]: { ...e, feedback: ev.target.value } })}
                              style={{ width: "100%", padding: "4px 8px", fontSize: "0.85rem" }}
                            />
                          </td>
                          <td>
                            <StatusBadge label={g.workflow_status || "draft"} tone={g.workflow_status === "approved" ? "success" : "neutral"} />
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              checked={e.lock}
                              onChange={(ev) => setGradeEdits({ ...gradeEdits, [g.grade_id]: { ...e, lock: ev.target.checked } })}
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="sa-button sa-button-primary"
                              style={{ fontSize: "0.75rem", padding: "4px 10px" }}
                              onClick={() => saveGradeItem(g.grade_id)}
                            >
                              Save
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "scales" && (
        <div style={{ display: "grid", gap: 24 }}>
          {gradingScales.map((scale) => (
            <div key={scale.scale_id} className="sa-panel">
              <div className="sa-panel-heading">
                <div>
                  <h4>{scale.scale_name} {scale.is_default ? "★ Default Scale" : ""}</h4>
                  <p>Maximum GPA: {scale.max_gpa}</p>
                </div>
                <button type="button" className="sa-button sa-button-primary" onClick={() => openAddScaleRule(scale.scale_id)}>
                  ＋ Add Grade Rule
                </button>
              </div>
              <table className="sa-table" style={{ width: "100%" }}>
                <thead>
                  <tr>
                    <th>Letter Grade</th>
                    <th>Grade Point</th>
                    <th>Score Range</th>
                    <th>Passing</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(scale.rules || []).map((rule: any) => (
                    <tr key={rule.rule_id}>
                      <td><strong>{rule.letter_grade}</strong></td>
                      <td>{rule.grade_point}</td>
                      <td>{rule.minimum_score}% – {rule.maximum_score}%</td>
                      <td>{rule.is_pass ? "Yes" : "No"}</td>
                      <td>
                        <button
                          type="button"
                          className="sa-button sa-button-outline"
                          style={{ fontSize: "0.75rem", padding: "3px 8px", color: "var(--ds-bad)" }}
                          onClick={async () => {
                            await apiRequest(`/dashboard/admin/grading-scale-rules/${rule.rule_id}`, { method: "DELETE" });
                            await loadAll();
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {tab === "batches" && (
        <div className="sa-panel">
          <AdminDataTable
            rows={batches}
            columns={[
              { key: "batch_id", label: "Batch ID" },
              { key: "course_code", label: "Course Offering", render: (r) => `${r.course_code} (Sec ${r.section})` },
              { key: "semester_name", label: "Semester" },
              { key: "status", label: "Approval Status", render: (r) => <StatusBadge label={r.status} tone={r.status === "approved" ? "success" : "warning"} /> },
              { key: "notes", label: "Notes" },
              {
                key: "actions",
                label: "Review",
                render: (r) => (
                  r.status !== "approved" ? (
                    <button
                      type="button"
                      className="sa-button sa-button-primary"
                      style={{ fontSize: "0.75rem", padding: "4px 8px" }}
                      onClick={async () => {
                        await apiRequest(`/dashboard/admin/result-approval-batches/${r.batch_id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ status: "approved" }),
                        });
                        await loadAll();
                      }}
                    >
                      Approve & Publish
                    </button>
                  ) : <span style={{ color: "var(--ds-good)", fontSize: "0.8rem" }}>Approved</span>
                ),
              },
            ]}
            emptyLabel="No result approval batches awaiting action."
            getRowId={(r) => r.batch_id}
          />
        </div>
      )}

      {/* CRUD Modal */}
      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={modalTitle}
          submitLabel={modalSubmit}
          sections={modalSections}
          size="wide"
          onClose={() => setModalOpen(false)}
          onSubmit={modalHandler}
        />
      )}

      {/* Confirm Dialog */}
      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title="Confirm Deletion"
          message={`Are you sure you want to delete "${toDelete.label}"?`}
          confirmLabel="Delete Record"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
