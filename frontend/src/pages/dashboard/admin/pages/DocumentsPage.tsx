import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import AdminDataTable, { Column } from "../components/AdminDataTable";
import AdminCrudModal, { CrudField, CrudSection } from "../components/AdminCrudModal";
import ConfirmDialog from "../components/ConfirmDialog";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import EmptyState from "../components/EmptyState";
import { AdminLookups } from "../adminUtils";

export default function DocumentsPage({ data: _data, loading: parentLoading }: { data?: any; loading?: boolean }) {
  const [tab, setTab] = useState<"templates" | "archive">("templates");
  const [templates, setTemplates] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [lookups, setLookups] = useState<AdminLookups | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Template Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  // Issue Document Modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);

  // Confirm delete
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toDelete, setToDelete] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, d, l] = await Promise.all([
        apiRequest<{ templates: any[] }>("/dashboard/admin/document-templates"),
        apiRequest<{ documents: any[] }>("/dashboard/admin/student-documents"),
        apiRequest<AdminLookups>("/dashboard/admin/lookups"),
      ]);
      setTemplates(t.templates || []);
      setDocuments(d.documents || []);
      setLookups(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load documents.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const templateFields: CrudField[] = [
    { name: "template_name", label: "Template Name", placeholder: "e.g. Official Student Certificate of Completion", required: true },
    {
      name: "template_type",
      label: "Document Type Category",
      type: "select",
      options: [
        { value: "certificate", label: "Certificate" },
        { value: "enrollment_letter", label: "Enrollment Letter" },
        { value: "id_card", label: "ID Card Format" },
        { value: "transcript", label: "Transcript Template" },
        { value: "other", label: "Other" },
      ],
      required: true,
    },
    { name: "body_html", label: "HTML Body / Print Layout", type: "textarea", colSpan: 2 },
  ];

  const handleTemplateSubmit = async (values: Record<string, string>) => {
    const body = {
      template_name: values.template_name,
      template_type: values.template_type,
      body_html: values.body_html || null,
    };
    if (editing) {
      await apiRequest(`/dashboard/admin/document-templates/${editing.template_id}`, { method: "PUT", body: JSON.stringify(body) });
    } else {
      await apiRequest("/dashboard/admin/document-templates", { method: "POST", body: JSON.stringify(body) });
    }
    await load();
  };

  const handleIssueSubmit = async (values: Record<string, string>) => {
    await apiRequest("/dashboard/admin/student-documents", {
      method: "POST",
      body: JSON.stringify({
        student_id: Number(values.student_id),
        document_type: values.document_type,
        file_name: values.file_name,
        file_url: values.file_url || null,
      }),
    });
    setIssueModalOpen(false);
    await load();
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    await apiRequest(`/dashboard/admin/document-templates/${toDelete}`, { method: "DELETE" });
    setConfirmOpen(false);
    setToDelete(null);
    await load();
  };

  if (loading && templates.length === 0) return <LoadingState message="Loading documents & archives…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const studentOptions = (lookups?.students || []).map((s) => ({
    value: s.id,
    label: `${s.student_number} – ${s.name}`,
  }));

  return (
    <div className="sa-st-report">
      <div className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Official Documents & Record Archive</h3>
            <p>Manage print-ready institutional certificate templates and archive student verification documents.</p>
          </div>
          <div className="sa-inline-actions">
            <button
              type="button"
              className={`sa-button ${tab === "templates" ? "sa-button-primary" : "sa-button-outline"}`}
              onClick={() => setTab("templates")}
            >
              Document Templates ({templates.length})
            </button>
            <button
              type="button"
              className={`sa-button ${tab === "archive" ? "sa-button-primary" : "sa-button-outline"}`}
              onClick={() => setTab("archive")}
            >
              Issued Documents Archive ({documents.length})
            </button>
            {tab === "templates" ? (
              <button type="button" className="sa-button sa-button-primary" onClick={() => { setEditing(null); setModalOpen(true); }}>
                ＋ Add Template
              </button>
            ) : (
              <button type="button" className="sa-button sa-button-primary" onClick={() => setIssueModalOpen(true)}>
                ＋ Issue Document
              </button>
            )}
          </div>
        </div>

        {tab === "templates" ? (
          templates.length === 0 ? (
            <EmptyState message="No templates configured. Click 'Add Template' to create HTML layouts." />
          ) : (
            <AdminDataTable
              rows={templates}
              columns={[
                { key: "template_name", label: "Template Name", sortable: true, render: (r) => <strong>{r.template_name}</strong> },
                { key: "template_type", label: "Category", render: (r) => <span className="sa-badge info">{r.template_type}</span> },
                { key: "updated_at", label: "Last Modified", render: (r) => new Date(r.updated_at).toLocaleString() },
                {
                  key: "actions",
                  label: "Actions",
                  render: (r: any) => (
                    <span className="sa-inline-actions">
                      <button type="button" className="sa-button sa-button-outline" onClick={() => { setEditing(r); setModalOpen(true); }}>Edit</button>
                      <button
                        type="button"
                        className="sa-button sa-button-outline"
                        style={{ color: "var(--ds-bad)" }}
                        onClick={() => { setToDelete(r.template_id); setConfirmOpen(true); }}
                      >
                        Delete
                      </button>
                    </span>
                  ),
                },
              ]}
              emptyLabel="No templates."
              getRowId={(r: any) => r.template_id}
            />
          )
        ) : (
          documents.length === 0 ? (
            <EmptyState message="No archived student documents found." />
          ) : (
            <AdminDataTable
              rows={documents}
              columns={[
                { key: "student_number", label: "Student ID", sortable: true, render: (r) => <strong>{r.student_number}</strong> },
                { key: "first_name", label: "Recipient Name", render: (r: any) => `${r.first_name} ${r.last_name}` },
                { key: "document_type", label: "Document Type", render: (r) => <span className="sa-badge info">{r.document_type}</span> },
                {
                  key: "file_name",
                  label: "Document File",
                  render: (r) => r.file_url ? <a href={r.file_url} target="_blank" rel="noopener noreferrer">{r.file_name} ↗</a> : r.file_name,
                },
                { key: "generated_at", label: "Issued Date", render: (r: any) => new Date(r.generated_at).toLocaleDateString() },
              ]}
              emptyLabel="No documents in archive."
              getRowId={(r: any) => r.document_id}
            />
          )
        )}
      </div>

      {modalOpen && (
        <AdminCrudModal
          open={modalOpen}
          title={editing ? `Edit Template: ${editing.template_name}` : "Create Document Template"}
          submitLabel={editing ? "Save Changes" : "Create Template"}
          fields={templateFields.map((f) => ({
            ...f,
            defaultValue: editing ? editing[f.name] ?? f.defaultValue : f.defaultValue,
          }))}
          size="wide"
          onClose={() => setModalOpen(false)}
          onSubmit={handleTemplateSubmit}
        />
      )}

      {issueModalOpen && (
        <AdminCrudModal
          open={issueModalOpen}
          title="Issue Official Student Document"
          submitLabel="Issue & Archive Document"
          fields={[
            { name: "student_id", label: "Student", type: "select", options: studentOptions, required: true },
            {
              name: "document_type",
              label: "Document Type",
              type: "select",
              options: [
                { value: "id_card", label: "Student ID Card" },
                { value: "enrollment_letter", label: "Proof of Enrollment Letter" },
                { value: "transcript", label: "Official Academic Transcript" },
                { value: "certificate", label: "Graduation Certificate / Diploma" },
                { value: "other", label: "Other Document" },
              ],
              defaultValue: "enrollment_letter",
              required: true,
            },
            { name: "file_name", label: "Document File Name", placeholder: "e.g. Enrollment_Confirmation_2026.pdf", required: true },
            { name: "file_url", label: "Storage / Download URL", placeholder: "https://..." },
          ]}
          size="wide"
          onClose={() => setIssueModalOpen(false)}
          onSubmit={handleIssueSubmit}
        />
      )}

      {confirmOpen && toDelete && (
        <ConfirmDialog
          open={confirmOpen}
          title="Delete Template"
          message="Are you sure you want to delete this document template?"
          confirmLabel="Delete Template"
          danger
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
