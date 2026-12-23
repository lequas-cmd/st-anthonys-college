import { useMemo, useState } from 'react'
import { IconBook, IconFileText, IconFolder } from '@tabler/icons-react'
import {
  DataTable,
  PageHeader,
  PlaceholderBadge,
  PlaceholderBanner,
  StatCard,
  type DataColumn,
} from '../../admin/components/AdminUI'
import { formatDate } from '../../admin/services/adminApi'
import { PLACEHOLDER_TEACHING_RESOURCES, type PlaceholderTeachingResource } from '../data/teacherPlaceholders'

export default function TeacherResourcesPage() {
  const [categoryFilter, setCategoryFilter] = useState('')

  const filtered = useMemo(() => {
    if (!categoryFilter) return PLACEHOLDER_TEACHING_RESOURCES
    return PLACEHOLDER_TEACHING_RESOURCES.filter((r) => r.category === categoryFilter)
  }, [categoryFilter])

  const columns: DataColumn<PlaceholderTeachingResource>[] = [
    {
      key: 'title',
      label: 'Teaching Material',
      sortValue: (r) => r.title,
      exportValue: (r) => r.title,
      render: (r) => (
        <div className="d-flex align-items-center gap-2">
          <IconFileText size={16} className="text-blue" />
          <span className="fw-semibold">{r.title}</span>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortValue: (r) => r.category,
      exportValue: (r) => r.category,
      render: (r) => <span className="badge bg-azure-lt text-azure">{r.category}</span>,
    },
    {
      key: 'course',
      label: 'Course',
      sortValue: (r) => r.courseCode,
      exportValue: (r) => r.courseCode,
      render: (r) => <span className="badge bg-blue-lt text-blue">{r.courseCode}</span>,
    },
    { key: 'format', label: 'Format', render: (r) => r.fileFormat },
    { key: 'updated', label: 'Updated', render: (r) => formatDate(r.updatedAt) },
  ]

  return (
    <div className="page-body">
      <div className="container-xl">
        <PageHeader
          title="Teaching Resources"
          subtitle="Course materials, training manuals, worksheets, practical guides, and examination guidelines"
          actions={<PlaceholderBadge label="Placeholder Repository" />}
        />

        <PlaceholderBanner
          title="Teacher Resource Repository Not Yet Connected"
          message="There is currently no teacher-scoped resource upload/list endpoint on the backend. The items below are clearly labeled placeholder examples, and upload actions are disabled so no record pretends to be saved."
        />

        <div className="row row-cards mb-3">
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Sample Materials" value={PLACEHOLDER_TEACHING_RESOURCES.length} icon={IconFolder} color="blue" isPlaceholder />
          </div>
          <div className="col-sm-6 col-lg-4">
            <StatCard label="Categories" value={5} icon={IconBook} color="azure" isPlaceholder />
          </div>
        </div>

        <DataTable
          rows={filtered}
          columns={columns}
          rowKey={(r) => r.id}
          filterSlot={
            <div className="row g-2">
              <div className="col-md-4">
                <select className="form-select form-select-sm" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="">All Categories</option>
                  <option value="Course Material">Course Material</option>
                  <option value="Training Manual">Training Manual</option>
                  <option value="Worksheet">Worksheet</option>
                  <option value="Practical Guide">Practical Guide</option>
                  <option value="Examination Guideline">Examination Guideline</option>
                </select>
              </div>
            </div>
          }
        />
      </div>
    </div>
  )
}
