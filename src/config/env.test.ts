import { describe, expect, it } from 'vitest'
import { matchApiGroup, normalizeRequestPath, parseRealApiGroups, shouldUseRealApi } from './env'

describe('parseRealApiGroups', () => {
  it('returns an empty set when undefined or blank', () => {
    expect(parseRealApiGroups(undefined).size).toBe(0)
    expect(parseRealApiGroups('').size).toBe(0)
    expect(parseRealApiGroups(' ,  , ').size).toBe(0)
  })

  it('parses known groups with trimming, lowercasing, and ignoring unknown entries', () => {
    expect([...parseRealApiGroups(' auth , USERS,unknown, settings ')]).toEqual(['auth', 'users', 'settings'])
    expect([...parseRealApiGroups('Catalog')]).toEqual(['catalog'])
  })
})

describe('normalizeRequestPath', () => {
  it('strips origin, query string, /api prefix, and trailing slash', () => {
    expect(normalizeRequestPath('http://localhost:5120/me?foo=1')).toBe('/me')
    expect(normalizeRequestPath('/api/auth/login')).toBe('/auth/login')
    expect(normalizeRequestPath('/settings/')).toBe('/settings')
    expect(normalizeRequestPath('users')).toBe('/users')
  })
})

describe('matchApiGroup', () => {
  it('matches auth group accurately without catching /media or /me/line', () => {
    expect(matchApiGroup('/auth/login')).toBe('auth')
    expect(matchApiGroup('/auth/refresh')).toBe('auth')
    expect(matchApiGroup('/me')).toBe('auth')
    expect(matchApiGroup('/me/')).toBe('auth')
    expect(matchApiGroup('/me?include=1')).toBe('auth')

    expect(matchApiGroup('/media')).toBeNull()
    expect(matchApiGroup('/media/123')).toBeNull()
    expect(matchApiGroup('/me/line')).toBeNull()
    expect(matchApiGroup('/me/jobs')).toBeNull()
    expect(matchApiGroup('/author')).toBeNull()
  })

  it('matches users group for /users and subpaths only', () => {
    expect(matchApiGroup('/users')).toBe('users')
    expect(matchApiGroup('/users?page=1&limit=20')).toBe('users')
    expect(matchApiGroup('/users/lookup?role=driver')).toBe('users')
    expect(matchApiGroup('/users/abc-123/reset-password')).toBe('users')

    expect(matchApiGroup('/user')).toBeNull()
    expect(matchApiGroup('/userships')).toBeNull()
  })

  it('matches settings group while keeping /settings/line* mocked', () => {
    expect(matchApiGroup('/settings')).toBe('settings')
    expect(matchApiGroup('/settings/')).toBe('settings')
    expect(matchApiGroup('/settings?section=general')).toBe('settings')

    expect(matchApiGroup('/settings/line')).toBeNull()
    expect(matchApiGroup('/settings/line/config')).toBeNull()
    expect(matchApiGroup('/settings-other')).toBeNull()
  })

  it('matches catalog group for its five path roots and their subpaths only', () => {
    expect(matchApiGroup('/categories')).toBe('catalog')
    expect(matchApiGroup('/categories?kind=raw_material')).toBe('catalog')
    expect(matchApiGroup('/material-families')).toBe('catalog')
    expect(matchApiGroup('/material-families/abc')).toBe('catalog')
    expect(matchApiGroup('/raw-materials?page=1&limit=20')).toBe('catalog')
    expect(matchApiGroup('/raw-materials/abc')).toBe('catalog')
    expect(matchApiGroup('/raw-materials/abc/suppliers')).toBe('catalog')
    expect(matchApiGroup('/raw-materials/abc/bill-of-material')).toBe('catalog')
    expect(matchApiGroup('/finished-goods')).toBe('catalog')
    expect(matchApiGroup('/finished-goods/abc/bom-versions')).toBe('catalog')
    expect(matchApiGroup('/bom-versions/abc')).toBe('catalog')
    expect(matchApiGroup('/bom-versions/abc/activate')).toBe('catalog')
    expect(matchApiGroup('/api/raw-materials')).toBe('catalog')

    expect(matchApiGroup('/raw-materials-stock')).toBeNull()
    expect(matchApiGroup('/categoriesx')).toBeNull()
    expect(matchApiGroup('/suppliers/abc/raw-materials')).not.toBe('catalog')
    expect(matchApiGroup('/inventory/raw-materials')).toBeNull()
    expect(matchApiGroup('/finished-goods-batches')).toBeNull()
    expect(matchApiGroup('/suppliers')).not.toBe('catalog')
  })

  it('matches procurement group for suppliers and supplier routes only (ใบงาน C2)', () => {
    expect([...parseRealApiGroups('catalog, Procurement')]).toEqual(['catalog', 'procurement'])
    expect(matchApiGroup('/suppliers')).toBe('procurement')
    expect(matchApiGroup('/suppliers?search=a&page=1')).toBe('procurement')
    expect(matchApiGroup('/suppliers/abc')).toBe('procurement')
    expect(matchApiGroup('/suppliers/abc/routes')).toBe('procurement')
    expect(matchApiGroup('/suppliers/abc/raw-materials')).toBe('procurement')
    expect(matchApiGroup('/suppliers/abc/raw-materials/rm-1')).toBe('procurement')
    expect(matchApiGroup('/supplier-routes')).toBe('procurement')
    expect(matchApiGroup('/supplier-routes/abc')).toBe('procurement')
    expect(matchApiGroup('/api/suppliers/abc')).toBe('procurement')

    // Transactions stay mock; the raw-material offers view belongs to catalog
    expect(matchApiGroup('/purchase-plans')).toBeNull()
    expect(matchApiGroup('/purchase-plans/abc/suppliers')).toBeNull()
    expect(matchApiGroup('/purchase-plans/abc/suppliers/sup-1/lines')).toBeNull()
    expect(matchApiGroup('/purchase-orders')).toBeNull()
    expect(matchApiGroup('/purchase-orders/abc/cancel')).toBeNull()
    expect(matchApiGroup('/raw-materials/abc/suppliers')).toBe('catalog')
    expect(matchApiGroup('/suppliers-x')).toBeNull()
    expect(matchApiGroup('/supplier-routesx')).toBeNull()
  })

  it('matches sales group for customers, sku-maps and consignment routes only (ใบงาน C3)', () => {
    expect([...parseRealApiGroups('catalog, Sales')]).toEqual(['catalog', 'sales'])
    expect(matchApiGroup('/customers')).toBe('sales')
    expect(matchApiGroup('/customers?search=a&type=direct&page=1')).toBe('sales')
    expect(matchApiGroup('/customers/abc')).toBe('sales')
    expect(matchApiGroup('/customers/abc/sku-maps')).toBe('sales')
    expect(matchApiGroup('/customers/abc/sku-maps/A%2FB%20%231')).toBe('sales')
    expect(matchApiGroup('/consignment-routes')).toBe('sales')
    expect(matchApiGroup('/consignment-routes?runsOn=1')).toBe('sales')
    expect(matchApiGroup('/consignment-routes/abc')).toBe('sales')
    expect(matchApiGroup('/api/customers/abc')).toBe('sales')

    // Sales transactions stay mock
    expect(matchApiGroup('/customer-orders')).toBeNull()
    expect(matchApiGroup('/customer-orders/abc/confirm')).toBeNull()
    expect(matchApiGroup('/consignment-estimates')).toBeNull()
    expect(matchApiGroup('/consignment-estimates/abc')).toBeNull()
    expect(matchApiGroup('/consignment-visits')).toBeNull()
    expect(matchApiGroup('/customersx')).toBeNull()
    expect(matchApiGroup('/consignment-routesx')).toBeNull()

    const salesOnly = parseRealApiGroups('sales')
    expect(shouldUseRealApi('/customers/abc/sku-maps', { useMock: true, realApiGroups: salesOnly })).toBe(true)
    expect(shouldUseRealApi('/customer-orders', { useMock: true, realApiGroups: salesOnly })).toBe(false)
    expect(shouldUseRealApi('/consignment-estimates', { useMock: true, realApiGroups: salesOnly })).toBe(false)
  })

  it('matches logistics group for vehicles and vehicle routes only (ใบงาน C5)', () => {
    expect([...parseRealApiGroups('procurement, Logistics')]).toEqual(['procurement', 'logistics'])
    expect(matchApiGroup('/vehicles')).toBe('logistics')
    expect(matchApiGroup('/vehicles?search=VH&isActive=true&page=1')).toBe('logistics')
    expect(matchApiGroup('/vehicles/abc')).toBe('logistics')
    expect(matchApiGroup('/vehicle-routes')).toBe('logistics')
    expect(matchApiGroup('/vehicle-routes?isActive=true&runsOn=1')).toBe('logistics')
    expect(matchApiGroup('/vehicle-routes/abc')).toBe('logistics')
    expect(matchApiGroup('/vehicle-routes/abc/stops')).toBe('logistics')
    expect(matchApiGroup('/vehicle-routes/abc/stops/reorder')).toBe('logistics')
    expect(matchApiGroup('/vehicle-routes/abc/stops/st-1')).toBe('logistics')
    expect(matchApiGroup('/api/vehicles/abc')).toBe('logistics')

    // Run sheets, delivery sheets, day load and driver jobs stay mock
    expect(matchApiGroup('/vehicle-run-sheets')).toBeNull()
    expect(matchApiGroup('/vehicle-run-sheets/generate')).toBeNull()
    expect(matchApiGroup('/vehicle-run-sheets/abc/stops/st-1/save-receipt')).toBeNull()
    expect(matchApiGroup('/delivery-sheets')).toBeNull()
    expect(matchApiGroup('/delivery-sheets/abc/print')).toBeNull()
    expect(matchApiGroup('/logistics/day-load')).toBeNull()
    expect(matchApiGroup('/me/jobs')).toBeNull()
    expect(matchApiGroup('/vehicle')).toBeNull()
    expect(matchApiGroup('/vehiclesx')).toBeNull()
    expect(matchApiGroup('/vehicle-routesx')).toBeNull()

    const logisticsOnly = parseRealApiGroups('logistics')
    expect(shouldUseRealApi('/vehicle-routes/abc/stops/reorder', { useMock: true, realApiGroups: logisticsOnly })).toBe(true)
    expect(shouldUseRealApi('/vehicle-run-sheets', { useMock: true, realApiGroups: logisticsOnly })).toBe(false)
    expect(shouldUseRealApi('/suppliers', { useMock: true, realApiGroups: logisticsOnly })).toBe(false)
  })
})

describe('production group (ใบงาน C6)', () => {
  it('matches production lines only, never production orders, demand or LOTs', () => {
    expect([...parseRealApiGroups('catalog, Production')]).toEqual(['catalog', 'production'])
    expect(matchApiGroup('/production-lines')).toBe('production')
    expect(matchApiGroup('/production-lines?status=maintenance&page=1&limit=10')).toBe('production')
    expect(matchApiGroup('/production-lines/abc')).toBe('production')
    expect(matchApiGroup('/production-lines/abc/maintenance')).toBe('production')
    expect(matchApiGroup('/production-lines/abc/end-maintenance')).toBe('production')
    expect(matchApiGroup('/api/production-lines/abc/maintenance')).toBe('production')

    expect(matchApiGroup('/production-orders')).toBeNull()
    expect(matchApiGroup('/production-orders/x/start')).toBeNull()
    expect(matchApiGroup('/production/demand')).toBeNull()
    expect(matchApiGroup('/production')).toBeNull()
    expect(matchApiGroup('/production-linesx')).toBeNull()
    expect(matchApiGroup('/lots')).toBeNull()
    expect(matchApiGroup('/finished-goods-batches')).toBeNull()

    const productionOnly = parseRealApiGroups('production')
    expect(shouldUseRealApi('/production-lines/abc/end-maintenance', { useMock: true, realApiGroups: productionOnly })).toBe(true)
    expect(shouldUseRealApi('/production-orders', { useMock: true, realApiGroups: productionOnly })).toBe(false)
  })
})

describe('shouldUseRealApi', () => {
  it('routes every request to real API when VITE_USE_MOCK=false', () => {
    const empty = new Set<'auth' | 'users' | 'settings'>()
    expect(shouldUseRealApi('/notifications', { useMock: false, realApiGroups: empty })).toBe(true)
    expect(shouldUseRealApi('/settings/line', { useMock: false, realApiGroups: empty })).toBe(true)
    expect(shouldUseRealApi('/media', { useMock: false, realApiGroups: empty })).toBe(true)
  })

  it('keeps every request mocked when VITE_USE_MOCK=true and VITE_REAL_API is empty', () => {
    const empty = new Set<'auth' | 'users' | 'settings'>()
    expect(shouldUseRealApi('/auth/login', { useMock: true, realApiGroups: empty })).toBe(false)
    expect(shouldUseRealApi('/me', { useMock: true, realApiGroups: empty })).toBe(false)
    expect(shouldUseRealApi('/users', { useMock: true, realApiGroups: empty })).toBe(false)
    expect(shouldUseRealApi('/settings', { useMock: true, realApiGroups: empty })).toBe(false)
  })

  it('routes only selected groups to real API when VITE_USE_MOCK=true', () => {
    const authOnly = parseRealApiGroups('auth')
    expect(shouldUseRealApi('/auth/login', { useMock: true, realApiGroups: authOnly })).toBe(true)
    expect(shouldUseRealApi('/me', { useMock: true, realApiGroups: authOnly })).toBe(true)
    expect(shouldUseRealApi('/media', { useMock: true, realApiGroups: authOnly })).toBe(false)
    expect(shouldUseRealApi('/users', { useMock: true, realApiGroups: authOnly })).toBe(false)
    expect(shouldUseRealApi('/settings', { useMock: true, realApiGroups: authOnly })).toBe(false)

    const settingsOnly = parseRealApiGroups('settings')
    expect(shouldUseRealApi('/settings', { useMock: true, realApiGroups: settingsOnly })).toBe(true)
    expect(shouldUseRealApi('/settings/line', { useMock: true, realApiGroups: settingsOnly })).toBe(false)
    expect(shouldUseRealApi('/settings/line/test', { useMock: true, realApiGroups: settingsOnly })).toBe(false)

    const catalogOnly = parseRealApiGroups('catalog')
    expect(shouldUseRealApi('/raw-materials', { useMock: true, realApiGroups: catalogOnly })).toBe(true)
    expect(shouldUseRealApi('/bom-versions/abc/activate', { useMock: true, realApiGroups: catalogOnly })).toBe(true)
    expect(shouldUseRealApi('/suppliers', { useMock: true, realApiGroups: catalogOnly })).toBe(false)
    expect(shouldUseRealApi('/users', { useMock: true, realApiGroups: catalogOnly })).toBe(false)
  })
})
