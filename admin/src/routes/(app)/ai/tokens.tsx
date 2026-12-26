import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { createFileRoute } from '@tanstack/react-router'

import { AIMcpTokensPage } from '@/modules/AI/modules/McpTokens/Page'
import { mcpTokensSearch } from '@/modules/AI/schemas'

export const Route = createFileRoute('/(app)/ai/tokens')({
  staticData: {
    title: 'توکن‌های MCP کاربران',
    permission: 'mcp.manage',
    tab: { order: 2 },
    hotkey: ['G', 'T'],
  },
  validateSearch: mcpTokensSearch,
  search: { middlewares: tableSearchMiddlewares(mcpTokensSearch) },
  component: AIMcpTokensPage,
})
