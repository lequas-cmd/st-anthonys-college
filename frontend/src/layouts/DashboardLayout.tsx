import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { dashboardNavigation } from '../config/dashboardNavigation'
import { getLocaleFromPathname } from '../i18n/locale'
import type { DashboardUser, Role } from '../types/dashboard'
import DashboardHeader from './DashboardHeader'
import '@tabler/core/dist/css/tabler.min.css'
import '../styles/dashboard.css'

export type DashboardTheme = 'light' | 'dark'

function readUser(): DashboardUser | null {
  const raw = localStorage.getItem('collegeUser') ?? sessionStorage.getItem('collegeUser')
  if (!raw) return null
  try { return JSON.parse(raw) as DashboardUser } catch { return null }
}

function readInitialTheme(): DashboardTheme {
  const saved = localStorage.getItem('dashboardTheme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function DashboardLayout() {
  const user = readUser()
  const role: Role = user?.role ?? 'admin'
  const [theme, setTheme] = useState<DashboardTheme>(readInitialTheme)
  const { pathname } = useLocation()
  const locale = getLocaleFromPathname(pathname)

  useEffect(() => {
    localStorage.setItem('dashboardTheme', theme)
  }, [theme])

  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')

  return (
    <div className="dashboard-app" data-role={role} data-theme={theme} data-locale={locale}>
      <DashboardHeader
        role={role}
        navigation={dashboardNavigation[role]}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
      <main className="dashboard-main"><Outlet /></main>
    </div>
  )
}
