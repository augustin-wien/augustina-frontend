import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readStorage, writeStorage } from '@/utils/storage'

const securityError = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError')
}

describe('storage', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('reads and writes localStorage', () => {
    expect(readStorage('email')).toBeNull()
    expect(writeStorage('email', 'a@example.org')).toBe(true)
    expect(readStorage('email')).toBe('a@example.org')
  })

  it('returns null when reading is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(securityError)
    expect(readStorage('email')).toBeNull()
  })

  it('returns false when writing is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(securityError)
    expect(writeStorage('email', 'a@example.org')).toBe(false)
  })

  it('returns null when localStorage itself throws on access', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(securityError)
    expect(readStorage('email')).toBeNull()
    expect(writeStorage('email', 'a@example.org')).toBe(false)
  })
})
