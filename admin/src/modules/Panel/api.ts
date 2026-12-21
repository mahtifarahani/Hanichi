import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type { AdminMe, LoginRequest } from '@/modules/API/types'

export const adminMeQueryKey = ['admin', 'me'] as const

export function fetchAdminMe(signal?: AbortSignal): Promise<AdminMe> {
  return request<AdminMe>('/admin/me', { signal })
}

export function adminMeQueryOptions() {
  return queryOptions({
    queryKey: adminMeQueryKey,
    queryFn: ({ signal }) => fetchAdminMe(signal),
    retry: false,
    staleTime: 60_000,
  })
}

export function loginMutationOptions() {
  return mutationOptions({
    mutationFn: (payload: LoginRequest) =>
      request<unknown>('/auth/login', {
        method: 'POST',
        json: payload,
      }),
    meta: {
      errorMessage: false as const,
    },
  })
}

export function logoutRequest(): Promise<void> {
  return request<void>('/auth/logout', {
    method: 'POST',
  })
}

export function logoutMutationOptions() {
  return mutationOptions({
    mutationFn: logoutRequest,
    meta: {
      successMessage: 'با موفقیت از پنل مدیریت خارج شدید.',
    },
  })
}
