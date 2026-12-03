import { describe, expect, it } from 'vitest'
import { matchApiGroup, normalizeRequestPath, parseRealApiGroups, shouldUseRealApi } from './env'

describe('parseRealApiGroups', () => {
  it('returns an empty set when undefined or blank', () => {
    expect(parseRealApiGroups(undefined).size).toBe(0)
    expect(parseRealApiGroups('').size).toBe(0)
    expect(parseRealApiGroups(' ,  , ').size).toBe(0)
  })

  it('parses known groups with trimming, lowercasing, and ignoring unknown entries', () => {
    expect([...parseRealApiGroups(' auth , USERS,unknown, settings ')]).toEqual(['auth', 'users', 'settings'])
  })
})

describe('normalizeRequestPath', () => {
  it('strips origin, query string, /api prefix, and trailing slash', () => {
    expect(normalizeRequestPath('http://localhost:5120/me?foo=1')).toBe('/me')
    expect(normalizeRequestPath('/api/auth/login')).toBe('/auth/login')
    expect(normalizeRequestPath('/settings/')).toBe('/settings')
    expect(normalizeRequestPath('users')).toBe('/users')
  })
})

describe('matchApiGroup', () => {
  it('matches auth group accurately without catching /media or /me/line', () => {
    expect(matchApiGroup('/auth/login')).toBe('auth')
    expect(matchApiGroup('/auth/refresh')).toBe('auth')
    expect(matchApiGroup('/me')).toBe('auth')
    expect(matchApiGroup('/me/')).toBe('auth')
    expect(matchApiGroup('/me?include=1')).toBe('auth')

    expect(matchApiGroup('/media')).toBeNull()
    expect(matchApiGroup('/media/123')).toBeNull()
    expect(matchApiGroup('/me/line')).toBeNull()
    expect(matchApiGroup('/me/jobs')).toBeNull()
    expect(matchApiGroup('/author')).toBeNull()
  })

  it('matches users group for /users and subpaths only', () => {
    expect(matchApiGroup('/users')).toBe('users')
    expect(matchApiGroup('/users?page=1&limit=20')).toBe('users')
    expect(matchApiGroup('/users/lookup?role=driver')).toBe('users')
    expect(matchApiGroup('/users/abc-123/reset-password')).toBe('users')

    expect(matchApiGroup('/user')).toBeNull()
    expect(matchApiGroup('/userships')).toBeNull()
  })

  it('matches settings group while keeping /settings/line* mocked', () => {
    expect(matchApiGroup('/settings')).toBe('settings')
    expect(matchApiGroup('/settings/')).toBe('settings')
    expect(matchApiGroup('/settings?section=general')).toBe('settings')

    expect(matchApiGroup('/settings/line')).toBeNull()
    expect(matchApiGroup('/settings/line/config')).toBeNull()
    expect(matchApiGroup('/settings-other')).toBeNull()
  })
})

describe('shouldUseRealApi', () => {
  it('routes every request to real API when VITE_USE_MOCK=false', () => {
    const empty = new Set<'auth' | 'users' | 'settings'>()
    expect(shouldUseRealApi('/notifications', { useMock: false, realApiGroups: empty })).toBe(true)
    expect(shouldUseRealApi('/settings/line', { useMock: false, realApiGroups: empty })).toBe(true)
    expect(shouldUseRealApi('/media', { useMock: false, realApiGroups: empty })).toBe(true)
  })

  it('keeps every request mocked when VITE_USE_MOCK=true and VITE_REAL_API is empty', () => {
    const empty = new Set<'auth' | 'users' | 'settings'>()
    expect(shouldUseRealApi('/auth/login', { useMock: true, realApiGroups: empty })).toBe(false)
    expect(shouldUseRealApi('/me', { useMock: true, realApiGroups: empty })).toBe(false)
    expect(shouldUseRealApi('/users', { useMock: true, realApiGroups: empty })).toBe(false)
    expect(shouldUseRealApi('/settings', { useMock: true, realApiGroups: empty })).toBe(false)
  })

  it('routes only selected groups to real API when VITE_USE_MOCK=true', () => {
    const authOnly = parseRealApiGroups('auth')
    expect(shouldUseRealApi('/auth/login', { useMock: true, realApiGroups: authOnly })).toBe(true)
    expect(shouldUseRealApi('/me', { useMock: true, realApiGroups: authOnly })).toBe(true)
    expect(shouldUseRealApi('/media', { useMock: true, realApiGroups: authOnly })).toBe(false)
    expect(shouldUseRealApi('/users', { useMock: true, realApiGroups: authOnly })).toBe(false)
    expect(shouldUseRealApi('/settings', { useMock: true, realApiGroups: authOnly })).toBe(false)

    const settingsOnly = parseRealApiGroups('settings')
    expect(shouldUseRealApi('/settings', { useMock: true, realApiGroups: settingsOnly })).toBe(true)
    expect(shouldUseRealApi('/settings/line', { useMock: true, realApiGroups: settingsOnly })).toBe(false)
    expect(shouldUseRealApi('/settings/line/test', { useMock: true, realApiGroups: settingsOnly })).toBe(false)
  })
})
