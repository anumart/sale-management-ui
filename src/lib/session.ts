/** Login tokens. "Remember me" keeps them in localStorage; otherwise they last until the tab closes. */
export interface Tokens {
  accessToken: string
  refreshToken: string
}

const ACCESS = 'access_token'
const REFRESH = 'refresh_token'
const MOCK_PREFIX = 'mock-access-token:'

const store = () => (sessionStorage.getItem(ACCESS) || sessionStorage.getItem(REFRESH) ? sessionStorage : localStorage)

const write = (target: Storage, tokens: Tokens) => {
  target.setItem(ACCESS, tokens.accessToken)
  target.setItem(REFRESH, tokens.refreshToken)
}

const clear = () => {
  for (const s of [localStorage, sessionStorage]) {
    s.removeItem(ACCESS)
    s.removeItem(REFRESH)
  }
}

export const session = {
  accessToken: () => store().getItem(ACCESS),
  /** Legacy mock helper kept only for unmigrated features/users/* (task 04); returns null for real JWT tokens. */
  userId: () => {
    const token = store().getItem(ACCESS)
    return token?.startsWith(MOCK_PREFIX) ? token.slice(MOCK_PREFIX.length) : null
  },
  refreshToken: () => store().getItem(REFRESH),
  isSignedIn: () => !!(store().getItem(ACCESS) || store().getItem(REFRESH)),
  start: (tokens: Tokens, remember: boolean) => {
    clear()
    write(remember ? localStorage : sessionStorage, tokens)
  },
  /** Replace the tokens after a refresh, in the storage already in use */
  renew: (tokens: Tokens) => write(store(), tokens),
  clear,
}
