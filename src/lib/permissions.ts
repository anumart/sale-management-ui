/**
 * Who may open and change what (SPEC §3.6). The one place for these rules in the UI — it only hides things;
 * the API must check every request again.
 */
import { useLocation } from '@tanstack/react-router'
import { useMe } from '@/features/auth/api'
import type { Role } from '@/features/users/types'

export type Access = 'edit' | 'view' | null
type Rule = Partial<Record<Role, Exclude<Access, null>>>

const office: Rule = { admin: 'edit', staff: 'edit' }
const adminOnly: Rule = { admin: 'edit' }
const withProductionView: Rule = { ...office, production: 'view' }
const everyone: Rule = { admin: 'edit', staff: 'edit', driver: 'edit', production: 'edit' }

/** Path prefix -> access. The longest prefix that matches wins; a path with no rule is open to the office only. */
const rules: Record<string, Rule> = {
  '/profile': everyone,
  '/ui-kit': everyone,
  '/my-jobs': { driver: 'view' },
  '/admin': adminOnly,
  '/logistics/run-sheets': { ...office, driver: 'view' },
  '/logistics/run-sheets/generate': office,
  '/logistics/delivery-sheets': { ...office, driver: 'view' },
  '/logistics/delivery-sheets/new': office,
  '/sales/visits': { ...office, driver: 'edit' },
  '/production': withProductionView,
  // Production staff work on orders (start, record, close) but never create them
  '/production/orders': { ...office, production: 'edit' },
  // Production staff may only switch a line to maintenance and back
  '/production/lines': withProductionView,
  '/catalog': withProductionView,
}

export function accessFor(role: Role, pathname: string): Access {
  if (/^\/logistics\/run-sheets\/[^/]+\/record-receipt/.test(pathname)) return office[role] ?? null
  const prefix = Object.keys(rules)
    .filter((p) => pathname === p || pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0]
  return (prefix ? rules[prefix] : office)[role] ?? null
}

export const homePath = (role: Role) => (role === 'driver' ? '/my-jobs' : role === 'production' ? '/production/orders' : '/')

/** The signed-in role; undefined only while /me loads */
export const useRole = () => useMe().data?.role

/** Whether the signed-in user may change data on the current page */
export function useCanEdit() {
  const role = useRole()
  const pathname = useLocation({ select: (l) => l.pathname })
  return !!role && accessFor(role, pathname) === 'edit'
}

/** A driver's user id (they see only their own documents); null for every other role */
export function useDriverId() {
  const me = useMe().data
  return me?.role === 'driver' ? me.id : null
}

/** admin or staff: sees prices and manages documents */
export function useIsOffice() {
  const role = useRole()
  return role === 'admin' || role === 'staff'
}
