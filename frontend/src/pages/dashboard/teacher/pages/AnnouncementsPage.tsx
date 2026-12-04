import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import { TeacherClass } from "../TeacherDashboard";
import AdminCrudModal, { CrudField } from "../../admin/components/AdminCrudModal";
import ConfirmDialog from "../../admin/components/ConfirmDialog";
import LoadingState from "../../admin/components/LoadingState";
import ErrorState from "../../admin/components/ErrorState";
import EmptyState from "../../admin/components/EmptyState";

type Props = { data: any; loading: boolean; onRefresh?: () => void };

export default function AnnouncementsPage({ data, loading: parentLoading, onRefresh }: Props) {
  const classes: TeacherClass[] = data?.classes ?? [];
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<any>("/dashboard/teacher/announcements");
      setItems(res.announcements || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (parentLoading || loading) return <LoadingState message="Loading announcements…" />;
  if (error) return <ErrorState message={error} />;

  const modalFields: CrudField[] = editing
    ? [
        { name: "title", label: "Title", defaultValue: editing.title, required: true, colSpan: 2 },
        {
          name: "status",
          label: "Status",
          type: "select",
          defaultValue: editing.status || "published",
          options: [
            { value: "published", label: "Published" },
            { value: "draft", label: "Draft" },
            { value: "archived", label: "Archived" },
          ],
          required: true,
        },
        { name: "body", label: "Message", type: "textarea", defaultValue: editing.body, required: true, colSpan: 2 },
      ]
    : [
        {
          name: "class_id",
          label: "Course Section",
          type: "select",
          required: true,
          colSpan: 2,
          options: classes.map((c) => ({ value: String(c.id), label: `${c.course_code} ${c.course_title} · ${c.section}` })),
        },
        { name: "title", label: "Title", required: true, colSpan: 2 },
        { name: "body", label: "Message", type: "textarea", required: true, colSpan: 2 },
      ];

  const handleSubmit = async (v: Record<string, string>) => {
    if (editing) {
      await apiRequest(`/dashboard/teacher/announcements/${editing.id}`, {
        method: "PUT",
        body: JSON.stringify({ title: v.title, body: v.body, status: v.status }),
      });
      setNotice(`Updated notice "${v.title}".`);
    } else {
      await apiRequest(`/dashboard/teacher/classes/${v.class_id}/announcements`, {
        method: "POST",
        body: JSON.stringify({ title: v.title, body: v.body }),
      });
      setNotice(`Published notice "${v.title}".`);
    }
    setModalOpen(false);
    setEditing(null);
    await load();
    onRefresh?.();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiRequest(`/dashboard/teacher/announcements/${deleteTarget.id}`, { method: "DELETE" });
    setNotice(`Deleted notice "${deleteTarget.title}".`);
    setDeleteTarget(null);
    await load();
    onRefresh?.();
  };

  return (
    <div className="sa-st-report">
      {notice ? <div className="sa-st-ok" role="status">{notice}</div> : null}

      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Announcements</h3>
            <p>Post, edit, and manage notices for your classes</p>
          </div>
          <button
            type="button"
            className="sa-button sa-button-primary"
            disabled={classes.length === 0}
            onClick={() => { setEditing(null); setModalOpen(true); }}
          >
            ＋ Post notice
          </button>
        </div>

        {items.length === 0 ? <EmptyState message="No announcements." /> : (
          <div className="sa-task-list">
            {items.map((a) => (
              <div key={a.id} className="sa-task-row">
                <div className="sa-task-dot" aria-hidden="true">◉</div>
                <div className="sa-task-info">
                  <strong>{a.title}</strong>
                  <span>{a.body}</span>
                  <small>{a.published_at ? new Date(a.published_at).toLocaleDateString() : new Date(a.created_at).toLocaleDateString()}</small>
                </div>
                <div className="sa-inline-actions">
                  <span className="sa-badge info">{a.audience}</span>
                  {a.created_by ? (
                    <>
                      <button
                        type="button"
                        className="sa-button sa-button-outline"
                        onClick={() => { setEditing(a); setModalOpen(true); }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="sa-button sa-button-outline"
                        style={{ color: "var(--ds-bad)" }}
                        onClick={() => setDeleteTarget(a)}
                      >
                        Delete
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={editing ? "Edit Notice" : "Post Class Notice"}
          submitLabel={editing ? "Save Changes" : "Publish"}
          fields={modalFields}
          onClose={() => { setModalOpen(false); setEditing(null); }}
          onSubmit={handleSubmit}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Notice"
        message={deleteTarget ? `Delete "${deleteTarget.title}" permanently?` : ""}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
