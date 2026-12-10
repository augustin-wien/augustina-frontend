<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCopy } from '@fortawesome/free-solid-svg-icons'
import {
  addNewsletterSubscriber,
  deleteNewsletterSubscriber,
  fetchNewsletterSubscribers,
  resendNewsletterConfirmation,
  setNewsletterSynced,
  unsubscribeNewsletterSubscriber
} from '@/api/api'
import type { NewsletterStatus, NewsletterSubscriber } from '@/api/api'
import { apiErrorMessage } from '@/utils/apiError'
import { exportAsCsv } from '@/utils/utils'
import { newsletterCsvRows } from '@/utils/newsletterCsv'
import { useAuthLoad } from '@/composables/useAuthLoad'
import { useSettingsStore } from '@/stores/settings'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import FormField from '@/components/ui/FormField.vue'
import Modal from '@/components/ui/Modal.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import Toast from '@/components/ToastMessage.vue'

const { t, locale } = useI18n()
const settingsStore = useSettingsStore()

const subscribers = ref<NewsletterSubscriber[]>([])
const counts = ref<Record<NewsletterStatus, number>>({ pending: 0, confirmed: 0, unsubscribed: 0 })
const statusFilter = ref<NewsletterStatus | ''>('')
const syncFilter = ref<'' | 'open' | 'synced'>('')
const searchQuery = ref('')
const toast = ref<{ type: string; message: string } | null>(null)

const showToast = (type: string, message: string) => {
  toast.value = { type, message }

  setTimeout(() => {
    toast.value = null
  }, 5000)
}

const load = async () => {
  try {
    const res = await fetchNewsletterSubscribers()
    subscribers.value = res.data.Subscribers ?? []
    counts.value = res.data.Counts
  } catch {
    showToast('error', t('newsletterLoadFailed'))
  }
}

useAuthLoad(load)

const formatDate = (date?: string | null) =>
  date ? new Date(date).toLocaleDateString(locale.value) : '–'

// Confirmed and unsubscribed addresses still to be taken over into another tool
const syncOpen = (s: NewsletterSubscriber) => s.Status !== 'pending' && !s.SyncedAt
const openCount = computed(() => subscribers.value.filter(syncOpen).length)

const displaySubscribers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()

  return subscribers.value.filter(
    (s) =>
      (!statusFilter.value || s.Status === statusFilter.value) &&
      (!syncFilter.value || (syncFilter.value === 'open' ? syncOpen(s) : !!s.SyncedAt)) &&
      (!q ||
        s.Email.includes(q) ||
        s.FirstName.toLowerCase().includes(q) ||
        s.LastName.toLowerCase().includes(q))
  )
})

const statusVariants: Record<NewsletterStatus, 'success' | 'info' | 'neutral'> = {
  confirmed: 'success',
  pending: 'info',
  unsubscribed: 'neutral'
}

const exportConfirmed = () => {
  const rows = newsletterCsvRows(subscribers.value, [
    t('email'),
    t('firstName'),
    t('lastName'),
    t('newsletterConfirmedAt'),
    t('newsletterUnsubscribeLink')
  ])

  exportAsCsv(rows, `newsletter_${new Date().toISOString().slice(0, 10)}`)
}

const markSynced = async (ids: number[], synced: boolean) => {
  try {
    await setNewsletterSynced(ids, synced)
    await load()
  } catch (err) {
    showToast('error', `${t('newsletterActionFailed')} ${apiErrorMessage(err)}`)
  }
}

const shownOpen = computed(() => displaySubscribers.value.filter(syncOpen))

const markShownSynced = async () => {
  const ids = shownOpen.value.map((s) => s.ID)
  if (!ids.length || !window.confirm(t('newsletterMarkSyncedAsk', { count: ids.length }))) return
  await markSynced(ids, true)
}

const resend = async (s: NewsletterSubscriber) => {
  try {
    await resendNewsletterConfirmation(s.ID)
    showToast('success', t('newsletterConfirmationResent'))
    await load()
  } catch (err) {
    showToast('error', `${t('newsletterActionFailed')} ${apiErrorMessage(err)}`)
  }
}

const unsubscribe = async (s: NewsletterSubscriber) => {
  if (!window.confirm(t('newsletterUnsubscribeAsk', { email: s.Email }))) return

  try {
    await unsubscribeNewsletterSubscriber(s.ID)
    await load()
  } catch (err) {
    showToast('error', `${t('newsletterActionFailed')} ${apiErrorMessage(err)}`)
  }
}

const remove = async (s: NewsletterSubscriber) => {
  if (!window.confirm(t('newsletterDeleteAsk', { email: s.Email }))) return

  try {
    await deleteNewsletterSubscriber(s.ID)
    await load()
  } catch (err) {
    showToast('error', `${t('newsletterActionFailed')} ${apiErrorMessage(err)}`)
  }
}

// Adding an address sends the double opt-in mail like the public form does
const addOpen = ref(false)
const newSubscriber = ref({ Email: '', FirstName: '', LastName: '' })

const add = async () => {
  try {
    await addNewsletterSubscriber({
      Email: newSubscriber.value.Email.trim(),
      FirstName: newSubscriber.value.FirstName.trim(),
      LastName: newSubscriber.value.LastName.trim()
    })

    addOpen.value = false
    newSubscriber.value = { Email: '', FirstName: '', LastName: '' }
    showToast('success', t('newsletterAdded'))
    await load()
  } catch (err) {
    showToast('error', `${t('newsletterActionFailed')} ${apiErrorMessage(err)}`)
  }
}

// The code for a "Custom HTML" block in WordPress: the iframe grows with the form
const embedOpen = ref(false)
const origin = window.location.origin
const signupUrl = `${origin}/newsletter?title=0`
const unsubscribeUrl = `${origin}/newsletter/unsubscribe`

const embedCode = computed(
  () => `<iframe id="augustin-newsletter" src="${signupUrl}" title="${t('newsletter')}" style="width:100%;height:560px;border:0;" loading="lazy"></iframe>
<script>
window.addEventListener('message', function (e) {
  if (e.origin !== '${origin}' || !e.data || e.data.type !== 'augustin-newsletter-height') return;
  document.getElementById('augustin-newsletter').style.height = e.data.height + 'px';
});
</${'script'}>`
)

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    showToast('success', t('newsletterCopied'))
  } catch {
    showToast('error', t('newsletterCopyFailed'))
  }
}
</script>

<template>
  <component :is="$route.meta.layout || 'div'">
    <template #header>
      <PageHeader :title="$t('newsletter')">
        <input
          v-model="searchQuery"
          type="text"
          :placeholder="$t('newsletterSearchPlaceholder')"
          class="aug-input"
          style="width: auto"
        />
        <select
          v-model="statusFilter"
          class="aug-input"
          style="width: auto"
          :aria-label="$t('newsletterStatusHeader')"
        >
          <option value="">{{ $t('newsletterAllStatuses') }}</option>
          <option value="confirmed">{{ $t('newsletterStatus_confirmed') }}</option>
          <option value="pending">{{ $t('newsletterStatus_pending') }}</option>
          <option value="unsubscribed">{{ $t('newsletterStatus_unsubscribed') }}</option>
        </select>
        <select
          id="newsletter-sync-filter"
          v-model="syncFilter"
          class="aug-input"
          style="width: auto"
          :aria-label="$t('newsletterSynced')"
        >
          <option value="">{{ $t('newsletterSyncFilterAll') }}</option>
          <option value="open">{{ $t('newsletterSyncFilterOpen') }}</option>
          <option value="synced">{{ $t('newsletterSynced') }}</option>
        </select>
      </PageHeader>
    </template>

    <template #main>
      <div class="main">
        <p
          v-if="settingsStore.settings.NewsletterEnabled === false"
          id="newsletter-disabled-hint"
          class="disabled-hint"
        >
          {{ $t('newsletterDisabledHint') }}
        </p>

        <p class="sync-hint text-sm">{{ $t('newsletterSyncHint') }}</p>

        <div class="toolbar">
          <div class="counts">
            <Badge variant="success">
              {{ $t('newsletterStatus_confirmed') }}: {{ counts.confirmed }}
            </Badge>
            <Badge variant="info">{{ $t('newsletterStatus_pending') }}: {{ counts.pending }}</Badge>
            <Badge>{{ $t('newsletterStatus_unsubscribed') }}: {{ counts.unsubscribed }}</Badge>
            <Badge id="newsletter-open-count" :variant="openCount ? 'danger' : 'neutral'">
              {{ $t('newsletterSyncFilterOpen') }}: {{ openCount }}
            </Badge>
          </div>
          <div class="actions">
            <Button id="newsletter-add" variant="secondary" @click="addOpen = true">
              {{ $t('newsletterAdd') }}
            </Button>
            <Button id="newsletter-embed" variant="secondary" @click="embedOpen = true">
              {{ $t('newsletterEmbed') }}
            </Button>
            <Button
              id="newsletter-mark-synced"
              variant="secondary"
              :disabled="shownOpen.length === 0"
              @click="markShownSynced"
            >
              {{ $t('newsletterMarkSynced', { count: shownOpen.length }) }}
            </Button>
            <Button
              id="newsletter-export"
              :disabled="counts.confirmed === 0"
              @click="exportConfirmed"
            >
              {{ $t('newsletterExport', { count: counts.confirmed }) }}
            </Button>
          </div>
        </div>

        <Card>
          <table class="aug-table">
            <thead>
              <tr>
                <th>{{ $t('email') }}</th>
                <th>{{ $t('name') }}</th>
                <th>{{ $t('newsletterStatusHeader') }}</th>
                <th>{{ $t('newsletterSource') }}</th>
                <th>{{ $t('newsletterRequestedAt') }}</th>
                <th>{{ $t('newsletterConfirmedAt') }}</th>
                <th>{{ $t('newsletterFreeIssueAt') }}</th>
                <th :title="$t('newsletterSyncHint')">{{ $t('newsletterSynced') }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in displaySubscribers" :key="s.ID">
                <td>
                  <span class="email">{{ s.Email }}</span>
                  <button
                    type="button"
                    class="copy-email"
                    :title="$t('newsletterCopyEmail')"
                    :aria-label="$t('newsletterCopyEmail')"
                    @click="copy(s.Email)"
                  >
                    <font-awesome-icon :icon="faCopy" />
                  </button>
                </td>
                <td>{{ [s.FirstName, s.LastName].filter(Boolean).join(' ') || '–' }}</td>
                <td>
                  <Badge :variant="statusVariants[s.Status]">
                    {{ $t('newsletterStatus_' + s.Status) }}
                  </Badge>
                  <span v-if="s.Status === 'unsubscribed'" class="block text-xs">
                    {{ formatDate(s.UnsubscribedAt) }}
                  </span>
                </td>
                <td>{{ $t('newsletterSource_' + (s.Source || 'checkout')) }}</td>
                <td>{{ formatDate(s.RequestedAt) }}</td>
                <td>
                  <template v-if="s.ConfirmedAt">{{ formatDate(s.ConfirmedAt) }}</template>
                  <span
                    v-else-if="s.Status !== 'pending'"
                    class="text-xs"
                    :title="$t('newsletterLegacyHint')"
                  >
                    {{ $t('newsletterLegacy') }}
                  </span>
                  <template v-else>–</template>
                </td>
                <td>{{ formatDate(s.FreeIssueAt) }}</td>
                <td>
                  <label v-if="s.Status !== 'pending'" class="synced">
                    <input
                      type="checkbox"
                      class="synced-toggle"
                      :checked="!!s.SyncedAt"
                      :aria-label="$t('newsletterSynced')"
                      @change="markSynced([s.ID], !s.SyncedAt)"
                    />
                    <span v-if="s.SyncedAt" class="text-xs">{{ formatDate(s.SyncedAt) }}</span>
                  </label>
                  <template v-else>–</template>
                </td>
                <td>
                  <div class="actions">
                    <Button v-if="s.Status === 'pending'" variant="secondary" @click="resend(s)">
                      {{ $t('newsletterResend') }}
                    </Button>
                    <Button
                      v-if="s.Status !== 'unsubscribed'"
                      variant="secondary"
                      @click="unsubscribe(s)"
                    >
                      {{ $t('newsletterUnsubscribe') }}
                    </Button>
                    <Button variant="danger" @click="remove(s)">{{ $t('delete') }}</Button>
                  </div>
                </td>
              </tr>
              <tr v-if="displaySubscribers.length === 0">
                <td colspan="9" class="p-4 text-center text-gray-500">
                  {{ $t('newsletterNoSubscribers') }}
                </td>
              </tr>
            </tbody>
          </table>
        </Card>
      </div>

      <Modal :open="addOpen" :title="$t('newsletterAdd')" @close="addOpen = false">
        <form id="newsletter-add-form" class="modal-form" @submit.prevent="add">
          <p class="text-sm">{{ $t('newsletterAddHint') }}</p>
          <FormField :label="$t('email')" for="newsletter-add-email">
            <input
              id="newsletter-add-email"
              v-model="newSubscriber.Email"
              type="email"
              class="aug-input"
              required
            />
          </FormField>
          <FormField :label="$t('firstName')" for="newsletter-add-firstname">
            <input
              id="newsletter-add-firstname"
              v-model="newSubscriber.FirstName"
              type="text"
              maxlength="100"
              class="aug-input"
            />
          </FormField>
          <FormField :label="$t('lastName')" for="newsletter-add-lastname">
            <input
              id="newsletter-add-lastname"
              v-model="newSubscriber.LastName"
              type="text"
              maxlength="100"
              class="aug-input"
            />
          </FormField>
          <div class="actions">
            <Button type="button" variant="secondary" @click="addOpen = false">
              {{ $t('cancel') }}
            </Button>
            <Button type="submit" :disabled="!newSubscriber.Email.trim()">
              {{ $t('newsletterAddSubmit') }}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal :open="embedOpen" :title="$t('newsletterEmbed')" size="lg" @close="embedOpen = false">
        <div class="modal-form">
          <p class="text-sm">{{ $t('newsletterEmbedHint') }}</p>
          <textarea
            id="newsletter-embed-code"
            class="aug-input embed-code"
            readonly
            rows="8"
            :value="embedCode"
          ></textarea>
          <div class="actions">
            <Button variant="secondary" @click="copy(embedCode)">{{ $t('newsletterCopy') }}</Button>
          </div>
          <p class="text-sm">
            {{ $t('newsletterEmbedLinks') }}<br />
            <a :href="signupUrl" target="_blank" rel="noopener">{{ signupUrl }}</a><br />
            <a :href="unsubscribeUrl" target="_blank" rel="noopener">{{ unsubscribeUrl }}</a>
          </p>
        </div>
      </Modal>

      <Toast v-if="toast" :toast="toast" @close="toast = null" />
    </template>
  </component>
</template>

<style scoped>
.sync-hint {
  margin-bottom: 12px;
  color: var(--color-text-muted);
}

.synced {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.email {
  user-select: all;
}

.copy-email {
  margin-left: 6px;
  padding: 2px 4px;
  color: var(--color-text-muted);
  background: none;
  border: 0;
  cursor: pointer;
}

.copy-email:hover {
  color: inherit;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.counts,
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.actions {
  justify-content: flex-end;
}

.disabled-hint {
  margin-bottom: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--aug-warning-bg, #fef3c7);
  color: var(--aug-warning-fg, #92400e);
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.embed-code {
  font-family: ui-monospace, monospace;
  font-size: 0.8rem;
}
</style>
