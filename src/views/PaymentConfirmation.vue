<script setup lang="ts">
import IconCheckmark from '@/components/icons/IconCheckmark.vue'
import IconDigitalIssue from '@/components/icons/IconDigitalIssue.vue'
import IconCross from '@/components/icons/IconCross.vue'
import { useItemsStore } from '@/stores/items'
import { usePaymentStore } from '@/stores/payment'
import { usePDFDownloadStore } from '@/stores/pdfDownload'
import { useSettingsStore } from '@/stores/settings'
import { computed, onMounted, ref } from 'vue'
import FeedbackForm from '@/components/FeedbackForm.vue'
import { itemTypeClass } from '@/utils/itemTypeClass'
import { thumbnailPath } from '@/utils/itemImage'
import { ORDER_VOUCHER_PDF } from '@/api/endpoints'
import { readStorage } from '@/utils/storage'

const DONATION_ITEM_ID = 2

const paymentStore = usePaymentStore()
const settStore = useSettingsStore()
const itemsStore = useItemsStore()
const PDFDownloadStore = usePDFDownloadStore()

const isConfirmed = ref(paymentStore.timeStamp == '')

function currentDate() {
  const current = new Date()
  const date = `${current.getDate()}.${current.getMonth() + 1}.${current.getFullYear()}`
  return date
}

const price = computed(() =>
  paymentStore.verification?.TotalSum ? paymentStore.verification?.TotalSum / 100 : 0
)

const downloadLinks = computed(() => paymentStore.verification?.PDFDownloadLinks)

const purchasedItems = computed(() => {
  const items = paymentStore.verification?.PurchasedItems
  if (!items) return []

  // Use a shallow copy to avoid mutating the original array and convert booleans to numbers for arithmetic
  // Digital license items (non-abonement) go last; abonement items sort normally
  const tmp_items = [...items].sort(
    (a, b) =>
      Number(isLicenseItem(a.Item) && !isAbonementItem(a.Item)) -
      Number(isLicenseItem(b.Item) && !isAbonementItem(b.Item))
  )

  // duplicate items with quantity > 1
  const result: typeof tmp_items = []

  tmp_items.forEach((item) => {
    if (item.Item == DONATION_ITEM_ID) {
      // donation item, only one entry
      result.push({ ...item })
      return
    }

    for (let i = 0; i < item.Quantity; i++) {
      result.push({ ...item, Quantity: 1 })
    }
  })

  // donation should be at the end
  result.sort((a, b) => (a.Item == DONATION_ITEM_ID ? 1 : 0) - (b.Item == DONATION_ITEM_ID ? 1 : 0))

  return result
})

// Digital items that are read online. PDF items are left out, their download
// link is attached either to the item itself or to its license item.
const digitalItems = computed(() => {
  const items = purchasedItems.value
  if (!items) return []

  return items.filter((item) => {
    const itemDetails = itemsStore.items?.find((i) => i.ID == item.Item)
    return (
      itemDetails &&
      itemDetails.LicenseItem &&
      itemDetails.Type !== 'abonement' &&
      itemDetails.Type !== 'abonement_voucher' &&
      !downloadLinks.value?.some(
        (link) => link.ItemID == item.Item || link.ItemID == itemDetails.LicenseItem
      )
    )
  })
})

const time = ref('not')

function currentTime() {
  const now = new Date()
  time.value = `${now.getHours()}:${now.getMinutes()}:${now.getSeconds()}`
}

const formatTime = (date: string) => {
  const d = new Date(date)
  return d.toLocaleString()
}

function UpdateTime() {
  setTimeout(() => {
    currentTime()
    UpdateTime()
  }, 1000)
}

onMounted(() => {
  itemsStore.getItems()
})

const itemName = (id: number) => {
  const item = itemsStore.items?.find((item) => item.ID == id)

  return item?.Name
}

const isLicenseItem = (id: number) => {
  const item = itemsStore.items?.find((item) => item.ID == id)
  return item?.LicenseItem != null && item?.LicenseItem != undefined
}

const isAbonementItem = (id: number) => {
  const item = itemsStore.items?.find((item) => item.ID == id)
  return item?.Type === 'abonement'
}

// A voucher is delivered as a PDF by mail and can be downloaded here
const hasVoucherPurchase = computed(() =>
  purchasedItems.value.some((item) => itemDetails(item.Item)?.Type === 'abonement_voucher')
)

const voucherPDFUrl = computed(() => `${ORDER_VOUCHER_PDF}?${paymentStore.transactionID}`)

const hasAbonementPurchase = computed(() =>
  purchasedItems.value.some((item) => isAbonementItem(item.Item))
)

const itemDetails = (id: number) => {
  const item = itemsStore.items?.find((item) => item.ID == id)
  return item
}

const hasDigitalItemWithoutPDF = computed(() => digitalItems.value.length > 0)

const downloadPDF = (link: string) => {
  PDFDownloadStore.downloadPDF(link)
  // TODO: Implement validation without triggering spam protection in the browser
  // PDFDownloadStore.validatePDFDownload(link)
  //   .then((res) => {
  //     if (res) {
  //       PDFDownloadStore.downloadPDF(link)
  //     }
  //   })
  //   .catch((error) => {
  //     console.log('PDF is invalid')
  //     alert('PDF is invalid')
  //     console.log(error)
  //   })
}

UpdateTime()
const apiUrl = import.meta.env.VITE_API_URL

const email = readStorage('email') || ''
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #main>
      <div id="payment-confirmation-page" class="flex flex-col items-center gap-6 h-full w-full">
        <div class="confirmation-wrapper w-full text-center flex flex-col gap-4">
          <div class="confirmation-validation text-sm">
            <div>
              <span class="date">{{ currentDate() }} {{ time }}</span>
            </div>
          </div>
          <div v-if="!isConfirmed" class="confirmation-header font-semibold text-x">
            <h1 class="confirmation-title font-bold font-semibold text-xl">
              {{ $t('payment confirmation') }}
            </h1>
            <div class="confirmation-hint text-sm mt-2">
              <div class="confirmation-label">{{ $t('symbol') }}</div>
              <div class="vendor-name">{{ paymentStore.firstName }}</div>
            </div>
          </div>
          <div v-else class="invalid-confirmation-wrapper">
            <div>{{ $t('invalid confirmation') }}</div>
          </div>
        </div>
        <div v-if="!isConfirmed" class="font-bold w-fit relative">
          <div class="purchased-items-wrapper grid grid-cols-2">
            <div
              v-for="item in purchasedItems"
              :key="item.ID"
              :class="[
                purchasedItems?.length == 1 ||
                item.Item == DONATION_ITEM_ID ||
                item.Quantity % 2 == 0
                  ? 'item col-span-2 grid grid-cols-2'
                  : 'item col-span-1',
                itemTypeClass(
                  item.Item == DONATION_ITEM_ID ? 'donation' : itemDetails(item.Item)?.Type
                )
              ]"
            >
              <div
                v-for="(_, element) in Array(item.Quantity)"
                :key="element"
                :class="`item-content relative p-2  ${item.Item == DONATION_ITEM_ID && element > 0 ? 'hidden' : ''} ${item.Item == DONATION_ITEM_ID ? ' col-span-2' : ''}`"
              >
                <img
                  v-if="itemDetails(item.Item)?.Image"
                  class="item-image"
                  :alt="itemDetails(item.Item)?.Name"
                  :src="apiUrl + thumbnailPath(itemDetails(item.Item)?.Image)"
                />
                <div
                  v-if="item.Item == DONATION_ITEM_ID"
                  class="item-donation-label-wrapper col-span-2 text-s w-full text-center font-semibold text-white bg-gray-500 p-3 rounded-full mb-3"
                >
                  <div class="item-donation-label col-span-2">
                    {{ item.Quantity / 100 + ' €' }}
                    {{
                      settStore.settings.UseTipInsteadOfDonation
                        ? $t('customtip')
                        : $t('customdonation')
                    }}
                  </div>
                </div>
                <div class="item-confirmation-icon">
                  <div
                    v-if="isLicenseItem(item.Item) || isAbonementItem(item.Item)"
                    class="check-mark-success bg-white border-2 rounded-full h-15 w-15 fill-white right-0 top-0 place-items-center grid"
                  >
                    <IconDigitalIssue />
                  </div>
                  <div
                    v-else-if="item.Item !== DONATION_ITEM_ID"
                    class="check-mark-success bg-green-600 rounded-full h-15 w-15 fill-white right-0 top-0 place-items-center grid"
                  >
                    <IconCheckmark />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="price-wrapper w-full row-span-2">
            <p class="price text-center text-3xl font-semibold">{{ price.toFixed(2) }}€</p>
          </div>
          <div class="timestamp-wrapper text-center w-full row-span-1">
            {{ $t('bought') }} {{ formatTime(paymentStore.timeStamp) }}
          </div>
          <div class="w-full row-span-1 mt-1">
            <button
              v-for="downloadLink in downloadLinks"
              :key="downloadLink.ItemID"
              class="digital-item-download-button bg-gray-500 rounded-full text-center p-5 customfont text-sm font font-semibold w-full"
              :style="'background-color:' + settStore.settings.Color"
              @click="downloadPDF(downloadLink.Link)"
            >
              {{ $t('Download') + ' ' + itemName(downloadLink.ItemID) }}
            </button>
          </div>
          <p
            v-if="hasVoucherPurchase"
            class="voucher-sent-hint text-center text-sm font-normal mt-3"
          >
            {{ $t('voucherSentByMail', { email }) }}
          </p>
          <div
            v-if="hasVoucherPurchase && paymentStore.transactionID"
            class="voucher-download mt-3"
          >
            <a :href="voucherPDFUrl" download>
              <button
                class="voucher-download-button rounded-full text-center p-5 customfont text-sm font-semibold w-full cursor-pointer"
                :style="
                  'background-color:' +
                  settStore.settings.Color +
                  '; color: ' +
                  settStore.settings.FontColor
                "
              >
                {{ $t('downloadVoucher') }}
              </button>
            </a>
          </div>
          <div v-if="hasDigitalItemWithoutPDF" class="digitial-item-link mt-3">
            <!-- The WordPress one-time login link logs the customer in directly; without it
                 they land on the online paper with their email filled in -->
            <a
              :href="
                paymentStore.verification?.InviteURL ||
                settStore.settings.DigitalItemsUrl + '?email=' + email
              "
              target="_blank"
              rel="noopener noreferrer"
            >
              <button
                class="digital-item-download-button bg-gray-500 rounded-full text-center p-5 customfont text-sm font font-semibold w-full cursor-pointer"
                :style="
                  'background-color:' +
                  settStore.settings.Color +
                  '; color: ' +
                  settStore.settings.FontColor
                "
              >
                {{
                  $t('accessDigitalItem', {
                    itemName: digitalItems[0]?.Item ? itemDetails(digitalItems[0].Item)?.Name : ''
                  })
                }}
              </button>
            </a>
          </div>
          <div
            v-if="
              hasAbonementPurchase &&
              settStore.settings.AbonementEnabled &&
              settStore.settings.AbonementUrl
            "
            class="abonement-link mt-3"
          >
            <a :href="settStore.settings.AbonementUrl" target="_blank" rel="noopener noreferrer">
              <button
                class="abonement-button rounded-full text-center p-5 customfont text-sm font-semibold w-full cursor-pointer"
                :style="
                  'background-color:' +
                  settStore.settings.Color +
                  '; color: ' +
                  settStore.settings.FontColor
                "
              >
                {{ $t('viewAbonement') }}
              </button>
            </a>
          </div>
          <div
            v-if="
              paymentStore.verification?.InviteURL &&
              !hasDigitalItemWithoutPDF &&
              (!hasVoucherPurchase || hasAbonementPurchase)
            "
            class="wp-invite-link mt-3"
          >
            <a
              :href="paymentStore.verification.InviteURL"
              target="_blank"
              rel="noopener noreferrer"
            >
              <button
                class="wp-invite-button rounded-full text-center p-5 customfont text-sm font-semibold w-full cursor-pointer"
                :style="
                  'background-color:' +
                  settStore.settings.Color +
                  '; color: ' +
                  settStore.settings.FontColor
                "
              >
                {{ $t('wpInviteLogin') }}
              </button>
            </a>
          </div>
          <FeedbackForm class="mt-4" />
        </div>
        <div v-else class="text-6xl row-span-4 font-bold w-fit h-full relative">
          <div
            class="check-mark-failed bg-red-600 rounded-full h-44 w-44 fill-white right-0 top-0 place-items-center grid"
          >
            <IconCross />
          </div>
          <FeedbackForm class="mt-4" />
        </div>
      </div>
    </template>
  </component>
</template>

<style scoped>
.item-image {
  margin-bottom: 10px;
  /* all images should have the same size */
  object-fit: cover;
  height: 150px;
  width: 120px;
}
.item {
  position: relative;
}
.item-confirmation-icon {
  position: absolute;
  top: 30px;
  right: 10px;
}
</style>
