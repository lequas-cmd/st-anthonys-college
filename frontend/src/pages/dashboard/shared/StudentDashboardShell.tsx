// =============================================================================
// Saint Anthony's – Student Dashboard Shell with Vertical Sidebar
// Matches reference design: persistent left sidebar, top bar with user info
// =============================================================================

import React, { useEffect, useState } from "react";
import { Bell, LogOut, Menu, X, ChevronRight } from "lucide-react";
import SkeletonLoader from "../../../components/SkeletonLoader";
import { initialsOf, readStoredUserName, useLogout } from "./session";
import "../../../styles/dashboard/student-sidebar.css";

export type ShellNavItem<T extends string> = {
  id: T;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
};

export type ShellNavGroup<T extends string> = {
  label?: string;
  items: Array<ShellNavItem<T>>;
};

type Props<T extends string> = {
  roleLabel: string;
  roleBadge: string;
  groups: Array<ShellNavGroup<T>>;
  activeId: T;
  onSelect: (id: T) => void;
  title?: string;
  eyebrow?: string;
  description?: string;
  actions?: React.ReactNode;
  userName?: string | null;
  supportTitle: string;
  supportCaption: string;
  error?: string | null;
  loading?: boolean;
  unreadCount?: number;
  children: React.ReactNode;
};

function Crest() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="sdv-crest" aria-hidden="true">
      {failed ? (
        "SA"
      ) : (
        <img src="/images/college-logo.png" alt="" onError={() => setFailed(true)} />
      )}
    </div>
  );
}

export default function StudentDashboardShell<T extends string>({
  roleLabel,
  roleBadge,
  groups,
  activeId,
  onSelect,
  title,
  eyebrow,
  description,
  actions,
  userName,
  supportTitle,
  supportCaption,
  error,
  loading = false,
  unreadCount,
  children,
}: Props<T>) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const logout = useLogout();

  const activeItem = groups.flatMap((group) => group.items).find((item) => item.id === activeId);
  const pageTitle = title ?? activeItem?.label ?? roleLabel;
  const displayName = userName ?? readStoredUserName() ?? roleBadge;

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sidebarOpen]);

  const select = (id: T) => {
    onSelect(id);
    setSidebarOpen(false);
  };

  return (
    <div className="sdv-dashboard">
      <a className="sdv-skip-link" href="#sdv-main-content">Skip to content</a>

      {/* Vertical Sidebar */}
      <aside className={`sdv-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label={`${roleLabel} navigation`}>
        <div className="sdv-sidebar-header">
          <div className="sdv-brand">
            <Crest />
            <div className="sdv-brand-text">
              <strong>SAINT ANTHONY'S</strong>
              <span>TECHNICAL COLLEGE</span>
            </div>
          </div>
          <button
            type="button"
            className="sdv-sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sdv-nav-section" aria-label="Main navigation">
          {groups.map((group, index) => (
            <div className="sdv-nav-group" key={group.label ?? `group-${index}`}>
              {group.label ? <div className="sdv-nav-label">{group.label}</div> : null}
              <div className="sdv-nav-items">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`sdv-nav-item${item.id === activeId ? " active" : ""}`}
                    onClick={() => select(item.id)}
                  >
                    <span className="sdv-nav-icon" aria-hidden="true">{item.icon}</span>
                    <span className="sdv-nav-label-text">{item.label}</span>
                    {item.badge ? <span className="sdv-nav-badge">{item.badge}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="sdv-sidebar-footer">
          <div className="sdv-profile">
            <div className="sdv-profile-who">
              <span className="sdv-profile-av" aria-hidden="true">{initialsOf(displayName)}</span>
              <div className="sdv-profile-min">
                <span className="sdv-profile-nm">{displayName}</span>
                <span className="sdv-profile-rl">{roleBadge}</span>
              </div>
            </div>
            <button type="button" className="sdv-logout-btn" title="Sign Out" aria-label="Logout" onClick={logout}>
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="sdv-scrim" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}

      {/* Main content area */}
      <main className="sdv-main">
        {/* Top Bar */}
        <header className="sdv-topbar">
          <button
            type="button"
            className="sdv-mobile-menu-toggle"
            aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="sdv-topbar-start">
            <div className="sdv-topbar-title">
              <h1 className="sdv-topbar-page">{pageTitle}</h1>
            </div>
          </div>

          <div className="sdv-topbar-end">
            {unreadCount != null && unreadCount > 0 ? (
              <button
                type="button"
                className="sdv-topbar-notif"
                onClick={() => select("announcements" as T)}
                aria-label={`${unreadCount} unread announcements`}
                title={`${unreadCount} unread announcements`}
              >
                <Bell size={18} />
                <span className="sdv-notif-dot">{unreadCount}</span>
              </button>
            ) : null}
            <div
              className="sdv-topbar-avatar"
              aria-label="User menu"
              onClick={() => select("profile" as T)}
              role="button"
              tabIndex={0}
              title="View profile"
              style={{ cursor: "pointer" }}
            >
              <span className="sdv-avatar-initials">{initialsOf(displayName)}</span>
            </div>
            <div className="sdv-topbar-user">
              <span className="sdv-topbar-name">{displayName}</span>
              <span className="sdv-topbar-role">{roleBadge}</span>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <section className="sdv-content" id="sdv-main-content" tabIndex={-1}>
          {error ? (
            <div className="sdv-alert-panel" role="alert">
              <strong>Live data unavailable:</strong> {error}
            </div>
          ) : null}

          {loading ? <SkeletonLoader /> : children}
        </section>
      </main>
    </div>
  );
}