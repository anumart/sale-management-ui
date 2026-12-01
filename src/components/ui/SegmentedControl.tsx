import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { spring, useTabIndicator } from './useTabIndicator'

/** A filter in a `ListToolbar`: on phones it spans the width with equal, touch-sized segments */
export const listFilterClass = 'max-sm:flex max-sm:w-full max-sm:**:data-seg:h-11 max-sm:**:data-seg:flex-1 max-sm:**:data-seg:px-2'

export interface SegmentedControlProps<V extends string> {
  value: V
  /** `count` shows a badge after the label (plain variants only) */
  options: { value: V; label: ReactNode; count?: number }[]
  onChange: (value: V) => void
  /**
   * dark  – pill outline, active item white (notification tabs)
   * ink   – pill outline, an ink pill slides to the active item, its count turns coral (list filters)
   * light – tinted track, active item white with field-accent text (a choice inside a form)
   * mask  – green pill slides to the active item; labels turn dark exactly at its edge (filters in cards)
   * aurora – glass track; the active item slides in wearing the spinning light ring of SectionTabs `aurora`
   */
  variant?: 'dark' | 'light' | 'ink' | 'mask' | 'aurora'
  size?: 'sm' | 'md'
  'aria-label'?: string
  className?: string
}

export function SegmentedControl<V extends string>({ variant = 'dark', ...props }: SegmentedControlProps<V>) {
  // More choices than a phone is wide: the row scrolls instead of pushing the page
  if (variant === 'mask')
    return (
      <div className="no-scrollbar max-w-full min-w-0 overflow-x-auto">
        <MaskSegmentedControl {...props} />
      </div>
    )
  if (variant === 'aurora') return <AuroraSegmentedControl {...props} />
  if (variant === 'ink') return <InkSegmentedControl {...props} />
  return <PlainSegmentedControl variant={variant} {...props} />
}

const inkEase = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * Same technique as `MaskSegmentedControl`: the row is drawn twice and the ink copy is clipped to the active item,
 * so text and counts change color exactly at the edge of the sliding pill. Both rows must lay out identically,
 * so the active label is thickened with a text stroke instead of a heavier weight.
 */
function InkSegmentedControl<V extends string>({ value, options, onChange, size = 'md', className, ...aria }: Omit<SegmentedControlProps<V>, 'variant'>) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const { trackRef, itemRefs, rects, shown, ready } = useTabIndicator(index, options.length)
  const rect = rects?.[shown]
  const itemClass = cn('inline-flex items-center justify-center gap-1.5 rounded-full px-4 font-normal whitespace-nowrap', size === 'sm' ? 'h-8 text-sm' : 'h-9 text-control')
  const content = (o: (typeof options)[number], countClass: string) => (
    <>
      {o.label}
      {o.count !== undefined && <span className={cn('min-w-5 rounded-full px-1.5 text-xs leading-5 font-semibold tabular-nums', countClass)}>{o.count}</span>}
    </>
  )

  return (
    <div ref={trackRef} role="radiogroup" {...aria} className={cn('relative inline-flex gap-0.5 rounded-full glass p-1 shadow-card', className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            itemRefs.current[i] = el
          }}
          data-seg
          type="button"
          role="radio"
          aria-checked={i === index}
          onClick={() => onChange(o.value)}
          className={cn(
            itemClass,
            'text-ink-2 transition-[background-color,color,transform] duration-300 ease-smooth hover:bg-fill hover:text-ink focus-visible:outline-offset-1 active:scale-95',
          )}
        >
          {content(o, 'bg-fill text-ink-2')}
        </button>
      ))}
      {rect && (
        // The shadow sits on a wrapper: on the clipped layer itself it would be cut off
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 drop-shadow-[0_3px_6px_rgb(27_29_46/0.28)]">
          <div
            className="absolute inset-0 flex gap-0.5 rounded-full bg-primary p-1 text-on-primary [-webkit-text-stroke:0.35px_currentColor] motion-reduce:transition-none!"
            style={{
              clipPath: `inset(4px ${rect.right}px 4px ${rect.left}px round 999px)`,
              transition: ready ? `clip-path 520ms ${inkEase}` : 'none',
            }}
          >
            {options.map((o) => (
              <span key={o.value} data-seg className={itemClass}>
                {content(o, 'bg-theme text-on-theme')}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function PlainSegmentedControl<V extends string>({
  value,
  options,
  onChange,
  variant,
  size = 'md',
  className,
  ...aria
}: SegmentedControlProps<V> & { variant: 'dark' | 'light' }) {
  return (
    <div
      role="radiogroup"
      {...aria}
      className={cn(
        'inline-flex gap-0.5 p-1',
        variant === 'light' ? 'rounded-control bg-field-tint' : 'rounded-full glass shadow-card',
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            data-seg
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 px-4 font-normal whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 ease-smooth active:scale-95',
              size === 'sm' ? 'h-8 text-sm' : 'h-9 text-control',
              variant === 'light' ? 'rounded-[calc(var(--radius-control)-4px)]' : 'rounded-full',
              active
                ? cn('font-semibold shadow-seg', variant === 'light' ? 'bg-field text-field-accent' : 'bg-seg-on text-seg-on-ink')
                : 'text-ink-2 hover:text-ink',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={cn('min-w-5 rounded-full px-1.5 text-xs leading-5 font-semibold tabular-nums', active ? 'bg-theme text-on-theme' : 'bg-fill text-ink-2')}>
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Same technique as SectionTabs `mask`: the row is drawn twice and the copy on the green gradient is clipped to the active item. */
function MaskSegmentedControl<V extends string>({ value, options, onChange, size = 'md', className, ...aria }: Omit<SegmentedControlProps<V>, 'variant'>) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const { trackRef, itemRefs, rects, shown, ready } = useTabIndicator(index, options.length)
  const rect = rects?.[shown]
  const itemClass = cn('inline-flex items-center rounded-full px-4 font-normal whitespace-nowrap', size === 'sm' ? 'h-8 text-sm' : 'h-9 text-control')

  return (
    <div ref={trackRef} role="radiogroup" {...aria} className={cn('relative inline-flex gap-0.5 rounded-full glass p-1 shadow-card', className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            itemRefs.current[i] = el
          }}
          type="button"
          role="radio"
          aria-checked={i === index}
          onClick={() => onChange(o.value)}
          className={cn(itemClass, 'text-ink-2 transition-colors duration-200 hover:text-ink active:scale-95')}
        >
          {o.label}
        </button>
      ))}
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex gap-0.5 rounded-full grad-primary p-1 text-on-primary motion-reduce:transition-none"
          style={{
            clipPath: `inset(4px ${rect.right}px 4px ${rect.left}px round 999px)`,
            transition: ready ? `clip-path 560ms ${spring}` : 'none',
          }}
        >
          {options.map((o) => (
            <span key={o.value} className={itemClass}>
              {o.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Same look as SectionTabs `aurora`: a ring-and-face indicator slides between the items. */
function AuroraSegmentedControl<V extends string>({ value, options, onChange, size = 'md', className, ...aria }: Omit<SegmentedControlProps<V>, 'variant'>) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const { trackRef, itemRefs, rects, shown, ready } = useTabIndicator(index, options.length)
  const rect = rects?.[shown]

  return (
    <div ref={trackRef} role="radiogroup" {...aria} className={cn('relative inline-flex items-center gap-1 rounded-full glass p-1.5 shadow-card', className)}>
      {rect && (
        <span
          aria-hidden="true"
          className="absolute inset-y-1.5 motion-reduce:transition-none"
          style={{
            left: rect.left,
            right: rect.right,
            transition: ready ? `left 520ms ${spring}, right 520ms ${spring}` : 'none',
          }}
        >
          <span className="absolute -inset-1 rounded-full opacity-50 blur-md aurora-ring" />
          <span className="absolute inset-0 rounded-full p-[2px] aurora-ring">
            <span className="block size-full rounded-full bg-surface" />
          </span>
        </span>
      )}
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            itemRefs.current[i] = el
          }}
          type="button"
          role="radio"
          aria-checked={i === index}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative z-10 inline-flex items-center rounded-full px-4 whitespace-nowrap transition-colors duration-300 ease-smooth active:scale-95',
            size === 'sm' ? 'h-8 text-sm' : 'h-9 text-control',
            i === shown ? 'font-medium text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
