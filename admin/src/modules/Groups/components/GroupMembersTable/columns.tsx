import { showConfirm } from '@bonyad/ravand/dialog'
import { createAppColumnHelper } from '@bonyad/ravand/table'
import { Button } from '@bonyad/ui/button'
import { IconCrown, IconUserMinus } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminGroupMember } from '@/modules/API/types'

import {
  removeGroupMemberMutation,
  transferGroupOwnerMutation,
} from '../../api'
import {
  GROUP_MEMBER_ROLE_LABELS,
  GROUP_MEMBER_ROLE_VARIANTS,
} from '../../constants'

interface MemberRowActionsProps {
  teamId: string
  member: AdminGroupMember
}

function MemberRowActions({ teamId, member }: MemberRowActionsProps) {
  const transferOwner = useMutation(transferGroupOwnerMutation(teamId))
  const removeMember = useMutation(removeGroupMemberMutation(teamId))
  const isOwner = member.role === 'owner'

  const handleTransferOwner = async () => {
    const confirmed = await showConfirm({
      title: 'انتقال مالکیت گروه',
      description: `مالکیت گروه به «${member.name}» منتقل شود؟ مالک فعلی به نقش مدیر تغییر خواهد یافت.`,
      confirmLabel: 'انتقال مالکیت',
    })
    if (!confirmed) return
    await transferOwner
      .mutateAsync({ userId: member.userId })
      .catch(() => undefined)
  }

  const handleRemoveMember = async () => {
    const confirmed = await showConfirm({
      title: 'حذف عضو از گروه',
      description: `«${member.name}» از این گروه حذف شود؟`,
      confirmLabel: 'حذف عضو',
      confirmVariant: 'destructive',
    })
    if (!confirmed) return
    await removeMember.mutateAsync(member.userId).catch(() => undefined)
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {!isOwner && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={transferOwner.isPending}
          onClick={() => void handleTransferOwner()}
        >
          <IconCrown data-icon="inline-start" />
          انتقال مالکیت
        </Button>
      )}

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={isOwner || removeMember.isPending}
        aria-label={`حذف ${member.name} از گروه`}
        title={isOwner ? 'ابتدا مالکیت را منتقل کنید' : 'حذف عضو'}
        onClick={() => void handleRemoveMember()}
      >
        <IconUserMinus className="text-destructive" />
      </Button>
    </div>
  )
}

const col = createAppColumnHelper<AdminGroupMember>()

export function createGroupMemberColumns(teamId: string) {
  return col.columns([
    col.accessor('name', {
      header: 'نام عضو',
      cell: ({ cell }) => <cell.TextCell />,
    }),
    col.accessor('email', {
      header: 'ایمیل',
      cell: ({ cell }) => <cell.LtrCell />,
    }),
    col.accessor('role', {
      header: 'نقش',
      cell: ({ cell }) => (
        <cell.StatusCell
          labels={GROUP_MEMBER_ROLE_LABELS}
          variants={GROUP_MEMBER_ROLE_VARIANTS}
        />
      ),
    }),
    col.accessor('joinedAt', {
      header: 'تاریخ عضویت',
      cell: ({ cell }) => <cell.DateCell />,
    }),
    col.display({
      id: 'actions',
      header: () => <span className="sr-only">عملیات</span>,
      enableHiding: false,
      cell: ({ row }) => (
        <MemberRowActions teamId={teamId} member={row.original} />
      ),
    }),
  ])
}
