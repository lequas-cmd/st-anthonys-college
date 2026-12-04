import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import { TeacherClass } from "../TeacherDashboard";
import AdminCrudModal from "../../admin/components/AdminCrudModal";
import ConfirmDialog from "../../admin/components/ConfirmDialog";
import LoadingState from "../../admin/components/LoadingState";
import ErrorState from "../../admin/components/ErrorState";
import EmptyState from "../../admin/components/EmptyState";

type Props = { data: any; loading: boolean; onRefresh?: () => void };

export default function AttendancePage({ data, loading: parentLoading, onRefresh }: Props) {
  const classes: TeacherClass[] = data?.classes ?? [];
  const [selectedClassId, setSelectedClassId] = useState<number | null>(classes[0]?.id ?? null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSession, setSelectedSession] = useState<number | null>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);
  const [savingMarks, setSavingMarks] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  useEffect(() => {
    if (classes.length && selectedClassId == null) setSelectedClassId(classes[0].id);
  }, [classes]);

  const loadSessions = async (classId: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<any>(`/dashboard/teacher/attendance/sessions?offering_id=${classId}`);
      setSessions(res.sessions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedClassId) {
      setSelectedSession(null);
      setRoster([]);
      loadSessions(selectedClassId);
    }
  }, [selectedClassId]);

  const openSession = async (id: number) => {
    setSelectedSession(id);
    const res = await apiRequest<any>(`/dashboard/admin/attendance/sessions/${id}/records`);
    setRoster(res.roster || []);
    const m: Record<number, string> = {};
    for (const r of res.records || []) m[r.student_id] = r.status;
    for (const st of res.roster || []) if (!m[st.student_id]) m[st.student_id] = "present";
    setMarks(m);
  };

  const saveMarks = async () => {
    if (!selectedSession) return;
    setSavingMarks(true);
    try {
      const recs = Object.entries(marks).map(([sid, status]) => ({ student_id: Number(sid), status }));
      await apiRequest(`/dashboard/teacher/attendance/sessions/${selectedSession}/records`, {
        method: "PUT",
        body: JSON.stringify({ records: recs }),
      });
      setNotice(`Saved attendance for ${recs.length} students.`);
      await openSession(selectedSession);
      onRefresh?.();
    } finally {
      setSavingMarks(false);
    }
  };

  const markAllPresent = () => {
    const next: Record<number, string> = {};
    for (const st of roster) next[st.student_id] = "present";
    setMarks(next);
  };

  const handleSaveSession = async (v: Record<string, string>) => {
    if (!selectedClassId) return;
    if (editingSession) {
      await apiRequest(`/dashboard/teacher/attendance/sessions/${editingSession.id}`, {
        method: "PUT",
        body: JSON.stringify({ session_date: v.session_date, topic: v.topic || null }),
      });
      setNotice("Updated attendance session.");
      setModalOpen(false);
      setEditingSession(null);
      await loadSessions(selectedClassId);
    } else {
      const res = await apiRequest<any>(`/dashboard/teacher/classes/${selectedClassId}/attendance/sessions`, {
        method: "POST",
        body: JSON.stringify({ session_date: v.session_date, topic: v.topic || null }),
      });
      setNotice("Created attendance session.");
      setModalOpen(false);
      await loadSessions(selectedClassId);
      await openSession(res.sessionId);
    }
    onRefresh?.();
  };

  const handleDeleteSession = async () => {
    if (!deleteTarget || !selectedClassId) return;
    await apiRequest(`/dashboard/teacher/attendance/sessions/${deleteTarget.id}`, { method: "DELETE" });
    if (selectedSession === deleteTarget.id) {
      setSelectedSession(null);
      setRoster([]);
    }
    setNotice("Deleted attendance session.");
    setDeleteTarget(null);
    await loadSessions(selectedClassId);
    onRefresh?.();
  };

  if (parentLoading) return <LoadingState message="Loading attendance…" />;
  if (loading) return <LoadingState message="Loading…" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="sa-st-report">
      {notice ? <div className="sa-st-ok" role="status">{notice}</div> : null}

      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Attendance Sessions</h3>
            <p>Create, edit, delete sessions, and mark student roll call</p>
          </div>
          <div className="sa-inline-actions">
            <select className="sa-select" value={selectedClassId ?? ""} onChange={(e) => setSelectedClassId(Number(e.target.value))}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.course_code} {c.course_title} · {c.section}</option>)}
            </select>
            <button
              type="button"
              className="sa-button sa-button-primary"
              disabled={!selectedClassId}
              onClick={() => { setEditingSession(null); setModalOpen(true); }}
            >
              ＋ New session
            </button>
          </div>
        </div>

        {sessions.length === 0 ? <EmptyState message="No sessions yet for this class." /> : (
          <div className="sa-task-list">
            {sessions.map((s) => (
              <div key={s.id} className="sa-task-row">
                <div className="sa-task-dot" aria-hidden="true">◷</div>
                <div className="sa-task-info">
                  <strong>{new Date(s.session_date).toLocaleDateString()}</strong>
                  <span>{s.topic || "No topic recorded"}</span>
                </div>
                <div className="sa-inline-actions">
                  <button
                    type="button"
                    className={`sa-button ${selectedSession === s.id ? "sa-button-primary" : "sa-button-outline"}`}
                    onClick={() => openSession(s.id)}
                  >
                    {selectedSession === s.id ? "Marking" : "Open"}
                  </button>
                  <button
                    type="button"
                    className="sa-button sa-button-outline"
                    onClick={() => { setEditingSession(s); setModalOpen(true); }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="sa-button sa-button-outline"
                    style={{ color: "var(--ds-bad)" }}
                    onClick={() => setDeleteTarget(s)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedSession && (
        <div className="sa-panel">
          <div className="sa-panel-heading">
            <div>
              <h3>Mark Attendance</h3>
              <p>{roster.length} students in roster</p>
            </div>
            <div className="sa-inline-actions">
              <button type="button" className="sa-button sa-button-outline" onClick={markAllPresent}>Mark all present</button>
              <button type="button" className="sa-button sa-button-primary" onClick={saveMarks} disabled={savingMarks}>
                {savingMarks ? "Saving…" : "Save attendance"}
              </button>
            </div>
          </div>

          <div className="sa-table-wrap">
            <table className="sa-table sa-admin-table">
              <thead><tr><th>Student</th><th>ID</th><th>Status</th></tr></thead>
              <tbody>
                {roster.map((st) => (
                  <tr key={st.student_id}>
                    <td><strong>{st.first_name} {st.last_name}</strong></td>
                    <td>{st.student_number}</td>
                    <td>
                      <select
                        className="sa-select"
                        value={marks[st.student_id] || "present"}
                        onChange={(e) => setMarks({ ...marks, [st.student_id]: e.target.value })}
                      >
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="late">Late</option>
                        <option value="excused">Excused</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={editingSession ? "Edit Attendance Session" : "New Attendance Session"}
          submitLabel={editingSession ? "Save Changes" : "Create Session"}
          fields={[
            {
              name: "session_date",
              label: "Session Date",
              type: "date",
              defaultValue: editingSession?.session_date ? String(editingSession.session_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
              required: true,
            },
            { name: "topic", label: "Topic", defaultValue: editingSession?.topic || "" },
          ]}
          onClose={() => { setModalOpen(false); setEditingSession(null); }}
          onSubmit={handleSaveSession}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Attendance Session"
        message={deleteTarget ? `Delete attendance session on ${new Date(deleteTarget.session_date).toLocaleDateString()} and all its recorded marks?` : ""}
        confirmLabel="Delete Session"
        onConfirm={handleDeleteSession}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
