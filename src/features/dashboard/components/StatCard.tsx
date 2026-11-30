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
  /** `sm` for a two-column group in a side column */
  size?: 'md' | 'sm'
}

export function StatCard({ label, value, hint, icon, to, variant = 'plain', size = 'md' }: StatCardProps) {
  const small = size === 'sm'
  const className = cn(
    'block min-w-0 rounded-card glass text-ink shadow-card',
    small ? 'p-3.5' : 'p-6 xl:p-7',
    to && 'transition-transform duration-200 hover:-translate-y-0.5',
  )
  const body = (
    <>
      <div className={cn('flex items-center', small ? 'gap-2' : 'gap-3.5')}>
        <span className={cn('grid shrink-0 place-items-center rounded-full', small ? 'size-9 [&>svg]:size-5' : 'size-12 [&>svg]:size-6', chipClass[variant])}>
          {icon}
        </span>
        <h3 className={cn('min-w-0 flex-1 font-semibold', small ? 'text-sm' : 'truncate text-base')}>{label}</h3>
      </div>
      <p className={cn('tracking-tight', small ? 'mt-2 text-title font-bold wrap-anywhere tabular-nums' : 'mt-5 truncate text-stat font-medium')}>{value}</p>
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
