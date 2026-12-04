import React, { useEffect, useMemo, useState } from "react";
import { Save, X } from "lucide-react";
import { useEscapeKey } from "../../shared/useEscapeKey";
import { CrudField, CrudSection } from "./AdminCrudModal";

type Props = {
  open: boolean;
  title: string;
  eyebrow?: string;
  submitLabel: string;
  sections: CrudSection[];
  onClose: () => void;
  onSubmit: (values: Record<string, string>) => Promise<void> | void;
};

export default function StaffFormDrawer({
  open,
  title,
  eyebrow = "Institutional Record",
  submitLabel,
  sections,
  onClose,
  onSubmit,
}: Props) {
  const allFields: CrudField[] = useMemo(() => sections.flatMap((s) => s.fields), [sections]);

  const initialValues = useMemo(() => {
    const acc: Record<string, string> = {};
    for (const f of allFields) {
      if (f.type === "checkbox") {
        acc[f.name] = f.defaultValue ? "1" : "0";
      } else {
        acc[f.name] = f.defaultValue !== undefined && f.defaultValue !== null ? String(f.defaultValue) : "";
      }
    }
    return acc;
  }, [allFields]);

  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchFilters, setSearchFilters] = useState<Record<string, string>>({});

  useEffect(() => {
    setValues(initialValues);
    setErrors({});
    setServerError(null);
    setSaving(false);
    setSearchFilters({});
  }, [initialValues, open]);

  useEscapeKey(open, onClose);

  if (!open) return null;

  const validate = () => {
    const next: Record<string, string> = {};
    for (const field of allFields) {
      const v = (values[field.name] ?? "").trim();
      if (field.required && !v && field.type !== "checkbox") {
        next[field.name] = `${field.label} is required.`;
      }
      if (field.type === "email" && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
        next[field.name] = "Enter a valid email.";
      }
      if (field.type === "number" && v) {
        const n = Number(v);
        if (!Number.isFinite(n)) {
          next[field.name] = "Enter a valid number.";
        } else {
          if (field.min != null && n < field.min) next[field.name] = `Minimum ${field.min}.`;
          if (field.max != null && n > field.max) next[field.name] = `Maximum ${field.max}.`;
        }
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChange = (name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      const { [name]: _removed, ...rest } = current;
      return rest;
    });
    setServerError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setServerError(null);
    try {
      await onSubmit(values);
      onClose();
    } catch (err: any) {
      setServerError(err instanceof Error ? err.message : String(err?.message || "Operation failed. Please check inputs."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sfd-overlay" role="dialog" aria-modal="true" aria-labelledby="sfd-title" onMouseDown={onClose}>
      <aside
        className="sfd"
        role="document"
        aria-labelledby="sfd-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sfd-accent" />
        <header className="sfd-header">
          <div>
            <div className="sfd-eyebrow">{eyebrow}</div>
            <h2 id="sfd-title" className="sfd-title">{title}</h2>
          </div>
          <button type="button" className="sfd-close" onClick={onClose} aria-label="Close dialog">
            <X size={20} />
          </button>
        </header>

        {serverError && (
          <div className="sfd-alert" role="alert">
            <strong>Action error:</strong> {serverError}
          </div>
        )}

        <form className="sfd-body" onSubmit={handleSubmit}>
          {sections.map((section, sIdx) => (
            <section key={sIdx} className="sfd-section">
              {section.title && <h3 className="sfd-section-title">{section.title}</h3>}
              {section.description && <p className="sfd-section-desc">{section.description}</p>}
              <div className="sfd-grid">
                {section.fields.map((field) => {
                  const isWide = field.colSpan === 2 || field.type === "textarea";
                  const opts = field.options ?? [];
                  const search = (searchFilters[field.name] ?? "").toLowerCase();
                  const filteredOpts = search ? opts.filter((o) => o.label.toLowerCase().includes(search)) : opts;

                  if (field.type === "checkbox") {
                    const isChecked = values[field.name] === "1" || values[field.name] === "true";
                    return (
                      <div key={field.name} className={`sfd-field sfd-field--full sfd-checkbox`}>
                        <input
                          type="checkbox"
                          id={`sfd-${field.name}`}
                          checked={isChecked}
                          onChange={(e) => handleChange(field.name, e.target.checked ? "1" : "0")}
                        />
                        <label htmlFor={`sfd-${field.name}`}>
                          {field.label} {field.required ? "*" : ""}
                        </label>
                        {field.helperText && <small className="sfd-hint">{field.helperText}</small>}
                      </div>
                    );
                  }

                  return (
                    <label key={field.name} className={`sfd-field ${isWide ? "sfd-field--full" : ""}`}>
                      <span className="sfd-label">
                        {field.label}
                        {field.required ? " *" : ""}
                        {field.helperText && <small className="sfd-hint">{field.helperText}</small>}
                      </span>

                      {field.type === "textarea" ? (
                        <textarea
                          className="sfd-input"
                          value={values[field.name] ?? ""}
                          required={field.required}
                          placeholder={field.placeholder}
                          onChange={(e) => handleChange(field.name, e.target.value)}
                          rows={3}
                        />
                      ) : field.type === "select" ? (
                        <select
                          className="sfd-input"
                          value={values[field.name] ?? ""}
                          required={field.required}
                          onChange={(e) => handleChange(field.name, e.target.value)}
                        >
                          <option value="">Select {field.label}…</option>
                          {filteredOpts.map((opt) => (
                            <option key={String(opt.value)} value={String(opt.value)}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className="sfd-input"
                          type={field.type ?? "text"}
                          value={values[field.name] ?? ""}
                          required={field.required}
                          placeholder={field.placeholder}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          onChange={(e) => handleChange(field.name, e.target.value)}
                        />
                      )}
                      {errors[field.name] ? <small className="sfd-error">{errors[field.name]}</small> : null}
                    </label>
                  );
                })}
              </div>
            </section>
          ))}

          <footer className="sfd-footer">
            <button type="button" className="sfd-btn sfd-btn--ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="sfd-btn sfd-btn--primary" disabled={saving}>
              <Save size={16} /> {saving ? "Saving…" : submitLabel}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  );
}