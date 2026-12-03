import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as envModule from '@/config/env'
import { useAuditStore } from '@/features/audit/store'
import { authApi } from '@/features/auth/api'
import { DEMO_PASSWORD, initialUsers } from '@/features/users/mockData'
import { toApiError } from '@/lib/http'
import { session } from '@/lib/session'
import { settingKeys, settingsApi, toSettings, useSettings } from './api'
import { defaultSettings, settingDefinitions } from './definitions'
import { SettingsPage } from './SettingsPage'
import { useSettingsStore } from './store'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function SettingsProbe({ onValue }: { onValue: (v: ReturnType<typeof useSettings>) => void }) {
  const settings = useSettings()
  onValue(settings)
  return <div>{settings.expiryWarningDays}</div>
}

describe('settings API, mock handlers, fallback defaults, and SettingsPage', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    session.clear()
    useSettingsStore.setState({ values: { ...defaultSettings } })
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
    window.scrollTo = vi.fn()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.restoreAllMocks()
  })

  it('toSettings maps SettingDto[] (number or numeric string) and falls back to defaults', () => {
    const mapped = toSettings([
      { key: 'wasteWarnPercent', group: 'sales', value: '12', defaultValue: 10, unit: '%', min: 0, max: 100 },
      { key: 'expiryWarningDays', group: 'inventory', value: 14, defaultValue: 7, unit: 'วัน', min: 0, max: 60 },
      { key: 'lotShelfLifeDays', group: 'inventory', value: 7, defaultValue: 7, unit: 'วัน', min: 1, max: 30 },
    ])
    expect(mapped.wasteWarnPercent).toBe(12)
    expect(mapped.expiryWarningDays).toBe(14)
    expect(mapped.wasteDangerPercent).toBe(defaultSettings.wasteDangerPercent)
    expect(mapped.lowYieldPercent).toBe(defaultSettings.lowYieldPercent)
  })

  it('supports mock GET/PUT /settings, writes mock audit, rejects invalid ranges/cross-rule (400), and allows staff/driver GET', async () => {
    const admin = initialUsers[0]
    const adminLogin = await authApi.login({ phone: admin.phone, password: DEMO_PASSWORD })
    session.start(adminLogin, false)

    const initial = await settingsApi.list()
    expect(initial.length).toBe(settingDefinitions.length)

    // Valid update persists and writes SystemSetting audit log
    const beforeAuditCount = useAuditStore.getState().logs.filter((l) => l.entityType === 'SystemSetting').length
    const updated = await settingsApi.update({ ...defaultSettings, expiryWarningDays: 14 })
    expect(toSettings(updated).expiryWarningDays).toBe(14)
    const afterAuditCount = useAuditStore.getState().logs.filter((l) => l.entityType === 'SystemSetting').length
    expect(afterAuditCount).toBe(beforeAuditCount + 1)

    // Out of range -> 400 VALIDATION_ERROR
    let rangeErr: unknown
    try {
      await settingsApi.update({ ...defaultSettings, expiryWarningDays: 999 })
    } catch (e) {
      rangeErr = e
    }
    expect(toApiError(rangeErr).status).toBe(400)
    expect(toApiError(rangeErr).fieldErrors.expiryWarningDays).toBeDefined()

    // Cross-rule wasteDangerPercent <= wasteWarnPercent -> 400 VALIDATION_ERROR
    let crossErr: unknown
    try {
      await settingsApi.update({ ...defaultSettings, wasteWarnPercent: 20, wasteDangerPercent: 20 })
    } catch (e) {
      crossErr = e
    }
    expect(toApiError(crossErr).status).toBe(400)
    expect(toApiError(crossErr).fieldErrors.wasteDangerPercent).toContain('ต้องมากกว่าค่าเตือน')

    // Driver can GET /settings (200) but cannot PUT (403)
    const driver = initialUsers.find((u) => u.role === 'driver')!
    const driverLogin = await authApi.login({ phone: driver.phone, password: DEMO_PASSWORD })
    session.start(driverLogin, false)

    const driverRead = await settingsApi.list()
    expect(toSettings(driverRead).expiryWarningDays).toBe(14)

    let forbiddenErr: unknown
    try {
      await settingsApi.update({ ...defaultSettings, expiryWarningDays: 10 })
    } catch (e) {
      forbiddenErr = e
    }
    expect(toApiError(forbiddenErr).status).toBe(403)
  })

  it('useSettings returns defaultSettings while loading or when the query fails', async () => {
    vi.spyOn(settingsApi, 'list').mockRejectedValue(new Error('boom'))
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    let seen = defaultSettings

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <SettingsProbe onValue={(v) => (seen = v)} />
        </QueryClientProvider>,
      )
    })
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(seen).toEqual(defaultSettings)
  })

  it('SettingsPage hides mock audit history and shows notice when settings uses real API', async () => {
    vi.spyOn(envModule, 'shouldUseRealApi').mockReturnValue(true)
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    qc.setQueryData(
      settingKeys.all,
      settingDefinitions.map((d) => ({
        key: d.key,
        group: d.group,
        value: d.defaultValue,
        defaultValue: d.defaultValue,
        unit: d.unit,
        min: d.min,
        max: d.max,
      })),
    )

    const rootRoute = createRootRoute({ component: SettingsPage })
    const testRouter = createRouter({
      routeTree: rootRoute,
      history: createMemoryHistory({ initialEntries: ['/admin/settings'] }),
    })

    await act(async () => {
      root.render(
        <QueryClientProvider client={qc}>
          <RouterProvider router={testRouter} />
        </QueryClientProvider>,
      )
    })
    await act(async () => {
      await testRouter.load()
    })

    expect(container.textContent).toContain('ประวัติการแก้ค่ายังไม่เปิดใช้งานกับระบบจริง')
    expect(container.querySelector('table')).toBeNull()
  })
})
