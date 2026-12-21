import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bonyad/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@bonyad/ui/tabs'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { aiUsageQuery } from './api'
import { AiTierCards } from './components/AiTierCards/AiTierCards'
import { AiTopUsersTable } from './components/AiTopUsersTable/AiTopUsersTable'
import { AiUsageChart } from './components/AiUsageChart/AiUsageChart'
import { AI_USAGE_DAYS, type AiUsageDays } from './constants'

const DAYS_LABELS: Record<AiUsageDays, string> = {
  '7': '۷ روز',
  '30': '۳۰ روز',
  '90': '۹۰ روز',
}

const isUsageDays = (value: unknown): value is AiUsageDays =>
  AI_USAGE_DAYS.some((days) => days === value)

/** AI tab: server default tiers, daily usage charts and the top users of the range. */
export function AIOverviewPage() {
  const [days, setDays] = useState<AiUsageDays>('30')
  const usage = useQuery({
    ...aiUsageQuery(days),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-foreground">
            مدل‌های پیش‌فرض سرور
          </h2>
          <p className="text-sm text-muted-foreground">
            پیکربندی فقط‌خواندنی سطوح AI سرور؛ تغییر آن از طریق متغیرهای محیطی
            انجام می‌شود.
          </p>
        </div>
        <AiTierCards />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>مصرف روزانه AI</CardTitle>
          <CardDescription>
            تعداد درخواست‌ها و توکن‌های مصرفی همه کاربران در بازه انتخاب‌شده
          </CardDescription>
          <CardAction>
            <Tabs
              value={days}
              onValueChange={(value) => {
                if (isUsageDays(value)) setDays(value)
              }}
            >
              <TabsList>
                {AI_USAGE_DAYS.map((option) => (
                  <TabsTrigger key={option} value={option}>
                    {DAYS_LABELS[option]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardAction>
        </CardHeader>
        <CardContent>
          <AiUsageChart daily={usage.data?.daily} isPending={usage.isPending} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>پرمصرف‌ترین کاربران</CardTitle>
          <CardDescription>
            کاربران با بیشترین درخواست AI در {DAYS_LABELS[days]} گذشته
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AiTopUsersTable users={usage.data?.topUsers ?? []} query={usage} />
        </CardContent>
      </Card>
    </div>
  )
}
