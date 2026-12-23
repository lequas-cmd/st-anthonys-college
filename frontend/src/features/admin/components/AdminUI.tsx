import React, { useMemo, useState } from 'react'
import {
  IconAlertCircle,
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconDownload,
  IconInfoCircle,
  IconSearch,
  IconX,
} from '@tabler/icons-react'
import { downloadCsv } from '../services/adminApi'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="page-header dashboard-page-header d-print-none">
      <div className="row g-2 align-items-center dashboard-page-header-row">
        <div className="col dashboard-page-header-copy">
          <h1 className="page-title">{title}</h1>
          {subtitle && <div className="text-secondary dashboard-context">{subtitle}</div>}
        </div>
        {actions && (
          <div className="col-auto ms-auto d-flex gap-2 flex-wrap dashboard-page-header-actions">
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}

export function PlaceholderBadge({ label = 'Placeholder Data' }: { label?: string }) {
  return (
    <span
      className="badge bg-yellow-lt text-yellow-fg border border-yellow-subtle"
      title="Sample data shown because no backend endpoint exists yet for this metric"
    >
      {label}
    </span>
  )
}

export function PlaceholderBanner({
  title = 'Placeholder / Preview Section',
  message,
}: {
  title?: string
  message: string
}) {
  return (
    <div className="alert alert-warning d-flex align-items-start gap-2 mb-3" role="note">
      <IconInfoCircle size={18} className="mt-1 flex-shrink-0" />
      <div>
        <div className="fw-semibold">{title}</div>
        <div className="small">{message}</div>
      </div>
    </div>
  )
}

export function StatCard({
  label,
  value,
  icon: Icon,
  color = 'blue',
  hint,
  isPlaceholder = false,
}: {
  label: string
  value: string | number | null | undefined
  icon?: React.ComponentType<{ size?: string | number }>
  color?: 'blue' | 'green' | 'azure' | 'purple' | 'orange' | 'red' | 'teal'
  hint?: string
  isPlaceholder?: boolean
}) {
  return (
    <div className="card card-sm h-100">
      <div className="card-body dashboard-kpi-body">
        {Icon && (
          <div className={`dashboard-kpi-icon bg-${color}-lt text-${color}`}>
            <Icon size={22} />
          </div>
        )}
        <div className="flex-fill min-w-0">
          <div className="d-flex align-items-center justify-content-between gap-2">
            <div className="h2 mb-0 text-truncate">{value ?? '—'}</div>
            {isPlaceholder && <PlaceholderBadge label="Sample" />}
          </div>
          <div className="text-secondary dashboard-kpi-label text-truncate">{label}</div>
          {hint && <div className="text-muted small text-truncate">{hint}</div>}
        </div>
      </div>
    </div>
  )
}

export function StatusBadge({ status }: { status?: string | null }) {
  const s = (status ?? 'unknown').toLowerCase()
  const colorMap: Record<string, string> = {
    active: 'bg-green-lt text-green',
    published: 'bg-green-lt text-green',
    approved: 'bg-green-lt text-green',
    present: 'bg-green-lt text-green',
    open: 'bg-green-lt text-green',
    available: 'bg-green-lt text-green',
    completed: 'bg-blue-lt text-blue',
    graduated: 'bg-purple-lt text-purple',
    enrolled: 'bg-blue-lt text-blue',
    scheduled: 'bg-azure-lt text-azure',
    submitted: 'bg-azure-lt text-azure',
    pending: 'bg-yellow-lt text-yellow',
    planned: 'bg-yellow-lt text-yellow',
    draft: 'bg-secondary-lt text-secondary',
    late: 'bg-yellow-lt text-yellow',
    on_leave: 'bg-yellow-lt text-yellow',
    inactive: 'bg-secondary-lt text-secondary',
    archived: 'bg-secondary-lt text-secondary',
    suspended: 'bg-orange-lt text-orange',
    withdrawn: 'bg-red-lt text-red',
    rejected: 'bg-red-lt text-red',
    absent: 'bg-red-lt text-red',
    cancelled: 'bg-red-lt text-red',
    dropped: 'bg-red-lt text-red',
  }
  const cls = colorMap[s] ?? 'bg-secondary-lt text-secondary'
  return <span className={`badge ${cls} text-uppercase`}>{s.replace(/_/g, ' ')}</span>
}

export function LoadingState({ message = 'Loading institutional data...' }: { message?: string }) {
  return (
    <div className="card">
      <div className="card-body py-5 text-center text-secondary">
        <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
        <span>{message}</span>
      </div>
    </div>
  )
}

export function EmptyState({
  title = 'No records found',
  description = 'Try adjusting your filters or creating a new record.',
  action,
}: {
  title?: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="empty py-4">
      <p className="empty-title">{title}</p>
      <p className="empty-subtitle text-secondary">{description}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

export function ErrorAlert({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  if (!message) return null
  return (
    <div className="alert alert-danger d-flex align-items-center justify-content-between" role="alert">
      <div className="d-flex align-items-center gap-2">
        <IconAlertCircle size={18} />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" className="btn-close" aria-label="Close" onClick={onDismiss} />
      )}
    </div>
  )
}

export function SuccessAlert({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  if (!message) return null
  return (
    <div className="alert alert-success d-flex align-items-center justify-content-between" role="alert">
      <div className="d-flex align-items-center gap-2">
        <IconCheck size={18} />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" className="btn-close" aria-label="Close" onClick={onDismiss} />
      )}
    </div>
  )
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  size = 'lg',
}: {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  if (!open) return null
  const maxW = size === 'sm' ? '440px' : size === 'md' ? '600px' : size === 'xl' ? '980px' : '760px'
  return (
    <div className="admin-modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="admin-modal-dialog" style={{ '--admin-modal-max-w': maxW } as React.CSSProperties}>
        <div className="modal-content rounded-3 border">
          <div className="modal-header admin-modal-header px-4 py-3 border-bottom d-flex align-items-center justify-content-between">
            <h5 className="modal-title mb-0 fw-semibold">{title}</h5>
            <button
              type="button"
              className="btn btn-sm btn-ghost-secondary admin-modal-close"
              onClick={onClose}
              aria-label="Close modal"
            >
              <IconX size={18} />
            </button>
          </div>
          <div className="modal-body admin-modal-body p-4">{children}</div>
          {footer && (
            <div className="modal-footer admin-modal-footer px-4 py-3 border-top d-flex justify-content-end gap-2">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="mb-0 text-secondary">{message}</p>
    </Modal>
  )
}

export interface DataColumn<T> {
  key: string
  label: string
  sortValue?: (row: T) => string | number
  render: (row: T) => React.ReactNode
  exportValue?: (row: T) => string | number | null | undefined
  className?: string
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchPlaceholder = 'Search records...',
  searchValue,
  onSearchChange,
  filterSlot,
  pageSize = 10,
  emptyTitle = 'No matching records',
  emptyDescription = 'Adjust filters or add a new record to get started.',
  exportFileName,
}: {
  rows: T[]
  columns: DataColumn<T>[]
  rowKey: (row: T) => string | number
  searchPlaceholder?: string
  searchValue?: string
  onSearchChange?: (value: string) => void
  filterSlot?: React.ReactNode
  pageSize?: number
  emptyTitle?: string
  emptyDescription?: string
  exportFileName?: string
}) {
  const [internalSearch, setInternalSearch] = useState('')
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)

  const effectiveSearch = searchValue !== undefined ? searchValue : internalSearch

  const sortedRows = useMemo(() => {
    let list = [...rows]
    if (searchValue === undefined && effectiveSearch.trim()) {
      const q = effectiveSearch.trim().toLowerCase()
      list = list.filter((row) =>
        columns.some((col) => {
          const val = col.exportValue ? col.exportValue(row) : ''
          return String(val ?? '').toLowerCase().includes(q)
        }),
      )
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey)
      if (col?.sortValue) {
        list.sort((a, b) => {
          const va = col.sortValue!(a)
          const vb = col.sortValue!(b)
          const cmp =
            typeof va === 'number' && typeof vb === 'number'
              ? va - vb
              : String(va).localeCompare(String(vb))
          return sortDir === 'asc' ? cmp : -cmp
        })
      }
    }
    return list
  }, [rows, columns, effectiveSearch, searchValue, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pagedRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
    setPage(1)
  }

  const handleExport = () => {
    if (!exportFileName) return
    const exportCols = columns.filter((c) => c.exportValue)
    downloadCsv(
      exportFileName,
      exportCols.map((c) => c.label),
      sortedRows.map((row) => exportCols.map((c) => c.exportValue!(row))),
    )
  }

  return (
    <div className="card">
      {(onSearchChange || searchValue === undefined || filterSlot || exportFileName) && (
        <div className="card-body border-bottom py-3">
          <div className="row g-2 align-items-center dashboard-table-toolbar">
            <div className="col-md-4 col-lg-3 dashboard-toolbar-search">
              <div className="input-icon">
                <span className="input-icon-addon">
                  <IconSearch size={16} />
                </span>
                <input
                  type="search"
                  className="form-control"
                  placeholder={searchPlaceholder}
                  value={effectiveSearch}
                  onChange={(e) => {
                    setPage(1)
                    if (onSearchChange) onSearchChange(e.target.value)
                    else setInternalSearch(e.target.value)
                  }}
                />
              </div>
            </div>
            {filterSlot && <div className="col-md dashboard-toolbar-filters">{filterSlot}</div>}
            {exportFileName && (
              <div className="col-auto ms-auto dashboard-toolbar-export">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={handleExport}
                  disabled={!sortedRows.length}
                >
                  <IconDownload size={15} className="me-1" /> Export CSV
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="table-responsive">
        <table className="table table-vcenter table-hover card-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={col.className}>
                  {col.sortValue ? (
                    <button
                      type="button"
                      className="btn btn-link p-0 text-reset text-decoration-none fw-semibold d-inline-flex align-items-center gap-1"
                      style={{ fontSize: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit' }}
                      onClick={() => toggleSort(col.key)}
                    >
                      <span>{col.label}</span>
                      {sortKey === col.key &&
                        (sortDir === 'asc' ? <IconArrowUp size={13} /> : <IconArrowDown size={13} />)}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pagedRows.length ? (
              pagedRows.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((col) => (
                    <td key={col.key} className={col.className}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={emptyTitle} description={emptyDescription} />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {sortedRows.length > pageSize && (
        <div className="card-footer d-flex align-items-center justify-content-between dashboard-pagination-footer">
          <div className="text-secondary small">
            Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sortedRows.length)} of{' '}
            {sortedRows.length}
          </div>
          <ul className="pagination m-0">
            <li className={`page-item${currentPage === 1 ? ' disabled' : ''}`}>
              <button type="button" className="page-link" onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Prev
              </button>
            </li>
            <li className="page-item active">
              <span className="page-link">
                {currentPage} / {totalPages}
              </span>
            </li>
            <li className={`page-item${currentPage === totalPages ? ' disabled' : ''}`}>
              <button
                type="button"
                className="page-link"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}

export function SimpleBarChart({
  data,
  unit = '',
  color = '#206bc4',
}: {
  data: Array<{ label: string; value: number }>
  unit?: string
  color?: string
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  if (!data.length) return <div className="text-secondary small py-3">No chart data available.</div>
  return (
    <div className="d-flex flex-column gap-2">
      {data.map((d) => (
        <div key={d.label}>
          <div className="d-flex justify-content-between small mb-1">
            <span className="text-truncate fw-medium">{d.label}</span>
            <span className="text-secondary ms-2">
              {d.value}
              {unit}
            </span>
          </div>
          <div className="progress progress-sm">
            <div
              className="progress-bar"
              style={{ width: `${Math.round((d.value / max) * 100)}%`, backgroundColor: color }}
              role="progressbar"
              aria-valuenow={d.value}
              aria-valuemin={0}
              aria-valuemax={max}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SimpleLineChart({
  data,
  height = 170,
  color = '#206bc4',
  unit = '',
}: {
  data: Array<{ label: string; value: number }>
  height?: number
  color?: string
  unit?: string
}) {
  if (!data.length) return <div className="text-secondary small py-3">No trend data available.</div>
  const width = 480
  const pad = 34
  const min = Math.min(...data.map((d) => d.value))
  const max = Math.max(...data.map((d) => d.value))
  const range = Math.max(1, max - min)

  const points = data.map((d, idx) => {
    const x = data.length === 1 ? width / 2 : pad + (idx / (data.length - 1)) * (width - pad * 2)
    const y = height - pad - ((d.value - min) / range) * (height - pad * 2)
    return { x, y, ...d }
  })

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <div className="w-100 dashboard-line-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-100 d-block"
        style={{ height: 'auto', maxHeight: height }}
        role="img"
        aria-label="Trend chart"
      >
        <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#e6e7e9" strokeWidth="1" />
        <polyline fill="none" stroke={color} strokeWidth="2.5" points={polyline} />
        {points.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="4" fill="#fff" stroke={color} strokeWidth="2" />
            <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize="13" fill="#475467">
              {p.value}
              {unit}
            </text>
            <text x={p.x} y={height - 8} textAnchor="middle" fontSize="13" fill="#667085">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
