import { useCallback, useEffect, useId, useRef } from 'react'
import { IconChevronDown, IconChevronRight } from '@/components/icons'
import { Sheet } from '@/components/ui'
import { useClickOutside } from '@/hooks/useClickOutside'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { useUiStore } from '@/stores/uiStore'
import type { Section } from './SectionLayout'

export interface SectionMenuProps<V extends string> {
  /** Name of the whole section, e.g. "ขายและจัดจำหน่าย" */
  title: string
  sections: Section<V>[]
  value: V
  onSelect: (value: V) => void
  /** False on detail pages, where the page has its own h1 */
  isHeading: boolean
}

/**
 * Title menu of the top bar: the current page name is a button that opens the section's sub pages.
 * Tablet / desktop (sm+): a panel of two-column cards under the title. Mobile: a bottom sheet with one row per page.
 */
export function SectionMenu<V extends string>({ title, sections, value, onSelect, isHeading }: SectionMenuProps<V>) {
  const TitleTag = isHeading ? 'h1' : 'div'
  const open = useUiStore((s) => s.openMenu === 'section')
  const toggleMenu = useUiStore((s) => s.toggleMenu)
  const closeMenu = useUiStore((s) => s.closeMenu)
  const mobile = useMediaQuery('(max-width: 639.98px)')
  const ref = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const current = sections.find((s) => s.value === value) ?? sections[0]

  const close = useCallback(() => {
    // Esc from inside the panel: hand focus back to the title button before the panel unmounts
    if (ref.current?.contains(document.activeElement)) triggerRef.current?.focus()
    closeMenu('section')
  }, [closeMenu])
  // The mobile sheet lives in a portal and handles its own backdrop / Esc
  useClickOutside(ref, close, open && !mobile)
  // Leaving the section (sidebar, browser back) must not leave the menu open for the next one
  useEffect(() => () => closeMenu('section'), [closeMenu])

  const select = (next: V) => {
    closeMenu('section')
    onSelect(next)
  }

  return (
    <div ref={ref} className="relative flex min-w-0 flex-1 items-center gap-2 xl:gap-3">
      {/* Section name and page name share one line; the section name gives way first when space runs out */}
      <p className="min-w-0 shrink-[1000] truncate text-control font-medium text-muted max-sm:hidden">{title}</p>
      <IconChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted max-sm:hidden" />
      <TitleTag className="flex min-w-0">
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={open && !mobile ? panelId : undefined}
          aria-haspopup={mobile ? 'dialog' : true}
          onClick={() => toggleMenu('section')}
          className="group flex h-[44px] max-w-full items-center gap-2 rounded-lg text-left text-[16px] font-semibold text-ink sm:text-[18px] xl:h-[40px]"
        >
          <span className="truncate">{current.label}</span>
          <span className="section-menu-chevron grid size-6shrink-0 place-items-center rounded-full bg-theme-soft text-theme-fg transition-colors group-hover:bg-theme-soft-hover">
            <IconChevronDown className={cn('size-4 transition-transform duration-300 ease-smooth', open && 'rotate-180')} />
          </span>
        </button>
      </TitleTag>

      {open && !mobile && (
        <nav
          id={panelId}
          aria-label={`เมนูย่อย${title}`}
          className="absolute top-[calc(100%+14px)] left-0 z-50 grid max-h-[calc(100dvh-8rem)] w-[min(640px,calc(100vw-12rem))] animate-pop-in grid-cols-2 gap-1.5 overflow-y-auto rounded-3xl border border-line bg-surface p-3 shadow-modal"
        >
          {sections.map((s) => {
            const active = s.value === value
            return (
              <button
                key={s.value}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => select(s.value)}
                className={cn(
                  'flex min-h-[60px] items-center gap-3 rounded-2xl p-2.5 text-left text-ink transition-colors duration-200',
                  active ? 'bg-theme-soft' : 'hover:bg-hover',
                )}
              >
                <span className={cn('grid size-[40px] shrink-0 place-items-center rounded-xl [&>svg]:size-5', active ? 'grad-theme text-on-theme' : 'bg-fill')}>
                  {s.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-control font-semibold">{s.label}</span>
                  <span className="block text-xs text-muted">{s.description}</span>
                </span>
              </button>
            )
          })}
        </nav>
      )}

      <Sheet open={open && mobile} onClose={() => closeMenu('section')} side="bottom" title={title}>
        <nav aria-label={`เมนูย่อย${title}`} className="flex flex-col gap-1">
          {sections.map((s) => {
            const active = s.value === value
            return (
              <button
                key={s.value}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => select(s.value)}
                className={cn(
                  'flex min-h-[46px] shrink-0 items-center gap-3 rounded-2xl px-4 text-left text-body [&>svg]:size-5 [&>svg]:shrink-0',
                  active ? 'grad-theme font-semibold text-on-theme' : 'font-medium text-ink hover:bg-hover',
                )}
              >
                {s.icon}
                {s.label}
              </button>
            )
          })}
        </nav>
      </Sheet>
    </div>
  )
}
