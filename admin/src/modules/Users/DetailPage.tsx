import { useCan } from '@bonyad/ravand/router'
import { Alert, AlertDescription, AlertTitle } from '@bonyad/ui/alert'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { formatDate, formatNumber } from '@bonyad/ui/lib/persian'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@bonyad/ui/table'
import { IconUserOff } from '@tabler/icons-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { userQuery } from './api'
import { UserActions } from './components/UserActions/UserActions'
import { UserProfileForm } from './components/UserProfileForm/UserProfileForm'

const route = getRouteApi('/(app)/users/$userId/')
const tierLabels = { strong: 'قوی', medium: 'متوسط', weak: 'سبک' }

export function UserDetailPage() {
  const can = useCan()
  const { userId } = route.useParams()
  const { data: user } = useSuspenseQuery(userQuery(userId))
  const stats = [
    { label: 'گروه‌ها', value: user.groupCount },
    { label: 'فلش‌کارت‌ها', value: user.cardCount },
    { label: 'توکن‌های MCP', value: user.mcpTokenCount },
    { label: 'درخواست‌های هوش مصنوعی در ۳۰ روز', value: user.aiRequests30d },
    { label: 'توکن‌های هوش مصنوعی در ۳۰ روز', value: user.aiTokens30d },
  ]

  return (
    <div className="grid min-w-0 gap-6">
      {user.suspendedAt && (
        <Alert variant="destructive">
          <IconUserOff />
          <AlertTitle>حساب کاربر معلق است</AlertTitle>
          <AlertDescription>
            <p>تاریخ تعلیق {formatDate(user.suspendedAt)}</p>
            {user.suspendedReason && (
              <p className="whitespace-pre-wrap wrap-break-word">
                {user.suspendedReason}
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map(({ label, value }) => (
          <Card size="sm" key={label}>
            <CardContent>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-2 text-xl font-semibold tabular-nums">
                {formatNumber(value)}
              </dd>
            </CardContent>
          </Card>
        ))}
      </dl>
      <UserActions user={user} inDetail />
      {can('content.moderate') && (
        <Card>
          <CardHeader>
            <CardTitle>تنظیمات نمایه</CardTitle>
          </CardHeader>
          <CardContent>
            <UserProfileForm key={user.id} user={user} />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>تنظیمات هوش مصنوعی</CardTitle>
          <CardDescription>
            سرویس‌ها و شناسه‌های پوشانده‌شدهٔ کلیدهای کاربر
          </CardDescription>
        </CardHeader>
        <CardContent>
          {user.aiSettings?.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>سطح</TableHead>
                  <TableHead>ارائه‌دهنده</TableHead>
                  <TableHead>مدل</TableHead>
                  <TableHead>نشانی سرویس</TableHead>
                  <TableHead>شناسهٔ کلید</TableHead>
                  <TableHead>آخرین تغییر</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {user.aiSettings.map((setting) => (
                  <TableRow key={setting.tier}>
                    <TableCell>{tierLabels[setting.tier]}</TableCell>
                    <TableCell>
                      <bdi>{setting.provider}</bdi>
                    </TableCell>
                    <TableCell>
                      <bdi>{setting.model}</bdi>
                    </TableCell>
                    <TableCell>
                      <bdi>{setting.baseUrl || '—'}</bdi>
                    </TableCell>
                    <TableCell>
                      <bdi>{setting.keyHint || '—'}</bdi>
                    </TableCell>
                    <TableCell>{formatDate(setting.updatedAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">
              تنظیمی ثبت نشده است.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
