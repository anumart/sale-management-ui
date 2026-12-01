/** Mock data kept in localStorage so it survives a reload, until there is a backend */
const PREFIX = 'mock:'

export function loadSaved<T>(key: string, fallback: T, isValid: (value: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    const value: unknown = raw ? JSON.parse(raw) : null
    return value && isValid(value) ? (value as T) : fallback
  } catch {
    return fallback
  }
}

export function saveLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // storage unavailable (private mode): the change just lasts for this session
  }
}
