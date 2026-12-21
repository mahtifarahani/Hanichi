import { useMemo } from 'react'

import {
  Chart,
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartTooltipContent,
} from '@bonyad/ui/chart'
import { formatDate, formatNumber } from '@bonyad/ui/lib/persian'
import { Skeleton } from '@bonyad/ui/skeleton'
import { areaY, barY, defineChart, lineY } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { stack } from '@tanstack/charts/stack'
import { tooltip } from '@tanstack/charts/tooltip'

import type { AdminAiDailyUsage } from '@/modules/API/types'

const requestsConfig = {
  strongRequests: { label: 'قوی', color: 'var(--chart-1)' },
  mediumRequests: { label: 'متوسط', color: 'var(--chart-2)' },
  weakRequests: { label: 'سبک', color: 'var(--chart-3)' },
} satisfies ChartConfig

const tokensConfig = {
  totalTokensIn: { label: 'توکن ورودی', color: 'var(--chart-1)' },
  totalTokensOut: { label: 'توکن خروجی', color: 'var(--chart-2)' },
} satisfies ChartConfig

interface TierBarRow {
  date: string
  tier: keyof typeof requestsConfig
  requests: number
}

const formatDay = (value: unknown) =>
  formatDate(String(value), { month: 'short', day: 'numeric' })

const formatTick = (value: unknown) =>
  formatNumber(Number(value), { notation: 'compact' })

/** Daily AI requests per tier (stacked bars) and total tokens in / out (areas). */
export function AiUsageChart({
  daily,
  isPending,
}: {
  daily: AdminAiDailyUsage[] | undefined
  isPending: boolean
}) {
  const requestsDef = useMemo(() => {
    const rows: TierBarRow[] = []
    for (const day of daily ?? []) {
      rows.push(
        { date: day.date, tier: 'weakRequests', requests: day.weakRequests },
        {
          date: day.date,
          tier: 'mediumRequests',
          requests: day.mediumRequests,
        },
        {
          date: day.date,
          tier: 'strongRequests',
          requests: day.strongRequests,
        },
      )
    }
    return defineChart({
      marks: [
        barY(rows, {
          x: 'date',
          y: 'requests',
          color: 'tier',
          layout: stack(),
          radius: 4,
          fill: (d) => `var(--color-${d.tier})`,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().padding(0.25),
          tickFormat: formatDay,
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          tickFormat: formatTick,
        },
      },
      tooltip,
    })
  }, [daily])

  const tokensDef = useMemo(() => {
    const data = daily ?? []
    return defineChart({
      marks: [
        areaY(data, {
          x: 'date',
          y: 'totalTokensIn',
          fill: 'var(--color-totalTokensIn)',
          fillOpacity: 0.22,
        }),
        lineY(data, {
          x: 'date',
          y: 'totalTokensIn',
          stroke: 'var(--color-totalTokensIn)',
          strokeWidth: 2,
        }),
        areaY(data, {
          x: 'date',
          y: 'totalTokensOut',
          fill: 'var(--color-totalTokensOut)',
          fillOpacity: 0.22,
        }),
        lineY(data, {
          x: 'date',
          y: 'totalTokensOut',
          stroke: 'var(--color-totalTokensOut)',
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().padding(0.1),
          tickFormat: formatDay,
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          tickFormat: formatTick,
        },
      },
      tooltip,
    })
  }, [daily])

  if (isPending || !daily) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    )
  }

  if (daily.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        در این بازه درخواستی به مدل‌های AI ثبت نشده است.
      </p>
    )
  }

  const dailyByDate = new Map(daily.map((d) => [d.date, d]))

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-foreground">
          درخواست‌های روزانه به تفکیک سطح
        </h3>
        <ChartContainer config={requestsConfig} className="w-full">
          <Chart
            definition={requestsDef}
            ariaLabel="درخواست‌های روزانه به تفکیک سطح"
            height={264}
            renderTooltipBody={({ content }) => {
              if (typeof content === 'string') return null
              const date = content.title ? String(content.title) : ''
              const day = dailyByDate.get(date)
              if (!day) return null
              return (
                <ChartTooltipContent
                  title={formatDate(date)}
                  rows={[
                    {
                      label: requestsConfig.strongRequests.label,
                      value: formatNumber(day.strongRequests),
                      color: 'var(--color-strongRequests)',
                    },
                    {
                      label: requestsConfig.mediumRequests.label,
                      value: formatNumber(day.mediumRequests),
                      color: 'var(--color-mediumRequests)',
                    },
                    {
                      label: requestsConfig.weakRequests.label,
                      value: formatNumber(day.weakRequests),
                      color: 'var(--color-weakRequests)',
                    },
                  ]}
                />
              )
            }}
          />
          <ChartLegend />
        </ChartContainer>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-foreground">
          مصرف توکن روزانه
        </h3>
        <ChartContainer config={tokensConfig} className="w-full">
          <Chart
            definition={tokensDef}
            ariaLabel="مصرف توکن روزانه"
            height={264}
            renderTooltipBody={({ content }) => {
              if (typeof content === 'string') return null
              const date = content.title ? String(content.title) : ''
              const day = dailyByDate.get(date)
              if (!day) return null
              return (
                <ChartTooltipContent
                  title={formatDate(date)}
                  rows={[
                    {
                      label: tokensConfig.totalTokensIn.label,
                      value: formatNumber(day.totalTokensIn),
                      color: 'var(--color-totalTokensIn)',
                    },
                    {
                      label: tokensConfig.totalTokensOut.label,
                      value: formatNumber(day.totalTokensOut),
                      color: 'var(--color-totalTokensOut)',
                    },
                  ]}
                />
              )
            }}
          />
          <ChartLegend />
        </ChartContainer>
      </section>
    </div>
  )
}
