import { tableSearch } from '@bonyad/ravand/table'
import * as z from 'zod'

import type {
  AdminRole,
  CreateAdminAnnouncementRequest,
} from '@/modules/API/types'

import { ANNOUNCEMENT_AUDIENCES, TARGET_ROLES } from './constants'

export const announcementsSearch = tableSearch({})

export type AnnouncementsSearch = z.infer<typeof announcementsSearch>

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const announcementFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'عنوان اعلان الزامی است.')
      .max(200, 'عنوان اعلان حداکثر ۲۰۰ کاراکتر است.'),
    body: z
      .string()
      .trim()
      .min(1, 'متن اعلان الزامی است.')
      .max(500, 'متن اعلان حداکثر ۵۰۰ کاراکتر است.'),
    link: z.string().trim().max(500, 'پیوند حداکثر ۵۰۰ کاراکتر است.'),
    audience: z.enum(ANNOUNCEMENT_AUDIENCES),
    targetRole: z.string().optional(),
    targetTeamId: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (
      values.link &&
      !values.link.startsWith('/') &&
      !values.link.startsWith('http://') &&
      !values.link.startsWith('https://')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['link'],
        message: 'پیوند باید مسیر داخلی (با /) یا نشانی http/https باشد.',
      })
    }

    if (
      values.audience === 'role' &&
      (!values.targetRole ||
        !TARGET_ROLES.includes(values.targetRole as AdminRole))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetRole'],
        message: 'انتخاب نقش هدف الزامی است.',
      })
    }

    if (values.audience === 'group') {
      if (!values.targetTeamId) {
        ctx.addIssue({
          code: 'custom',
          path: ['targetTeamId'],
          message: 'شناسه گروه الزامی است.',
        })
      } else if (!UUID_REGEX.test(values.targetTeamId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['targetTeamId'],
          message: 'شناسه گروه باید یک UUID معتبر باشد.',
        })
      }
    }
  })

export type AnnouncementFormValues = z.infer<typeof announcementFormSchema>

export const emptyAnnouncementForm: AnnouncementFormValues = {
  title: '',
  body: '',
  link: '',
  audience: 'all',
  targetRole: undefined,
  targetTeamId: '',
}

export function toCreateAnnouncementPayload(
  values: AnnouncementFormValues,
): CreateAdminAnnouncementRequest {
  const payload: CreateAdminAnnouncementRequest = {
    title: values.title.trim(),
    body: values.body.trim(),
    audience: values.audience,
  }

  const trimmedLink = values.link.trim()
  if (trimmedLink) {
    payload.link = trimmedLink
  }

  if (values.audience === 'role' && values.targetRole) {
    payload.targetRole = values.targetRole
  }

  if (values.audience === 'group' && values.targetTeamId.trim()) {
    payload.targetTeamId = values.targetTeamId.trim()
  }

  return payload
}
