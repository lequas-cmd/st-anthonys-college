import React from "react";

type Props = {
  label: string;
  value: string | number;
  hint?: string;
  icon?: string;
  /** "gold" and "rose" are kept for existing callers and map to the brand accent colours. */
  tone?: "terracotta" | "gold" | "blue" | "green" | "rose";
};

export default function KpiCard({ label, value, hint, icon, tone = "terracotta" }: Props) {
  return (
    <article className="sa-stat-card">
      <div className="sa-stat-top">
        <span>{label}</span>
        <b className={`sa-stat-icon ${tone}`} aria-hidden="true">{icon ?? "•"}</b>
      </div>
      <strong>{value}</strong>
      {hint ? <p>{hint}</p> : null}
    </article>
  );
}
