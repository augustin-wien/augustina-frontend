<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import NewsletterCaptcha from '@/components/newsletter/NewsletterCaptcha.vue'
import { suggestEmailCorrection } from '@/utils/emailTypo'
import {
  backendImageUrl,
  fetchNewsletterFormSettings,
  NewsletterRequestError,
  subscribeToNewsletter,
  type NewsletterFormSettings
} from './api'
import { createTranslator, newsletterLocale } from './messages'

// The sign-up form, made to be embedded in other sites with an iframe. It is its own entry
// point (newsletter.html) without the shop, so the embedding page only loads the form.
const query = new URLSearchParams(window.location.search)
const locale = newsletterLocale(window.location.search)
const t = createTranslator(locale)
document.documentElement.lang = locale

const settings = ref<NewsletterFormSettings>({})
const settingsLoaded = ref(false)
const email = ref('')
const firstName = ref('')
const lastName = ref('')
const captchaPayload = ref('')
const captcha = ref<InstanceType<typeof NewsletterCaptcha>>()
const loading = ref(false)
const done = ref(false)
const error = ref('')
const emailSuggestion = ref<string | null>(null)

const showTitle = query.get('title') !== '0'
const showLogo = query.get('logo') !== '0'
const enabled = computed(() => settings.value.NewsletterEnabled === true)
const freeIssue = computed(() => enabled.value && settings.value.NewsletterFreeIssueEnabled)
const emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value))
const namesGiven = computed(() => !!firstName.value.trim() && !!lastName.value.trim())
const privacyUrl = computed(() => settings.value.PrivacyPolicyUrl)
const accent = computed(() => settings.value.Color || '#000')
const accentText = computed(() => settings.value.FontColor || '#fff')

const logoUrl = computed(() =>
  showLogo && settings.value.NewsletterLogo ? backendImageUrl(settings.value.NewsletterLogo) : ''
)

const customText = (value: string | undefined, fallback: string) => value?.trim() || fallback

const title = computed(() =>
  customText(settings.value.NewsletterFormTitle, t('newsletterSignupTitle'))
)

const intro = computed(() =>
  customText(settings.value.NewsletterFormIntro, t('newsletterSignupIntro'))
)

const freeIssueText = computed(() =>
  customText(settings.value.NewsletterFreeIssueText, t('newsletterFreeIssueOffer'))
)

const consentText = computed(() =>
  customText(settings.value.NewsletterConsentText, t('newsletterConsent'))
)

const successText = computed(() =>
  customText(
    settings.value.NewsletterSuccessText,
    t('newsletterCheckMail', { email: email.value.trim() })
  )
)

let customStyle: HTMLStyleElement | undefined

watch(
  () => settings.value.NewsletterCustomCSS,
  (css) => {
    if (!css?.trim()) {
      customStyle?.remove()
      customStyle = undefined
      return
    }

    if (!customStyle) {
      customStyle = document.createElement('style')
      customStyle.id = 'newsletter-custom-css'
      document.head.appendChild(customStyle)
    }

    customStyle.textContent = css
  }
)

const submit = async () => {
  error.value = ''

  if (!emailValid.value) {
    error.value = t('newsletterInvalidEmail')
    return
  }

  if (!namesGiven.value) {
    error.value = t('newsletterNameMissing')
    return
  }

  if (!captchaPayload.value) {
    error.value = t('newsletterCaptchaMissing')
    return
  }

  loading.value = true

  try {
    await subscribeToNewsletter({
      Email: email.value.trim(),
      FirstName: firstName.value.trim(),
      LastName: lastName.value.trim(),
      Captcha: captchaPayload.value
    })

    done.value = true
  } catch (err) {
    const status = err instanceof NewsletterRequestError ? err.status : undefined
    error.value = status === 429 ? t('newsletterTooManyAttempts') : t('newsletterSignupFailed')
    captcha.value?.reset()
  } finally {
    loading.value = false
  }
}

const checkEmailTypo = () => {
  emailSuggestion.value = suggestEmailCorrection(email.value)
}

const acceptSuggestion = () => {
  if (emailSuggestion.value) email.value = emailSuggestion.value
  emailSuggestion.value = null
}

// Lets the embedding page size the iframe, see the snippet in the backoffice
const root = ref<HTMLElement>()
let observer: ResizeObserver | undefined

const postHeight = () => {
  if (window.parent === window || !root.value) return

  window.parent.postMessage(
    { type: 'augustin-newsletter-height', height: Math.ceil(root.value.scrollHeight) },
    '*'
  )
}

onMounted(async () => {
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(postHeight)
    observer.observe(root.value)
  }

  try {
    settings.value = await fetchNewsletterFormSettings()
  } catch {
    settings.value = {}
  }

  settingsLoaded.value = true
})

onBeforeUnmount(() => {
  observer?.disconnect()
  customStyle?.remove()
})
</script>

<template>
  <div id="newsletter-signup" ref="root" class="newsletter-embed">
    <img
      v-if="logoUrl"
      id="newsletter-logo"
      :src="logoUrl"
      :alt="settings.NewspaperName || 'Logo'"
      class="newsletter-logo"
    />
    <h1 v-if="showTitle" class="newsletter-title">{{ title }}</h1>

    <p v-if="settingsLoaded && !enabled" id="newsletter-disabled" class="newsletter-text">
      {{ t('newsletterUnavailable') }}
    </p>

    <div v-else-if="done" id="newsletter-signup-done" class="newsletter-done" role="status">
      <p class="newsletter-done-title">{{ t('newsletterCheckMailTitle') }}</p>
      <p class="newsletter-text">{{ successText }}</p>
    </div>

    <form v-else-if="settingsLoaded" class="newsletter-form" novalidate @submit.prevent="submit">
      <p class="newsletter-intro newsletter-text">{{ intro }}</p>
      <p v-if="freeIssue" id="newsletter-free-issue" class="free-issue newsletter-text">
        {{ freeIssueText }}
      </p>

      <label for="newsletter-email" class="newsletter-label">{{ t('newsletterEmail') }}</label>
      <input
        id="newsletter-email"
        v-model.trim="email"
        type="email"
        inputmode="email"
        autocomplete="email"
        autocapitalize="off"
        spellcheck="false"
        maxlength="254"
        class="newsletter-input"
        required
        @blur="checkEmailTypo"
      />
      <p v-if="emailSuggestion" class="newsletter-suggestion" role="alert">
        {{ t('newsletterDidYouMean') }}
        <button type="button" class="newsletter-suggestion-button" @click="acceptSuggestion">
          {{ emailSuggestion }}</button>?
      </p>

      <div class="newsletter-names">
        <div>
          <label for="newsletter-firstname" class="newsletter-label">
            {{ t('newsletterFirstName') }}
          </label>
          <input
            id="newsletter-firstname"
            v-model="firstName"
            type="text"
            autocomplete="given-name"
            maxlength="100"
            class="newsletter-input"
            required
          />
        </div>
        <div>
          <label for="newsletter-lastname" class="newsletter-label">
            {{ t('newsletterLastName') }}
          </label>
          <input
            id="newsletter-lastname"
            v-model="lastName"
            type="text"
            autocomplete="family-name"
            maxlength="100"
            class="newsletter-input"
            required
          />
        </div>
      </div>

      <div class="newsletter-captcha">
        <NewsletterCaptcha ref="captcha" v-model="captchaPayload" :language="locale" />
      </div>

      <p class="newsletter-consent newsletter-text">
        {{ consentText }}
        <a v-if="privacyUrl" :href="privacyUrl" target="_blank" rel="noopener noreferrer">
          {{ t('newsletterPrivacyLink') }}
        </a>
      </p>

      <button
        id="newsletter-submit"
        type="submit"
        class="newsletter-button"
        :disabled="loading || !emailValid || !namesGiven || !captchaPayload"
      >
        {{ loading ? t('newsletterLoading') : t('newsletterSubscribe') }}
      </button>

      <p v-if="error" id="newsletter-error" class="newsletter-error" role="alert">{{ error }}</p>
    </form>
  </div>
</template>

<style>
*,
*::before,
*::after {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  background: transparent;
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    'Helvetica Neue',
    Arial,
    sans-serif;
  line-height: 1.5;
  color: #111827;
}

.newsletter-embed {
  max-width: 32rem;
  padding: 1rem;
  color: inherit;
}

.newsletter-logo {
  display: block;
  max-width: 100%;
  max-height: 8rem;
  height: auto;
  margin: 0 auto 1.25rem;
}

.newsletter-title {
  margin: 0 0 0.75rem;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.3;
}

.newsletter-text {
  margin: 0;
  white-space: pre-line;
}

.newsletter-intro,
.free-issue {
  margin-bottom: 0.75rem;
}

.free-issue {
  padding: 0.6rem 0.8rem;
  border-left: 4px solid v-bind(accent);
  background: rgba(0, 0, 0, 0.04);
}

.newsletter-done-title {
  margin: 0;
  margin-bottom: 0.5rem;
  font-weight: 600;
}

.newsletter-label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.875rem;
  font-weight: 500;
}

.newsletter-input {
  display: block;
  width: 100%;
  padding: 0.7rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  background: #fff;
  color: #111827;
  font: inherit;
}

.newsletter-suggestion {
  margin: 0;
  margin-top: 0.25rem;
  font-size: 0.875rem;
}

.newsletter-suggestion-button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
}

.newsletter-names {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  margin-top: 0.75rem;
}

.newsletter-captcha {
  margin-top: 1rem;
}

.newsletter-consent {
  margin-top: 0.75rem;
  font-size: 0.75rem;
}

.newsletter-consent a {
  color: inherit;
  text-decoration: underline;
}

.newsletter-button {
  width: 100%;
  margin-top: 1rem;
  padding: 0.8rem 1rem;
  border: 0;
  border-radius: 9999px;
  font: inherit;
  font-weight: 600;
  background-color: v-bind(accent);
  color: v-bind(accentText);
  cursor: pointer;
}

.newsletter-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.newsletter-error {
  margin: 0;
  margin-top: 0.75rem;
  color: #dc2626;
}
</style>
