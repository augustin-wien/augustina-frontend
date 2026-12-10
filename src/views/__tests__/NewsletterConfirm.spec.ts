import { AxiosError, type AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import NewsletterConfirm from '@/views/NewsletterConfirm.vue'

const { query, confirmNewsletter } = vi.hoisted(() => ({
  query: { value: {} as Record<string, string> },
  confirmNewsletter: vi.fn()
}))

vi.mock('vue-router', () => ({ useRoute: () => ({ query: query.value }) }))
vi.mock('@/api/api', () => ({ confirmNewsletter }))

const Layout = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', slots.main?.())
})

const mountPage = async () => {
  const wrapper = mount(NewsletterConfirm, {
    global: {
      mocks: { $t: (key: string) => key, $route: { meta: { layout: Layout } } }
    }
  })

  await flushPromises()

  return wrapper
}

const httpError = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    data: {}
  } as AxiosResponse)

describe('NewsletterConfirm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    query.value = { token: 'abc' }
  })

  it('confirms the sign-up with the token from the link', async () => {
    confirmNewsletter.mockResolvedValue({ data: { OK: true } })
    const wrapper = await mountPage()

    expect(confirmNewsletter).toHaveBeenCalledWith('abc')
    expect(wrapper.find('#newsletter-confirmed').exists()).toBe(true)
  })

  it('calls a link without token invalid', async () => {
    query.value = {}
    const wrapper = await mountPage()

    expect(confirmNewsletter).not.toHaveBeenCalled()
    expect(wrapper.get('#newsletter-confirm-error').text()).toContain('newsletterConfirmInvalid')
  })

  it.each([
    [410, 'newsletterConfirmExpired', true],
    [404, 'newsletterConfirmInvalid', true],
    [500, 'newsletterConfirmFailed', false]
  ])('shows the %s answer', async (status, message, offersSignup) => {
    confirmNewsletter.mockRejectedValue(httpError(status))
    const wrapper = await mountPage()

    expect(wrapper.get('#newsletter-confirm-error').text()).toContain(message)
    expect(wrapper.find('.signup-again').exists()).toBe(offersSignup)
    if (offersSignup) expect(wrapper.get('.signup-again').attributes('href')).toBe('/newsletter')
  })

  it('handles an error without response', async () => {
    confirmNewsletter.mockRejectedValue(new Error('offline'))
    const wrapper = await mountPage()

    expect(wrapper.get('#newsletter-confirm-error').text()).toContain('newsletterConfirmFailed')
  })
})
