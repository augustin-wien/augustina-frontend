<script lang="ts" setup>
import Toast from '@/components/ToastMessage.vue'
import {
  checkWordPressIssue,
  fetchItemPDF,
  fetchOnlineIssueMailStatus,
  type WordPressIssueCheck
} from '@/api/api'
import router from '@/router'
import type { ItemUpload } from '@/stores/items'
import { useItemsStore, ITEM_TYPES } from '@/stores/items'
import { useKeycloakStore } from '@/stores/keycloak'
import { useSettingsStore, vouchersEnabled } from '@/stores/settings'
import { blockingCampaigns, useCampaignsStore, type CampaignRef } from '@/stores/campaigns'
import { faEnvelope, faPen } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import Card from '@/components/ui/Card.vue'
import Button from '@/components/ui/Button.vue'
import FormField from '@/components/ui/FormField.vue'
import Modal from '@/components/ui/Modal.vue'
import PageHeader from '@/components/ui/PageHeader.vue'

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { isAxiosError } from 'axios'
import { apiErrorMessage, errorMessage } from '@/utils/apiError'

const { t } = useI18n()
const itemsStore = useItemsStore()
const keycloakStore = useKeycloakStore()
const settingsStore = useSettingsStore()
const campaignsStore = useCampaignsStore()

const availableItemTypes = computed(() =>
  ITEM_TYPES.filter((type) => {
    // Keep the item's own type selectable when its module was switched off since
    if (type === updatedItem.value?.Type) return true
    if (type === 'abonement') return settingsStore.settings.AbonementEnabled
    if (type === 'abonement_voucher') return vouchersEnabled(settingsStore.settings)
    return true
  })
)

const authenticated = computed(() => keycloakStore.authenticated)

const updatedItem = ref<ItemUpload | null>()

watch(
  authenticated,
  (val) => {
    if (val) {
      itemsStore.getItems()
      itemsStore.getItemsBackoffice()
    }
  },
  { immediate: true }
)

const items = computed(() => itemsStore.itemsBackoffice)

const licenseItems = computed(() => itemsStore.itemsBackoffice.filter((item) => item.IsLicenseItem))

const item = computed(() => updatedItem.value)

const route = useRoute()
const idParams = computed(() => Number(route.params.ID))

function getItem() {
  if (!isNaN(idParams.value)) {
    const i = items.value.find((item) => item.ID === idParams.value)
    //@ts-ignore
    return JSON.parse(JSON.stringify(i))
  } else {
    return null
  }
}

watch(idParams, (newVal) => {
  if (newVal) {
    updatedItem.value = getItem()
  }
})

watch(items, (newVal) => {
  if (newVal) {
    updatedItem.value = getItem()
  }
})

const toast = ref<{ type: string; message: string } | null>(null)

// Keycloak grants access to online issues and abonements by their license group,
// without it customers can buy the item but not read it. PDF items need none.
const licenseGroupRequired = computed(
  () =>
    !!updatedItem.value &&
    ['online_issue', 'abonement', 'abonement_voucher'].includes(updatedItem.value.Type) &&
    !updatedItem.value.IsPDFItem
)

const isVoucher = computed(() => updatedItem.value?.Type === 'abonement_voucher')

const isDigitalItem = computed(
  () =>
    !!updatedItem.value &&
    ['online_issue', 'abonement', 'abonement_voucher'].includes(updatedItem.value.Type)
)

watch(isDigitalItem, (digital) => {
  if (!digital && updatedItem.value) updatedItem.value.LicenseItem = null
})

const updateItem = async () => {
  if (licenseGroupRequired.value && !updatedItem.value?.LicenseGroup?.trim()) {
    showToast('error', t('licenseGroupRequired'))
    return
  }

  const duration = updatedItem.value?.AboDurationMonths ?? 0

  if (isVoucher.value && (duration < 1 || duration > 120)) {
    showToast('error', t('aboDurationRequired'))
    return
  }

  try {
    await itemsStore.updateItem(updatedItem.value as ItemUpload)
    showToast('success', 'Produkt erfolgreich aktualisiert')
    await itemsStore.getItems()
    router.push({ name: 'Backoffice Product Settings' })
  } catch (err) {
    const campaigns = blockingCampaigns(err)

    if (campaigns) {
      askToDisableCampaigns(campaigns, updateItem)
      return
    }

    showToast('error', `Produkt konnte nicht aktualisiert werden. ${errorMessage(err)}`)
  }
}

// A product that a campaign still advertises can be neither disabled nor deleted --------------

const campaignConflict = ref<{ campaigns: CampaignRef[]; retry: () => Promise<void> } | null>(null)
const disablingCampaigns = ref(false)

const askToDisableCampaigns = (campaigns: CampaignRef[], retry: () => Promise<void>) => {
  campaignConflict.value = { campaigns, retry }
}

const disableCampaignsAndRetry = async () => {
  if (!campaignConflict.value) return

  const { campaigns, retry } = campaignConflict.value

  disablingCampaigns.value = true

  try {
    await campaignsStore.disableCampaigns(campaigns.map((c) => c.id))
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Disabling campaigns failed:', error)
    showToast('error', t('campaignSaveFailed'))
    return
  } finally {
    disablingCampaigns.value = false
    campaignConflict.value = null
  }

  await retry()
}

// Checking the license group in WordPress ---------------------------------------

// The check needs the WordPress invite settings; an empty license group only asks
// whether they are set up, without calling WordPress.
const wpInviteConfigured = ref(false)

onMounted(async () => {
  try {
    wpInviteConfigured.value = (await checkWordPressIssue('')).data.configured
  } catch {
    wpInviteConfigured.value = false
  }
})

const wpIssueChecking = ref(false)
const wpIssueCheck = ref<WordPressIssueCheck | null>(null)

watch(
  () => updatedItem.value?.LicenseGroup,
  () => {
    wpIssueCheck.value = null
  }
)

const checkWpIssue = async () => {
  wpIssueChecking.value = true
  wpIssueCheck.value = null

  try {
    wpIssueCheck.value = (await checkWordPressIssue(updatedItem.value?.LicenseGroup ?? '')).data
  } catch (err) {
    wpIssueCheck.value = {
      configured: true,
      ok: false,
      message: apiErrorMessage(err, String(err)),
      issue: { exists: false, issue_number: '', published: false, is_demo: false }
    }
  } finally {
    wpIssueChecking.value = false
  }
}

// Sending a new online issue to the abonnents ----------------------------------

// Whether the saved item is published - the backend only sends enabled online issues, so
// unsaved changes to the toggle don't count.
const savedItemEnabled = computed(
  () => items.value.find((i) => i.ID === idParams.value)?.Disabled === false
)

const showNotifyModal = ref(false)
const notifying = ref(false)

// How far mailing the online issue to the abonnents got
type MailDeliveryStatus = {
  Counts: Record<string, number>
  Total: number
  FirstQueuedAt: string | null
  LastSentAt: string | null
}
const mailStatus = ref<MailDeliveryStatus | null>(null)

const loadMailStatus = async () => {
  if (updatedItem.value?.Type !== 'online_issue' || !idParams.value) {
    mailStatus.value = null
    return
  }

  try {
    mailStatus.value = (await fetchOnlineIssueMailStatus(idParams.value)).data
  } catch {
    mailStatus.value = null
  }
}

watch(() => [idParams.value, updatedItem.value?.Type], loadMailStatus, { immediate: true })

const alreadySent = computed(() => (mailStatus.value?.Total ?? 0) > 0)

const mailsOpen = computed(
  () => (mailStatus.value?.Counts.pending ?? 0) + (mailStatus.value?.Counts.sending ?? 0)
)

// The mails go out in the background; refresh the status while some are still open
let mailStatusTimer: ReturnType<typeof setTimeout> | undefined

const refreshMailStatusWhileOpen = async (rounds = 20) => {
  clearTimeout(mailStatusTimer)
  await loadMailStatus()

  if (mailsOpen.value > 0 && rounds > 0) {
    mailStatusTimer = setTimeout(() => refreshMailStatusWhileOpen(rounds - 1), 3000)
  }
}

onBeforeUnmount(() => clearTimeout(mailStatusTimer))

const formatDateTime = (value: string | null) => (value ? new Date(value).toLocaleString() : '')

const notifyAbonements = async () => {
  if (!item.value) return

  notifying.value = true

  try {
    const { recipients, alreadyMailed, newsletterRecipients } = await itemsStore.notifyAbonements(
      item.value.ID
    )

    const message =
      recipients === 0 && alreadyMailed > 0
        ? t('notifyAbonementsNoneNew', { count: alreadyMailed })
        : t('notifyAbonementsSent', { count: recipients })

    showToast(
      'success',
      newsletterRecipients > 0
        ? `${message} ${t('notifyAbonementsNewsletter', { count: newsletterRecipients })}`
        : message
    )

    setTimeout(() => refreshMailStatusWhileOpen(), 1000)
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Sending the issue to the abonnents failed:', error)

    showToast('error', `${t('notifyAbonementsFailed')} ${apiErrorMessage(error)}`)
  } finally {
    notifying.value = false
    showNotifyModal.value = false
  }
}

const showDeleteModal = ref(false)
const deleteLinkedLicense = ref(false)

const linkedLicenseName = computed(() => {
  const licenseId = item.value?.LicenseItem
  if (!licenseId) return ''
  return itemsStore.itemsBackoffice.find((i) => i.ID === licenseId)?.Name ?? ''
})

const usedByItem = computed(() =>
  item.value?.IsLicenseItem
    ? itemsStore.itemsBackoffice.find((i) => i.LicenseItem === item.value?.ID)
    : undefined
)

const showDeleteModalF = (event: Event) => {
  event.preventDefault()
  deleteLinkedLicense.value = false
  showDeleteModal.value = true
}

const deleteItem = async () => {
  try {
    if (item.value) {
      await itemsStore.deleteItem(item.value.ID, deleteLinkedLicense.value)
      showToast('success', 'Produkt erfolgreich gelöscht')
      router.push({ name: 'Backoffice Product Settings' })
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error deleting item:', error)
    showDeleteModal.value = false

    const campaigns = blockingCampaigns(error)

    if (campaigns) {
      askToDisableCampaigns(campaigns, deleteItem)
      return
    }

    showToast(
      'error',
      isAxiosError(error) && error.response?.status === 409
        ? 'Lizenz-Item ist noch einem Produkt zugeordnet und kann nicht gelöscht werden'
        : 'Produkt konnte nicht gelöscht werden'
    )
  }
}

const showToast = (type: string, message: string) => {
  toast.value = { type, message }

  setTimeout(() => {
    toast.value = null
  }, 5000)
}

const pickedFile = (event: Event) => (event.target as HTMLInputElement).files?.[0]

const updateImage = (event: Event) => {
  if (!updatedItem.value) return
  updatedItem.value.Image = pickedFile(event)
}

const updatePDF = (event: Event) => {
  if (!updatedItem.value) return
  updatedItem.value.PDF = pickedFile(event) ?? null
}

// Whether the saved item has a PDF attached; a newly chosen file is only stored on save
const savedItemHasPDF = computed(() => !!items.value.find((i) => i.ID === idParams.value)?.PDF)

// Opens the stored PDF in a new tab, where it can also be downloaded. The endpoint
// needs the admin token, so the file is fetched here instead of linking to it.
const viewPDF = async () => {
  if (!item.value) return
  // Open the tab right away, browsers block popups opened after an await
  const tab = window.open('', '_blank')

  try {
    const response = await fetchItemPDF(item.value.ID)
    const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
    if (tab) tab.location.href = url
    else window.location.href = url
  } catch (error) {
    tab?.close()
    // eslint-disable-next-line no-console
    console.error('Loading the PDF failed:', error)
    showToast('error', t('pdfLoadFailed'))
  }
}

const apiUrl = import.meta.env.VITE_API_URL

const previewImage = (image: string | Blob | MediaSource) => {
  if (!image || image === '') return
  else if (typeof image === 'string') return apiUrl + image
  // @ts-ignore
  else return URL.createObjectURL(image)
}
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #header>
      <PageHeader
        :title="item?.Name ?? ''"
        show-back
        @back="router.push({ name: 'Backoffice Product Settings' })"
      />
    </template>

    <template v-if="updatedItem" #main>
      <div v-if="item" class="product-page">
        <div class="product-grid">
          <!-- Left column: Basic info -->
          <Card>
            <h2 class="section-title">{{ $t('name') }} &amp; {{ $t('itemType') }}</h2>
            <div class="field-stack">
              <FormField :label="$t('productId')">
                <input type="text" :value="updatedItem.ID" class="aug-input" readonly />
              </FormField>
              <FormField :label="$t('itemType')" for="itemType">
                <select id="itemType" v-model="updatedItem.Type" class="aug-input">
                  <option v-for="itemType in availableItemTypes" :key="itemType" :value="itemType">
                    {{ $t(`itemType_${itemType}`) }}
                  </option>
                </select>
              </FormField>
              <FormField :label="$t('name')" for="itemName">
                <input
                  id="itemName"
                  v-model="updatedItem.Name"
                  type="text"
                  class="aug-input"
                  required
                />
              </FormField>
              <FormField :label="$t('description')" for="description">
                <input
                  id="description"
                  v-model="updatedItem.Description"
                  type="text"
                  class="aug-input"
                />
              </FormField>
              <div class="field-row-2">
                <FormField :label="`${$t('price')} (Cent)`" for="price">
                  <input
                    id="price"
                    v-model="updatedItem.Price"
                    type="number"
                    class="aug-input"
                    required
                  />
                </FormField>
                <FormField :label="$t('order')" for="itemOrder">
                  <input
                    id="itemOrder"
                    v-model="updatedItem.ItemOrder"
                    type="number"
                    class="aug-input"
                  />
                </FormField>
              </div>
            </div>
          </Card>

          <!-- Right column: Appearance + Visibility + License -->
          <div class="field-stack">
            <Card>
              <h2 class="section-title">{{ $t('image') }} &amp; {{ $t('color') }}</h2>
              <div class="field-stack">
                <div class="field-row-2">
                  <FormField :label="$t('Item background color')" for="itemColor">
                    <input
                      id="itemColor"
                      v-model="updatedItem.ItemColor"
                      type="color"
                      class="color-input"
                    />
                  </FormField>
                  <FormField :label="$t('Item text color')" for="itemTextColor">
                    <input
                      id="itemTextColor"
                      v-model="updatedItem.ItemTextColor"
                      type="color"
                      class="color-input"
                    />
                  </FormField>
                </div>
                <FormField :label="$t('image')">
                  <img
                    v-if="item.Image"
                    :src="previewImage(item.Image)"
                    alt="item image"
                    class="item-image-preview"
                  />
                  <input
                    id="image"
                    type="file"
                    accept="image/png, image/jpeg"
                    class="aug-input"
                    @change="updateImage"
                  />
                </FormField>
              </div>
            </Card>

            <Card>
              <h2 class="section-title">{{ $t('isDisabled') }}</h2>
              <label class="aug-toggle">
                <input id="isDisabled" v-model="updatedItem.Disabled" type="checkbox" />
                <span class="aug-toggle-track"></span>
                <span>{{ updatedItem.Disabled ? $t('yes') : $t('no') }}</span>
              </label>
            </Card>

            <Card v-if="updatedItem.Type === 'online_issue'">
              <h2 class="section-title">{{ $t('abonements') }}</h2>
              <div class="field-stack">
                <p class="card-hint">
                  {{
                    savedItemEnabled ? $t('notifyAbonementsHint') : $t('notifyAbonementsDisabled')
                  }}
                </p>
                <div v-if="mailStatus && alreadySent" class="mail-status" data-test="mail-status">
                  <p>
                    {{
                      $t('onlineIssueMailStatus', {
                        sent: mailStatus.Counts.sent ?? 0,
                        total: mailStatus.Total
                      })
                    }}
                    <span v-if="mailStatus.LastSentAt">
                      ·
                      {{
                        $t('onlineIssueMailLastSent', {
                          date: formatDateTime(mailStatus.LastSentAt)
                        })
                      }}
                    </span>
                  </p>
                  <p v-if="mailsOpen > 0">{{ $t('onlineIssueMailOpen', { count: mailsOpen }) }}</p>
                  <p v-if="(mailStatus.Counts.failed ?? 0) > 0" class="mail-status-failed">
                    {{ $t('onlineIssueMailFailed', { count: mailStatus.Counts.failed }) }}
                  </p>
                  <router-link
                    :to="{
                      path: '/backoffice/mails',
                      query: { item_id: String(idParams), kind: 'online_issue' }
                    }"
                  >
                    {{ $t('onlineIssueMailShow') }}
                  </router-link>
                </div>
                <div>
                  <Button
                    type="button"
                    variant="secondary"
                    :disabled="!savedItemEnabled || notifying"
                    @click="showNotifyModal = true"
                  >
                    <font-awesome-icon :icon="faEnvelope" />
                    {{ alreadySent ? $t('notifyAbonementsAgain') : $t('notifyAbonements') }}
                  </Button>
                </div>
              </div>
            </Card>

            <Card>
              <h2 class="section-title">{{ $t('licenseItem') }}</h2>
              <div class="field-stack">
                <label class="aug-toggle">
                  <input id="isLicenseItem" v-model="updatedItem.IsLicenseItem" type="checkbox" />
                  <span class="aug-toggle-track"></span>
                  <span>{{ $t('isLicenseItem') }}</span>
                </label>

                <template v-if="!updatedItem.IsLicenseItem">
                  <FormField
                    v-if="isDigitalItem || updatedItem.LicenseItem"
                    :label="$t('licenseItem')"
                    for="licenseItem"
                    :error="!isDigitalItem ? $t('licenseItemOnlyDigital') : undefined"
                  >
                    <div class="license-item-row">
                      <select id="licenseItem" v-model="updatedItem.LicenseItem" class="aug-input">
                        <option :value="undefined">-- {{ $t('none') }} --</option>
                        <option
                          v-for="elItem in licenseItems"
                          :key="elItem.ID"
                          :value="elItem.ID"
                          :disabled="!isDigitalItem"
                        >
                          {{ elItem.Name }}
                        </option>
                      </select>
                      <router-link
                        v-if="updatedItem.LicenseItem"
                        :to="`/backoffice/productsettings/update/${updatedItem.LicenseItem}`"
                      >
                        <button type="button" class="aug-icon-btn" :title="$t('edit')">
                          <font-awesome-icon :icon="faPen" />
                        </button>
                      </router-link>
                    </div>
                  </FormField>

                  <FormField
                    v-if="isVoucher"
                    :label="$t('aboDurationMonths')"
                    for="aboDurationMonths"
                    required
                    :hint="$t('aboDurationMonthsHint')"
                  >
                    <input
                      id="aboDurationMonths"
                      v-model.number="updatedItem.AboDurationMonths"
                      type="number"
                      min="1"
                      max="120"
                      class="aug-input"
                      required
                    />
                  </FormField>

                  <template v-if="updatedItem.LicenseItem !== undefined || licenseGroupRequired">
                    <label v-if="!isVoucher" class="aug-toggle">
                      <input id="isPDFItem" v-model="updatedItem.IsPDFItem" type="checkbox" />
                      <span class="aug-toggle-track"></span>
                      <span>{{ $t('isPDFLicenseItem') }}</span>
                    </label>

                    <FormField
                      v-if="!updatedItem.IsPDFItem"
                      :label="$t('licenseGroup')"
                      for="licenseGroup"
                      :required="licenseGroupRequired"
                      :hint="licenseGroupRequired ? $t('licenseGroupHint') : undefined"
                    >
                      <input
                        id="licenseGroup"
                        v-model="updatedItem.LicenseGroup"
                        type="text"
                        class="aug-input"
                        placeholder="z.B. digital_edition"
                        :required="licenseGroupRequired"
                      />
                      <div
                        v-if="wpInviteConfigured && updatedItem.Type === 'online_issue'"
                        class="wp-issue-check"
                      >
                        <Button
                          type="button"
                          variant="secondary"
                          :disabled="wpIssueChecking || !updatedItem.LicenseGroup?.trim()"
                          @click="checkWpIssue"
                        >
                          {{ wpIssueChecking ? $t('wpIssueChecking') : $t('wpIssueCheck') }}
                        </Button>
                        <p
                          v-if="wpIssueCheck"
                          class="wp-issue-check-result"
                          :class="wpIssueCheck.ok ? 'is-success' : 'is-error'"
                        >
                          {{ wpIssueCheck.ok ? '✓' : '✗' }} {{ wpIssueCheck.message }}
                        </p>
                      </div>
                    </FormField>

                    <FormField v-if="updatedItem.IsPDFItem" :label="$t('pdf item')" for="pdf">
                      <input
                        id="pdf"
                        type="file"
                        accept=".pdf"
                        class="aug-input"
                        @change="updatePDF"
                      />
                      <Button
                        v-if="savedItemHasPDF"
                        type="button"
                        variant="secondary"
                        class="mt-2"
                        @click="viewPDF"
                      >
                        {{ $t('viewPDF') }}
                      </Button>
                    </FormField>
                  </template>
                </template>
              </div>
            </Card>
          </div>
        </div>

        <div class="form-actions">
          <Button type="button" variant="danger" @click="showDeleteModalF">{{
            $t('delete')
          }}</Button>
          <Button type="button" variant="primary" @click="updateItem">{{ $t('save') }}</Button>
        </div>

        <Toast v-if="toast" :toast="toast" @close="toast = null" />
      </div>

      <Modal
        :open="showNotifyModal"
        size="sm"
        :title="$t('notifyAbonements')"
        @close="showNotifyModal = false"
      >
        <p>
          {{
            alreadySent
              ? $t('notifyAbonementsConfirmAgain', { name: updatedItem.Name })
              : $t('notifyAbonementsConfirm', { name: updatedItem.Name })
          }}
        </p>
        <template #footer>
          <Button variant="ghost" @click="showNotifyModal = false">{{ $t('cancel') }}</Button>
          <Button variant="primary" :disabled="notifying" @click="notifyAbonements">
            {{ $t('notifyAbonementsSend') }}
          </Button>
        </template>
      </Modal>

      <Modal
        :open="!!campaignConflict"
        size="sm"
        :title="$t('itemInCampaignTitle')"
        @close="campaignConflict = null"
      >
        <p>{{ $t('itemInCampaign') }}</p>
        <ul class="campaign-conflict-list">
          <li v-for="c in campaignConflict?.campaigns" :key="c.id">{{ c.name }}</li>
        </ul>
        <p>{{ $t('itemInCampaignQuestion') }}</p>
        <template #footer>
          <Button variant="ghost" @click="campaignConflict = null">{{ $t('cancel') }}</Button>
          <Button
            variant="primary"
            :disabled="disablingCampaigns"
            @click="disableCampaignsAndRetry"
          >
            {{ $t('itemInCampaignDisable') }}
          </Button>
        </template>
      </Modal>

      <Modal
        :open="showDeleteModal"
        size="sm"
        :title="`${updatedItem.Name} ${$t('delete')}`"
        @close="showDeleteModal = false"
      >
        <p v-if="usedByItem">
          {{ $t('licenseItemInUse', { name: usedByItem.Name }) }}
        </p>
        <template v-else>
          <p>{{ $t('deletionConfirmation') }}</p>
          <label v-if="item?.LicenseItem" class="aug-checkbox">
            <input v-model="deleteLinkedLicense" type="checkbox" />
            <span>{{ $t('deleteLinkedLicense', { name: linkedLicenseName }) }}</span>
          </label>
        </template>
        <template #footer>
          <Button variant="ghost" @click="showDeleteModal = false">{{ $t('cancel') }}</Button>
          <Button variant="danger" :disabled="!!usedByItem" @click="deleteItem">{{
            $t('delete')
          }}</Button>
        </template>
      </Modal>
    </template>
  </component>
</template>

<style scoped>
.campaign-conflict-list {
  margin: 8px 0 12px 20px;
  list-style: disc;
  font-weight: 600;
}
.mail-status {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.mail-status a {
  color: var(--color-accent);
  font-weight: 600;
}
.mail-status-failed {
  color: var(--color-danger);
}
.product-page {
  margin-top: 16px;
  padding-bottom: 40px;
}
.product-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: start;
}
.section-title {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-text-muted);
  margin-bottom: 14px;
}
.card-hint {
  font-size: 13px;
  color: var(--color-text-muted);
}
.field-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.field-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.color-input {
  width: 100%;
  height: 40px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  padding: 2px;
}
.item-image-preview {
  max-height: 160px;
  object-fit: contain;
  border-radius: var(--radius-sm);
  margin-bottom: 8px;
}
.license-item-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.wp-issue-check {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
}
.wp-issue-check-result {
  font-size: 13px;
  margin: 0;
  overflow-wrap: anywhere;
}
.wp-issue-check-result.is-success {
  color: var(--color-success);
}
.wp-issue-check-result.is-error {
  color: var(--color-danger);
}
.license-item-row .aug-input {
  flex: 1;
}
.form-actions {
  display: flex;
  justify-content: space-between;
  padding-top: 16px;
}

@media (max-width: 900px) {
  .product-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .field-row-2 {
    grid-template-columns: 1fr;
  }
}
</style>
