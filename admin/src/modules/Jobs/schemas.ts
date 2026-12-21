import { tableSearch } from '@bonyad/ravand/table'
import * as z from 'zod'

import { JOB_STATE_LABELS, JOB_STATES } from './constants'

// --- River jobs: the URL contract of /jobs (cursor paging) ---

export const jobsSearch = tableSearch({
  filters: {
    state: z
      .enum(JOB_STATES)
      .optional()
      .meta({ label: 'وضعیت', options: JOB_STATE_LABELS }),
    queue: z
      .string()
      .optional()
      .meta({ label: 'صف', placeholder: 'مثلاً ingest' }),
    kind: z
      .string()
      .optional()
      .meta({ label: 'نوع کار', placeholder: 'مثلاً ingest_source' }),
  },
  pagination: 'cursor',
  pageSize: 20,
})

export type JobsSearch = z.infer<typeof jobsSearch>
