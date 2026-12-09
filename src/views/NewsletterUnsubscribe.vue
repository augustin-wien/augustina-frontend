<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { isAxiosError } from 'axios'
import { unsubscribeNewsletter } from '@/api/api'
import NewsletterCaptcha from '@/components/newsletter/NewsletterCaptcha.vue'
import { useSettingsStore } from '@/stores/settings'

// With the token of the link in a newsletter one click unsubscribes; without it the address
// and a captcha are needed. Mail clients that open links in advance must not unsubscribe, so
// even with the token it takes the click.
const route = useRoute()
const { t, locale } = useI18n()
const settStore = useSettingsStore()

const heading = computed(() => {
  const name = settStore.settings.NewspaperName?.trim()
  return name ? t('newsletterUnsubscribeTitleNamed', { name }) : t('newsletterUnsubscribeTitle')
})

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const email = ref('')
const captchaPayload = ref('')
const captcha = ref<InstanceType<typeof NewsletterCaptcha>>()
const loading = ref(false)
const done = ref(false)
const error = ref('')

const emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value))

const unsubscribe = async () => {
  error.value = ''

  if (!token.value && !emailValid.value) {
    error.value = t('Please enter a valid email address.')
    return
  }

  loading.value = true

  try {
    await unsubscribeNewsletter(
      token.value
        ? { Token: token.value }
        : { Email: email.value.trim(), Captcha: captchaPayload.value }
    )

    done.value = true
  } catch (err) {
    const status = isAxiosError(err) ? err.response?.status : undefined

    if (status === 404 && token.value) {
      error.value = t('newsletterUnsubscribeInvalidLink')
    } else if (status === 429) {
      error.value = t('newsletterTooManyAttempts')
    } else {
      error.value = t('newsletterUnsubscribeFailed')
    }

    captcha.value?.reset()
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #main>
      <div id="newsletter-unsubscribe" class="w-full max-w-xl mx-auto px-4 pb-8">
        <h1 class="text-3xl font-bold text-center mb-6">{{ heading }}</h1>

        <div v-if="done" id="newsletter-unsubscribed" class="text-center" role="status">
          <p class="text-xl font-semibold mb-2">{{ $t('newsletterUnsubscribedTitle') }}</p>
          <p>{{ $t('newsletterUnsubscribed') }}</p>
        </div>

        <form v-else novalidate @submit.prevent="unsubscribe">
          <p class="mb-4 text-center">
            {{ token ? $t('newsletterUnsubscribeConfirm') : $t('newsletterUnsubscribeIntro') }}
          </p>

          <template v-if="!token">
            <label for="unsubscribe-email" class="block mb-2 text-sm font-medium">
              {{ $t('email') }}
            </label>
            <input
              id="unsubscribe-email"
              v-model.trim="email"
              type="email"
              inputmode="email"
              autocomplete="email"
              autocapitalize="off"
              spellcheck="false"
              maxlength="254"
              class="unsubscribe-input"
              required
            />
            <div class="mt-4">
              <NewsletterCaptcha ref="captcha" v-model="captchaPayload" :language="locale" />
            </div>
          </template>

          <button
            id="newsletter-unsubscribe-submit"
            type="submit"
            class="rounded-full text-center p-4 customfont text-xl font-semibold w-full mt-6"
            :style="'background-color:' + settStore.settings.Color"
            :disabled="loading || (!token && (!emailValid || !captchaPayload))"
          >
            {{ loading ? $t('loading') : $t('newsletterUnsubscribe') }}
          </button>

          <p
            v-if="error"
            id="newsletter-unsubscribe-error"
            class="text-red-600 text-center mt-4"
            role="alert"
          >
            {{ error }}
          </p>
        </form>
      </div>
    </template>
  </component>
</template>

<style scoped>
.customfont {
  color: v-bind(settStore.settings.FontColor);
}

.unsubscribe-input {
  display: block;
  width: 100%;
  padding: 0.9rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  background: #f9fafb;
  color: #111827;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (prefers-color-scheme: dark) {
  .unsubscribe-input {
    background: #374151;
    border-color: #4b5563;
    color: #fff;
  }
}
</style>
