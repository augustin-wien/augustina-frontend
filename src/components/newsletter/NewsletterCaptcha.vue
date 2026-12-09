<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { NEWSLETTER_CAPTCHA_URL } from '@/api/endpoints'

// The ALTCHA proof-of-work captcha: no third party, no cookies. The widget is only loaded on
// the pages that use it.
const payload = defineModel<string>({ default: '' })
const props = defineProps<{ language?: string }>()
const widget = ref<HTMLElement & { reset?: () => void }>()
const ready = ref(false)

const translations: Record<string, () => Promise<unknown>> = {
  de: () => import('altcha/i18n/de'),
  en: () => import('altcha/i18n/en'),
  it: () => import('altcha/i18n/it')
}

const language = props.language && translations[props.language] ? props.language : 'de'

const onStateChange = (ev: Event) => {
  const detail = (ev as CustomEvent<{ state: string; payload?: string }>).detail
  payload.value = detail?.state === 'verified' ? (detail.payload ?? '') : ''
}

onMounted(async () => {
  await import('altcha')
  await translations[language]()
  ready.value = true
})

defineExpose({
  reset: () => {
    payload.value = ''
    widget.value?.reset?.()
  }
})
</script>

<template>
  <altcha-widget
    v-if="ready"
    ref="widget"
    :challenge="NEWSLETTER_CAPTCHA_URL"
    :language="language"
    name="altcha"
    @statechange="onStateChange"
  ></altcha-widget>
</template>
