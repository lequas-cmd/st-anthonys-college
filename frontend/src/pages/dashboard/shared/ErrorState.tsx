import React from "react";

/** Shown when a request fails. Announced to assistive technology. */
export default function ErrorState({ message }: { message: string }) {
  return (
    <div className="sa-alert-panel" role="alert">
      <strong>Error:</strong> {message}
    </div>
  );
}
