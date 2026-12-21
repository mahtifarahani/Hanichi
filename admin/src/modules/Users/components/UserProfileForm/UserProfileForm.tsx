import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import { useMutation } from '@tanstack/react-query'

import type { AdminUserDetail } from '@/modules/API/types'

import { updateUserMutation } from '../../api'
import { userProfileSchema } from '../../schemas'

function profileValues(user: AdminUserDetail) {
  return {
    name: user.name,
    handle: user.handle ?? '',
    bio: user.bio ?? '',
    profileShared: user.profileShared,
  }
}

export function UserProfileForm({ user }: { user: AdminUserDetail }) {
  const update = useMutation(updateUserMutation(user.id))
  const form = useAppForm({
    defaultValues: profileValues(user),
    validators: { onSubmit: userProfileSchema },
    onSubmit: async ({ value, formApi }) => {
      const updated = await update.mutateAsync({
        name: value.name.trim(),
        handle: value.handle.trim() || null,
        bio: value.bio.trim() || null,
        profileShared: value.profileShared,
      })
      formApi.reset(profileValues(updated))
    },
  })

  return (
    <Form form={form} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <form.AppField name="name">
          {(field) => <field.Input label="نام نمایشی" required />}
        </form.AppField>
        <form.AppField name="handle">
          {(field) => <field.Input label="شناسهٔ کاربری" dir="ltr" />}
        </form.AppField>
      </div>
      <form.AppField name="bio">
        {(field) => <field.Textarea label="دربارهٔ کاربر" />}
      </form.AppField>
      <form.AppField name="profileShared">
        {(field) => <field.Switch label="نمایهٔ عمومی" />}
      </form.AppField>
      <FormActions>
        <form.SubmitButton>ذخیرهٔ تنظیمات</form.SubmitButton>
      </FormActions>
    </Form>
  )
}
