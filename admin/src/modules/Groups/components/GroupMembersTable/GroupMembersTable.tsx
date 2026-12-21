import { useMemo } from 'react'
import { useAppTable } from '@bonyad/ravand/table'

import type { AdminGroupMember } from '@/modules/API/types'

import { createGroupMemberColumns } from './columns'

export interface GroupMembersTableProps {
  teamId: string
  members: AdminGroupMember[]
}

export function GroupMembersTable({ teamId, members }: GroupMembersTableProps) {
  const columns = useMemo(() => createGroupMemberColumns(teamId), [teamId])

  const table = useAppTable({
    columns,
    data: members,
    getRowId: (row) => row.userId,
  })

  return (
    <table.AppTable>
      <table.DataTable emptyTitle="هیچ عضوی در این گروه ثبت نشده است." />
    </table.AppTable>
  )
}
