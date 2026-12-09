<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import {
  faCircleCheck,
  faCircleXmark,
  faRotateRight,
  faTriangleExclamation
} from '@fortawesome/free-solid-svg-icons'
import { getSystemHealth, type HealthStatus, type SystemHealth } from '@/api/api'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'

const { t, locale } = useI18n()

const report = ref<SystemHealth | null>(null)
const loading = ref(false)
const failed = ref(false)
const checkedAt = ref<Date | null>(null)

const runChecks = async () => {
  loading.value = true
  failed.value = false

  try {
    const res = await getSystemHealth()
    report.value = res.data
    checkedAt.value = new Date()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(runChecks)

const badgeVariants = { ok: 'success', warning: 'warning', error: 'danger' } as const
const statusIcons = { ok: faCircleCheck, warning: faTriangleExclamation, error: faCircleXmark }
const statusLabels = { ok: 'healthOk', warning: 'healthWarning', error: 'healthError' }
const overallTexts = { ok: 'healthAllOk', warning: 'healthSomeWarnings', error: 'healthSomeErrors' }

const badgeVariant = (status: HealthStatus) => badgeVariants[status]
const statusIcon = (status: HealthStatus) => statusIcons[status]
const statusLabel = (status: HealthStatus) => t(statusLabels[status])

const overallText = computed(() => (report.value ? t(overallTexts[report.value.Status]) : ''))
</script>

<template>
  <div class="system-health">
    <div class="health-header">
      <div>
        <h2 class="health-title">{{ $t('healthTitle') }}</h2>
        <p class="health-intro">{{ $t('healthIntro') }}</p>
      </div>
      <Button variant="secondary" :disabled="loading" data-test="rerun" @click="runChecks">
        <FontAwesomeIcon :icon="faRotateRight" :spin="loading" />
        {{ loading ? $t('healthRunning') : $t('healthRerun') }}
      </Button>
    </div>

    <p v-if="failed" class="health-failed" role="alert">{{ $t('healthRequestFailed') }}</p>

    <p v-if="loading && !report" class="health-muted">{{ $t('healthRunning') }}</p>

    <template v-if="report">
      <div class="health-overall" :class="`health-overall-${report.Status}`">
        <FontAwesomeIcon :icon="statusIcon(report.Status)" />
        <span>{{ overallText }}</span>
        <span v-if="checkedAt" class="health-muted health-checked-at">
          {{ $t('healthCheckedAt', { time: checkedAt.toLocaleTimeString(locale) }) }}
        </span>
      </div>

      <Card v-for="section in report.Sections" :key="section.ID" class="health-section">
        <div class="section-head">
          <div>
            <h3 class="section-title">{{ section.Title }}</h3>
            <p v-if="section.Summary" class="health-muted section-summary">
              {{ section.Summary }}
            </p>
          </div>
          <Badge :variant="badgeVariant(section.Status)">{{ statusLabel(section.Status) }}</Badge>
        </div>

        <ul class="check-list">
          <li
            v-for="check in section.Checks"
            :key="check.ID"
            class="check"
            :data-test="`check-${section.ID}-${check.ID}`"
          >
            <FontAwesomeIcon
              :icon="statusIcon(check.Status)"
              class="check-icon"
              :class="`check-icon-${check.Status}`"
              :title="statusLabel(check.Status)"
            />
            <div class="check-body">
              <div class="check-title">{{ check.Title }}</div>
              <div class="check-message">{{ check.Message }}</div>
              <ul v-if="check.Details?.length" class="check-details">
                <li v-for="detail in check.Details" :key="detail">{{ detail }}</li>
              </ul>
            </div>
          </li>
        </ul>
      </Card>
    </template>
  </div>
</template>

<style scoped>
.system-health {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 24px;
}
.health-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}
.health-title {
  font-size: 16px;
  font-weight: 700;
}
.health-intro,
.health-muted {
  font-size: 13px;
  color: var(--color-text-muted);
}
.health-failed {
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: var(--color-danger-bg);
  color: var(--color-danger);
  font-size: 13.5px;
}
.health-overall {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--radius);
  font-weight: 600;
}
.health-overall-ok {
  background: var(--color-success-bg);
  color: var(--color-success);
}
.health-overall-warning {
  background: var(--color-warning-bg);
  color: var(--color-warning);
}
.health-overall-error {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}
.health-checked-at {
  margin-left: auto;
  font-weight: 400;
}
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}
.section-title {
  font-size: 15px;
  font-weight: 700;
}
.section-summary {
  word-break: break-all;
}
.check-list {
  display: flex;
  flex-direction: column;
}
.check {
  display: flex;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--color-border);
}
.check-icon {
  flex: none;
  margin-top: 3px;
}
.check-icon-ok {
  color: var(--color-success);
}
.check-icon-warning {
  color: var(--color-warning);
}
.check-icon-error {
  color: var(--color-danger);
}
.check-body {
  min-width: 0;
}
.check-title {
  font-size: 13.5px;
  font-weight: 600;
}
.check-message {
  font-size: 13px;
  color: var(--color-text-muted);
}
.check-details {
  margin-top: 4px;
  padding-left: 18px;
  list-style: disc;
  font-size: 12.5px;
  color: var(--color-text-muted);
  word-break: break-word;
}
</style>
