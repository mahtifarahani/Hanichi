import { Badge } from '@bonyad/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import {
  formatNumber,
  formatRelative,
  toPersianDigits,
} from '@bonyad/ui/lib/persian'
import { Progress, ProgressLabel } from '@bonyad/ui/progress'
import {
  IconDatabase,
  IconPlugConnected,
  IconServerBolt,
  IconFolder,
  IconVolume,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'

import type { AdminSystemHealth } from '@/modules/API/types'
import { CompactCardAction } from '@/modules/Panel/components/CompactCardAction/CompactCardAction'

import { formatBytes } from '../../format'

function StatusBadge({
  ok,
  okLabel,
  errorLabel,
}: {
  ok: boolean
  okLabel: string
  errorLabel: string
}) {
  return (
    <Badge variant={ok ? 'default' : 'destructive'}>
      {ok ? okLabel : errorLabel}
    </Badge>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate font-medium text-foreground">
        {children}
      </dd>
    </div>
  )
}

function CardHeading({
  icon,
  title,
  description,
  badge,
}: {
  icon: ReactNode
  title: string
  description: string
  badge: ReactNode
}) {
  return (
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        {icon}
        {title}
      </CardTitle>
      <CardDescription>{description}</CardDescription>
      <CompactCardAction>{badge}</CompactCardAction>
    </CardHeader>
  )
}

/** Database, worker, TTS, storage and realtime health as cards. */
export function HealthCards({ health }: { health: AdminSystemHealth }) {
  const { database, worker, tts, storage, realtime } = health
  const totalBytes = storage.usedBytes + storage.freeBytes
  const usedPercent =
    totalBytes > 0 ? Math.round((storage.usedBytes / totalBytes) * 100) : 0

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card size="sm">
        <CardHeading
          icon={<IconDatabase className="size-4 text-muted-foreground" />}
          title="پایگاه داده"
          description="PostgreSQL"
          badge={
            <StatusBadge ok={database.ok} okLabel="سالم" errorLabel="خطا" />
          }
        />
        <CardContent>
          <dl className="flex flex-col gap-2">
            <Row label="تأخیر پاسخ">
              {formatNumber(database.latencyMs)} میلی‌ثانیه
            </Row>
            <Row label="حجم">{formatBytes(database.sizeBytes)}</Row>
            <Row label="نسخه مهاجرت">
              {toPersianDigits(String(database.migrationVersion))}
            </Row>
          </dl>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeading
          icon={<IconServerBolt className="size-4 text-muted-foreground" />}
          title="کارگر صف‌ها"
          description="River worker"
          badge={
            <StatusBadge
              ok={worker.healthy}
              okLabel="سالم"
              errorLabel="ناسالم"
            />
          }
        />
        <CardContent>
          {worker.queues.length ? (
            <ul className="flex flex-col gap-2">
              {worker.queues.map((queue) => (
                <li
                  key={queue.name}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span dir="ltr" className="font-medium text-foreground">
                    {queue.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {formatRelative(queue.updatedAt)}
                    </span>
                    <Badge variant={queue.paused ? 'destructive' : 'outline'}>
                      {queue.paused ? 'متوقف' : 'فعال'}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">صفی گزارش نشده است.</p>
          )}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeading
          icon={<IconVolume className="size-4 text-muted-foreground" />}
          title="تبدیل متن به گفتار"
          description="سرویس TTS"
          badge={
            tts.configured ? (
              <StatusBadge ok={tts.ok} okLabel="در دسترس" errorLabel="خطا" />
            ) : (
              <Badge variant="outline">پیکربندی‌نشده</Badge>
            )
          }
        />
        <CardContent>
          <dl className="flex flex-col gap-2">
            <Row label="پیکربندی">
              {tts.configured ? 'انجام شده' : 'انجام نشده'}
            </Row>
            <Row label="وضعیت">{tts.ok ? 'پاسخ‌گو' : 'بدون پاسخ'}</Row>
          </dl>
          {tts.error ? (
            <p
              dir="ltr"
              className="mt-2 text-start font-mono text-xs break-all text-destructive"
            >
              {tts.error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeading
          icon={<IconFolder className="size-4 text-muted-foreground" />}
          title="فضای ذخیره‌سازی"
          description="پوشه بارگذاری‌ها"
          badge={
            <Badge variant={usedPercent >= 90 ? 'destructive' : 'outline'}>
              {formatNumber(usedPercent)}٪
            </Badge>
          }
        />
        <CardContent className="flex flex-col gap-3">
          <code
            dir="ltr"
            className="truncate text-start font-mono text-xs text-muted-foreground"
          >
            {storage.uploadDir}
          </code>
          <Progress value={usedPercent}>
            <ProgressLabel>فضای مصرفی</ProgressLabel>
            <span className="ms-auto text-sm text-muted-foreground tabular-nums">
              {formatNumber(usedPercent)}٪
            </span>
          </Progress>
          <dl className="flex flex-col gap-2">
            <Row label="مصرف‌شده">{formatBytes(storage.usedBytes)}</Row>
            <Row label="آزاد">{formatBytes(storage.freeBytes)}</Row>
          </dl>
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeading
          icon={<IconPlugConnected className="size-4 text-muted-foreground" />}
          title="ارتباط بلادرنگ"
          description="WebSocket"
          badge={<Badge variant="outline">فعال</Badge>}
        />
        <CardContent>
          <dl className="flex flex-col gap-2">
            <Row label="اتصال‌های باز">
              {formatNumber(realtime.wsConnections)}
            </Row>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
