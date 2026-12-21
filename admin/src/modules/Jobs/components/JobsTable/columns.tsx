import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Badge } from '@bonyad/ui/badge'
import { toPersianDigits } from '@bonyad/ui/lib/persian'

import type { AdminJobItem } from '@/modules/API/types'

import { JOB_STATE_LABELS, JOB_STATE_VARIANTS } from '../../constants'
import { JobErrorPreview } from '../JobErrorPreview/JobErrorPreview'
import { JobRowActions } from '../JobRowActions/JobRowActions'

const col = createAppColumnHelper<AdminJobItem>()

export const jobColumns = col.columns([
  col.accessor('id', {
    header: 'شناسه',
    cell: ({ cell }) => <cell.LtrCell />,
  }),
  col.accessor('kind', {
    header: 'نوع',
    cell: ({ cell }) => <cell.LtrCell />,
  }),
  col.accessor('queue', {
    header: 'صف',
    cell: ({ row }) => <Badge variant="outline">{row.original.queue}</Badge>,
  }),
  col.accessor('state', {
    header: 'وضعیت',
    cell: ({ cell }) => (
      <cell.StatusCell
        labels={JOB_STATE_LABELS}
        variants={JOB_STATE_VARIANTS}
      />
    ),
  }),
  col.accessor('attempt', {
    header: 'تلاش‌ها',
    cell: ({ row }) => (
      <span className="tabular-nums" dir="ltr">
        {toPersianDigits(`${row.original.attempt}/${row.original.maxAttempts}`)}
      </span>
    ),
  }),
  col.accessor('scheduledAt', {
    header: 'زمان‌بندی',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.accessor('createdAt', {
    header: 'ایجاد',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.accessor('lastError', {
    header: 'خطا',
    enableSorting: false,
    cell: ({ row }) => <JobErrorPreview job={row.original} />,
  }),
  col.display({
    id: 'actions',
    header: () => <span className="sr-only">عملیات</span>,
    enableHiding: false,
    cell: ({ row }) => <JobRowActions job={row.original} />,
  }),
])
