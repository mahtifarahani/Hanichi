import { useCan } from '@bonyad/ravand/router'
import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'
import { Button } from '@bonyad/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@bonyad/ui/dropdown-menu'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { IconDots, IconEye } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'

import type { AdminProjectSummary } from '@/modules/API/types'

import { projectStatusLabels } from '../../schemas'
import { DeleteProjectButton } from '../DeleteProjectButton/DeleteProjectButton'

function ProjectTitle({ project }: { project: AdminProjectSummary }) {
  const can = useCan()
  return can('projects.manage') ? (
    <Link
      to="/projects/$projectId"
      params={{ projectId: project.id }}
      className="font-medium hover:underline"
    >
      {project.title}
    </Link>
  ) : (
    <span className="font-medium">{project.title}</span>
  )
}

function ProjectActions({ project }: { project: AdminProjectSummary }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`عملیات ${project.title}`}
          />
        }
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          render={
            <Link
              to="/projects/$projectId"
              params={{ projectId: project.id }}
            />
          }
        >
          <IconEye />
          مشاهده جزئیات
        </DropdownMenuItem>
        <DeleteProjectButton project={project} menuItem />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const col = createAppColumnHelper<AdminProjectSummary>()

function projectColumns(showManagement: boolean) {
  return col.columns([
    col.accessor('title', {
      header: showManagement
        ? ({ header }) => <header.DataTableColumnHeader title="پروژه" />
        : 'پروژه',
      meta: { label: 'پروژه' },
      cell: ({ row }) => <ProjectTitle project={row.original} />,
    }),
    ...(showManagement
      ? [
          col.accessor('userName', {
            header: 'مالک',
            cell: ({ row }) => (
              <Link
                to="/users/$userId"
                params={{ userId: row.original.userId }}
                className="inline-grid gap-0.5 text-start hover:underline"
              >
                <span>{row.original.userName}</span>
                <bdi className="text-xs text-muted-foreground">
                  {row.original.userEmail}
                </bdi>
              </Link>
            ),
          }),
        ]
      : []),
    col.accessor('status', {
      header: 'وضعیت',
      cell: ({ cell }) => (
        <cell.StatusCell
          labels={projectStatusLabels}
          variants={{
            active: 'default',
            draft: 'outline',
            archived: 'secondary',
          }}
        />
      ),
    }),
    col.accessor('sourceCount', {
      header: 'منابع',
      cell: ({ cell, row }) => (
        <span className="inline-flex items-center gap-2">
          <cell.NumberCell />
          {row.original.failedSourceCount > 0 && (
            <Badge variant="destructive">
              {formatNumber(row.original.failedSourceCount)} خطادار
            </Badge>
          )}
        </span>
      ),
    }),
    col.accessor('createdAt', {
      header: showManagement
        ? ({ header }) => <header.DataTableColumnHeader title="تاریخ ساخت" />
        : 'تاریخ ساخت',
      meta: { label: 'تاریخ ساخت' },
      cell: ({ cell }) => <cell.DateCell />,
    }),
    ...(showManagement
      ? [
          col.display({
            id: 'actions',
            header: () => <span className="sr-only">عملیات</span>,
            enableHiding: false,
            cell: ({ row }) => <ProjectActions project={row.original} />,
          }),
        ]
      : []),
  ])
}

export const managedProjectColumns = projectColumns(true)
export const userProjectColumns = projectColumns(false)
