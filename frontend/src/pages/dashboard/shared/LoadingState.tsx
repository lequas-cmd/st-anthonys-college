import React from "react";

/** Lightweight loading placeholder for pages that fetch their own data. */
export default function LoadingState({ message = "Loading…" }: { message?: string }) {
  return (
    <div className="sa-panel sa-state" role="status" aria-live="polite">
      <p>{message}</p>
    </div>
  );
}
