import type { ComponentProps, ReactNode } from 'react'
import { IconArrowRight } from '@/components/icons'
import { cn } from '@/lib/cn'

/** Color of the icon circle and of the fill that grows from it on hover */
export type CtaTone = 'theme' | 'accent' | 'warning' | 'danger' | 'info'

export interface CtaButtonProps extends ComponentProps<'button'> {
  tone?: CtaTone
  size?: 'sm' | 'md'
  /** Full width */
  wide?: boolean
  /** Renders a link instead of a button */
  href?: string
  /** Icon inside the circle */
  icon?: ReactNode
  loading?: boolean
}

/** `<Button variant="cta">` (DESIGN.md §5); the styles are the `.cta` classes in index.css. */
export function CtaButton({
  tone = 'theme',
  size = 'md',
  wide,
  href,
  icon = <IconArrowRight />,
  loading,
  disabled,
  type = 'button',
  className,
  children,
  onClick,
  ...props
}: CtaButtonProps) {
  const inactive = disabled || loading
  const classes = cn('cta', `cta-${tone}`, size === 'sm' && 'cta-sm', wide && 'cta-wide', className)
  const content = (
    <>
      {loading && <span aria-hidden="true" className="cta-shine" />}
      <span aria-hidden="true" className="cta-fill" />
      <span className="cta-label">
        {children}
        {loading && (
          <span aria-hidden="true" className="cta-dots">
            <i />
            <i />
            <i />
          </span>
        )}
      </span>
      <span aria-hidden="true" className="cta-circle">
        {loading ? <span className="cta-core" /> : icon}
      </span>
    </>
  )

  if (href !== undefined) {
    return (
      <a
        {...(props as ComponentProps<'a'>)}
        // A link can't be disabled: without href it can't be followed or focused
        href={inactive ? undefined : href}
        role={inactive ? 'link' : undefined}
        aria-disabled={inactive || undefined}
        aria-busy={loading || undefined}
        onClick={inactive ? undefined : (onClick as ComponentProps<'a'>['onClick'])}
        className={classes}
      >
        {content}
      </a>
    )
  }
  return (
    <button {...props} type={type} disabled={inactive} aria-busy={loading || undefined} onClick={onClick} className={classes}>
      {content}
    </button>
  )
}
