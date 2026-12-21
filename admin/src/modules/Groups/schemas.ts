import { tableSearch } from '@bonyad/ravand/table'
import * as z from 'zod'

import type {
  AdminGroupSummary,
  UpdateAdminGroupRequest,
} from '@/modules/API/types'

import {
  GROUP_ACCESSES,
  GROUP_ACCESS_LABELS,
  GROUP_CATEGORIES,
  GROUP_CATEGORY_LABELS,
  type GroupCategory,
} from './constants'

export const groupsSearch = tableSearch({
  filters: {
    q: z
      .string()
      .optional()
      .meta({ label: 'جستجو', placeholder: 'نام یا کد گروه...' }),
    category: z
      .enum(GROUP_CATEGORIES)
      .optional()
      .meta({ label: 'دسته‌بندی', options: GROUP_CATEGORY_LABELS }),
    access: z
      .enum(GROUP_ACCESSES)
      .optional()
      .meta({ label: 'دسترسی', options: GROUP_ACCESS_LABELS }),
  },
  sort: ['createdAt', 'memberCount', 'rating'],
  defaultSort: '-createdAt',
})

export type GroupsSearch = z.infer<typeof groupsSearch>

export const groupFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'نام گروه الزامی است.')
    .max(120, 'نام گروه حداکثر ۱۲۰ کاراکتر است.'),
  description: z.string().max(1000, 'توضیحات حداکثر ۱۰۰۰ کاراکتر است.'),
  category: z.enum(GROUP_CATEGORIES),
  access: z.enum(GROUP_ACCESSES),
})

export type GroupFormValues = z.infer<typeof groupFormSchema>

function normalizeGroupCategory(category: string): GroupCategory {
  return (GROUP_CATEGORIES as readonly string[]).includes(category)
    ? (category as GroupCategory)
    : 'other'
}

export function toGroupFormValues(
  group: Pick<AdminGroupSummary, 'name' | 'category' | 'access'> & {
    description?: string
  },
): GroupFormValues {
  return {
    name: group.name,
    description: group.description ?? '',
    category: normalizeGroupCategory(group.category),
    access: group.access,
  }
}

export function toUpdateGroupPayload(
  values: GroupFormValues,
): UpdateAdminGroupRequest {
  const trimmedDescription = values.description.trim()
  return {
    name: values.name.trim(),
    description: trimmedDescription ? trimmedDescription : null,
    category: values.category,
    access: values.access,
  }
}
