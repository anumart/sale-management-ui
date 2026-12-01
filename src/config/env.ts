/** Typed access to Vite env variables (see .env.example) */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? '/api',
  useMock: (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false',
  /** Dev server only: open every page without logging in. A build always requires login. */
  skipLogin: import.meta.env.DEV && import.meta.env.VITE_SKIP_LOGIN === 'true',
}
