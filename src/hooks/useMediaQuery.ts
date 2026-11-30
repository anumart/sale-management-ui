import { useCallback, useSyncExternalStore } from 'react'

/** True when the bottom bar replaces the sidebar (900px and narrower; matches the `max-nav:` variant). */
export const useCompactNav = () => useMediaQuery('(max-width: 900.98px)')

/** Live result of a CSS media query. Use only when the two layouts need different markup; prefer Tailwind variants. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
