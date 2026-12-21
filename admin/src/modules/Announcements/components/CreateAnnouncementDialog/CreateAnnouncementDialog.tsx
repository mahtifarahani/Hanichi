import { createModal, FormDialog, useModal } from '@bonyad/ravand/dialog'

import { AnnouncementForm } from '../AnnouncementForm/AnnouncementForm'

export const CreateAnnouncementDialog = createModal(() => {
  const modal = useModal()

  return (
    <FormDialog
      title="ارسال اعلان جدید"
      description="اعلان برای کاربران فعال گروه هدف به صورت نوتیفیکیشن ارسال می‌شود."
      className="sm:max-w-xl"
    >
      <AnnouncementForm onSuccess={() => void modal.hide()} />
    </FormDialog>
  )
})
