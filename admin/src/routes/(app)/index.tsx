import { IconLayoutDashboard } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { DashboardOverviewPage } from '@/modules/Dashboard/modules/Overview/Page'

export const Route = createFileRoute('/(app)/')({
  staticData: {
    title: 'داشبورد',
    icon: IconLayoutDashboard,
    permission: 'overview.read',
    menu: { order: 1 },
    hotkey: ['G', 'D'],
  },
  component: DashboardOverviewPage,
})
