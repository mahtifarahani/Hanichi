import { createAppColumnHelper } from '@bonyad/ravand/table'

import type { AdminAgentJobItem } from '@/modules/API/types'

import {
  AGENT_JOB_STATUS_LABELS,
  AGENT_JOB_STATUS_VARIANTS,
  AI_TIER_LABELS,
  AI_TIER_VARIANTS,
} from '../../constants'
import { AgentJobRowActions } from '../AgentJobRowActions/AgentJobRowActions'

const col = createAppColumnHelper<AdminAgentJobItem>()

export const agentJobColumns = col.columns([
  col.accessor('title', {
    header: 'عنوان',
    cell: ({ cell }) => <cell.TextCell />,
  }),
  col.accessor('kind', {
    header: 'نوع',
    cell: ({ cell }) => <cell.LtrCell />,
  }),
  col.accessor('tier', {
    header: 'سطح',
    cell: ({ cell }) => (
      <cell.StatusCell labels={AI_TIER_LABELS} variants={AI_TIER_VARIANTS} />
    ),
  }),
  col.accessor('userEmail', {
    header: 'کاربر',
    cell: ({ cell }) => <cell.LtrCell />,
  }),
  col.accessor('status', {
    header: 'وضعیت',
    cell: ({ cell }) => (
      <cell.StatusCell
        labels={AGENT_JOB_STATUS_LABELS}
        variants={AGENT_JOB_STATUS_VARIANTS}
      />
    ),
  }),
  col.accessor('createdAt', {
    header: 'ایجاد',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.accessor('claimedAt', {
    header: 'برداشته‌شده',
    cell: ({ cell }) => <cell.DateCell withTime />,
  }),
  col.display({
    id: 'actions',
    header: () => <span className="sr-only">عملیات</span>,
    enableHiding: false,
    cell: ({ row }) => <AgentJobRowActions job={row.original} />,
  }),
])
