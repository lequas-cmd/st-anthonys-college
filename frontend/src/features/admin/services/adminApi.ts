import { apiRequest } from '../../../services/api'
import type { AdminOverviewResponse, LookupsResponse } from '../types/admin'

export const adminApi = {
  getOverview: () => apiRequest<AdminOverviewResponse>('/dashboard/admin/overview'),
  getLookups: () => apiRequest<LookupsResponse>('/dashboard/admin/lookups'),
  getHealth: () => apiRequest<{ status: string; database?: string; timestamp?: string }>('/health'),
  get: <T>(path: string) => apiRequest<T>(`/dashboard/admin${path}`),
  post: <T>(path: string, body: unknown) =>
    apiRequest<T>(`/dashboard/admin${path}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  put: <T>(path: string, body: unknown) =>
    apiRequest<T>(`/dashboard/admin${path}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  patch: <T>(path: string, body: unknown) =>
    apiRequest<T>(`/dashboard/admin${path}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  delete: <T>(path: string, body?: unknown) =>
    apiRequest<T>(`/dashboard/admin${path}`, {
      method: 'DELETE',
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }),
}

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function toInputDate(value?: string | null): string {
  if (!value) return ''
  const str = String(value)
  return str.length >= 10 ? str.slice(0, 10) : str
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const escape = (val: string | number | null | undefined) => {
    const str = val == null ? '' : String(val)
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
