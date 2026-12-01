import { create } from 'zustand'
import { logAudit } from '@/features/audit/store'
import { defaultSettings, settingDefinitions, type Settings } from './definitions'

const STORAGE_KEY = 'settings'

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    // Start from the defaults so a setting added later still gets a value
    const values = { ...defaultSettings }
    for (const d of settingDefinitions) if (typeof saved.values?.[d.key] === 'number') values[d.key] = saved.values[d.key]
    return values
  } catch {
    return { ...defaultSettings }
  }
}

function persist(values: Settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ values }))
  } catch {
    // storage unavailable (private mode): the change just lasts for this session
  }
}

interface SettingsState {
  values: Settings
  /** Saves the values and writes one audit entry per key that changed. Returns how many changed. */
  save: (next: Settings) => number
}

/** System-wide business rules (definitions.ts), persisted in localStorage until there is a backend. */
export const useSettingsStore = create<SettingsState>((set, get) => ({
  values: load(),
  save: (next) => {
    const { values } = get()
    const changed = settingDefinitions.filter((d) => next[d.key] !== values[d.key])
    if (!changed.length) return 0
    set({ values: { ...next } })
    persist(next)
    for (const d of changed)
      logAudit({
        action: 'update',
        entityType: 'SystemSetting',
        entityId: d.key,
        entityLabel: d.label,
        summary: 'แก้ค่าเกณฑ์เตือน',
        changes: [{ field: d.key, label: d.label, from: `${values[d.key]} ${d.unit}`, to: `${next[d.key]} ${d.unit}` }],
      })
    return changed.length
  },
}))
