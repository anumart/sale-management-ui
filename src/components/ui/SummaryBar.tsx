import type { ReactNode } from 'react'
import { IconCheck } from '@/components/icons'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import { Progress } from './Progress'

export interface SummaryBarTotal {
  label: string
  value: ReactNode
  tone?: 'danger' | 'warning'
  /** Left out on phones, where only the most useful numbers fit */
  hideOnPhone?: boolean
}

export interface SummaryBarProps {
  /** How much of the document has been checked */
  progress: { label: string; done: number; total: number; unit: string }
  totals: SummaryBarTotal[]
  /** The document's final action */
  actionLabel: string
  /** Used with the count when the bar is narrow, e.g. "ยืนยัน" */
  shortActionLabel: string
  onAction: () => void
  /** Not ready yet: looks disabled but can still be pressed, so the page can say what is missing */
  blocked?: boolean
  disabled?: boolean
}

/** Bar stuck to the bottom of a data-entry document: progress, totals and the final action (DESIGN.md §4.8). */
export function SummaryBar({ progress, totals, actionLabel, shortActionLabel, onAction, blocked, disabled }: SummaryBarProps) {
  const count = `${progress.done} / ${progress.total} ${progress.unit}`
  return (
    <div className="@container sticky bottom-4 z-30 rounded-panel border border-glass-edge bg-surface shadow-pop max-nav:bottom-28">
      <div className="flex items-center justify-between gap-6 px-5 py-3.5 max-sm:gap-3 max-sm:py-2.5 max-sm:pr-2.5 max-sm:pl-3.5">
        <div className="w-40 shrink-0 @max-[47.5rem]:hidden">
          <p className="mb-1.5 text-control">
            {progress.label} <b className="font-semibold tabular-nums">{count}</b>
          </p>
          <Progress tone="success" size="sm" value={progress.total ? (progress.done / progress.total) * 100 : 0} aria-label={`${progress.label} ${count}`} />
        </div>
        <dl className="flex min-w-0 gap-7 max-sm:flex-1 max-sm:gap-3.5">
          {totals.map((t) => (
            <div key={t.label} className={cn('min-w-0', t.hideOnPhone && 'max-sm:hidden')}>
              <dt className="text-xs text-muted">{t.label}</dt>
              <dd
                className={cn(
                  'text-display font-semibold whitespace-nowrap tabular-nums max-sm:text-base',
                  t.tone === 'danger' && 'text-danger-fg',
                  t.tone === 'warning' && 'text-warning-fg',
                )}
              >
                {t.value}
              </dd>
            </div>
          ))}
        </dl>
        <Button round onClick={onAction} disabled={disabled} aria-disabled={blocked || undefined} className={cn('max-sm:px-3.5', blocked && 'opacity-45')}>
          <IconCheck />
          <span className="@max-[47.5rem]:hidden">{actionLabel}</span>
          <span className="hidden @max-[47.5rem]:inline">
            {shortActionLabel} {progress.done}/{progress.total}
          </span>
        </Button>
      </div>
    </div>
  )
}
