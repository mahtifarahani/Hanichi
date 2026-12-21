import { tableSearch } from '@bonyad/ravand/table'
import * as z from 'zod'

import { AGENT_JOB_STATUS_LABELS, AGENT_JOB_STATUSES } from './constants'

// --- User MCP tokens: the URL contract of /ai/tokens ---

export const mcpTokensSearch = tableSearch({
  filters: {
    q: z
      .string()
      .optional()
      .meta({ label: 'جستجو', placeholder: 'نام توکن، پیشوند یا ایمیل مالک' }),
  },
  pageSize: 20,
})

export type McpTokensSearch = z.infer<typeof mcpTokensSearch>

// --- Agent jobs queue: the URL contract of /ai/agent-jobs ---

export const agentJobsSearch = tableSearch({
  filters: {
    status: z
      .enum(AGENT_JOB_STATUSES)
      .optional()
      .meta({ label: 'وضعیت', options: AGENT_JOB_STATUS_LABELS }),
    kind: z
      .string()
      .optional()
      .meta({ label: 'نوع کار', placeholder: 'مثلاً lesson' }),
  },
  pageSize: 20,
})

export type AgentJobsSearch = z.infer<typeof agentJobsSearch>
