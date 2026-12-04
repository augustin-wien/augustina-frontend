<script setup lang="ts">
import { usePaymentStore } from '@/stores/payment'
import { useSettingsStore } from '@/stores/settings'
import { useRoute } from 'vue-router'
import { computed, onMounted, ref } from 'vue'
import Toast from '@/components/ToastMessage.vue'
import FeedbackForm from '@/components/FeedbackForm.vue'
import { useI18n } from 'vue-i18n'
import { reportVivaFailure, vivaFailureReason } from '@/utils/vivaFailure'
import { vivaEventText } from '@/utils/vivaEventTexts'
import agent from '@/api/agent'

const paymentStore = usePaymentStore()
const settStore = useSettingsStore()
const route = useRoute()
const { t, locale } = useI18n()

const queryValue = (key: string) => {
  const value = route.query[key]

  return typeof value === 'string' ? value : ''
}

// Viva redirects here with s (order code), eventId and eci after a declined or aborted payment
const vivaOrderCode = queryValue('s')
const redirectEventId = queryValue('eventId') || queryValue('EventId')
const eci = queryValue('eci') || queryValue('ECI')
const declinedAtViva = vivaOrderCode !== '' || redirectEventId !== ''
const eventId = ref(redirectEventId)
const reason = computed(() => vivaFailureReason(eventId.value))
const eventText = computed(() => vivaEventText(eventId.value, locale.value))
const retryable = ref(false)
const restarting = ref(false)

const orderCodeFromVerification = () => {
  const raw = paymentStore.transactionID || queryValue('orderCode')

  return new URLSearchParams(raw).get('s') || raw
}

const orderCode = declinedAtViva ? vivaOrderCode : orderCodeFromVerification()

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// The failure webhook can arrive after the redirect, so a missing EventId is asked for a few times
async function loadFailure() {
  const attempts = redirectEventId ? 1 : 3

  for (let i = 0; i < attempts; i++) {
    if (i > 0) {
      await wait(2000)
    }

    try {
      const failure = await agent.VivaWallet.paymentFailure(vivaOrderCode)

      retryable.value = failure.retryable

      if (!eventId.value && failure.eventId !== null) {
        eventId.value = String(failure.eventId)
      }
    } catch {
      return
    }

    if (eventId.value) {
      return
    }
  }
}

onMounted(async () => {
  if (!paymentStore.transactionID && route.query.orderCode) {
    paymentStore.transactionID = route.query.orderCode as string
  }

  if (!declinedAtViva) {
    return
  }

  if (/^\d+$/.test(vivaOrderCode) && /^\d+$/.test(redirectEventId)) {
    agent.VivaWallet.reportFailure(vivaOrderCode, redirectEventId).catch(() => undefined)
  }

  if (/^\d+$/.test(vivaOrderCode)) {
    await loadFailure()
  }

  reportVivaFailure({ orderCode: vivaOrderCode, eventId: eventId.value, eci })
})

const payAgain = async () => {
  restarting.value = true

  try {
    const response = await agent.VivaWallet.retryOrder(vivaOrderCode)

    window.location.href = response.SmartCheckoutURL
  } catch {
    restarting.value = false
    toast.value = { message: t('paymentFailure_retryFailed'), type: 'error' }
  }
}

const retry = () => {
  paymentStore.failedCount = 0
  paymentStore.verification = null

  paymentStore.verifyPayment().then(() => {
    // verification successful, redirect to confirmation page
    if (paymentStore.verification) {
      window.location.href = '/confirmation'
    } else {
      // show toast message or indication to the user
      toast.value = {
        message: t('Trouble verifying payment, please try again.'),
        type: 'error'
      }
    }
  })
}

type ToastMessage = {
  message: string
  type: string
}
const toast = ref<ToastMessage | null>(null)

const currentTime = new Date().toLocaleString()
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #main>
      <div class="h-full w-full grid grid-rows-5 font-semibold text-2xl">
        <Toast v-if="toast" :toast="toast" @close="toast = null" />
        <div class="text-center">
          {{ $t('failed') }}
        </div>
        <div class="row-span-2">
          <img
            alt="Error Alert"
            class="logo mx-auto my-1"
            src="@/assets/red-alert-icon.svg"
            width="180"
            height="105"
          />
        </div>
        <div class="text-center text-lg">
          <p v-if="declinedAtViva" id="failure-reason" class="mb-3 font-normal">
            {{ $t(`paymentFailure_${reason}`) }}
          </p>
          <p v-if="declinedAtViva && eventText" id="failure-event" class="mb-3 text-base">
            {{ eventText }}
          </p>
          <template v-if="orderCode">{{ $t('Order Code') }}: {{ orderCode }}</template>
          <div class="text-sm mt-2">
            {{ currentTime }}
            <template v-if="eventId"> · {{ $t('paymentFailure_code') }} {{ eventId }}</template>
          </div>
        </div>
        <div class="text-center">
          <button
            v-if="!declinedAtViva"
            id="retry-button"
            class="bg-gray-500 rounded-full text-center p-5 customfont text-3xl font font-semibold w-full"
            :style="
              paymentStore.agbChecked || settStore.settings.AGBRequired === false
                ? 'background-color:' + settStore.settings.Color
                : ''
            "
            @click="retry"
          >
            {{ $t('tryagain') }}
          </button>
          <button
            v-if="declinedAtViva && retryable"
            id="pay-again-button"
            class="rounded-full text-center p-5 customfont text-3xl font font-semibold w-full"
            :style="
              'background-color:' +
              settStore.settings.Color +
              ';color:' +
              settStore.settings.FontColor
            "
            :disabled="restarting"
            @click="payAgain"
          >
            {{ $t('paymentFailure_retry') }}
          </button>
          <FeedbackForm class="mt-4" />
        </div>
      </div>
    </template>
  </component>
</template>
