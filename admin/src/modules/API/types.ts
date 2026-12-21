export type AdminRole = 'user' | 'moderator' | 'admin' | 'super_admin'

export type StaffRole = Exclude<AdminRole, 'user'>

export type AdminPermission =
  | 'overview.read'
  | 'audit.read'
  | 'content.moderate'
  | 'groups.moderate'
  | 'users.read'
  | 'users.suspend'
  | 'users.sessions'
  | 'users.roles'
  | 'users.delete'
  | 'projects.manage'
  | 'sources.retry'
  | 'ai.read'
  | 'mcp.manage'
  | 'jobs.read'
  | 'jobs.manage'
  | 'announcements.send'
  | 'system.read'

export type SortOrder = 'asc' | 'desc'

export interface ApiErrorPayload {
  code?: string
  message?: string
  fields?: Record<string, string>
}

export interface OffsetPage<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface CursorPage<T> {
  items: T[]
  nextCursor?: string
}

export interface ItemsResponse<T> {
  items: T[]
}

// ---------------------------------------------------------------------------
// Auth & Session
// ---------------------------------------------------------------------------

export interface LoginRequest {
  email: string
  password: string
}

export interface AdminMe {
  id: string
  email: string
  name: string
  avatarKey?: string
  role: AdminRole
  permissions: AdminPermission[]
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export type AiTier = 'strong' | 'medium' | 'weak'

export interface AiTierUsage {
  requests: number
  tokensIn: number
  tokensOut: number
}

export interface AdminOverview {
  users: {
    total: number
    new7d: number
    new30d: number
    suspended: number
    staff: number
    dau: number
    wau: number
    mau: number
  }
  projects: {
    total: number
    active: number
    planned: number
    queued: number
    archived: number
    failedSources: number
    failedLessons: number
    failedPlans: number
  }
  groups: {
    total: number
    public: number
    pendingJoinRequests: number
  }
  aiToday: {
    strong: AiTierUsage
    medium: AiTierUsage
    weak: AiTierUsage
  }
  jobs: {
    available: number
    running: number
    retryable: number
    discarded: number
    openAgentJobs: number
  }
  storage: {
    mediaBytes: number
    uploadsBytes: number
  }
}

export type AdminTimeseriesMetric =
  | 'signups'
  | 'active_users'
  | 'ai_requests'
  | 'ai_tokens'
  | 'projects_created'

export type AdminTimeseriesDays = 7 | 30 | 90

export interface AdminTimeseriesPoint {
  date: string
  value: number
}

export interface AdminTimeseries {
  metric: AdminTimeseriesMetric
  days: number
  points: AdminTimeseriesPoint[]
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export type AdminUserStatus = 'active' | 'suspended'
export type AdminUserSort = 'createdAt' | 'lastLoginAt' | 'name'

export interface AdminUsersQuery {
  q?: string
  role?: AdminRole
  status?: AdminUserStatus
  onboarded?: boolean
  createdFrom?: string
  createdTo?: string
  sort?: AdminUserSort
  order?: SortOrder
  page?: number
  pageSize?: number
}

export interface AdminUserSummary {
  id: string
  email: string
  name: string
  handle?: string
  avatarKey?: string
  role: AdminRole
  suspendedAt?: string
  suspendedReason?: string
  onboardedAt?: string
  lastLoginAt?: string
  createdAt: string
  projectCount: number
  activeSessions: number
}

export interface AdminUserAiSetting {
  tier: AiTier
  provider: string
  model: string
  baseUrl?: string
  keyHint: string
  updatedAt: string
}

export interface AdminUserDetail extends AdminUserSummary {
  bio?: string
  profileShared: boolean
  suspendedBy?: string
  groupCount: number
  cardCount: number
  mcpTokenCount: number
  aiRequests30d: number
  aiTokens30d: number
  aiSettings: AdminUserAiSetting[]
}

export interface UpdateAdminUserRequest {
  name?: string
  handle?: string | null
  bio?: string | null
  profileShared?: boolean
}

export interface UpdateAdminUserRoleRequest {
  role: AdminRole
}

export interface SuspendUserRequest {
  reason: string
  revokeMcpTokens?: boolean
  cancelJobs?: boolean
}

export interface DeleteUserRequest {
  confirmEmail: string
}

export interface AdminUserSession {
  id: string
  createdAt: string
  expiresAt: string
  lastSeenAt?: string
  ip?: string
  userAgent?: string
}

// ---------------------------------------------------------------------------
// Projects & Sources
// ---------------------------------------------------------------------------

export type AdminProjectSort = 'createdAt' | 'title'

export interface AdminProjectsQuery {
  q?: string
  status?: string
  userId?: string
  hasFailedSources?: boolean
  sort?: AdminProjectSort
  order?: SortOrder
  page?: number
  pageSize?: number
}

export interface AdminProjectSummary {
  id: string
  userId: string
  userName: string
  userEmail: string
  title: string
  goal: string
  status: string
  sourceCount: number
  failedSourceCount: number
  createdAt: string
  updatedAt: string
}

export type AdminSourceStatus = 'failed' | 'queued' | 'processing' | 'ready'
export type AdminSourceKind = 'url' | 'pdf' | 'text'

export interface AdminSourcesQuery {
  q?: string
  status?: AdminSourceStatus
  kind?: AdminSourceKind
  page?: number
  pageSize?: number
}

export interface AdminSourceItem {
  id: string
  projectId: string
  projectTitle: string
  userId: string
  userEmail: string
  kind: AdminSourceKind
  role: string
  title?: string
  url?: string
  status: AdminSourceStatus
  progress: number | null
  error?: string
  createdAt: string
  updatedAt: string
}

export interface AdminProjectDetail extends AdminProjectSummary {
  dailyMinutes: number | null
  studyDaysPerWeek: number | null
  targetDate?: string
  assessmentStatus?: string
  planStatus?: string
  documentCount: number
  taskCount: number
  readyLessonCount: number
  failedLessonCount: number
  sources: AdminSourceItem[]
}

// ---------------------------------------------------------------------------
// Groups (Teams)
// ---------------------------------------------------------------------------

export type AdminGroupAccess = 'public' | 'private'
export type AdminGroupSort = 'createdAt' | 'memberCount' | 'rating'

export interface AdminGroupsQuery {
  q?: string
  category?: string
  access?: AdminGroupAccess
  sort?: AdminGroupSort
  order?: SortOrder
  page?: number
  pageSize?: number
}

export interface AdminGroupSummary {
  id: string
  name: string
  code: string
  category: string
  access: AdminGroupAccess
  visibility: string
  memberCount: number
  projectCount: number
  pendingJoinRequests: number
  avgRating: number
  ratingCount: number
  ownerName?: string
  ownerEmail?: string
  createdAt: string
}

export interface AdminGroupMember {
  userId: string
  name: string
  email: string
  role: string
  joinedAt: string
}

export interface AdminGroupProject {
  id: string
  title: string
  createdAt: string
}

export interface AdminGroupDetail extends AdminGroupSummary {
  description?: string
  members: AdminGroupMember[]
  projects: AdminGroupProject[]
}

export interface UpdateAdminGroupRequest {
  name?: string
  description?: string | null
  category?: string
  access?: AdminGroupAccess
}

export interface RegenerateGroupCodeResponse {
  code: string
}

export interface TransferGroupOwnerRequest {
  userId: string
}

export interface AdminGroupReview {
  userId: string
  userName: string
  userEmail: string
  stars: number
  comment?: string
  createdAt: string
  updatedAt: string
}

// ---------------------------------------------------------------------------
// Content Moderation (Comments)
// ---------------------------------------------------------------------------

export type AdminCommentKind = 'comment' | 'question'

export interface AdminCommentsQuery {
  q?: string
  kind?: AdminCommentKind
  includeDeleted?: boolean
  teamId?: string
  page?: number
  pageSize?: number
}

export interface AdminCommentItem {
  id: string
  authorId: string
  authorName: string
  authorEmail: string
  teamId?: string
  teamName?: string
  projectId: string
  projectTitle: string
  stepTitle: string
  kind: AdminCommentKind
  visibility: string
  body: string
  resolved: boolean
  deletedAt?: string
  createdAt: string
}

// ---------------------------------------------------------------------------
// AI, MCP & Agent Jobs
// ---------------------------------------------------------------------------

export interface AdminAiTierConfig {
  tier: AiTier
  configured: boolean
  provider?: string
  model?: string
  baseUrlHost?: string
  dailyLimit: number
}

export interface AdminAiConfig {
  allowPrivateBaseUrl: boolean
  tiers: AdminAiTierConfig[]
}

export interface AdminAiDailyUsage {
  date: string
  strongRequests: number
  mediumRequests: number
  weakRequests: number
  totalTokensIn: number
  totalTokensOut: number
}

export interface AdminAiTopUser {
  userId: string
  userName: string
  userEmail: string
  requests: number
  tokensIn: number
  tokensOut: number
}

export interface AdminAiUsage {
  days: number
  daily: AdminAiDailyUsage[]
  topUsers: AdminAiTopUser[]
}

export interface AdminMcpTokensQuery {
  q?: string
  page?: number
  pageSize?: number
}

export interface AdminMcpTokenItem {
  id: string
  userId: string
  userName: string
  userEmail: string
  name: string
  prefix: string
  scopes: string[]
  createdAt: string
  lastUsedAt?: string
}

export type AdminAgentJobStatus = 'pending' | 'claimed' | 'done' | 'expired'

export interface AdminAgentJobsQuery {
  status?: AdminAgentJobStatus
  kind?: string
  page?: number
  pageSize?: number
}

export interface AdminAgentJobItem {
  id: string
  userId: string
  userEmail: string
  projectId?: string
  tier: AiTier
  kind: string
  title: string
  status: AdminAgentJobStatus
  createdAt: string
  claimedAt?: string
}

// ---------------------------------------------------------------------------
// Background Jobs & Queues (River)
// ---------------------------------------------------------------------------

export interface AdminQueueStats {
  queue: string
  available: number
  running: number
  retryable: number
  scheduled: number
  completed: number
  discarded: number
  cancelled: number
}

export interface AdminJobsStatsResponse {
  queues: AdminQueueStats[]
}

export interface AdminJobsQuery {
  state?: string
  queue?: string
  kind?: string
  cursor?: string
  limit?: number
}

export interface AdminJobItem {
  id: string
  kind: string
  queue: string
  state: string
  attempt: number
  maxAttempts: number
  createdAt: string
  scheduledAt: string
  attemptedAt?: string
  finalizedAt?: string
  lastError?: string
  argsSummary: Record<string, string>
}

export interface AdminQueueItem {
  name: string
  pausedAt?: string
  updatedAt: string
  createdAt: string
}

// ---------------------------------------------------------------------------
// Announcements, Audit Logs & System Health
// ---------------------------------------------------------------------------

export type AdminAnnouncementAudience = 'all' | 'role' | 'group'

export interface AdminAnnouncementsQuery {
  page?: number
  pageSize?: number
}

export interface AdminAnnouncementItem {
  id: string
  title: string
  body: string
  link?: string
  audience: AdminAnnouncementAudience
  targetRole?: string
  targetTeamId?: string
  recipientCount: number
  createdByLabel: string
  createdAt: string
}

export interface CreateAdminAnnouncementRequest {
  title: string
  body: string
  link?: string
  audience: AdminAnnouncementAudience
  targetRole?: string
  targetTeamId?: string
}

export interface AdminAuditLogsQuery {
  action?: string
  targetType?: string
  actorId?: string
  from?: string
  to?: string
  cursor?: string
  limit?: number
}

export interface AdminAuditLogItem {
  id: string
  actorId?: string
  actorLabel: string
  action: string
  targetType: string
  targetId?: string
  details: Record<string, unknown>
  ip?: string
  userAgent?: string
  requestId?: string
  createdAt: string
}

export interface AdminSystemHealth {
  database: {
    ok: boolean
    latencyMs: number
    sizeBytes: number
    migrationVersion: number | string
  }
  worker: {
    healthy: boolean
    queues: {
      name: string
      paused: boolean
      updatedAt: string
    }[]
  }
  tts: {
    configured: boolean
    ok: boolean
    error?: string
  }
  storage: {
    uploadDir: string
    usedBytes: number
    freeBytes: number
  }
  realtime: {
    wsConnections: number
  }
  settings: {
    registrationMode: 'open' | 'invite'
    inviteCodeSet: boolean
    cookieSecure: boolean
    sessionTtlSeconds: number
    publicBaseUrl: string
    ingestMaxPages: number
    ingestWorkers: number
    learnerJobTimeoutMinutes: number
  }
}

// ---------------------------------------------------------------------------
// Admin Panel MCP Server Tokens (/mcp/admin)
// ---------------------------------------------------------------------------

export type AdminMcpScope = 'read' | 'moderate' | 'ops' | 'write'

export interface AdminPanelMcpToken {
  id: string
  userId: string
  userName: string
  userEmail: string
  name: string
  prefix: string
  scopes: AdminMcpScope[]
  createdAt: string
  lastUsedAt?: string
}

export interface AdminPanelMcpTokensResponse {
  mcpUrl: string
  items: AdminPanelMcpToken[]
}

export interface CreateAdminPanelMcpTokenRequest {
  name: string
  scopes: AdminMcpScope[]
}

export interface CreateAdminPanelMcpTokenResponse {
  secret: string
  mcpUrl: string
  token: AdminPanelMcpToken
}
