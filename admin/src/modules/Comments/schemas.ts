import { tableSearch } from '@bonyad/ravand/table'
import * as z from 'zod'

import { COMMENT_KIND_LABELS, COMMENT_KINDS } from './constants'

export const commentsSearch = tableSearch({
  filters: {
    q: z
      .string()
      .optional()
      .meta({ label: 'جستجو', placeholder: 'متن دیدگاه یا ایمیل نویسنده...' }),
    kind: z
      .enum(COMMENT_KINDS)
      .optional()
      .meta({ label: 'نوع', options: COMMENT_KIND_LABELS }),
    includeDeleted: z.boolean().optional().meta({ label: 'نمایش حذف‌شده‌ها' }),
  },
})

export type CommentsSearch = z.infer<typeof commentsSearch>
