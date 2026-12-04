const KNOWN_API_GROUPS = ['auth', 'users', 'settings', 'catalog', 'procurement', 'sales', 'logistics', 'production'] as const

export type ApiGroup = (typeof KNOWN_API_GROUPS)[number]

const KNOWN_GROUP_SET: ReadonlySet<string> = new Set(KNOWN_API_GROUPS)

/** Path roots owned by the catalog group (API.md §2): each root plus every subpath. */
const CATALOG_ROOTS = ['/categories', '/material-families', '/raw-materials', '/finished-goods', '/bom-versions'] as const

/**
 * Path roots owned by the procurement group (API.md §4, ใบงาน C2): suppliers, their routes and offers only.
 * Purchase plans / purchase orders are transactions that stay mock (not covered here).
 * Real mode needs `catalog` switched on too: offers reference raw-material GUIDs from the catalog API.
 */
const PROCUREMENT_ROOTS = ['/suppliers', '/supplier-routes'] as const

/**
 * Path roots owned by the sales group (ใบงาน C3): customers (with their sku-maps) and consignment routes only.
 * Customer orders, consignment estimates/visits are transactions that stay mock — `/customer-orders` and
 * `/consignment-estimates` do not start with `/customers/` or `/consignment-routes/`, so they are not covered.
 * Real mode needs `catalog` switched on too: sku-maps reference finished-good GUIDs from the catalog API.
 */
const SALES_ROOTS = ['/customers', '/consignment-routes'] as const

/**
 * Path roots owned by the logistics group (ใบงาน C5): vehicles and vehicle routes (with their stops) only.
 * Never use the bare prefix `/vehicle`: it would also catch `/vehicle-run-sheets/*`, which stays mock together with
 * `/delivery-sheets/*`, `/logistics/day-load` and `/me/jobs`.
 * Real mode needs `procurement` switched on too: stops point at supplier-route GUIDs and their names are read through
 * the supplier API (there is no list of every supplier route, จ-1).
 */
const LOGISTICS_ROOTS = ['/vehicles', '/vehicle-routes'] as const

/**
 * Path roots owned by the production group (ใบงาน C6): production lines (incl. maintenance / end-maintenance) only.
 * Never use the bare prefix `/production` or `/production-`: they would also catch `/production/demand`,
 * `/production-orders/*`, which stay mock together with `/lots` and `/finished-goods-batches`.
 * Real mode needs `catalog` switched on too: compatibleFinishedGoodIds reference finished-good GUIDs from the catalog API.
 */
const PRODUCTION_ROOTS = ['/production-lines'] as const

/** Parses comma-separated VITE_REAL_API value into a set of known API groups. */
export function parseRealApiGroups(raw?: string): Set<ApiGroup> {
  const groups = new Set<ApiGroup>()
  if (!raw) return groups
  for (const part of raw.split(',')) {
    const name = part.trim().toLowerCase()
    if (KNOWN_GROUP_SET.has(name)) groups.add(name as ApiGroup)
  }
  return groups
}

/** Normalizes a request URL to a leading-slash path without origin, query string, /api prefix, or trailing slash. */
export function normalizeRequestPath(url?: string): string {
  const raw = (url ?? '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').replace(/^\/api(?=\/|$)/, '')
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '') : withSlash
}

/** Returns which real-API switch group owns a given request path, or null when it is not in a switchable group. */
export function matchApiGroup(url?: string): ApiGroup | null {
  const path = normalizeRequestPath(url)
  // auth: /auth/* and exact /me (must not match /media or /me/line)
  if (path === '/me' || path === '/auth' || path.startsWith('/auth/')) return 'auth'
  // users: /users and /users/*
  if (path === '/users' || path.startsWith('/users/')) return 'users'
  // settings: /settings (and subpaths) except /settings/line* which stays mock
  if (
    (path === '/settings' || path.startsWith('/settings/')) &&
    path !== '/settings/line' &&
    !path.startsWith('/settings/line/')
  ) {
    return 'settings'
  }
  // catalog: categories, material families, raw materials, finished goods (incl. their BOM versions) and /bom-versions/*
  if (CATALOG_ROOTS.some((root) => path === root || path.startsWith(`${root}/`))) return 'catalog'
  // procurement: /suppliers/* and /supplier-routes/* (not /purchase-plans or /purchase-orders)
  if (PROCUREMENT_ROOTS.some((root) => path === root || path.startsWith(`${root}/`))) return 'procurement'
  // sales: /customers/* (incl. sku-maps) and /consignment-routes/* (not orders, estimates or visits)
  if (SALES_ROOTS.some((root) => path === root || path.startsWith(`${root}/`))) return 'sales'
  // logistics: /vehicles/* and /vehicle-routes/* incl. stops (not run sheets, delivery sheets or day load)
  if (LOGISTICS_ROOTS.some((root) => path === root || path.startsWith(`${root}/`))) return 'logistics'
  // production: /production-lines/* incl. maintenance (not /production-orders, /production/demand or LOTs)
  if (PRODUCTION_ROOTS.some((root) => path === root || path.startsWith(`${root}/`))) return 'production'
  return null
}

/** Decides whether a single HTTP request should bypass mockAdapter and hit the real API (R24). */
export function shouldUseRealApi(
  url: string | undefined,
  options?: { useMock?: boolean; realApiGroups?: ReadonlySet<ApiGroup> },
): boolean {
  const useMock = options?.useMock ?? env.useMock
  if (!useMock) return true
  const groups = options?.realApiGroups ?? env.realApiGroups
  if (groups.size === 0) return false
  const group = matchApiGroup(url)
  return group !== null && groups.has(group)
}

/** Typed access to Vite env variables (see .env.example) */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:5120',
  useMock: (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false',
  /** Comma-separated path groups routed to the real API while VITE_USE_MOCK=true (empty = all mock). */
  realApiGroups: parseRealApiGroups(import.meta.env.VITE_REAL_API),
  /** Dev server only: open every page without logging in. A build always requires login. */
  skipLogin: import.meta.env.DEV && import.meta.env.VITE_SKIP_LOGIN === 'true',
}
