import { showConfirm } from '@bonyad/ravand/dialog'
import { useCan } from '@bonyad/ravand/router'
import { Alert, AlertDescription, AlertTitle } from '@bonyad/ui/alert'
import { Badge } from '@bonyad/ui/badge'
import { Button } from '@bonyad/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { formatNumber, formatRelative } from '@bonyad/ui/lib/persian'
import { Skeleton } from '@bonyad/ui/skeleton'
import {
  IconAlertTriangle,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
} from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'

import type { AdminQueueItem, AdminQueueStats } from '@/modules/API/types'
import { CompactCardAction } from '@/modules/Panel/components/CompactCardAction/CompactCardAction'

import { jobsStatsQuery, pauseQueue, queuesQuery, resumeQueue } from '../../api'
import { QUEUE_COUNT_LABELS } from '../../constants'

interface QueueView {
  name: string
  queue?: AdminQueueItem
  stats?: AdminQueueStats
}

const COUNT_KEYS = Object.keys(
  QUEUE_COUNT_LABELS,
) as (keyof typeof QUEUE_COUNT_LABELS)[]

function QueueCard({
  view,
  canManage,
}: {
  view: QueueView
  canManage: boolean
}) {
  const pause = useMutation(pauseQueue())
  const resume = useMutation(resumeQueue())
  const paused = Boolean(view.queue?.pausedAt)
  const busy = pause.isPending || resume.isPending

  async function handleToggle() {
    const confirmed = await showConfirm(
      paused
        ? {
            title: `ادامه صف ${view.name}`,
            description: 'کارگرها دوباره کارهای این صف را برمی‌دارند.',
            confirmLabel: 'ادامه صف',
          }
        : {
            title: `توقف صف ${view.name}`,
            description:
              'تا زمان ادامه دادن، هیچ کار جدیدی از این صف برداشته نمی‌شود. کارهای در حال اجرا تمام می‌شوند.',
            confirmLabel: 'توقف صف',
            confirmVariant: 'destructive',
          },
    )
    if (!confirmed) return
    if (paused) resume.mutate(view.name)
    else pause.mutate(view.name)
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle dir="ltr" className="text-start">
          {view.name}
        </CardTitle>
        <CardDescription>
          {view.queue
            ? `آخرین ضربان: ${formatRelative(view.queue.updatedAt)}`
            : 'هنوز ضربانی از کارگر ثبت نشده است'}
        </CardDescription>
        <CompactCardAction>
          <Badge variant={paused ? 'destructive' : 'default'}>
            {paused ? 'متوقف' : 'فعال'}
          </Badge>
        </CompactCardAction>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {COUNT_KEYS.map((key) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">
                {QUEUE_COUNT_LABELS[key]}
              </dt>
              <dd className="font-medium tabular-nums text-foreground">
                {formatNumber(view.stats?.[key] ?? 0)}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
      {canManage && view.queue ? (
        <CardFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void handleToggle()}
          >
            {paused ? (
              <IconPlayerPlay data-icon="inline-start" />
            ) : (
              <IconPlayerPause data-icon="inline-start" />
            )}
            {paused ? 'ادامه' : 'توقف'}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}

/** River queues: paused / active, job counts, heartbeat, and pause / resume for jobs.manage. */
export function QueueCards() {
  const can = useCan()
  const queues = useQuery(queuesQuery())
  const stats = useQuery(jobsStatsQuery())

  if (queues.isPending || stats.isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-52 w-full rounded-xl" />
        <Skeleton className="h-52 w-full rounded-xl" />
        <Skeleton className="h-52 w-full rounded-xl" />
      </div>
    )
  }

  if (queues.isError || stats.isError) {
    return (
      <Alert variant="destructive">
        <IconAlertTriangle />
        <AlertTitle>دریافت وضعیت صف‌ها ناموفق بود</AlertTitle>
        <AlertDescription>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void queues.refetch()
              void stats.refetch()
            }}
          >
            <IconRefresh data-icon="inline-start" />
            تلاش دوباره
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const names = new Set<string>([
    ...queues.data.items.map((queue) => queue.name),
    ...stats.data.queues.map((item) => item.queue),
  ])
  const views: QueueView[] = [...names].sort().map((name) => ({
    name,
    queue: queues.data.items.find((queue) => queue.name === name),
    stats: stats.data.queues.find((item) => item.queue === name),
  }))

  if (views.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        هنوز صفی ثبت نشده است.
      </p>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {views.map((view) => (
        <QueueCard key={view.name} view={view} canManage={can('jobs.manage')} />
      ))}
    </div>
  )
}
