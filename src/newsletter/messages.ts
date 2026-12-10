import de from '@/locales/newsletter/de.json'
import en from '@/locales/newsletter/en.json'
import it from '@/locales/newsletter/it.json'
import { DEFAULT_LOCALE, detectLocale, isSupportedLocale } from '@/locales/detect'

export type NewsletterMessageKey = keyof typeof de

const messages: Record<string, Partial<Record<NewsletterMessageKey, string>>> = { de, en, it }

// The embedding site can fix the language with ?lang=, otherwise the visitor's language is used
export function newsletterLocale(search: string = window.location.search): string {
  const requested = new URLSearchParams(search).get('lang')?.toLowerCase()
  return isSupportedLocale(requested) ? requested : detectLocale()
}

export function createTranslator(locale: string) {
  return (key: NewsletterMessageKey, params: Record<string, string> = {}): string => {
    const message = messages[locale]?.[key] ?? messages[DEFAULT_LOCALE][key] ?? key
    return message.replace(/\{(\w+)\}/g, (match, name: string) => params[name] ?? match)
  }
}
