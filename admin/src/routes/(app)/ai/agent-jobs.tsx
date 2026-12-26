import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { createFileRoute } from '@tanstack/react-router'

import { AIAgentJobsPage } from '@/modules/AI/modules/AgentJobs/Page'
import { agentJobsSearch } from '@/modules/AI/schemas'

export const Route = createFileRoute('/(app)/ai/agent-jobs')({
  staticData: {
    title: 'صف کارهای ایجنت',
    permission: 'mcp.manage',
    tab: { order: 3 },
    hotkey: ['G', 'E'],
  },
  validateSearch: agentJobsSearch,
  search: { middlewares: tableSearchMiddlewares(agentJobsSearch) },
  component: AIAgentJobsPage,
})
