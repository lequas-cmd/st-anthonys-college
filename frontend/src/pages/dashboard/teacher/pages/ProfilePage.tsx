import React, { useEffect, useState } from "react";
import { apiRequest } from "../../../../services/api";
import { TeacherDashboardResponse } from "../TeacherDashboard";
import LoadingState from "../../admin/components/LoadingState";

type Props = { data: TeacherDashboardResponse | null; loading: boolean; onRefresh?: () => void };

export default function ProfilePage({ data, loading, onRefresh }: Props) {
  const teacher: any = data?.teacher;
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [contactMsg, setContactMsg] = useState<string | null>(null);
  const [contactErr, setContactErr] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (teacher) {
      setPhone(teacher.phone || "");
      setEmail(teacher.email || "");
    }
  }, [teacher]);

  const saveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    setContactMsg(null);
    setContactErr(null);
    try {
      await apiRequest("/dashboard/teacher/profile", {
        method: "PUT",
        body: JSON.stringify({ phone, email }),
      });
      setContactMsg("Contact details updated.");
      onRefresh?.();
    } catch (ex) {
      setContactErr(ex instanceof Error ? ex.message : "Failed to update contact details.");
    } finally {
      setSavingContact(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      await apiRequest("/dashboard/teacher/profile/password", { method: "PUT", body: JSON.stringify({ password }) });
      setMsg("Password updated.");
      setPassword("");
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading profile…" />;

  return (
    <div className="sa-st-grid2">
      <section className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Faculty profile</h3>
            <p>Teaching responsibilities and contact details</p>
          </div>
          <span className="sa-badge success">{teacher?.status || "Active"}</span>
        </div>
        <div className="sa-task-list">
          <div className="sa-task-row">
            <div className="sa-task-dot" aria-hidden="true">{teacher?.first_name?.[0] ?? "I"}{teacher?.last_name?.[0] ?? "N"}</div>
            <div className="sa-task-info">
              <strong>{teacher ? `${teacher.first_name} ${teacher.last_name}` : "Instructor profile"}</strong>
              <span>{teacher?.department ?? "Faculty department"}</span>
            </div>
          </div>
          <div className="sa-task-row">
            <div className="sa-task-dot" aria-hidden="true">#</div>
            <div className="sa-task-info"><strong>Employee number</strong><span>{teacher?.employee_number ?? "N/A"}</span></div>
          </div>
        </div>

        <form onSubmit={saveContact} className="sa-modal-form" style={{ padding: "16px 0 0" }}>
          <label className="sa-modal-field">
            <span>Phone number</span>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+251..." />
          </label>
          <label className="sa-modal-field">
            <span>Email address</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="faculty@college.edu" />
          </label>
          {contactMsg && <div className="sa-st-ok">{contactMsg}</div>}
          {contactErr && <div className="sa-st-bad">{contactErr}</div>}
          <button type="submit" className="sa-button sa-button-outline" disabled={savingContact}>
            {savingContact ? "Saving…" : "Update contact info"}
          </button>
        </form>
      </section>

      <section className="sa-panel">
        <div className="sa-panel-heading">
          <div>
            <h3>Security</h3>
            <p>Update your portal sign-in password</p>
          </div>
        </div>
        <form onSubmit={changePassword} className="sa-modal-form" style={{ padding: "8px 0 0" }}>
          <label className="sa-modal-field">
            <span>New password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="Minimum 8 characters" />
          </label>
          {msg && <div className="sa-st-ok">{msg}</div>}
          {err && <div className="sa-st-bad">{err}</div>}
          <button type="submit" className="sa-button sa-button-primary" disabled={saving}>{saving ? "Saving…" : "Update password"}</button>
        </form>
      </section>
    </div>
  );
}
