import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Session helpers shared by the Admin, Teacher and Student dashboards.
 * Storage keys are exactly the ones the three dashboards used before, so the
 * login flow and `apiRequest` keep working unchanged.
 */
const AUTH_KEYS_LOCAL = ["collegeAuthToken", "collegeUser"];
const AUTH_KEYS_SESSION = ["collegeSessionToken", "collegeUser"];

export function useLogout() {
  const navigate = useNavigate();
  return useCallback(() => {
    AUTH_KEYS_LOCAL.forEach((key) => localStorage.removeItem(key));
    AUTH_KEYS_SESSION.forEach((key) => sessionStorage.removeItem(key));
    navigate("/login", { replace: true });
  }, [navigate]);
}

/** Best-effort display name from the user object stored at login (read-only). */
export function readStoredUserName(): string | null {
  try {
    const raw = localStorage.getItem("collegeUser") ?? sessionStorage.getItem("collegeUser");
    if (!raw) return null;
    const user = JSON.parse(raw) as Record<string, unknown>;
    const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
    const joined = [text(user.first_name), text(user.last_name)].filter(Boolean).join(" ");
    return (
      text(user.full_name) ??
      text(user.fullName) ??
      text(user.name) ??
      (joined || null) ??
      text(user.username) ??
      text(user.email)
    );
  } catch {
    return null;
  }
}

export function initialsOf(name: string): string {
  const parts = name.replace(/[^\p{L}\s]/gu, " ").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}
