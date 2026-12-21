import { Alert, AlertDescription, AlertTitle } from '@bonyad/ui/alert'
import { Button } from '@bonyad/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { formatRelative } from '@bonyad/ui/lib/persian'
import { Skeleton } from '@bonyad/ui/skeleton'
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'

import { systemHealthQuery } from './api'
import { HealthCards } from './components/HealthCards/HealthCards'
import { RuntimeSettingsTable } from './components/RuntimeSettingsTable/RuntimeSettingsTable'

/** Health tab: live service checks with a manual refresh, and read-only runtime settings. */
export function SystemHealthPage() {
  const health = useQuery(systemHealthQuery())

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {health.dataUpdatedAt
            ? `آخرین بررسی: ${formatRelative(health.dataUpdatedAt)}`
            : 'در حال بررسی سرویس‌ها…'}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={health.isFetching}
          onClick={() => void health.refetch()}
        >
          <IconRefresh
            data-icon="inline-start"
            className={health.isFetching ? 'animate-spin' : undefined}
          />
          بررسی دوباره
        </Button>
      </div>

      {health.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {['db', 'worker', 'tts', 'storage', 'realtime'].map((key) => (
            <Skeleton key={key} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : health.isError ? (
        <Alert variant="destructive">
          <IconAlertTriangle />
          <AlertTitle>دریافت وضعیت سلامت سیستم ناموفق بود</AlertTitle>
          <AlertDescription>
            دوباره تلاش کنید یا گزارش‌های سرور را بررسی کنید.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <HealthCards health={health.data} />
          <Card>
            <CardHeader>
              <CardTitle>تنظیمات زمان اجرا</CardTitle>
              <CardDescription>
                مقادیر فقط‌خواندنی از متغیرهای محیطی سرور؛ تغییر آن‌ها نیازمند
                راه‌اندازی دوباره سرویس است.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RuntimeSettingsTable settings={health.data.settings} />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
