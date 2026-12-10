import { watch } from 'vue'
import { createI18n } from 'vue-i18n'
import en from './en.json'
import de from './de.json'
import it from './it.json'
import newsletterDe from './newsletter/de.json'
import newsletterEn from './newsletter/en.json'
import newsletterIt from './newsletter/it.json'
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, detectLocale } from './detect'

export { SUPPORTED_LOCALES, LOCALE_STORAGE_KEY, detectLocale } from './detect'

const initialLocale = detectLocale()

const i18n = createI18n({
  locale: initialLocale,
  messages: {
    de: { ...de, ...newsletterDe },
    en: { ...en, ...newsletterEn },
    it: { ...it, ...newsletterIt }
  },
  fallbackLocale: DEFAULT_LOCALE,
  formatFallbackMessages: true
})

document.documentElement.lang = initialLocale

watch(
  () => i18n.global.locale,
  (locale) => {
    document.documentElement.lang = locale

    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
    } catch {
      // storage unavailable
    }
  }
)

export default i18n
