import { createPortal } from 'react-dom'
import { IconPlus } from '@/components/icons'
import { Button } from '@/components/ui'

export interface CreateFabProps {
  label: string
  onClick: () => void
}

/**
 * Mobile-only floating "+" above the bottom bar for a page's main create action.
 * From sm up the page shows its own button instead (give that one `max-sm:hidden`).
 */
export function CreateFab({ label, onClick }: CreateFabProps) {
  // Portalled to the body: the page wrapper animates with a transform, which would re-anchor a fixed element
  return createPortal(
    <Button iconOnly round size="lg" aria-label={label} title={label} onClick={onClick} className="fixed right-4 bottom-[calc(6.75rem+env(safe-area-inset-bottom,0px))] z-30 sm:hidden">
      <IconPlus />
    </Button>,
    document.body,
  )
}
