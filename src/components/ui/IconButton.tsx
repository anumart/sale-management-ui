import type { ComponentProps, ReactNode } from 'react'
import { endClickRing, startClickRing } from '@/lib/clickRing'
import { cn } from '@/lib/cn'
import { CountBadge } from './Badge'

export interface IconButtonProps extends ComponentProps<'button'> {
  /** Required: icon-only buttons need an accessible name */
  'aria-label': string
  icon: ReactNode
  /** Shows a count badge on the top-right edge; hidden when 0 */
  count?: number
}

/** Circular icon button used in the top bar (DESIGN.md §6.2). */
export function IconButton({ icon, count, className, type = 'button', onClick, onAnimationEnd, ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'btn-fx grid size-[44px] shrink-0 place-items-center xl:size-[40px] rounded-full border border-topbar-button-line bg-topbar-button-bg text-ink shadow-card',
        'hover:border-field-edge-active [&>svg]:size-5',
        className,
      )}
      {...props}
      onClick={(e) => {
        startClickRing(e)
        onClick?.(e)
      }}
      onAnimationEnd={(e) => {
        endClickRing(e)
        onAnimationEnd?.(e)
      }}
    >
      {icon}
      {!!count && <CountBadge count={count} className="absolute -top-1 -right-1" />}
    </button>
  )
}
