<script setup lang="ts">
import WaitingAnimation from '@/components/WaitingAnimation.vue'
import { useShopStore } from '@/stores/ShopStore'
import { usePaymentStore } from '@/stores/payment'
import { useSettingsStore } from '@/stores/settings'
import { useVendorStore } from '@/stores/vendor'
import { onMounted, ref } from 'vue'
import { trackCart } from '@/utils/matomo'
import FeedbackForm from '@/components/FeedbackForm.vue'
import { isBackendUnreachable } from '@/api/api'

const shopStore = useShopStore()
const paymentStore = usePaymentStore()
const settings = useSettingsStore()
const vendorStore = useVendorStore()
const items = shopStore.amount

const errorMessage = ref('')
const errorMessageDetail = ref('')
const errorTimestamp = ref(new Date().toISOString())
const canRetry = ref(false)
const donation = shopStore.donation
let itemsCleaned: typeof items = []

function submitOrder() {
  errorMessage.value = ''
  errorMessageDetail.value = ''
  canRetry.value = false

  return paymentStore
    .postOrder(itemsCleaned, 1, vendorStore.vendorid, paymentStore.email)
    .catch((error) => {
      errorMessage.value = error.message
      errorMessageDetail.value = error.response?.data ?? ''
      errorTimestamp.value = new Date().toISOString()
      canRetry.value = isBackendUnreachable(error)
      // eslint-disable-next-line no-console
      console.log(error)
    })
}

onMounted(() => {
  if (!(donation && donation > 0)) {
    shopStore.deleteZeroDonation()
  }

  // delete empty items
  itemsCleaned = items.filter((item) => item.quantity > 0)

  trackCart(
    settings.settings,
    itemsCleaned.map((item) => ({
      id: item.item,
      name: shopStore.getName(item.item),
      price:
        item.item == shopStore.donationItem
          ? item.quantity / 100
          : shopStore.getPriceInEuro(item.item),
      quantity: item.item == shopStore.donationItem ? 1 : item.quantity
    }))
  )

  submitOrder()
})
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #main>
      <main class="h-full grid grid-rows-6 place-items-center">
        <WaitingAnimation v-if="errorMessage === ''" />
        <div v-else>
          <div class="text-center font-semibold text-3xl pb-4 text-rose-700 pt-10">
            {{ $t('error') }}
          </div>
          <div class="text-center font-semibold text-3xl pb-4">
            {{ errorMessage }}
          </div>
          <div class="text-center text-small pb-4">
            {{ errorMessageDetail }}
          </div>
          <div class="text-center">{{ errorTimestamp }}</div>
          <div v-if="canRetry" class="text-center mt-6">
            <button
              id="retry-button"
              type="button"
              class="rounded-full text-center p-5 customfont text-3xl font-semibold w-full"
              :style="'background-color:' + settings.settings.Color"
              @click="submitOrder"
            >
              {{ $t('tryagain') }}
            </button>
          </div>
          <FeedbackForm class="mt-6" />
        </div>
      </main>
    </template>
  </component>
</template>

<style scoped>
.customcolor {
  background-color: v-bind(settings.settings.Color);
}
</style>
