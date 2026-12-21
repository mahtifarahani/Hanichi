import { TabLayout } from '@bonyad/ravand/layouts'
import { IconCpu } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/(app)/ai')({
  staticData: {
    title: 'هوش مصنوعی و MCP',
    icon: IconCpu,
    permission: 'ai.read',
    menu: { order: 7 },
    hotkey: ['G', 'A'],
  },
  component: () => (
    <TabLayout description="مصرف مدل‌های AI، توکن‌های MCP کاربران و صف کارهای ایجنت‌ها" />
  ),
})
