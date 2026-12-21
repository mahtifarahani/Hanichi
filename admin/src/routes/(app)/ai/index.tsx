import { createFileRoute } from '@tanstack/react-router'

import { AIOverviewPage } from '@/modules/AI/OverviewPage'

export const Route = createFileRoute('/(app)/ai/')({
  staticData: {
    title: 'مصرف و پیکربندی AI',
    tab: { order: 1 },
  },
  component: AIOverviewPage,
})
