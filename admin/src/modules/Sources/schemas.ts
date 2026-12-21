import { tableSearch } from '@bonyad/ravand/table'
import { z } from 'zod'

export const sourceStatusLabels = {
  failed: 'خطادار',
  queued: 'در صف',
  processing: 'در حال پردازش',
  ready: 'آماده',
}

export const sourceKindLabels = {
  url: 'پیوند',
  pdf: 'پی‌دی‌اف',
  text: 'متن',
}

export const sourcesSearch = tableSearch({
  filters: {
    q: z
      .string()
      .optional()
      .meta({ label: 'جستجو', placeholder: 'عنوان، نشانی، پروژه یا ایمیل' }),
    status: z
      .enum(['failed', 'queued', 'processing', 'ready'])
      .optional()
      .meta({ label: 'وضعیت', options: sourceStatusLabels }),
    kind: z
      .enum(['url', 'pdf', 'text'])
      .optional()
      .meta({ label: 'نوع منبع', options: sourceKindLabels }),
  },
})

export type SourcesSearch = z.infer<typeof sourcesSearch>
