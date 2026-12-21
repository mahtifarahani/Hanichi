import { tableSearchMiddlewares } from '@bonyad/ravand/table'
import { IconFolder } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import { ProjectsListPage } from '@/modules/Projects/ListPage'
import { projectsSearch } from '@/modules/Projects/schemas'

export const Route = createFileRoute('/(app)/projects/')({
  staticData: {
    title: 'پروژه‌ها',
    icon: IconFolder,
    permission: 'projects.manage',
    menu: { order: 3 },
    hotkey: ['G', 'P'],
  },
  validateSearch: projectsSearch,
  search: { middlewares: tableSearchMiddlewares(projectsSearch) },
  component: ProjectsListPage,
})
