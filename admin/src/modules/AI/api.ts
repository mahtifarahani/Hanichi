import { mutationOptions, queryOptions } from '@tanstack/react-query'

import { request } from '@/modules/API/client'
import type {
  AdminAgentJobItem,
  AdminAiConfig,
  AdminAiUsage,
  AdminMcpTokenItem,
  OffsetPage,
} from '@/modules/API/types'

import type { AiUsageDays } from './constants'
import type { AgentJobsSearch, McpTokensSearch } from './schemas'

export const aiKeys = {
  all: ['admin', 'ai'] as const,
  config: () => ['admin', 'ai', 'config'] as const,
  usage: (days: AiUsageDays) => ['admin', 'ai', 'usage', days] as const,
  mcpTokens: ['admin', 'ai', 'mcp-tokens'] as const,
  mcpTokenList: (search: McpTokensSearch) =>
    ['admin', 'ai', 'mcp-tokens', search] as const,
  agentJobs: ['admin', 'ai', 'agent-jobs'] as const,
  agentJobList: (search: AgentJobsSearch) =>
    ['admin', 'ai', 'agent-jobs', search] as const,
}

/** Server default AI tiers: provider, model and limits only (never keys). */
export const aiConfigQuery = () =>
  queryOptions({
    queryKey: aiKeys.config(),
    queryFn: ({ signal }) =>
      request<AdminAiConfig>('/admin/ai/config', { signal }),
    staleTime: 60_000,
  })

export const aiUsageQuery = (days: AiUsageDays) =>
  queryOptions({
    queryKey: aiKeys.usage(days),
    queryFn: ({ signal }) =>
      request<AdminAiUsage>('/admin/ai/usage', {
        signal,
        query: { days: Number(days) },
      }),
  })

export const mcpTokensQuery = (search: McpTokensSearch) =>
  queryOptions({
    queryKey: aiKeys.mcpTokenList(search),
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminMcpTokenItem>>('/admin/mcp/tokens', {
        signal,
        query: {
          q: search.q,
          page: search.page,
          pageSize: search.pageSize,
        },
      }),
  })

export const revokeMcpToken = () =>
  mutationOptions({
    mutationFn: (id: string) =>
      request<void>(`/admin/mcp/tokens/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    meta: {
      successMessage: 'توکن MCP کاربر باطل شد.',
      invalidates: [aiKeys.mcpTokens],
    },
  })

export const agentJobsQuery = (search: AgentJobsSearch) =>
  queryOptions({
    queryKey: aiKeys.agentJobList(search),
    queryFn: ({ signal }) =>
      request<OffsetPage<AdminAgentJobItem>>('/admin/agent-jobs', {
        signal,
        query: {
          status: search.status,
          kind: search.kind,
          page: search.page,
          pageSize: search.pageSize,
        },
      }),
  })

export const expireAgentJob = () =>
  mutationOptions({
    mutationFn: (id: string) =>
      request<void>(`/admin/agent-jobs/${encodeURIComponent(id)}/expire`, {
        method: 'POST',
      }),
    meta: {
      successMessage: 'کار ایجنت منقضی شد.',
      invalidates: [aiKeys.agentJobs],
    },
  })
