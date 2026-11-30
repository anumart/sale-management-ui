import { create } from 'zustand'

/** Ids of popover menus. Only one can be open at a time. */
export type MenuId = 'notifications' | 'profile'

/** Where a detail page sits, shown in the top bar's breadcrumb (set by PageHeading). */
export interface Crumb {
  title: string
  parent?: { label: string; to: string }
}

interface UiState {
  openMenu: MenuId | null
  toggleMenu: (id: MenuId) => void
  closeMenu: (id?: MenuId) => void
  crumb: Crumb | null
  setCrumb: (crumb: Crumb | null) => void
}

export const useUiStore = create<UiState>((set, get) => ({
  openMenu: null,
  crumb: null,
  setCrumb: (crumb) => set({ crumb }),
  toggleMenu: (id) => set({ openMenu: get().openMenu === id ? null : id }),
  // Closing a specific id is ignored if another menu has taken over
  closeMenu: (id) => {
    if (!id || get().openMenu === id) set({ openMenu: null })
  },
}))
