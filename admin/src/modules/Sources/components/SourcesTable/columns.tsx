import { createAppColumnHelper } from '@bonyad/ravand/table'
import { formatNumber } from '@bonyad/ui/lib/persian'
import { Link } from '@tanstack/react-router'

import type { AdminSourceItem } from '@/modules/API/types'

import { sourceKindLabels, sourceStatusLabels } from '../../schemas'
import { RetrySourceButton } from '../RetrySourceButton/RetrySourceButton'
import { SourceError } from '../SourceError/SourceError'

const col = createAppColumnHelper<AdminSourceItem>()

function sourceColumns(showProject: boolean) {
  return col.columns([
    col.accessor('title', {
      header: 'منبع',
      cell: ({ row }) => {
        const { title, url } = row.original
        return (
          <div className="grid max-w-64 gap-0.5">
            {title && (
              <span className="truncate font-medium" title={title}>
                {title}
              </span>
            )}
            {url && (
              <bdi
                className="truncate text-xs text-muted-foreground"
                title={url}
              >
                {url}
              </bdi>
            )}
            {!title && !url && (
              <span className="text-muted-foreground">بدون عنوان</span>
            )}
          </div>
        )
      },
    }),
    ...(showProject
      ? [
          col.accessor('projectTitle', {
            header: 'پروژه',
            cell: ({ row }) => (
              <Link
                to="/projects/$projectId"
                params={{ projectId: row.original.projectId }}
                className="font-medium hover:underline"
              >
                {row.original.projectTitle}
              </Link>
            ),
          }),
          col.accessor('userEmail', {
            header: 'ایمیل کاربر',
            cell: ({ cell }) => <cell.LtrCell />,
          }),
        ]
      : []),
    col.accessor('kind', {
      header: 'نوع',
      cell: ({ row }) => sourceKindLabels[row.original.kind],
    }),
    col.accessor('status', {
      header: 'وضعیت',
      cell: ({ cell }) => (
        <cell.StatusCell
          labels={sourceStatusLabels}
          variants={{
            failed: 'destructive',
            ready: 'default',
            queued: 'outline',
          }}
        />
      ),
    }),
    col.accessor('progress', {
      header: 'پیشرفت',
      cell: ({ row }) => {
        const { progress } = row.original
        if (typeof progress === 'number')
          return formatNumber(progress / 100, { style: 'percent' })
        return progress || '—'
      },
    }),
    col.accessor('error', {
      header: 'خطا',
      cell: ({ row }) => <SourceError message={row.original.error} />,
    }),
    col.accessor('createdAt', {
      header: 'تاریخ ثبت',
      cell: ({ cell }) => <cell.DateCell />,
    }),
    col.display({
      id: 'actions',
      header: () => <span className="sr-only">عملیات</span>,
      enableHiding: false,
      cell: ({ row }) => <RetrySourceButton source={row.original} />,
    }),
  ])
}

export const queueSourceColumns = sourceColumns(true)
export const projectSourceColumns = sourceColumns(false)
