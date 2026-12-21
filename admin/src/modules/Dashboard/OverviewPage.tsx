import { PageLayout } from '@bonyad/ravand/layouts'
import { useCan } from '@bonyad/ravand/router'
import { Button } from '@bonyad/ui/button'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { Skeleton } from '@bonyad/ui/skeleton'
import { IconFileAlert, IconListDetails } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import { jobsStatsQuery } from '@/modules/Jobs/api'

import { overviewQuery } from './api'
import { AiToday } from './components/AiToday/AiToday'
import { OverviewChart } from './components/OverviewChart/OverviewChart'
import { OverviewStats } from './components/OverviewStats/OverviewStats'

export function DashboardOverviewPage() {
  const overview = useQuery(overviewQuery())
  const can = useCan()
  const canReadJobs = can('jobs.read')
  const jobStats = useQuery({
    ...jobsStatsQuery(),
    enabled: canReadJobs,
    refetchInterval: false,
  })
  const cancelledJobs = canReadJobs
    ? jobStats.data?.queues?.reduce(
        (total, queue) => total + queue.cancelled,
        0,
      )
    : undefined
  const failedSources = overview.data?.projects.failedSources ?? 0

  return (
    <PageLayout
      title="داشبورد"
      description="نمای کلی وضعیت سامانه هنی‌چی"
      actions={
        <>
          {failedSources > 0 && can('sources.retry') && (
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/sources" search={{ status: 'failed' }} />}
            >
              <IconFileAlert data-icon="inline-start" />
              {formatNumber(failedSources)} منبع خطادار
            </Button>
          )}
          {canReadJobs && (
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to="/jobs" />}
            >
              <IconListDetails data-icon="inline-start" />
              صف کارها
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-6">
        {overview.data ? (
          <OverviewStats
            overview={overview.data}
            cancelledJobs={cancelledJobs}
          />
        ) : overview.isError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl border p-4"
          >
            <p className="text-sm">شاخص‌های داشبورد بارگیری نشدند.</p>
            <Button variant="outline" onClick={() => void overview.refetch()}>
              تلاش دوباره
            </Button>
          </div>
        ) : (
          <div
            aria-busy="true"
            aria-label="در حال بارگیری شاخص‌ها"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-40 rounded-xl" />
            ))}
          </div>
        )}
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <OverviewChart />
          {overview.data && <AiToday usage={overview.data.aiToday} />}
        </div>
      </div>
    </PageLayout>
  )
}
