/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_USE_MOCK?: string
  readonly VITE_REAL_API?: string
  readonly VITE_SKIP_LOGIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
