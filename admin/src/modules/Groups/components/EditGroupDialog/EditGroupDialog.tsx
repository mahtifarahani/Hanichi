import { createModal, FormDialog, useModal } from '@bonyad/ravand/dialog'
import { Alert, AlertDescription } from '@bonyad/ui/alert'
import { Skeleton } from '@bonyad/ui/skeleton'
import { useQuery } from '@tanstack/react-query'

import { groupQuery } from '../../api'
import { toGroupFormValues } from '../../schemas'
import { GroupForm } from '../GroupForm/GroupForm'

export interface EditGroupDialogProps {
  teamId: string
  groupName: string
}

export const EditGroupDialog = createModal<EditGroupDialogProps>(
  ({ teamId, groupName }) => {
    const modal = useModal()
    const group = useQuery(groupQuery(teamId))

    return (
      <FormDialog
        title="ویرایش گروه"
        description={groupName}
        className="sm:max-w-xl"
      >
        {group.isPending ? (
          <div className="flex flex-col gap-4 py-2">
            <Skeleton className="h-9 w-full" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
            <Skeleton className="h-24 w-full" />
          </div>
        ) : group.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              بارگذاری اطلاعات گروه با خطا مواجه شد.
            </AlertDescription>
          </Alert>
        ) : (
          <GroupForm
            teamId={teamId}
            initialValues={toGroupFormValues(group.data)}
            onSuccess={() => void modal.hide()}
          />
        )}
      </FormDialog>
    )
  },
)
