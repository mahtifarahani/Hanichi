import { createFileRoute } from '@tanstack/react-router'

import { UserDetailPage } from '@/modules/Users/modules/Detail/Page'

export const Route = createFileRoute('/(app)/users/$userId/')({
  staticData: { title: 'اطلاعات و تنظیمات', tab: { order: 1 }, hotkey: '1' },
  component: UserDetailPage,
})
