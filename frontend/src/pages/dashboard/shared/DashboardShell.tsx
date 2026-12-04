import React, { useEffect, useState } from "react";
import { LogOut, User } from "lucide-react";
import "../../../styles/dashboard/index.css";
import "../../../styles/dashboard/admin-sidebar.css";
import "../../../styles/dashboard/teacher-sidebar.css";
import SkeletonLoader from "../../../components/SkeletonLoader";
import { initialsOf, readStoredUserName, useLogout } from "./session";

/**
 * The one application shell used by the Admin, Teacher and Student dashboards.
 *
 * It owns everything that must look and behave identically across roles:
 * sidebar (brand, grouped navigation, logout, help note), top bar (breadcrumb,
 * account chip, college-website link), page heading, load/error handling and
 * the mobile drawer. Role dashboards only describe their navigation and render
 * their pages as `children`.
 */
export type ShellNavItem<T extends string> = {
  id: T;
  label: string;
  icon: React.ReactNode;
};

export type ShellNavGroup<T extends string> = {
  /** Optional small heading above the group. Omit for the first/primary group. */
  label?: string;
  items: Array<ShellNavItem<T>>;
};

type Props<T extends string> = {
  /** Shown in the sidebar and as the first breadcrumb segment, e.g. "Administration". */
  roleLabel: string;
  /** Account pill in the top bar, e.g. "Administrator". */
  roleBadge: string;
  groups: Array<ShellNavGroup<T>>;
  activeId: T;
  onSelect: (id: T) => void;
  /** Page heading. `title` defaults to the active nav label. */
  title?: string;
  eyebrow?: string;
  description?: string;
  /** Page-level actions rendered on the right of the heading. */
  actions?: React.ReactNode;
  /** Overrides the name read from the stored login. */
  userName?: string | null;
  supportTitle: string;
  supportCaption: string;
  error?: string | null;
  loading?: boolean;
  children: React.ReactNode;
};

const SIDEBAR_ID = "sa-sidebar";

function Crest() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="sa-crest" aria-hidden="true">
      {failed ? (
        "SA"
      ) : (
        <img src="/images/college-logo.png" alt="" onError={() => setFailed(true)} />
      )}
    </div>
  );
}

export default function DashboardShell<T extends string>({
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
  children,
}: Props<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const logout = useLogout();

  const activeItem = groups.flatMap((group) => group.items).find((item) => item.id === activeId);
  const pageTitle = title ?? activeItem?.label ?? roleLabel;
  const displayName = userName ?? readStoredUserName() ?? roleBadge;
  const roleKey = /admin/i.test(roleLabel) ? "admin" : /faculty|teacher|instructor/i.test(roleLabel) ? "teacher" : "student";

  // Mobile drawer: Escape closes it and the page behind it stops scrolling.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const select = (id: T) => {
    onSelect(id);
    setIsOpen(false);
  };

  return (
    <div className={`sa-dashboard sa-student sa-dashboard--${roleKey}`}>
      <a className="sa-skip-link" href="#sa-main-content">Skip to content</a>

      <aside id={SIDEBAR_ID} className={`sa-sidebar${isOpen ? " is-open" : ""}`} aria-label={`${roleLabel} sidebar`}>
        <div className="sa-sidebar-header">
          {roleKey === "admin" ? (
            <div className="sa-brand">
              <div className="sa-brand-monogram" aria-hidden="true">ST</div>
              <div>
                <strong>St. Anthony's</strong>
                <span>TVET College Ethiopia</span>
              </div>
            </div>
          ) : (
            <div className="sa-brand">
              <Crest />
              <div>
                <strong>Saint Anthony's</strong>
                <span>Technical &amp; Vocational College</span>
              </div>
            </div>
          )}
          <button type="button" className="sa-sidebar-close" aria-label="Close navigation" onClick={() => setIsOpen(false)}>
            ×
          </button>
        </div>

        <div className="sa-role">{roleLabel}</div>

        <nav className="sa-nav" aria-label={`${roleLabel} navigation`}>
          {groups.map((group, index) => (
            <div className="sa-nav-group" key={group.label ?? `group-${index}`}>
              {group.label ? <div className="sa-nav-label">{group.label}</div> : null}
              {group.items.map((item) => (
                <a
                  key={item.id}
                  className={item.id === activeId ? "active" : ""}
                  href={`#${item.id}`}
                  aria-current={item.id === activeId ? "page" : undefined}
                  onClick={() => select(item.id)}
                >
                  <span className="sa-nav-icon" aria-hidden="true">{item.icon}</span>
                  {item.label}
                </a>
              ))}
            </div>
          ))}
        </nav>

        {roleKey === "admin" ? (
          <div className="sa-sidebar-footer">
            <div className="sa-profile">
              <div className="who">
                <span className="av" aria-hidden="true"><User size={18} /></span>
                <div className="min">
                  <span className="nm">{displayName}</span>
                  <span className="rl">{roleBadge}</span>
                </div>
              </div>
              <button type="button" className="sa-logout-btn" title="Sign Out" aria-label="Logout" onClick={logout}>
                <LogOut size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="sa-partner">
              <span>CRS &amp; ECS Partnered</span>
              <span>v2.4</span>
            </div>
          </div>
        ) : (
          <div className="sa-sidebar-footer">
            <div className="sa-profile">
              <div className="who">
                <span className="av" aria-hidden="true"><User size={18} /></span>
                <div className="min">
                  <span className="nm">{displayName}</span>
                  <span className="rl">{roleBadge}</span>
                </div>
              </div>
              <button type="button" className="sa-logout-btn" title="Sign Out" aria-label="Logout" onClick={logout}>
                <LogOut size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="sa-partner">
              <span>Partnered with CRS &amp; ECS</span>
            </div>
          </div>
        )}
      </aside>

      {isOpen ? <button type="button" className="sa-scrim" aria-label="Close navigation" onClick={() => setIsOpen(false)} /> : null}

      <main className="sa-main">
        <header className="sa-topbar">
          <button
            type="button"
            className="sa-mobile-menu-toggle"
            aria-label={isOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={isOpen}
            aria-controls={SIDEBAR_ID}
            onClick={() => setIsOpen((open) => !open)}
          >
            ☰
          </button>
          <nav className="sa-breadcrumb" aria-label="Breadcrumb">
            {roleLabel} <span aria-hidden="true">/</span> <b>{activeItem?.label ?? pageTitle}</b>
          </nav>
          <div className="sa-topbar-end">
            <a className="sa-topbar-collegelink" href="/" target="_blank" rel="noopener noreferrer">
              College website
            </a>
            <div className="sa-account" title={displayName}>
              <span className="sa-avatar" aria-hidden="true">{initialsOf(displayName)}</span>
              <span className="sa-account-text">
                <span className="sa-topbar-name">{displayName}</span>
                <span className="sa-topbar-role">{roleBadge}</span>
              </span>
            </div>
          </div>
        </header>

        <section className="sa-content" id="sa-main-content" tabIndex={-1}>
          {error ? (
            <div className="sa-alert-panel" role="alert">
              <strong>Live data unavailable:</strong> {error}
            </div>
          ) : null}
          
          {loading ? <SkeletonLoader /> : children}
        </section>
      </main>
    </div>
  );
}
