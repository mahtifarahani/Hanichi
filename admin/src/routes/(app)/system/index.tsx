import { createFileRoute } from '@tanstack/react-router'

import { SystemHealthPage } from '@/modules/System/modules/Health/Page'

export const Route = createFileRoute('/(app)/system/')({
  staticData: {
    title: 'سلامت سیستم',
    tab: { order: 1 },
  },
  component: SystemHealthPage,
})
