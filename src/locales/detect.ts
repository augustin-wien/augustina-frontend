export const SUPPORTED_LOCALES = ['de', 'en', 'it'] as const
export const LOCALE_STORAGE_KEY = 'locale'
export const DEFAULT_LOCALE = 'de'

export function isSupportedLocale(locale: string | null | undefined): locale is string {
  return !!locale && (SUPPORTED_LOCALES as readonly string[]).includes(locale)
}

function storedLocale(): string | null {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY)
  } catch {
    return null
  }
}

function browserLocale(): string | undefined {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language]
  return languages.map((l) => l?.toLowerCase().split('-')[0]).find(isSupportedLocale)
}

export function detectLocale(): string {
  const stored = storedLocale()
  if (isSupportedLocale(stored)) return stored
  return browserLocale() ?? DEFAULT_LOCALE
}
