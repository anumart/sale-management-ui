import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type StatCardVariant = 'theme' | 'accent' | 'primary' | 'warning' | 'plain'

/**
 * Every variant is the same white card; the variant only colors the icon chip.
 * Class names are written out in full so Tailwind can see them.
 */
const chipClass: Record<StatCardVariant, string> = {
  theme: 'grad-theme text-on-theme shadow-theme',
  accent: 'grad-accent text-on-accent',
  primary: 'grad-primary text-on-primary shadow-primary',
  warning: 'grad-warning text-on-warning',
  plain: 'bg-theme-soft text-theme-fg',
}

export interface StatCardProps {
  label: string
  value: ReactNode
  /** Small line under the value */
  hint?: ReactNode
  icon: ReactNode
  /** Page the card opens; omit for a static card */
  to?: string
  variant?: StatCardVariant
}

export function StatCard({ label, value, hint, icon, to, variant = 'plain' }: StatCardProps) {
  const className = cn('block min-w-0 rounded-card glass p-6 text-ink shadow-card xl:p-7', to && 'transition-transform duration-200 hover:-translate-y-0.5')
  const body = (
    <>
      <div className="flex items-center gap-3.5">
        <span className={cn('grid size-12 shrink-0 place-items-center rounded-full [&>svg]:size-6', chipClass[variant])}>
          {icon}
        </span>
        <h3 className="min-w-0 flex-1 truncate text-base font-semibold">{label}</h3>
      </div>
      <p className="mt-5 truncate text-stat font-medium tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </>
  )
  return to ? (
    <Link to={to} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}
