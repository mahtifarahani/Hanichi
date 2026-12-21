import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconSpeakerphone } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { AnnouncementsListPage } from '@/modules/Announcements/ListPage'
import { announcementsSearch } from '@/modules/Announcements/schemas'

export const Route = createFileRoute('/(app)/announcements/')({
  staticData: {
    title: 'اعلان‌ها',
    icon: IconSpeakerphone,
    permission: 'announcements.send',
    menu: { order: 9 },
    hotkey: ['G', 'N'],
  },
  validateSearch: announcementsSearch,
  search: { middlewares: tableSearchMiddlewares(announcementsSearch) },
  component: AnnouncementsListPage,
})
