import { Form, FormActions, useAppForm } from '@bonyad/ravand/form'
import { FieldGroup } from '@bonyad/ui/field'
import { useMutation } from '@tanstack/react-query'

import { ADMIN_ROLE_LABELS } from '@/modules/Panel/permissions'

import { createAnnouncementMutation } from '../../api'
import { ANNOUNCEMENT_AUDIENCE_LABELS } from '../../constants'
import {
  announcementFormSchema,
  emptyAnnouncementForm,
  toCreateAnnouncementPayload,
} from '../../schemas'

export interface AnnouncementFormProps {
  onSuccess: () => void
}

export function AnnouncementForm({ onSuccess }: AnnouncementFormProps) {
  const createAnnouncement = useMutation(createAnnouncementMutation())

  const form = useAppForm({
    defaultValues: emptyAnnouncementForm,
    validators: {
      onSubmit: announcementFormSchema,
    },
    onSubmit: async ({ value }) => {
      const parsed = announcementFormSchema.parse(value)
      await createAnnouncement.mutateAsync(toCreateAnnouncementPayload(parsed))
      onSuccess()
    },
  })

  return (
    <Form form={form} className="flex flex-col gap-5">
      <FieldGroup className="flex flex-col gap-4">
        <form.AppField name="title">
          {(field) => (
            <field.Input
              label="عنوان اعلان"
              maxLength={200}
              placeholder="عنوان کوتاه و واضح اعلان..."
              required
            />
          )}
        </form.AppField>

        <form.AppField name="body">
          {(field) => (
            <field.Textarea
              label="متن اعلان"
              maxLength={500}
              rows={4}
              placeholder="متن پیام اعلان برای کاربران..."
              required
            />
          )}
        </form.AppField>

        <form.AppField name="link">
          {(field) => (
            <field.Input
              label="پیوند (اختیاری)"
              dir="ltr"
              placeholder="/projects یا https://example.com"
              description="مسیر داخلی در برنامه یا نشانی اینترنتی اختیاری"
            />
          )}
        </form.AppField>

        <form.AppField
          name="audience"
          listeners={{
            onChange: ({ value }) => {
              if (value !== 'role') {
                form.setFieldValue('targetRole', undefined)
              }
              if (value !== 'group') {
                form.setFieldValue('targetTeamId', '')
              }
            },
          }}
        >
          {(field) => (
            <field.Select
              label="مخاطبان"
              options={ANNOUNCEMENT_AUDIENCE_LABELS}
              required
            />
          )}
        </form.AppField>

        <form.Subscribe selector={(state) => state.values.audience}>
          {(audience) => (
            <>
              {audience === 'role' && (
                <form.AppField name="targetRole">
                  {(field) => (
                    <field.Select
                      label="نقش هدف"
                      options={ADMIN_ROLE_LABELS}
                      placeholder="انتخاب نقش..."
                      required
                    />
                  )}
                </form.AppField>
              )}

              {audience === 'group' && (
                <form.AppField name="targetTeamId">
                  {(field) => (
                    <field.Input
                      label="شناسه گروه (UUID)"
                      dir="ltr"
                      placeholder="00000000-0000-0000-0000-000000000000"
                      required
                    />
                  )}
                </form.AppField>
              )}
            </>
          )}
        </form.Subscribe>
      </FieldGroup>

      <FormActions>
        <form.SubmitButton>ارسال اعلان</form.SubmitButton>
      </FormActions>
    </Form>
  )
}
