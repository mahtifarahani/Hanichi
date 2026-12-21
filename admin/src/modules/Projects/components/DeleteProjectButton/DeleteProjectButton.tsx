import { showConfirm } from '@bonyad/ravand/dialog'
import { Button } from '@bonyad/ui/button'
import { DropdownMenuItem } from '@bonyad/ui/dropdown-menu'
import { IconTrash } from '@tabler/icons-react'
import { useMutation } from '@tanstack/react-query'

import type { AdminProjectSummary } from '@/modules/API/types'

import { deleteProjectMutation } from '../../api'

type DeleteProjectButtonProps = {
  project: AdminProjectSummary
  menuItem?: boolean
  onDeleted?: () => void
}

export function DeleteProjectButton({
  project,
  menuItem,
  onDeleted,
}: DeleteProjectButtonProps) {
  const remove = useMutation(deleteProjectMutation(project.id))

  async function confirmDelete() {
    const confirmed = await showConfirm({
      title: 'حذف پروژه',
      description: `پروژهٔ «${project.title}» و محتوای وابسته به آن برای همیشه حذف می‌شوند.`,
      confirmLabel: 'حذف پروژه',
      confirmVariant: 'destructive',
    })
    if (confirmed) remove.mutate(undefined, { onSuccess: onDeleted })
  }

  return menuItem ? (
    <DropdownMenuItem
      variant="destructive"
      disabled={remove.isPending}
      onClick={() => void confirmDelete()}
    >
      <IconTrash />
      حذف پروژه
    </DropdownMenuItem>
  ) : (
    <Button
      variant="destructive"
      disabled={remove.isPending}
      onClick={() => void confirmDelete()}
    >
      <IconTrash data-icon="inline-start" />
      حذف پروژه
    </Button>
  )
}
