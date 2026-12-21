import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminCommentItem,
  AdminCommentsQuery,
  OffsetPage,
} from '@/modules/API/types'

import type { CommentsSearch } from './schemas'

export const commentsKeys = {
  all: ['admin', 'comments'] as const,
  list: (query: AdminCommentsQuery) =>
    ['admin', 'comments', 'list', query] as const,
}

export function commentsQuery(search: CommentsSearch) {
  const query: AdminCommentsQuery = {
    q: search.q?.trim(),
    kind: search.kind,
    includeDeleted: search.includeDeleted,
    page: search.page,
    pageSize: search.pageSize,
  }

  return queryOptions({
    queryKey: commentsKeys.list(query),
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminCommentItem>>('/admin/comments', {
        query,
        signal,
      }),
  })
}

export function softDeleteCommentMutation() {
  return mutationOptions({
    mutationFn: (commentId: string) =>
      request<void>(`/admin/comments/${commentId}`, { method: 'DELETE' }),
    meta: {
      successMessage: 'دیدگاه حذف شد.',
      invalidates: [commentsKeys.all],
    },
  })
}

export function restoreCommentMutation() {
  return mutationOptions({
    mutationFn: (commentId: string) =>
      request<void>(`/admin/comments/${commentId}/restore`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'دیدگاه بازیابی شد.',
      invalidates: [commentsKeys.all],
    },
  })
}
