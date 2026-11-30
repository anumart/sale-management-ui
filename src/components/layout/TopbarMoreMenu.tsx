import { useState } from 'react'
import { IconChevronLeft, IconMessage, IconMore, IconPalette } from '@/components/icons'
import { Dropdown, DropdownItem, IconButton } from '@/components/ui'
import { AppearancePanel } from '@/features/appearance/components/AppearanceMenu'

/** Mobile "⋯" button: holds the top bar actions that do not fit next to the title (messages, appearance). */
export function TopbarMoreMenu({ unreadMessages }: { unreadMessages: number }) {
  return (
    <Dropdown
      id="more"
      fullWidthOnMobile
      trigger={(props) => (
        <IconButton icon={<IconMore />} count={unreadMessages} aria-label={`เพิ่มเติม ข้อความยังไม่อ่าน ${unreadMessages} รายการ`} {...props} />
      )}
    >
      {/* Mounted only while open, so it always starts at the root list */}
      <MoreContent unreadMessages={unreadMessages} />
    </Dropdown>
  )
}

function MoreContent({ unreadMessages }: { unreadMessages: number }) {
  const [view, setView] = useState<'root' | 'appearance'>('root')

  if (view === 'appearance') {
    return (
      <div>
        <div className="border-b border-line p-2">
          <DropdownItem icon={<IconChevronLeft />} onClick={() => setView('root')}>
            กลับ
          </DropdownItem>
        </div>
        <AppearancePanel className="max-h-[calc(100dvh-14rem)]" />
      </div>
    )
  }

  return (
    <div role="menu" aria-label="เพิ่มเติม" className="p-2">
      <DropdownItem icon={<IconMessage />}>ข้อความ (ยังไม่อ่าน {unreadMessages})</DropdownItem>
      <DropdownItem icon={<IconPalette />} onClick={() => setView('appearance')}>
        ธีมและพื้นหลัง
      </DropdownItem>
    </div>
  )
}
