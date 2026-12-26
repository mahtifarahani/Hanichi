import { createFileRoute } from '@tanstack/react-router'

import { projectQuery } from '@/modules/Projects/api'
import { ProjectDetailPage } from '@/modules/Projects/modules/Detail/Page'

export const Route = createFileRoute('/(app)/projects/$projectId')({
  staticData: { title: 'جزئیات پروژه', permission: 'projects.manage' },
  loader: ({ context, params }) =>
    context.queryClient.fetchQuery(projectQuery(params.projectId)),
  component: ProjectDetailPage,
})
