import { AxiosError, type AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, onMounted } from 'vue'
import NewsletterUnsubscribe from '@/views/NewsletterUnsubscribe.vue'

const { query, settings, unsubscribeNewsletter, captchaReset } = vi.hoisted(() => ({
  query: { value: {} as Record<string, string> },
  settings: { value: {} as Record<string, string> },
  unsubscribeNewsletter: vi.fn(),
  captchaReset: vi.fn()
}))

vi.mock('vue-router', () => ({ useRoute: () => ({ query: query.value }) }))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({
    t: (key: string, params?: Record<string, string>) =>
      params ? `${key}:${JSON.stringify(params)}` : key
  })
}))

vi.mock('@/api/api', () => ({ unsubscribeNewsletter }))

vi.mock('@/stores/settings', () => ({
  useSettingsStore: () => ({ settings: settings.value })
}))

vi.mock('@/components/newsletter/NewsletterCaptcha.vue', () => ({
  default: defineComponent({
    emits: ['update:modelValue'],
    setup(_, { emit, expose }) {
      expose({ reset: captchaReset })
      onMounted(() => emit('update:modelValue', 'solved-payload'))

      return () => h('div', { class: 'captcha' })
    }
  })
}))

const Layout = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', slots.main?.())
})

const mountPage = async () => {
  const wrapper = mount(NewsletterUnsubscribe, {
    global: { mocks: { $t: (key: string) => key, $route: { meta: { layout: Layout } } } }
  })

  await flushPromises()

  return wrapper
}

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    data: {}
  } as AxiosResponse)

describe('NewsletterUnsubscribe', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    query.value = {}
    settings.value = { Color: '#000', FontColor: '#fff' }
  })

  it('names the newspaper in the heading', async () => {
    settings.value.NewspaperName = ' Augustin '
    const wrapper = await mountPage()

    expect(wrapper.get('h1').text()).toBe('newsletterUnsubscribeTitleNamed:{"name":"Augustin"}')
  })

  it('uses the general heading without a newspaper name', async () => {
    const wrapper = await mountPage()

    expect(wrapper.get('h1').text()).toBe('newsletterUnsubscribeTitle')
  })

  it('unsubscribes with the token after the click', async () => {
    query.value = { token: 'abc' }
    unsubscribeNewsletter.mockResolvedValue({ data: { OK: true } })
    const wrapper = await mountPage()

    expect(unsubscribeNewsletter).not.toHaveBeenCalled()
    expect(wrapper.find('#unsubscribe-email').exists()).toBe(false)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(unsubscribeNewsletter).toHaveBeenCalledWith({ Token: 'abc' })
    expect(wrapper.find('#newsletter-unsubscribed').exists()).toBe(true)
  })

  it('reports an unknown link', async () => {
    query.value = { token: 'alt' }
    unsubscribeNewsletter.mockRejectedValue(httpError(404))
    const wrapper = await mountPage()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#newsletter-unsubscribe-error').text()).toBe(
      'newsletterUnsubscribeInvalidLink'
    )
  })

  it('unsubscribes with the address and the captcha', async () => {
    unsubscribeNewsletter.mockResolvedValue({ data: { OK: true } })
    const wrapper = await mountPage()

    await wrapper.get('#unsubscribe-email').setValue('leser@example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(unsubscribeNewsletter).toHaveBeenCalledWith({
      Email: 'leser@example.com',
      Captcha: 'solved-payload'
    })

    expect(wrapper.find('#newsletter-unsubscribed').exists()).toBe(true)
  })

  it('refuses an invalid address without asking the backend', async () => {
    const wrapper = await mountPage()

    await wrapper.get('#unsubscribe-email').setValue('kein-at')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(unsubscribeNewsletter).not.toHaveBeenCalled()

    expect(wrapper.get('#newsletter-unsubscribe-error').text()).toBe(
      'Please enter a valid email address.'
    )
  })

  it.each([
    [429, 'newsletterTooManyAttempts'],
    [404, 'newsletterUnsubscribeFailed'],
    [500, 'newsletterUnsubscribeFailed']
  ])('reports a %s answer without token and resets the captcha', async (status, message) => {
    unsubscribeNewsletter.mockRejectedValue(httpError(status))
    const wrapper = await mountPage()

    await wrapper.get('#unsubscribe-email').setValue('leser@example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#newsletter-unsubscribe-error').text()).toBe(message)
    expect(captchaReset).toHaveBeenCalled()
  })
})
