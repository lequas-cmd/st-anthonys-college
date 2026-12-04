import React, { useEffect, useMemo, useState } from "react";
import { useEscapeKey } from "../../shared/useEscapeKey";

export type CrudFieldOption = { value: string | number; label: string };

export type CrudField = {
  name: string;
  label: string;
  type?: "text" | "number" | "email" | "password" | "textarea" | "select" | "date" | "datetime-local" | "time" | "checkbox";
  placeholder?: string;
  defaultValue?: string | number | boolean;
  required?: boolean;
  options?: CrudFieldOption[];
  min?: number;
  max?: number;
  step?: number | string;
  colSpan?: 1 | 2;
  helperText?: string;
};

export type CrudSection = {
  title?: string;
  description?: string;
  fields: CrudField[];
};

type Props = {
  open: boolean;
  title: string;
  submitLabel: string;
  fields?: CrudField[];
  sections?: CrudSection[];
  size?: "normal" | "large" | "wide";
  onClose: () => void;
  onSubmit: (values: Record<string, string>) => Promise<void> | void;
};

export default function AdminCrudModal({
  open,
  title,
  submitLabel,
  fields: flatFields,
  sections: explicitSections,
  size = "normal",
  onClose,
  onSubmit,
}: Props) {
  // Normalize into sections
  const sections: CrudSection[] = useMemo(() => {
    if (explicitSections && explicitSections.length > 0) return explicitSections;
    if (flatFields && flatFields.length > 0) return [{ fields: flatFields }];
    return [];
  }, [explicitSections, flatFields]);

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

  const modalWidth = size === "wide" ? "min(56rem, 96vw)" : size === "large" ? "min(44rem, 95vw)" : "min(34rem, 100%)";

  return (
    <div className="sa-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title" onClick={onClose}>
      <div className="sa-modal" style={{ width: modalWidth }} onClick={(event) => event.stopPropagation()}>
        <div className="sa-modal-header">
          <div>
            <div className="sa-eyebrow">DATABASE MANAGEMENT</div>
            <h3 id="admin-modal-title">{title}</h3>
          </div>
          <button type="button" className="sa-link-button" onClick={onClose} aria-label="Close dialog">Close ✕</button>
        </div>

        {serverError && (
          <div className="sa-alert-panel" style={{ margin: "16px 24px 0" }} role="alert">
            <strong>Action error:</strong> {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="sa-modal-form" style={{ padding: "20px 24px 24px" }}>
          {sections.map((section, sIdx) => {
            const hasMultipleSections = sections.length > 1;
            return (
              <fieldset
                key={sIdx}
                style={{
                  border: hasMultipleSections ? "1px solid var(--ds-hairline)" : "none",
                  borderRadius: "var(--r-lg)",
                  padding: hasMultipleSections ? "16px" : "0",
                  margin: 0,
                  display: "grid",
                  gridTemplateColumns: size === "wide" || size === "large" ? "repeat(2, minmax(0, 1fr))" : "1fr",
                  gap: "16px",
                }}
              >
                {section.title && (
                  <legend
                    style={{
                      fontWeight: 700,
                      fontSize: "0.85rem",
                      color: "var(--ds-espresso)",
                      padding: "0 6px",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      gridColumn: "1 / -1",
                    }}
                  >
                    {section.title}
                  </legend>
                )}
                {section.description && (
                  <p style={{ gridColumn: "1 / -1", fontSize: "0.8rem", color: "var(--ds-muted)", margin: "-4px 0 8px" }}>
                    {section.description}
                  </p>
                )}

                {section.fields.map((field) => {
                  const isWide = field.colSpan === 2 || field.type === "textarea" || (size === "normal");
                  const styleSpan = isWide ? { gridColumn: "1 / -1" } : {};
                  const opts = field.options ?? [];
                  const search = (searchFilters[field.name] ?? "").toLowerCase();
                  const filteredOpts = search ? opts.filter((o) => o.label.toLowerCase().includes(search)) : opts;

                  if (field.type === "checkbox") {
                    const isChecked = values[field.name] === "1" || values[field.name] === "true";
                    return (
                      <div key={field.name} style={{ ...styleSpan, display: "flex", alignItems: "center", gap: 10, paddingTop: 8 }}>
                        <input
                          type="checkbox"
                          id={`field-${field.name}`}
                          checked={isChecked}
                          onChange={(e) => handleChange(field.name, e.target.checked ? "1" : "0")}
                          style={{ width: 18, height: 18, cursor: "pointer", accentColor: "var(--ds-terracotta)" }}
                        />
                        <label htmlFor={`field-${field.name}`} style={{ cursor: "pointer", fontWeight: 600, fontSize: "var(--fs-sm)", color: "var(--ds-ink)" }}>
                          {field.label} {field.required ? "*" : ""}
                        </label>
                        {field.helperText && <small style={{ color: "var(--ds-muted)", fontSize: "0.75rem" }}>({field.helperText})</small>}
                        {errors[field.name] ? <small style={{ color: "var(--ds-bad)", display: "block" }}>{errors[field.name]}</small> : null}
                      </div>
                    );
                  }

                  return (
                    <label key={field.name} className="sa-modal-field" style={styleSpan}>
                      <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span>
                          {field.label}
                          {field.required ? " *" : ""}
                        </span>
                        {field.helperText && <small style={{ color: "var(--ds-muted)", fontWeight: 400, fontSize: "0.75rem" }}>{field.helperText}</small>}
                      </span>

                      {field.type === "textarea" ? (
                        <textarea
                          value={values[field.name] ?? ""}
                          required={field.required}
                          placeholder={field.placeholder}
                          onChange={(event) => handleChange(field.name, event.target.value)}
                          rows={3}
                        />
                      ) : field.type === "select" ? (
                        <div style={{ display: "grid", gap: 4 }}>
                          {opts.length > 8 && (
                            <input
                              type="text"
                              placeholder={`Filter ${field.label.toLowerCase()}…`}
                              value={searchFilters[field.name] ?? ""}
                              onChange={(e) => setSearchFilters({ ...searchFilters, [field.name]: e.target.value })}
                              style={{ padding: "6px 10px", fontSize: "0.8rem", height: 32, minHeight: 32 }}
                            />
                          )}
                          <select
                            value={values[field.name] ?? ""}
                            required={field.required}
                            onChange={(event) => handleChange(field.name, event.target.value)}
                          >
                            <option value="">Select {field.label}…</option>
                            {filteredOpts.map((opt) => (
                              <option key={String(opt.value)} value={String(opt.value)}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <input
                          type={field.type ?? "text"}
                          value={values[field.name] ?? ""}
                          required={field.required}
                          placeholder={field.placeholder}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          onChange={(event) => handleChange(field.name, event.target.value)}
                        />
                      )}
                      {errors[field.name] ? <small style={{ color: "var(--ds-bad)", fontSize: "0.75rem" }}>{errors[field.name]}</small> : null}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}

          <div className="sa-modal-actions" style={{ gridColumn: "1 / -1", borderTop: "1px solid var(--ds-hairline-soft)", paddingTop: 16 }}>
            <button type="button" className="sa-button sa-button-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="sa-button sa-button-primary" disabled={saving}>
              {saving ? "Saving…" : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
