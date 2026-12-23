import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  IconApps,
  IconBell,
  IconBooks,
  IconCalendarEvent,
  IconChartBar,
  IconChevronDown,
  IconClipboardCheck,
  IconClock,
  IconFileText,
  IconLayoutDashboard,
  IconLogout,
  IconMenu,
  IconMoon,
  IconSchool,
  IconSettings,
  IconSpeakerphone,
  IconSun,
  IconUser,
  IconUserCheck,
  IconUsers,
  IconX,
} from '@tabler/icons-react'
import collegeLogo from '../assets/images/college-logo.png'
import type { DashboardNavItem } from '../config/dashboardNavigation'
import { getLocaleAwarePath, getLocaleFromPathname } from '../i18n/locale'
import type { DashboardUser, Role } from '../types/dashboard'
import { dashboardMessages, translateDashboardLabel } from '../i18n/dashboard'

const navIcons: Record<string, typeof IconLayoutDashboard> = {
  Overview: IconLayoutDashboard,
  Students: IconUsers,
  Staff: IconUserCheck,
  Academics: IconSchool,
  Communication: IconSpeakerphone,
  Reports: IconChartBar,
  System: IconSettings,
  'My Classes': IconSchool,
  'Schedule & Attendance': IconCalendarEvent,
  'Assessments & Grades': IconClipboardCheck,
  More: IconApps,
  'Teaching Resources': IconFileText,
  'My Profile': IconUser,
  'Academic Structure': IconSchool,
  'Academic Calendar': IconCalendarEvent,
  'Enrollment Management': IconBooks,
  'Timetable Management': IconClock,
  'Attendance Management': IconClipboardCheck,
  Announcements: IconSpeakerphone,
  'Resources & Documents': IconFileText,
  'My Courses': IconSchool,
  'Grade Report': IconClipboardCheck,
  Schedule: IconCalendarEvent,
  Attendance: IconClipboardCheck,
  Resources: IconFileText,
  Progress: IconChartBar,
  Transcript: IconFileText,
  Profile: IconUser,
  'Documents & Services': IconFileText,
}

function readUser(): DashboardUser | null {
  const raw = localStorage.getItem('collegeUser') ?? sessionStorage.getItem('collegeUser')
  if (!raw) return null
  try {
    return JSON.parse(raw) as DashboardUser
  } catch {
    return null
  }
}

export function NavigationDropdown({
  item,
  mobile = false,
  onNavigate,
}: {
  item: DashboardNavItem
  mobile?: boolean
  onNavigate?: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const locale = getLocaleFromPathname(location.pathname)
  const Icon = navIcons[item.label]

  const isChildActive = Boolean(
    item.items?.some((child) => {
      if (!child.to) return false
      const target = getLocaleAwarePath(child.to, locale)
      return location.pathname === target || location.pathname.startsWith(`${target}/`)
    }),
  )

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (mobile || !open) return
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open, mobile])

  return (
    <div ref={ref} className={mobile ? 'primary-mobile-group' : 'primary-nav-group'}>
      <button
        type="button"
        className={
          mobile
            ? `primary-mobile-toggle${isChildActive ? ' active' : ''}`
            : `primary-nav-link${isChildActive ? ' active' : ''}`
        }
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {Icon && <Icon size={17} stroke={1.8} aria-hidden="true" />}
        <span>{item.label}</span>
        <IconChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className={mobile ? 'primary-mobile-submenu' : 'dropdown-menu show primary-dropdown'} role="menu">
          {item.items?.map((child) =>
            child.to ? (
              <NavLink
                key={child.label}
                to={getLocaleAwarePath(child.to, locale)}
                className={({ isActive }) => `dropdown-item${isActive ? ' active' : ''}`}
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onNavigate?.()
                }}
              >
                {child.label}
              </NavLink>
            ) : (
              <span key={child.label} className="dropdown-item dashboard-nav-disabled" aria-disabled="true">
                {child.label}
              </span>
            ),
          )}
        </div>
      )}
    </div>
  )
}

export function UserProfileMenu({
  role,
  user,
  logout,
}: {
  role: Role
  user: DashboardUser | null
  logout: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const locale = getLocaleFromPathname(location.pathname)
  const displayName = user?.fullName?.trim() || user?.username || (role === 'teacher' ? 'Instructor' : role === 'student' ? 'Student' : 'Admin')
  const initial = displayName.slice(0, 1).toUpperCase()
  const settingsPath =
    role === 'student'
      ? getLocaleAwarePath('/dashboard/student/profile', locale)
      : role === 'teacher'
      ? getLocaleAwarePath('/dashboard/teacher/profile', locale)
      : getLocaleAwarePath('/dashboard/admin/system', locale)

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  return (
    <div ref={ref} className="dashboard-profile dropdown">
      <button
        type="button"
        className="dashboard-profile-button dropdown-toggle"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="avatar avatar-sm bg-blue-lt text-blue fw-bold">{initial}</span>
        <span className="dashboard-profile-copy">
          <span className="dashboard-profile-name">{displayName}</span>
          <span className="dashboard-profile-role">
            {user?.role ? user.role[0].toUpperCase() + user.role.slice(1) : role}
          </span>
        </span>
      </button>
      {open && (
        <div className="dropdown-menu dropdown-menu-end show dashboard-profile-menu" role="menu">
          <span className="dropdown-header">Signed in as</span>
          <span className="dropdown-item-text fw-bold">{displayName}</span>
          <div className="dropdown-divider" />
          <NavLink to={settingsPath} className="dropdown-item" onClick={() => setOpen(false)}>
            <IconSettings size={16} className="me-2" /> {role === 'student' ? 'My Profile & Password' : role === 'teacher' ? 'My Profile & Password' : 'System Settings'}
          </NavLink>
          <button type="button" className="dropdown-item text-danger" onClick={logout}>
            <IconLogout size={16} className="me-2" /> Logout
          </button>
        </div>
      )}
    </div>
  )
}

export function NotificationMenu({ role }: { role: Role }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const locale = getLocaleFromPathname(location.pathname)

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const items =
    role === 'student'
      ? [
          { to: '/dashboard/student/grades', title: 'Published Results', sub: 'Review newly available course grades' },
          { to: '/dashboard/student/schedule', title: 'Exams & Schedule', sub: 'Check upcoming examinations and classes' },
          { to: '/dashboard/student/announcements', title: 'Academic Announcements', sub: 'Read college and class notices' },
        ]
      : role === 'teacher'
      ? [
          {
            to: '/dashboard/teacher/schedule-attendance',
            title: 'Attendance Submissions',
            sub: 'Review today’s class attendance status',
          },
          {
            to: '/dashboard/teacher/assessments',
            title: 'Assessments & Grading',
            sub: 'Check pending marks and draft grades',
          },
          {
            to: '/dashboard/teacher/announcements',
            title: 'College & Class Notices',
            sub: 'View institutional & department announcements',
          },
        ]
      : [
          {
            to: '/dashboard/admin/attendance',
            title: 'Review Low Attendance Flags',
            sub: 'Monitor chronic absenteeism alerts',
          },
          {
            to: '/dashboard/admin/assessments',
            title: 'Grade Approval Batches',
            sub: 'Check submitted results awaiting review',
          },
          {
            to: '/dashboard/admin/staff',
            title: 'Staff Leave Requests',
            sub: 'Review pending leave applications',
          },
        ]

  return (
    <div ref={ref} className="dashboard-notifications dropdown">
      <button
        type="button"
        className="dashboard-utility-button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <IconBell size={19} />
        <span className="notification-dot" />
      </button>
      {open && (
        <div className="dropdown-menu dropdown-menu-end show dashboard-notification-menu" role="menu">
          <span className="dropdown-header">
            {role === 'teacher' ? 'Teaching Reminders' : 'Administrative Attention'}
          </span>
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={getLocaleAwarePath(it.to, locale)}
              className="dropdown-item"
              onClick={() => setOpen(false)}
            >
              <div>
                <div className="fw-medium">{it.title}</div>
                <div className="text-secondary small">{it.sub}</div>
              </div>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  )
}

export function QuickAccessMenu({ role }: { role: Role }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const location = useLocation()
  const locale = getLocaleFromPathname(location.pathname)

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const shortcuts = getQuickAccessShortcuts(role)

  return (
    <div ref={ref} className="dropdown dashboard-desktop-only-utility">
      <button
        type="button"
        className="dashboard-utility-button dashboard-apps-button"
        aria-label="Quick access"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <IconApps size={19} />
      </button>
      {open && (
        <div className="dropdown-menu dropdown-menu-end show dashboard-apps-menu p-2" role="menu">
          <div className="dropdown-header px-2">Quick Access</div>
          <div className="row g-1">
            {shortcuts.map((s) => {
              const Icon = s.icon
              return (
                <div className="col-6" key={s.label}>
                  <NavLink
                    to={getLocaleAwarePath(s.to, locale)}
                    className="dropdown-item rounded d-flex align-items-center gap-2 py-2"
                    onClick={() => setOpen(false)}
                  >
                    <Icon size={16} className="text-blue" />
                    <span className="small fw-medium">{s.label}</span>
                  </NavLink>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function getQuickAccessShortcuts(role: Role) {
  return role === 'student'
    ? [
        { label: 'My Courses', to: '/dashboard/student/courses', icon: IconSchool },
        { label: 'Grade Report', to: '/dashboard/student/grades', icon: IconClipboardCheck },
        { label: 'Schedule', to: '/dashboard/student/schedule', icon: IconCalendarEvent },
        { label: 'Attendance', to: '/dashboard/student/attendance', icon: IconUsers },
        { label: 'Resources', to: '/dashboard/student/resources', icon: IconFileText },
        { label: 'Public Site', to: '/', icon: IconBooks },
      ]
    : role === 'teacher'
    ? [
        { label: 'My Classes', to: '/dashboard/teacher/classes', icon: IconSchool },
        { label: 'Attendance', to: '/dashboard/teacher/schedule-attendance', icon: IconCalendarEvent },
        { label: 'Grades', to: '/dashboard/teacher/assessments', icon: IconClipboardCheck },
        { label: 'Students', to: '/dashboard/teacher/students', icon: IconUsers },
        { label: 'Reports', to: '/dashboard/teacher/reports', icon: IconChartBar },
        { label: 'Public Site', to: '/', icon: IconBooks },
      ]
    : [
        { label: 'Students', to: '/dashboard/admin/students', icon: IconUsers },
        { label: 'Enrollment', to: '/dashboard/admin/enrollment', icon: IconBooks },
        { label: 'Timetable', to: '/dashboard/admin/timetable', icon: IconClock },
        { label: 'Attendance', to: '/dashboard/admin/attendance', icon: IconClipboardCheck },
        { label: 'Reports', to: '/dashboard/admin/reports', icon: IconChartBar },
        { label: 'Public Site', to: '/', icon: IconSchool },
      ]
}

export function DashboardUtilityBar({
  role,
  user,
  logout,
  servicesOpen,
  setServicesOpen,
  drawerOpen,
  setDrawerOpen,
  theme,
  onToggleTheme,
}: {
  role: Role
  user: DashboardUser | null
  logout: () => void
  servicesOpen: boolean
  setServicesOpen: (open: boolean) => void
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const locale = getLocaleFromPathname(location.pathname)
  const homePath =
    role === 'student'
      ? getLocaleAwarePath('/dashboard/student/overview', locale)
      : role === 'teacher'
      ? getLocaleAwarePath('/dashboard/teacher/overview', locale)
      : getLocaleAwarePath('/dashboard/admin/overview', locale)

  const toggleLanguage = () => {
    const nextLocale = locale === 'am' ? 'en' : 'am'
    navigate(getLocaleAwarePath(location.pathname, nextLocale))
  }

  return (
    <div className="dashboard-utility-bar">
      <div className="dashboard-header-inner">
        <NavLink to={homePath} className="dashboard-brand" aria-label="Saint Anthony's College dashboard">
          <img src={collegeLogo} alt="" className="dashboard-brand-logo" />
          <span className="dashboard-brand-name">St. Anthony&apos;s College</span>
          <span className="badge bg-blue-lt text-blue ms-1 dashboard-brand-role text-capitalize">
            {role}
          </span>
        </NavLink>
        <div className="dashboard-utility-actions">
          {(role === 'admin' || role === 'teacher' || role === 'student') && (
            <button
              type="button"
              className="dashboard-services-button"
              aria-expanded={servicesOpen}
              onClick={() => setServicesOpen(!servicesOpen)}
            >
              <IconApps size={15} />
              <span>All Modules</span>
            </button>
          )}
          <button
            type="button"
            className="dashboard-utility-button dashboard-desktop-only-utility"
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? <IconSun size={19} /> : <IconMoon size={19} />}
          </button>
          <NotificationMenu role={role} />
          <QuickAccessMenu role={role} />
          <button
            type="button"
            className="dashboard-language-button dashboard-desktop-only-utility"
            aria-label="Toggle language"
            onClick={toggleLanguage}
            title="Switch between English and Amharic route prefix"
          >
            {locale.toUpperCase()}
          </button>
          <div className="dashboard-desktop-only-utility">
            <UserProfileMenu role={role} user={user} logout={logout} />
          </div>
          <button
            type="button"
            className="dashboard-drawer-toggle"
            aria-controls="dashboard-mobile-drawer"
            aria-expanded={drawerOpen}
            aria-label="Open navigation menu"
            onClick={() => setDrawerOpen(!drawerOpen)}
          >
            {drawerOpen ? <IconX size={20} /> : <IconMenu size={20} />}
          </button>
        </div>
      </div>
    </div>
  )
}

function PrimaryNavLink({
  item,
  mobile = false,
  onNavigate,
}: {
  item: DashboardNavItem
  mobile?: boolean
  onNavigate?: () => void
}) {
  const location = useLocation()
  const locale = getLocaleFromPathname(location.pathname)
  if (!item.to) {
    return (
      <span
        className={mobile ? 'primary-mobile-link dashboard-nav-disabled' : 'primary-nav-link dashboard-nav-disabled'}
        aria-disabled="true"
      >
        {item.label}
      </span>
    )
  }
  const Icon = navIcons[item.label]
  return (
    <NavLink
      to={getLocaleAwarePath(item.to, locale)}
      end={item.exact}
      onClick={onNavigate}
      className={({ isActive }) =>
        mobile ? `primary-mobile-link${isActive ? ' active' : ''}` : `primary-nav-link${isActive ? ' active' : ''}`
      }
    >
      {Icon && <Icon size={17} stroke={1.8} aria-hidden="true" />}
      <span>{item.label}</span>
    </NavLink>
  )
}

export function DashboardPrimaryNavigation({
  navigation,
  mobileOpen,
  setMobileOpen,
}: {
  navigation: DashboardNavItem[]
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
}) {
  return (
    <div className="dashboard-primary-bar">
      <div className="dashboard-primary-inner">
        <nav className="dashboard-primary-nav" aria-label="Dashboard navigation">
          {navigation.map((item) =>
            item.items?.length ? (
              <NavigationDropdown key={item.label} item={item} />
            ) : (
              <PrimaryNavLink key={item.label} item={item} />
            ),
          )}
        </nav>
        <button
          type="button"
          className="dashboard-mobile-toggle"
          aria-controls="dashboard-mobile-navigation"
          aria-expanded={mobileOpen}
          aria-label="Toggle dashboard navigation"
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <IconX size={20} /> : <IconMenu size={20} />}
        </button>
      </div>
      {mobileOpen && (
        <nav id="dashboard-mobile-navigation" className="dashboard-mobile-navigation" aria-label="Mobile dashboard navigation">
          {navigation.map((item) =>
            item.items?.length ? (
              <NavigationDropdown key={item.label} item={item} mobile onNavigate={() => setMobileOpen(false)} />
            ) : (
              <PrimaryNavLink key={item.label} item={item} mobile onNavigate={() => setMobileOpen(false)} />
            ),
          )}
        </nav>
      )}
    </div>
  )
}

function DashboardMobileDrawer({
  open,
  onClose,
  role,
  user,
  navigation,
  logout,
  theme,
  onToggleTheme,
}: {
  open: boolean
  onClose: () => void
  role: Role
  user: DashboardUser | null
  navigation: DashboardNavItem[]
  logout: () => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}) {
  const location = useLocation()
  const navigate = useNavigate()
  const locale = getLocaleFromPathname(location.pathname)

  useEffect(() => {
    if (!open) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [open, onClose])

  if (!open) return null

  const displayName =
    user?.fullName?.trim() ||
    user?.username ||
    (role === 'teacher' ? 'Instructor' : role === 'student' ? 'Student' : 'Admin')
  const initial = displayName.slice(0, 1).toUpperCase()
  const settingsPath =
    role === 'student'
      ? getLocaleAwarePath('/dashboard/student/profile', locale)
      : role === 'teacher'
      ? getLocaleAwarePath('/dashboard/teacher/profile', locale)
      : getLocaleAwarePath('/dashboard/admin/system', locale)
  const shortcuts = getQuickAccessShortcuts(role)

  const toggleLanguage = () => {
    const nextLocale = locale === 'am' ? 'en' : 'am'
    navigate(getLocaleAwarePath(location.pathname, nextLocale))
    onClose()
  }

  return (
    <div className="dashboard-drawer-root" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div className="dashboard-drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside id="dashboard-mobile-drawer" className="dashboard-drawer">
        <div className="dashboard-drawer-user">
          <span className="avatar avatar-sm bg-blue-lt text-blue fw-bold flex-shrink-0">{initial}</span>
          <div className="min-w-0 flex-fill">
            <div className="dashboard-profile-name text-truncate">{displayName}</div>
            <div className="dashboard-profile-role text-capitalize">{user?.role ?? role}</div>
          </div>
        </div>

        <nav className="dashboard-drawer-nav" aria-label="Mobile drawer navigation">
          {navigation.map((item) =>
            item.items?.length ? (
              <NavigationDropdown key={item.label} item={item} mobile onNavigate={onClose} />
            ) : (
              <PrimaryNavLink key={item.label} item={item} mobile onNavigate={onClose} />
            ),
          )}
        </nav>

        <div className="dashboard-drawer-section">
          <div className="dashboard-drawer-section-label">Quick Access</div>
          <div className="dashboard-drawer-shortcuts">
            {shortcuts.map((s) => {
              const Icon = s.icon
              return (
                <NavLink
                  key={s.label}
                  to={getLocaleAwarePath(s.to, locale)}
                  className="dashboard-drawer-shortcut"
                  onClick={onClose}
                >
                  <Icon size={16} className="text-blue flex-shrink-0" />
                  <span>{s.label}</span>
                </NavLink>
              )
            })}
          </div>
        </div>

        <div className="dashboard-drawer-footer">
          <button
            type="button"
            className="dashboard-drawer-action"
            onClick={toggleLanguage}
            aria-label="Toggle language"
          >
            <span>Language</span>
            <span className="badge bg-blue-lt text-blue">{locale.toUpperCase()}</span>
          </button>
          <button
            type="button"
            className="dashboard-drawer-action dashboard-drawer-theme"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={onToggleTheme}
          >
            <span className="d-inline-flex align-items-center gap-2">
              {theme === 'dark' ? <IconSun size={17} aria-hidden="true" /> : <IconMoon size={17} aria-hidden="true" />}
              <span>Theme</span>
            </span>
            <span className="text-secondary dashboard-text-xs">{theme === 'dark' ? 'Dark' : 'Light'}</span>
          </button>
          <NavLink to={settingsPath} className="dashboard-drawer-action" onClick={onClose}>
            <span className="d-inline-flex align-items-center gap-2">
              <IconSettings size={17} aria-hidden="true" />
              <span>{role === 'student' || role === 'teacher' ? 'My Profile & Password' : 'System Settings'}</span>
            </span>
          </NavLink>
          <button
            type="button"
            className="dashboard-drawer-action text-danger"
            onClick={() => {
              onClose()
              logout()
            }}
          >
            <span className="d-inline-flex align-items-center gap-2">
              <IconLogout size={17} aria-hidden="true" />
              <span>Logout</span>
            </span>
          </button>
        </div>
      </aside>
    </div>
  )
}

export default function DashboardHeader({
  role,
  navigation,
  theme,
  onToggleTheme,
}: {
  role: Role
  navigation: DashboardNavItem[]
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const locale = getLocaleFromPathname(location.pathname)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [servicesOpen, setServicesOpen] = useState(false)
  const user = readUser()

  useEffect(() => {
    setServicesOpen(false)
    setMobileOpen(false)
    setDrawerOpen(false)
  }, [location.pathname])

  const logout = () => {
    localStorage.removeItem('collegeAuthToken')
    localStorage.removeItem('collegeUser')
    sessionStorage.removeItem('collegeSessionToken')
    sessionStorage.removeItem('collegeUser')
    navigate('/login', { replace: true })
  }

  const allFlatModules: DashboardNavItem[] = navigation.flatMap((item) =>
    item.items?.length ? item.items : [item],
  )

  return (
    <header className="dashboard-header">
      <DashboardUtilityBar
        role={role}
        user={user}
        logout={logout}
        servicesOpen={servicesOpen}
        setServicesOpen={setServicesOpen}
        drawerOpen={drawerOpen}
        setDrawerOpen={setDrawerOpen}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      <DashboardPrimaryNavigation navigation={navigation} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <DashboardMobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        role={role}
        user={user}
        navigation={navigation}
        logout={logout}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      {servicesOpen && (
        <div className="services-mega-panel">
          <div className="container-xl px-4">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div>
                <h3 className="h4 mb-0">
                  {role === 'student' ? 'All Student Modules' : role === 'teacher' ? 'All Teaching Modules' : 'All Administrative Modules'}
                </h3>
                <div className="text-secondary dashboard-text-xs">St. Anthony&apos;s College Daily Operations Workspace</div>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-ghost-secondary"
                onClick={() => setServicesOpen(false)}
                aria-label="Close all modules"
              >
                <IconX size={18} />
              </button>
            </div>
            <div className="row g-2">
              {allFlatModules.map((mod) => {
                const Icon = navIcons[mod.label] ?? IconApps
                if (!mod.to) return null
                return (
                  <div className="col-sm-6 col-md-4 col-lg-3" key={mod.label}>
                    <NavLink
                      to={getLocaleAwarePath(mod.to, locale)}
                      className="services-tile"
                      onClick={() => setServicesOpen(false)}
                    >
                      <span className="avatar avatar-sm bg-blue-lt text-blue flex-shrink-0">
                        <Icon size={17} />
                      </span>
                      <div>
                        <div className="fw-semibold small">{mod.label}</div>
                        {mod.description && (
                          <div className="text-secondary dashboard-text-xs">
                            {mod.description}
                          </div>
                        )}
                      </div>
                    </NavLink>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
