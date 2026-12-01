/** Login tokens. "Remember me" keeps them in localStorage; otherwise they last until the tab closes. */
export interface Tokens {
  accessToken: string
  refreshToken: string
}

const ACCESS = 'access_token'
const REFRESH = 'refresh_token'

const store = () => (sessionStorage.getItem(ACCESS) ? sessionStorage : localStorage)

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
  /** Mock tokens end in ":<user id>". The real API will tell us who we are through /me. */
  userId: () => store().getItem(ACCESS)?.split(':')[1] ?? null,
  refreshToken: () => store().getItem(REFRESH),
  isSignedIn: () => !!store().getItem(ACCESS),
  start: (tokens: Tokens, remember: boolean) => {
    clear()
    write(remember ? localStorage : sessionStorage, tokens)
  },
  /** Replace the tokens after a refresh, in the storage already in use */
  renew: (tokens: Tokens) => write(store(), tokens),
  clear,
}
