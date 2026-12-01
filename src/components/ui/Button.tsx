import type { ComponentProps } from 'react'
import { endClickRing, startClickRing } from '@/lib/clickRing'
import { cn } from '@/lib/cn'
import { CtaButton, type CtaButtonProps } from './CtaButton'
import { Spinner } from './Spinner'
import { Tooltip, type TooltipProps } from './Tooltip'

export type ButtonVariant = 'primary' | 'success' | 'warning' | 'info' | 'danger' | 'accent' | 'dark' | 'soft' | 'outline' | 'ghost' | 'cta'
export type ButtonSize = 'sm' | 'md' | 'lg'

type SolidVariant = Exclude<ButtonVariant, 'cta'>

/** Flat fills, one shade deeper on hover. The click ring is coral unless a variant sets `--btn-ring`. */
const variants: Record<SolidVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  success: 'bg-success text-on-success hover:bg-success-hover [--btn-ring:var(--color-success)]',
  // White by choice, though only about 2.3:1 on this orange (`on-warning` stays dark for other uses)
  warning: 'bg-warning text-white hover:bg-warning-hover [--btn-ring:var(--color-warning)]',
  info: 'bg-info text-on-info hover:bg-info-hover [--btn-ring:var(--color-info)]',
  accent: 'bg-accent text-on-accent hover:bg-accent-hover [--btn-ring:var(--color-accent)]',
  danger: 'bg-danger text-on-danger hover:bg-danger-hover [--btn-ring:var(--color-danger)]',
  dark: 'bg-btn-dark text-on-dark hover:bg-btn-dark-hover [--btn-ring:var(--color-btn-dark)]',
  soft: 'bg-bg text-ink hover:bg-fill-strong',
  outline: 'bg-field text-ink border-line-strong hover:bg-fill',
  ghost: 'btn-fx-flat bg-transparent text-ink hover:bg-bg',
}

/** `outlined`: intent-colored text with a 1px border of the same color at 30%, on a white field, tinted on hover. */
const outlinedVariants: Record<SolidVariant, string> = {
  primary: 'bg-field border-primary/30 text-primary-fg hover:bg-primary-soft',
  success: 'bg-field border-success/30 text-success-fg hover:bg-success-bg [--btn-ring:var(--color-success)]',
  warning: 'bg-field border-warning/30 text-warning-fg hover:bg-warning-bg [--btn-ring:var(--color-warning)]',
  info: 'bg-field border-info/30 text-info-fg hover:bg-info-bg [--btn-ring:var(--color-info)]',
  accent: 'bg-field border-accent/30 text-accent-dark hover:bg-accent-soft [--btn-ring:var(--color-accent)]',
  danger: 'bg-field border-danger/30 text-danger-fg hover:bg-danger-bg [--btn-ring:var(--color-danger)]',
  dark: 'bg-field border-btn-dark/30 text-btn-dark hover:bg-fill-strong [--btn-ring:var(--color-btn-dark)]',
  soft: variants.outline,
  outline: variants.outline,
  ghost: variants.ghost,
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm gap-1.5 [&_svg]:size-4',
  md: 'h-12 px-6 text-control gap-2 [&_svg]:size-5',
  lg: 'h-14 px-8 text-base gap-2.5 [&_svg]:size-5',
}

const iconSizes: Record<ButtonSize, string> = {
  sm: 'size-9 [&_svg]:size-5',
  md: 'size-12 [&_svg]:size-6',
  lg: 'size-14 [&_svg]:size-7',
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Square icon-only button — pass an aria-label */
  iconOnly?: boolean
  /** Make an icon-only button circular */
  round?: boolean
  loading?: boolean
  /** Outline version of the variant: colored border and text instead of a solid fill */
  outlined?: boolean
  /** Hover/focus label (use on icon-only buttons). Doubles as the aria-label when that isn't given. */
  tooltip?: string
  /** Tooltip alignment; defaults to `end` so labels on right-hand action buttons stay inside table scroll areas. */
  tooltipAlign?: TooltipProps['align']
  /** `cta` only: color of the icon circle and the hover fill */
  tone?: CtaButtonProps['tone']
  /** `cta` only: full width */
  wide?: boolean
  /** `cta` only: render a link */
  href?: string
  /** `cta` only: icon inside the circle (default: arrow) */
  icon?: CtaButtonProps['icon']
}

/** Standard button (DESIGN.md §6.9): pill-shaped, 14px radius for icon-only, one primary per area. */
export function Button({
  variant = 'primary',
  size = 'md',
  iconOnly,
  round,
  loading,
  outlined,
  disabled,
  className,
  children,
  type = 'button',
  tooltip,
  tooltipAlign = 'end',
  tone,
  wide,
  href,
  icon,
  onClick,
  onAnimationEnd,
  ...props
}: ButtonProps) {
  if (variant === 'cta') {
    return (
      <CtaButton {...props} {...{ tone, wide, href, icon, loading, disabled, type, className, onClick, onAnimationEnd }} size={size === 'sm' ? 'sm' : 'md'}>
        {children}
      </CtaButton>
    )
  }

  const button = (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center border border-transparent font-medium whitespace-nowrap',
        'btn-fx rounded-control',
        'disabled:cursor-not-allowed disabled:opacity-45',
        outlined ? outlinedVariants[variant] : variants[variant],
        iconOnly ? iconSizes[size] : sizes[size],
        round && 'rounded-full',
        className,
      )}
      aria-label={tooltip}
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
      {loading && <Spinner />}
      {children}
    </button>
  )
  return tooltip ? (
    <Tooltip content={tooltip} align={tooltipAlign}>
      {button}
    </Tooltip>
  ) : (
    button
  )
}
