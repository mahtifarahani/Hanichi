import { PageLayout } from '@bonyad/ravand/layouts'
import { useAppTable } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@bonyad/ui/card'
import { formatDate, formatNumber } from '@bonyad/ui/lib/persian'
import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi, Link } from '@tanstack/react-router'

import { projectSourceColumns } from '@/modules/Sources/components/SourcesTable/columns'

import { projectQuery } from './api'
import { DeleteProjectButton } from './components/DeleteProjectButton/DeleteProjectButton'
import { projectStatusLabels } from './schemas'

const route = getRouteApi('/(app)/projects/$projectId')

const assessmentLabels: Record<string, string> = {
  mapping: 'در حال آماده‌سازی مفاهیم',
  self_check: 'در انتظار خودارزیابی',
  questioning: 'در حال تولید پرسش‌ها',
  answering: 'در انتظار پاسخ',
  grading: 'در حال تصحیح',
  completed: 'تکمیل‌شده',
  failed: 'خطادار',
}
const statusLabels: Record<string, string> = projectStatusLabels

const planLabels: Record<string, string> = {
  generating: 'در حال تولید',
  ready: 'آماده',
  failed: 'خطادار',
}

export function ProjectDetailPage() {
  const { projectId } = route.useParams()
  const navigate = route.useNavigate()
  const { data: project } = useSuspenseQuery(projectQuery(projectId))
  const table = useAppTable({
    columns: projectSourceColumns,
    data: project.sources ?? [],
  })
  const metadata = [
    [
      'دقیقهٔ مطالعه در روز',
      project.dailyMinutes == null
        ? 'پیش‌فرض'
        : formatNumber(project.dailyMinutes),
    ],
    [
      'روز مطالعه در هفته',
      project.studyDaysPerWeek == null
        ? 'پیش‌فرض'
        : formatNumber(project.studyDaysPerWeek),
    ],
    [
      'وضعیت ارزیابی',
      project.assessmentStatus
        ? (assessmentLabels[project.assessmentStatus] ??
          project.assessmentStatus)
        : '—',
    ],
    [
      'وضعیت برنامه',
      project.planStatus
        ? (planLabels[project.planStatus] ?? project.planStatus)
        : '—',
    ],
    ['سندها', formatNumber(project.documentCount)],
    ['وظیفه‌ها', formatNumber(project.taskCount)],
    ['درس‌های آماده', formatNumber(project.readyLessonCount)],
    ['درس‌های خطادار', formatNumber(project.failedLessonCount)],
  ]

  return (
    <PageLayout
      title={project.title}
      description={
        <Link
          to="/users/$userId"
          params={{ userId: project.userId }}
          className="hover:underline"
        >
          {project.userName} · <bdi>{project.userEmail}</bdi>
        </Link>
      }
      actions={
        <DeleteProjectButton
          project={project}
          onDeleted={() => void navigate({ to: '/projects', replace: true })}
        />
      }
    >
      <div className="grid min-w-0 gap-6">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>نمای کلی پروژه</CardTitle>
              <Badge
                variant={project.status === 'active' ? 'default' : 'secondary'}
              >
                {statusLabels[project.status] ?? project.status}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3">
            {project.goal && (
              <p className="whitespace-pre-wrap wrap-break-word text-sm">
                {project.goal}
              </p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>تاریخ ساخت {formatDate(project.createdAt)}</span>
              {project.targetDate && (
                <span>تاریخ هدف {formatDate(project.targetDate)}</span>
              )}
            </div>
          </CardContent>
        </Card>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metadata.map(([label, value]) => (
            <Card key={label} size="sm">
              <CardContent>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-2 font-semibold tabular-nums">{value}</dd>
              </CardContent>
            </Card>
          ))}
        </dl>
        <section
          aria-labelledby="project-sources-title"
          className="grid min-w-0 gap-3"
        >
          <h2 id="project-sources-title" className="font-semibold">
            منابع پروژه
          </h2>
          <table.AppTable>
            <table.DataTable emptyTitle="این پروژه منبعی ندارد" />
          </table.AppTable>
        </section>
      </div>
    </PageLayout>
  )
}
