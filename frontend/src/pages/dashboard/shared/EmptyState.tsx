import React from "react";

type Props = { title?: string; message: string; action?: React.ReactNode };

/** Shown when a dataset is empty. One look for every role. */
export default function EmptyState({ title = "No records", message, action }: Props) {
  return (
    <div className="sa-panel sa-state">
      <h3>{title}</h3>
      <p>{message}</p>
      {action ? <div className="sa-state-action">{action}</div> : null}
    </div>
  );
}
