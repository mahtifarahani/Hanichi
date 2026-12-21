import {
  Form,
  FormActions,
  useAppForm,
  useLeaveGuard,
} from '@bonyad/ravand/form'
import { FieldGroup } from '@bonyad/ui/field'
import { useMutation } from '@tanstack/react-query'

import { updateGroupMutation } from '../../api'
import { GROUP_ACCESS_LABELS, GROUP_CATEGORY_LABELS } from '../../constants'
import {
  groupFormSchema,
  toUpdateGroupPayload,
  type GroupFormValues,
} from '../../schemas'

export interface GroupFormProps {
  teamId: string
  initialValues: GroupFormValues
  onSuccess?: () => void
  submitLabel?: string
}

export function GroupForm({
  teamId,
  initialValues,
  onSuccess,
  submitLabel = 'ذخیره تغییرات',
}: GroupFormProps) {
  const updateGroup = useMutation(updateGroupMutation(teamId))

  const form = useAppForm({
    defaultValues: initialValues,
    validators: {
      onSubmit: groupFormSchema,
    },
    onSubmit: async ({ value }) => {
      const parsed = groupFormSchema.parse(value)
      await updateGroup.mutateAsync(toUpdateGroupPayload(parsed))
      form.reset(parsed)
      onSuccess?.()
    },
  })

  useLeaveGuard(form)

  return (
    <Form form={form} className="flex flex-col gap-5">
      <FieldGroup className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <form.AppField name="name">
            {(field) => <field.Input label="نام گروه" required />}
          </form.AppField>
        </div>

        <form.AppField name="category">
          {(field) => (
            <field.Select
              label="دسته‌بندی"
              options={GROUP_CATEGORY_LABELS}
              required
            />
          )}
        </form.AppField>

        <form.AppField name="access">
          {(field) => (
            <field.Select
              label="نوع دسترسی"
              options={GROUP_ACCESS_LABELS}
              required
            />
          )}
        </form.AppField>

        <div className="md:col-span-2">
          <form.AppField name="description">
            {(field) => (
              <field.Textarea
                label="توضیحات"
                rows={4}
                placeholder="توضیحات گروه..."
              />
            )}
          </form.AppField>
        </div>
      </FieldGroup>

      <FormActions>
        <form.SubmitButton>{submitLabel}</form.SubmitButton>
      </FormActions>
    </Form>
  )
}
