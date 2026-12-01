import { create } from 'zustand'
import { diffChanges, logAudit } from '@/features/audit/store'
import { loadSaved, saveLocal } from '@/lib/localState'

const STORAGE_KEY = 'line-config'

/**
 * LINE OA settings (SPEC §3.7). Secrets are write-only: the mock keeps just the last 4 characters to show a mask,
 * the way the API never sends them back.
 */
export interface LineConfig {
  enabled: boolean
  messagingChannelId: string
  messagingSecretTail: string
  messagingTokenTail: string
  loginChannelId: string
  loginSecretTail: string
  basicId: string
  appBaseUrl: string
}

export interface LineSecrets {
  messagingSecret: string
  messagingToken: string
  loginSecret: string
}

const initial: LineConfig = {
  enabled: true,
  messagingChannelId: '2001234567',
  messagingSecretTail: 'a1f4',
  messagingTokenTail: '9xQz',
  loginChannelId: '2007654321',
  loginSecretTail: '7c2e',
  basicId: '@bangkokflower',
  appBaseUrl: 'https://app.example.com',
}

const labels = {
  enabled: 'เปิดการส่ง LINE',
  messagingChannelId: 'Messaging API Channel ID',
  loginChannelId: 'LINE Login Channel ID',
  basicId: 'Basic ID',
  appBaseUrl: 'App base URL',
}

const secretFields: [keyof LineSecrets, keyof LineConfig, string][] = [
  ['messagingSecret', 'messagingSecretTail', 'Messaging API Channel secret'],
  ['messagingToken', 'messagingTokenTail', 'Channel access token'],
  ['loginSecret', 'loginSecretTail', 'LINE Login Channel secret'],
]

interface LineConfigState {
  config: LineConfig
  /** An empty secret keeps the stored one. Returns whether anything changed. */
  save: (next: LineConfig, secrets: LineSecrets) => boolean
}

export const useLineConfigStore = create<LineConfigState>((set, get) => ({
  config: loadSaved(STORAGE_KEY, initial, (v) => typeof (v as LineConfig).enabled === 'boolean'),
  save: (next, secrets) => {
    const before = get().config
    const config = { ...next }
    const changes = diffChanges(before, next, labels)
    for (const [secret, tail, label] of secretFields) {
      if (!secrets[secret]) continue
      Object.assign(config, { [tail]: secrets[secret].slice(-4) })
      changes.push({ field: secret, label, from: '••••', to: '••••' })
    }
    if (!changes.length) return false
    set({ config })
    saveLocal(STORAGE_KEY, config)
    logAudit({ action: 'update', entityType: 'LineChannelConfig', entityLabel: 'LINE OA', summary: 'แก้ค่า LINE OA', changes })
    return true
  },
}))
