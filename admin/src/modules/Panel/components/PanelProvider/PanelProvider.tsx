import { RavandProvider } from '@bonyad/ravand/app'
import { type ReactNode, useState } from 'react'

import { errors } from '../../errors'

const SUSPEND_KEYS_STORAGE_KEY = 'hanichi-admin:suspend-character-keys'

function readSuspendCharacterKeys() {
  try {
    return window.localStorage.getItem(SUSPEND_KEYS_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function PanelProvider({ children }: { children: ReactNode }) {
  const [suspendCharacterKeys, setSuspendCharacterKeys] = useState(
    readSuspendCharacterKeys,
  )

  function handleSuspendChange(next: boolean) {
    setSuspendCharacterKeys(next)
    try {
      window.localStorage.setItem(SUSPEND_KEYS_STORAGE_KEY, String(next))
    } catch {
      // Ignore storage quota or privacy-mode failures.
    }
  }

  return (
    <RavandProvider
      errors={errors}
      locale="fa-IR"
      dir="rtl"
      hotkeys={{
        suspendCharacterKeys,
        onSuspendCharacterKeysChange: handleSuspendChange,
      }}
    >
      {children}
    </RavandProvider>
  )
}
