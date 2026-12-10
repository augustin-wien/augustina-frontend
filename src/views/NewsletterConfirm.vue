<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { isAxiosError } from 'axios'
import { confirmNewsletter } from '@/api/api'

// Opened from the link in the double opt-in mail
const route = useRoute()
const state = ref<'loading' | 'confirmed' | 'expired' | 'invalid' | 'failed'>('loading')

const failureStates: Record<number, 'expired' | 'invalid'> = { 410: 'expired', 404: 'invalid' }

const errorKeys = {
  expired: 'newsletterConfirmExpired',
  invalid: 'newsletterConfirmInvalid',
  failed: 'newsletterConfirmFailed'
} as const

onMounted(async () => {
  const token = route.query.token

  if (typeof token !== 'string' || !token) {
    state.value = 'invalid'
    return
  }

  try {
    await confirmNewsletter(token)
    state.value = 'confirmed'
  } catch (err) {
    const status = isAxiosError(err) ? err.response?.status : undefined
    state.value = failureStates[status ?? 0] ?? 'failed'
  }
})
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #main>
      <div id="newsletter-confirm" class="w-full max-w-xl mx-auto px-4 pb-8 text-center">
        <h1 class="text-3xl font-bold mb-6">{{ $t('newsletter') }}</h1>
        <p v-if="state === 'loading'">{{ $t('loading') }}</p>
        <div v-else-if="state === 'confirmed'" id="newsletter-confirmed" role="status">
          <p class="text-xl font-semibold mb-2">{{ $t('newsletterConfirmedTitle') }}</p>
          <p>{{ $t('newsletterConfirmed') }}</p>
        </div>
        <div v-else id="newsletter-confirm-error" role="alert">
          <p class="mb-4">{{ $t(errorKeys[state as keyof typeof errorKeys]) }}</p>
          <a v-if="state !== 'failed'" href="/newsletter" class="signup-again underline">
            {{ $t('newsletterSignupAgain') }}
          </a>
        </div>
      </div>
    </template>
  </component>
</template>
