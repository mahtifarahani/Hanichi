import { TabLayout } from '@bonyad/ravand/layouts'
import { IconServer } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(app)/system')({
  staticData: {
    title: 'سیستم و MCP ادمین',
    icon: IconServer,
    permission: 'system.read',
    menu: { order: 11 },
    hotkey: ['G', 'H'],
  },
  component: () => (
    <TabLayout description="سلامت سرویس‌ها، تنظیمات زمان اجرا و سرور MCP اختصاصی پنل مدیریت" />
  ),
})
