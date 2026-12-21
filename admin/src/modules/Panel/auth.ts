import { useSyncExternalStore } from 'react'

import type { RavandAuth } from '@bonyad/ravand/router'
import type { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/modules/API/client'
import type { AdminMe } from '@/modules/API/types'

import { adminMeQueryOptions } from './api'
import type { AdminPermission } from './permissions'

export interface AdminSessionState {
  me: AdminMe | null
  hydrated: boolean
}

let sessionState: AdminSessionState = {
  me: null,
  hydrated: false,
}

const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getAdminSession(): AdminSessionState {
  return sessionState
}

export function useAdminSession(): AdminSessionState {
  return useSyncExternalStore(subscribe, getAdminSession, getAdminSession)
}

export function setAdminSession(me: AdminMe | null): void {
  sessionState = { me, hydrated: true }
  emitChange()
}

export function clearAdminSession(): void {
  sessionState = { me: null, hydrated: true }
  emitChange()
}

export async function ensureAdminSession(
  queryClient: QueryClient,
): Promise<AdminMe | null> {
  if (sessionState.hydrated && sessionState.me) {
    return sessionState.me
  }

  try {
    const me = await queryClient.fetchQuery(adminMeQueryOptions())
    if (me.role === 'user') {
      clearAdminSession()
      return null
    }
    setAdminSession(me)
    return me
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      clearAdminSession()
      return null
    }
    throw error
  }
}

export const panelAuth: RavandAuth = {
  isAuthenticated: () => sessionState.me !== null,
  can: (permission: AdminPermission) =>
    sessionState.me?.permissions.includes(permission) ?? false,
  loginPath: '/login',
}
