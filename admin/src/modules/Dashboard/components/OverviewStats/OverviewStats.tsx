import { useCan } from '@bonyad/ravand/router'
import { Badge } from '@bonyad/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from '@bonyad/ui/card'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { Progress } from '@bonyad/ui/progress'
import {
  IconActivity,
  IconChevronLeft,
  IconFolder,
  IconListDetails,
  IconServer,
  IconUsers,
  IconUsersGroup,
} from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import type { AdminOverview } from '@/modules/API/types'
import { CompactCardAction } from '@/modules/Panel/components/CompactCardAction/CompactCardAction'

function formatStorageParts(bytes: number) {
  const megabytes = bytes / 1024 ** 2
  const useGigabytes = megabytes >= 1024
  const value = formatNumber(useGigabytes ? megabytes / 1024 : megabytes, {
    maximumFractionDigits: useGigabytes ? 2 : 1,
  })
  return { value, unit: useGigabytes ? 'گیگابایت' : 'مگابایت' }
}

function formatStorage(bytes: number) {
  const { value, unit } = formatStorageParts(bytes)
  return `${value} ${unit}`
}

function percentOf(part: number, total: number) {
  if (total <= 0) return 0
  return Math.min(100, Math.round((part / total) * 100))
}

interface StatMetric {
  label: string
  value: number | string
  alert?: boolean
}

function StatGrid({
  items,
  columns = 2,
}: {
  items: StatMetric[]
  columns?: 2 | 3
}) {
  return (
    <dl
      className={
        columns === 3 ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-2'
      }
    >
      {items.map(({ label, value, alert }) => (
        <div
          key={label}
          className={
            alert
              ? 'rounded-lg border border-destructive/25 bg-destructive/5 px-2.5 py-2'
              : 'rounded-lg bg-muted/50 px-2.5 py-2'
          }
        >
          <dt className="truncate text-xs text-muted-foreground">{label}</dt>
          <dd
            className={
              alert
                ? 'mt-0.5 text-sm font-semibold tabular-nums text-destructive'
                : 'mt-0.5 text-sm font-semibold tabular-nums'
            }
          >
            {typeof value === 'number' ? formatNumber(value) : value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

interface KpiCardProps {
  title: string
  value: ReactNode
  unit?: string
  icon: typeof IconUsers
  tone?: 'primary' | 'destructive'
  badge?: {
    label: string
    variant: 'default' | 'secondary' | 'destructive' | 'outline'
  }
  children: ReactNode
  footerLink?: {
    to: '/users' | '/projects' | '/groups' | '/jobs' | '/system'
    label: string
  }
}

function KpiCard({
  title,
  value,
  unit,
  icon: Icon,
  tone = 'primary',
  badge,
  children,
  footerLink,
}: KpiCardProps) {
  return (
    <Card className="flex h-full flex-col transition-colors hover:border-primary/30">
      <CardHeader className="pb-2">
        <CardDescription className="text-xs font-medium">
          {title}
        </CardDescription>
        <div className="mt-1 flex flex-wrap items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </span>
          {unit && (
            <span className="text-xs font-medium text-muted-foreground">
              {unit}
            </span>
          )}
          {badge && <Badge variant={badge.variant}>{badge.label}</Badge>}
        </div>
        <CompactCardAction>
          <span
            className={
              tone === 'destructive'
                ? 'flex size-10 items-center justify-center rounded-xl bg-destructive/10 text-destructive'
                : 'flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary'
            }
          >
            <Icon aria-hidden="true" className="size-5" />
          </span>
        </CompactCardAction>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-end gap-3 pt-1">
        {children}
      </CardContent>

      {footerLink && (
        <CardFooter className="border-t pt-3">
          <Link
            to={footerLink.to}
            className="inline-flex w-full items-center justify-between text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <span>{footerLink.label}</span>
            <IconChevronLeft aria-hidden="true" className="size-4" />
          </Link>
        </CardFooter>
      )}
    </Card>
  )
}

export function OverviewStats({
  overview,
  cancelledJobs,
}: {
  overview: AdminOverview
  cancelledJobs?: number
}) {
  const can = useCan()
  const { users, projects, groups, jobs, storage } = overview

  const totalStorageBytes = storage.mediaBytes + storage.uploadsBytes
  const totalStorage = formatStorageParts(totalStorageBytes)
  const mediaShare = percentOf(storage.mediaBytes, totalStorageBytes)

  const activeProjectsPct = percentOf(projects.active, projects.total)
  const publicGroupsPct = percentOf(groups.public, groups.total)
  const dauToMauPct = percentOf(users.dau, users.mau)

  const projectIssues = projects.failedSources + projects.failedLessons
  const jobIssues = jobs.retryable + jobs.discarded

  return (
    <section
      aria-label="شاخص‌های کلیدی"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
    >
      <KpiCard
        title="کل کاربران"
        value={formatNumber(users.total)}
        icon={IconUsers}
        badge={
          users.new7d > 0
            ? {
                label: `+${formatNumber(users.new7d)} در ۷ روز`,
                variant: 'secondary',
              }
            : undefined
        }
        footerLink={
          can('users.read')
            ? { to: '/users', label: 'مدیریت کاربران' }
            : undefined
        }
      >
        <StatGrid
          columns={3}
          items={[
            { label: 'جدید (۳۰ روز)', value: users.new30d },
            { label: 'تیم مدیریت', value: users.staff },
            {
              label: 'معلق',
              value: users.suspended,
              alert: users.suspended > 0,
            },
          ]}
        />
      </KpiCard>

      <KpiCard
        title="کاربران فعال روزانه"
        value={formatNumber(users.dau)}
        unit="در ۲۴ ساعت گذشته"
        icon={IconActivity}
        footerLink={
          can('users.read')
            ? { to: '/users', label: 'مشاهده فعالیت کاربران' }
            : undefined
        }
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              نسبت فعال روزانه به ماهانه
            </span>
            <span className="font-medium tabular-nums">
              {formatNumber(dauToMauPct)}٪
            </span>
          </div>
          <Progress value={dauToMauPct} />
        </div>
        <StatGrid
          items={[
            { label: 'هفتگی (۷ روز)', value: users.wau },
            { label: 'ماهانه (۳۰ روز)', value: users.mau },
          ]}
        />
      </KpiCard>

      <KpiCard
        title="پروژه‌ها"
        value={formatNumber(projects.total)}
        icon={IconFolder}
        tone={projectIssues > 0 ? 'destructive' : 'primary'}
        badge={
          projectIssues > 0
            ? {
                label: `${formatNumber(projectIssues)} مورد خطادار`,
                variant: 'destructive',
              }
            : { label: 'بدون خطا', variant: 'outline' }
        }
        footerLink={
          can('projects.manage')
            ? { to: '/projects', label: 'مدیریت پروژه‌ها' }
            : undefined
        }
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">پروژه‌های فعال</span>
            <span className="font-medium tabular-nums">
              {formatNumber(projects.active)} ({formatNumber(activeProjectsPct)}
              ٪)
            </span>
          </div>
          <Progress value={activeProjectsPct} />
        </div>
        <StatGrid
          items={[
            {
              label: 'منابع خطادار',
              value: projects.failedSources,
              alert: projects.failedSources > 0,
            },
            {
              label: 'درس‌های خطادار',
              value: projects.failedLessons,
              alert: projects.failedLessons > 0,
            },
          ]}
        />
      </KpiCard>

      <KpiCard
        title="گروه‌ها"
        value={formatNumber(groups.total)}
        icon={IconUsersGroup}
        badge={
          groups.pendingJoinRequests > 0
            ? {
                label: `${formatNumber(groups.pendingJoinRequests)} درخواست در انتظار`,
                variant: 'default',
              }
            : undefined
        }
        footerLink={
          can('groups.moderate')
            ? { to: '/groups', label: 'مدیریت گروه‌ها' }
            : undefined
        }
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">سهم گروه‌های عمومی</span>
            <span className="font-medium tabular-nums">
              {formatNumber(publicGroupsPct)}٪
            </span>
          </div>
          <Progress value={publicGroupsPct} />
        </div>
        <StatGrid
          items={[
            { label: 'گروه‌های عمومی', value: groups.public },
            {
              label: 'درخواست عضویت',
              value: groups.pendingJoinRequests,
            },
          ]}
        />
      </KpiCard>

      <KpiCard
        title="صف کارها"
        value={formatNumber(jobs.running)}
        unit="در حال اجرا"
        icon={IconListDetails}
        tone={jobIssues > 0 ? 'destructive' : 'primary'}
        badge={
          jobIssues > 0
            ? {
                label: `${formatNumber(jobIssues)} خطادار`,
                variant: 'destructive',
              }
            : { label: 'پایدار', variant: 'outline' }
        }
        footerLink={
          can('jobs.read')
            ? { to: '/jobs', label: 'مدیریت صف کارها' }
            : undefined
        }
      >
        <StatGrid
          items={[
            { label: 'آمادهٔ اجرا', value: jobs.available },
            {
              label: 'قابل تلاش دوباره',
              value: jobs.retryable,
              alert: jobs.retryable > 0,
            },
            {
              label: 'کنار گذاشته‌شده',
              value: jobs.discarded,
              alert: jobs.discarded > 0,
            },
            cancelledJobs === undefined
              ? { label: 'کارهای باز ایجنت', value: jobs.openAgentJobs }
              : {
                  label: 'لغوشده / ایجنت',
                  value: `${formatNumber(cancelledJobs)} / ${formatNumber(jobs.openAgentJobs)}`,
                },
          ]}
        />
      </KpiCard>

      <KpiCard
        title="فضای ذخیره‌سازی"
        value={totalStorage.value}
        unit={totalStorage.unit}
        icon={IconServer}
        footerLink={
          can('system.read')
            ? { to: '/system', label: 'جزئیات سلامت سیستم' }
            : undefined
        }
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">سهم رسانه‌ها از کل</span>
            <span className="font-medium tabular-nums">
              {formatNumber(mediaShare)}٪
            </span>
          </div>
          <Progress value={mediaShare} />
        </div>
        <StatGrid
          items={[
            { label: 'رسانه‌ها', value: formatStorage(storage.mediaBytes) },
            { label: 'بارگذاری‌ها', value: formatStorage(storage.uploadsBytes) },
          ]}
        />
      </KpiCard>
    </section>
  )
}
