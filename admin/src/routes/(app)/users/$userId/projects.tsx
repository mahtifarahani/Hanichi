import { createFileRoute } from '@tanstack/react-router'

import { UserProjectsPage } from '@/modules/Users/modules/Projects/Page'

export const Route = createFileRoute('/(app)/users/$userId/projects')({
  staticData: { title: 'پروژه‌ها', tab: { order: 3 }, hotkey: '3' },
  component: UserProjectsPage,
})
