import { afterEach, describe, expect, it, vi } from 'vitest'
import de from '@/locales/newsletter/de.json'
import en from '@/locales/newsletter/en.json'
import it_ from '@/locales/newsletter/it.json'
import { createTranslator, newsletterLocale } from '@/newsletter/messages'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('newsletter messages', () => {
  it('has every text in every language', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort())
    expect(Object.keys(it_).sort()).toEqual(Object.keys(de).sort())
  })

  it('translates and fills in parameters', () => {
    const t = createTranslator('en')

    expect(t('newsletterSubscribe')).toBe('Sign up')
    expect(t('newsletterCheckMail', { email: 'a@example.com' })).toContain('a@example.com')
  })

  it('keeps unknown placeholders and falls back to German and then to the key', () => {
    expect(createTranslator('en')('newsletterCheckMail')).toContain('{email}')
    expect(createTranslator('fr')('newsletterSubscribe')).toBe('Anmelden')
    expect(createTranslator('de')('missing' as never)).toBe('missing')
  })

  it('takes the language from ?lang= when it is supported', () => {
    expect(newsletterLocale('?lang=IT')).toBe('it')
  })

  it('otherwise uses the stored or browser language', () => {
    localStorage.setItem('locale', 'en')
    expect(newsletterLocale('?lang=fr')).toBe('en')

    localStorage.clear()
    vi.stubGlobal('navigator', { languages: ['it-IT'], language: 'it-IT' })
    expect(newsletterLocale('')).toBe('it')

    vi.stubGlobal('navigator', { languages: [], language: 'fr-FR' })
    expect(newsletterLocale()).toBe('de')
  })
})
