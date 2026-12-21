import { tableSearch } from '@bonyad/ravand/table'
import { z } from 'zod'

export const projectStatusLabels = {
  draft: 'پیش‌نویس',
  assessing: 'در حال ارزیابی',
  planned: 'برنامه‌ریزی‌شده',
  active: 'فعال',
  queued: 'در صف',
  archived: 'بایگانی‌شده',
}

export const projectsSearch = tableSearch({
  filters: {
    q: z
      .string()
      .optional()
      .meta({ label: 'جستجو', placeholder: 'عنوان، هدف یا مالک پروژه' }),
    status: z
      .enum(['draft', 'assessing', 'planned', 'active', 'queued', 'archived'])
      .optional()
      .meta({ label: 'وضعیت', options: projectStatusLabels }),
    hasFailedSources: z
      .boolean()
      .optional()
      .meta({ label: 'دارای منبع خطادار' }),
  },
  sort: ['createdAt', 'title'],
  defaultSort: '-createdAt',
})

export type ProjectsSearch = z.infer<typeof projectsSearch>
