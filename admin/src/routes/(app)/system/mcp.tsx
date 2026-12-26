import { createFileRoute } from '@tanstack/react-router'

import { SystemMcpPage } from '@/modules/System/modules/Mcp/Page'

export const Route = createFileRoute('/(app)/system/mcp')({
  staticData: {
    title: 'Admin MCP',
    tab: { order: 2 },
    hotkey: ['G', 'M'],
  },
  component: SystemMcpPage,
})
