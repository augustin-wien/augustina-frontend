import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import FailureVivawallet from '@/views/FailureVivawallet.vue'
import { usePaymentStore } from '@/stores/payment'

const { query, reportVivaFailure, reportFailure, paymentFailure, retryOrder } = vi.hoisted(() => ({
  query: { value: {} as Record<string, string> },
  reportVivaFailure: vi.fn(),
  reportFailure: vi.fn(() => Promise.resolve()),
  paymentFailure: vi.fn(),
  retryOrder: vi.fn()
}))

vi.mock('vue-router', () => ({ useRoute: () => ({ query: query.value }) }))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'de' } })
}))

vi.mock('@/router', () => ({ default: { push: vi.fn() } }))

vi.mock('@/api/agent', () => ({
  default: { VivaWallet: { verifyPayment: vi.fn(), reportFailure, paymentFailure, retryOrder } }
}))

vi.mock('@/utils/vivaFailure', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/vivaFailure')>()),
  reportVivaFailure
}))

const Layout = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', slots.main?.())
})

const mountPage = () =>
  mount(FailureVivawallet, {
    global: {
      mocks: { $t: (key: string) => key, $route: { meta: { layout: Layout } } },
      stubs: { Toast: true, FeedbackForm: true }
    }
  })

describe('FailureVivawallet', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    paymentFailure.mockResolvedValue({ eventId: null, retryable: true })
  })

  it('shows the order code and reason from the VivaWallet redirect', async () => {
    query.value = { s: '1234567890123456', lang: 'en-GB', eventId: '12005' }

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Order Code: 1234567890123456')
    expect(wrapper.get('#failure-reason').text()).toBe('paymentFailure_authentication')
    expect(wrapper.text()).toContain('paymentFailure_code 12005')
    expect(wrapper.get('#failure-event').text()).toContain('3-D Secure')
    expect(wrapper.find('#retry-button').exists()).toBe(false)
    expect(paymentFailure).toHaveBeenCalledTimes(1)

    expect(reportVivaFailure).toHaveBeenCalledWith({
      orderCode: '1234567890123456',
      eventId: '12005',
      eci: ''
    })

    expect(reportFailure).toHaveBeenCalledWith('1234567890123456', '12005')
  })

  it('takes the EventId from the failure webhook when the redirect has none', async () => {
    query.value = { s: '1234567890123456' }
    paymentFailure.mockResolvedValue({ eventId: 10051, retryable: true })

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.get('#failure-reason').text()).toBe('paymentFailure_insufficientFunds')
    expect(wrapper.text()).toContain('paymentFailure_code 10051')
    expect(reportFailure).not.toHaveBeenCalled()

    expect(reportVivaFailure).toHaveBeenCalledWith({
      orderCode: '1234567890123456',
      eventId: '10051',
      eci: ''
    })
  })

  it('asks again for an EventId that has not arrived yet', async () => {
    vi.useFakeTimers()
    query.value = { s: '1234567890123456' }

    const wrapper = mountPage()
    await vi.advanceTimersByTimeAsync(5000)
    vi.useRealTimers()

    expect(paymentFailure).toHaveBeenCalledTimes(3)
    expect(wrapper.get('#failure-reason').text()).toBe('paymentFailure_unknown')
    expect(wrapper.find('#failure-event').exists()).toBe(false)

    expect(reportVivaFailure).toHaveBeenCalledWith({
      orderCode: '1234567890123456',
      eventId: '',
      eci: ''
    })
  })

  it('starts a new checkout for the same items', async () => {
    query.value = { s: '1234567890123456', eventId: '10051' }
    retryOrder.mockResolvedValue({ SmartCheckoutURL: 'https://viva.test/checkout?ref=99' })
    const location = { href: '' }
    vi.stubGlobal('location', location)

    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('#pay-again-button').trigger('click')
    await flushPromises()
    vi.unstubAllGlobals()

    expect(retryOrder).toHaveBeenCalledWith('1234567890123456')
    expect(location.href).toBe('https://viva.test/checkout?ref=99')
  })

  it('offers no new checkout for an order that cannot be paid again', async () => {
    query.value = { s: '1234567890123456', eventId: '10051' }
    paymentFailure.mockRejectedValue(new Error('409'))

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('#pay-again-button').exists()).toBe(false)
    expect(reportVivaFailure).toHaveBeenCalled()
  })

  it('shows the order code from the verification query and offers a retry', () => {
    query.value = {}
    usePaymentStore().transactionID = 's=1234567890123456&t=882d641c-01cc-442f-b894-2b51250340b5'

    const wrapper = mountPage()

    expect(wrapper.text()).toContain('Order Code: 1234567890123456')
    expect(wrapper.find('#failure-reason').exists()).toBe(false)
    expect(wrapper.find('#retry-button').exists()).toBe(true)
    expect(wrapper.find('#pay-again-button').exists()).toBe(false)
    expect(paymentFailure).not.toHaveBeenCalled()
    expect(reportVivaFailure).not.toHaveBeenCalled()
    expect(reportFailure).not.toHaveBeenCalled()
  })
})
