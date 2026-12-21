import { useMemo, useState } from 'react'

import { Button } from '@bonyad/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@bonyad/ui/card'
import { Chart, ChartContainer, ChartTooltipContent } from '@bonyad/ui/chart'
import type { ChartConfig } from '@bonyad/ui/chart'
import { formatDate, formatNumber } from '@bonyad/ui/lib/persian'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bonyad/ui/select'
import { Skeleton } from '@bonyad/ui/skeleton'
import { areaY, defineChart, lineY } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { useQuery } from '@tanstack/react-query'

import type {
  AdminTimeseriesDays,
  AdminTimeseriesMetric,
} from '@/modules/API/types'

import { overviewTimeseriesQuery } from '../../api'

const metrics: { value: AdminTimeseriesMetric; label: string }[] = [
  { value: 'signups', label: 'عضویت‌های جدید' },
  { value: 'active_users', label: 'کاربران فعال' },
  { value: 'ai_requests', label: 'درخواست‌های هوش مصنوعی' },
  { value: 'ai_tokens', label: 'توکن‌های هوش مصنوعی' },
  { value: 'projects_created', label: 'پروژه‌های جدید' },
]

const ranges: { value: AdminTimeseriesDays; label: string }[] = [
  { value: 7, label: '۷ روز' },
  { value: 30, label: '۳۰ روز' },
  { value: 90, label: '۹۰ روز' },
]

export function OverviewChart() {
  const [metric, setMetric] = useState<AdminTimeseriesMetric>('signups')
  const [days, setDays] = useState<AdminTimeseriesDays>(30)
  const series = useQuery(overviewTimeseriesQuery(metric, days))
  const label = metrics.find((item) => item.value === metric)?.label ?? ''
  const points = series.data?.points

  const config = useMemo(
    () =>
      ({
        value: { label, color: 'var(--chart-1)' },
      }) satisfies ChartConfig,
    [label],
  )

  const definition = useMemo(() => {
    const data = points ?? []
    return defineChart({
      marks: [
        areaY(data, {
          x: 'date',
          y: 'value',
          fill: 'var(--color-value)',
          fillOpacity: 0.22,
        }),
        lineY(data, {
          x: 'date',
          y: 'value',
          stroke: 'var(--color-value)',
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().padding(0.1),
          tickFormat: (d: unknown) =>
            formatDate(String(d), { month: 'short', day: 'numeric' }),
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          tickFormat: (v: unknown) =>
            formatNumber(Number(v), { notation: 'compact' }),
        },
      },
      tooltip,
    })
  }, [points])

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>روند فعالیت سامانه</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Select
            items={metrics}
            value={metric}
            onValueChange={(value) => {
              if (value) setMetric(value)
            }}
          >
            <SelectTrigger aria-label="شاخص نمودار">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {metrics.map((item) => (
                <SelectItem value={item.value} key={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={ranges}
            value={days}
            onValueChange={(value) => {
              if (value) setDays(value)
            }}
          >
            <SelectTrigger aria-label="بازهٔ زمانی نمودار">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ranges.map((item) => (
                <SelectItem value={item.value} key={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {series.isPending ? (
          <Skeleton
            className="h-64 w-full"
            aria-label="در حال بارگیری نمودار"
          />
        ) : series.isError ? (
          <div
            role="alert"
            className="flex h-64 flex-col items-center justify-center gap-3"
          >
            <p className="text-sm text-muted-foreground">نمودار بارگیری نشد.</p>
            <Button variant="outline" onClick={() => void series.refetch()}>
              تلاش دوباره
            </Button>
          </div>
        ) : !series.data.points.length ? (
          <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">
            داده‌ای برای این بازه وجود ندارد.
          </p>
        ) : (
          <ChartContainer config={config} className="w-full">
            <Chart
              definition={definition}
              ariaLabel={label}
              height={256}
              renderTooltipBody={({ content }) => {
                if (typeof content === 'string') return null
                const rawDate = content.title ? String(content.title) : ''
                const rows = content.rows.slice(0, 1).map((row) => ({
                  label,
                  value: formatNumber(Number(row.value ?? 0)),
                  color: 'var(--color-value)',
                }))
                return (
                  <ChartTooltipContent
                    title={
                      rawDate
                        ? formatDate(rawDate, { dateStyle: 'full' })
                        : undefined
                    }
                    rows={rows}
                  />
                )
              }}
            />
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
