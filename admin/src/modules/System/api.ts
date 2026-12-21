import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminPanelMcpTokensResponse,
  AdminSystemHealth,
  CreateAdminPanelMcpTokenRequest,
  CreateAdminPanelMcpTokenResponse,
} from '@/modules/API/types'

export const systemKeys = {
  all: ['admin', 'system'] as const,
  health: () => ['admin', 'system', 'health'] as const,
  adminMcpTokens: ['admin', 'system', 'admin-mcp-tokens'] as const,
}

export const systemHealthQuery = () =>
  queryOptions({
    queryKey: systemKeys.health(),
    queryFn: ({ signal }) =>
      request<AdminSystemHealth>('/admin/system/health', { signal }),
  })

export const adminMcpTokensQuery = () =>
  queryOptions({
    queryKey: systemKeys.adminMcpTokens,
    queryFn: ({ signal }) =>
      request<AdminPanelMcpTokensResponse>('/admin/mcp/admin-tokens', {
        signal,
      }),
  })

/** Creates an Admin MCP token. The secret lives only in the result: never cached (`gcTime: 0`). */
export const createAdminMcpToken = () =>
  mutationOptions({
    mutationFn: (input: CreateAdminPanelMcpTokenRequest) =>
      request<CreateAdminPanelMcpTokenResponse>('/admin/mcp/admin-tokens', {
        method: 'POST',
        json: input,
      }),
    gcTime: 0,
    meta: {
      successMessage: 'توکن Admin MCP ساخته شد.',
      invalidates: [systemKeys.adminMcpTokens],
    },
  })

export const revokeAdminMcpToken = () =>
  mutationOptions({
    mutationFn: (id: string) =>
      request<void>(`/admin/mcp/admin-tokens/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    meta: {
      successMessage: 'توکن Admin MCP باطل شد.',
      invalidates: [systemKeys.adminMcpTokens],
    },
  })
