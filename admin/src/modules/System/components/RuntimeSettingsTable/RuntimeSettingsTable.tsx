import { Badge } from '@bonyad/ui/badge'
import { formatNumber } from '@bonyad/ui/lib/persian'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@bonyad/ui/table'
import type { ReactNode } from 'react'

import type { AdminSystemHealth } from '@/modules/API/types'

import { formatDuration } from '../../format'

type Settings = AdminSystemHealth['settings']

const yesNo = (value: boolean) => (
  <Badge variant={value ? 'default' : 'outline'}>{value ? 'بله' : 'خیر'}</Badge>
)

const ROWS: {
  key: keyof Settings
  label: string
  render: (settings: Settings) => ReactNode
}[] = [
  {
    key: 'registrationMode',
    label: 'حالت ثبت‌نام',
    render: (s) =>
      s.registrationMode === 'invite' ? 'فقط با کد دعوت' : 'آزاد',
  },
  {
    key: 'inviteCodeSet',
    label: 'کد دعوت تنظیم شده',
    render: (s) => yesNo(s.inviteCodeSet),
  },
  {
    key: 'cookieSecure',
    label: 'کوکی امن (Secure)',
    render: (s) => yesNo(s.cookieSecure),
  },
  {
    key: 'sessionTtlSeconds',
    label: 'مدت اعتبار نشست',
    render: (s) => formatDuration(s.sessionTtlSeconds),
  },
  {
    key: 'publicBaseUrl',
    label: 'آدرس عمومی',
    render: (s) => (
      <span dir="ltr" className="font-mono text-xs">
        {s.publicBaseUrl || '—'}
      </span>
    ),
  },
  {
    key: 'ingestMaxPages',
    label: 'حداکثر صفحات دریافت منبع',
    render: (s) => formatNumber(s.ingestMaxPages),
  },
  {
    key: 'ingestWorkers',
    label: 'تعداد کارگرهای دریافت',
    render: (s) => formatNumber(s.ingestWorkers),
  },
  {
    key: 'learnerJobTimeoutMinutes',
    label: 'مهلت کارهای ایجنت',
    render: (s) => `${formatNumber(s.learnerJobTimeoutMinutes)} دقیقه`,
  },
]

/** Read-only runtime settings from the server environment. */
export function RuntimeSettingsTable({ settings }: { settings: Settings }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>تنظیم</TableHead>
          <TableHead>کلید</TableHead>
          <TableHead>مقدار</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ROWS.map((row) => (
          <TableRow key={row.key}>
            <TableCell className="font-medium">{row.label}</TableCell>
            <TableCell>
              <code
                dir="ltr"
                className="font-mono text-xs text-muted-foreground"
              >
                {row.key}
              </code>
            </TableCell>
            <TableCell>{row.render(settings)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
