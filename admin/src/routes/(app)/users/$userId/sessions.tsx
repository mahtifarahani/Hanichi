import { createFileRoute } from '@tanstack/react-router'

import { UserSessionsPage } from '@/modules/Users/modules/Sessions/Page'

export const Route = createFileRoute('/(app)/users/$userId/sessions')({
  staticData: {
    title: 'نشست‌ها',
    permission: 'users.sessions',
    tab: { order: 2 },
    hotkey: '2',
  },
  component: UserSessionsPage,
})
