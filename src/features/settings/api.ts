import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '@/lib/http'
import { defaultSettings, settingDefinitions, type SettingKey, type Settings } from './definitions'

export interface SettingDto {
  key: string
  group: string
  value: number | string
  defaultValue: number | string
  unit: string
  min: number | string
  max: number | string
}

export const settingKeys = {
  all: ['settings'] as const,
}

/** Projects the API SettingDto[] array into the typed Settings map, falling back to defaultSettings per key. */
export function toSettings(items?: readonly SettingDto[] | null): Settings {
  const result: Settings = { ...defaultSettings }
  if (!items) return result
  const byKey = new Map(items.map((item) => [item.key, Number(item.value)]))
  for (const def of settingDefinitions) {
    const val = byKey.get(def.key)
    if (val !== undefined && Number.isFinite(val)) {
      result[def.key] = val
    }
  }
  return result
}

export const settingsApi = {
  list: () => http.get<SettingDto[]>('/settings').then((r) => r.data),
  update: (values: Partial<Record<SettingKey, number>>) =>
    http.put<SettingDto[]>('/settings', { values }).then((r) => r.data),
}

export const useSettingsQuery = () =>
  useQuery({
    queryKey: settingKeys.all,
    queryFn: settingsApi.list,
    select: toSettings,
    staleTime: 60_000,
  })

/** Returns current system settings for any signed-in role, falling back to defaultSettings while loading or on error. */
export function useSettings(): Settings {
  const { data } = useSettingsQuery()
  return data ?? defaultSettings
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: settingsApi.update,
    onSuccess: (updated) => {
      qc.setQueryData(settingKeys.all, updated)
      void qc.invalidateQueries({ queryKey: settingKeys.all })
    },
  })
}
