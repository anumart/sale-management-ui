import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { IconLogout, IconUsers } from '@/components/icons'
import { Dropdown, DropdownItem, InitialsAvatar } from '@/components/ui'
import { fullName, roleLabel } from '@/features/users/utils'
import { cn } from '@/lib/cn'
import { session } from '@/lib/session'
import { confirm } from '@/stores/confirmStore'
import { toast } from '@/stores/toastStore'
import { useUiStore } from '@/stores/uiStore'
import { authApi, useMe } from '../api'

export interface ProfileMenuProps {
  /** `sidebar`: row at the bottom of the dark sidebar. `topbar`: avatar button, used with the bottom bar. */
  variant: 'sidebar' | 'topbar'
  /** Sidebar only: show the avatar alone */
  collapsed?: boolean
}

/** Avatar button + profile menu. Mounted once: in the sidebar, or in the top bar when there is no sidebar. */
export function ProfileMenu({ variant, collapsed }: ProfileMenuProps) {
  const { data: me } = useMe()
  const closeMenu = useUiStore((s) => s.closeMenu)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const inSidebar = variant === 'sidebar'
  const name = me ? fullName(me) : ''

  const logout = async () => {
    closeMenu()
    const ok = await confirm({ title: 'ออกจากระบบ?', message: 'คุณจะต้องเข้าสู่ระบบใหม่อีกครั้ง', confirmLabel: 'ออกจากระบบ', tone: 'primary' })
    if (!ok) return
    // Sign out here even if the server cannot be reached
    await authApi.logout().catch(() => {})
    session.clear()
    await navigate({ to: '/login' })
    queryClient.clear()
    toast.info('ออกจากระบบแล้ว')
  }

  return (
    <Dropdown
      id="profile"
      placement={inSidebar ? 'right-end' : 'bottom-end'}
      className="w-72 p-2"
      trigger={(props) => (
        <button
          type="button"
          aria-label="เปิดเมนูโปรไฟล์"
          {...props}
          className={
            inSidebar
              ? cn(
                  'flex w-full items-center gap-3 rounded-3xl border border-white/16 bg-white/6 p-2 text-left transition-colors hover:bg-white/12 focus-visible:outline-theme',
                  collapsed && 'justify-center border-transparent bg-transparent',
                )
              : 'block size-11 shrink-0 overflow-hidden rounded-full border-2 border-white shadow-card'
          }
        >
          {inSidebar ? (
            <>
              {me && <InitialsAvatar name={name} tint="grad-theme" className="size-12 border-2 border-white/70" />}
              {!collapsed && me && (
                <span className="min-w-0 flex-1 leading-snug">
                  <b className="block truncate text-sm text-nav-ink">{name}</b>
                  <small className="block truncate text-xs text-nav-muted">{roleLabel[me.role]}</small>
                </span>
              )}
            </>
          ) : (
            me && <InitialsAvatar name={name} tint="grad-theme" className="size-full" />
          )}
        </button>
      )}
    >
      <div role="menu" aria-label="โปรไฟล์">
        {me && (
          <div className="mb-1.5 flex items-center gap-3 border-b border-line px-2.5 pt-2 pb-3.5">
            <InitialsAvatar name={name} tint="grad-theme" className="size-11" />
            <div className="min-w-0">
              <p className="truncate text-base font-medium">{name}</p>
              <p className="truncate text-sm text-muted">{roleLabel[me.role]}</p>
            </div>
          </div>
        )}
        <DropdownItem
          icon={<IconUsers />}
          onClick={() => {
            closeMenu()
            void navigate({ to: '/profile' })
          }}
        >
          โปรไฟล์ของฉัน
        </DropdownItem>
        <DropdownItem icon={<IconLogout />} danger onClick={logout}>
          ออกจากระบบ
        </DropdownItem>
      </div>
    </Dropdown>
  )
}
