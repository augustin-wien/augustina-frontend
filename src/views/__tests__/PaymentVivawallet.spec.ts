import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import PaymentVivawallet from '@/views/PaymentVivawallet.vue'
import { usePaymentStore } from '@/stores/payment'
import { useShopStore } from '@/stores/ShopStore'

vi.mock('@/utils/matomo', () => ({ trackCart: vi.fn() }))

const Layout = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', slots.main?.())
})

const mountPage = () =>
  mount(PaymentVivawallet, {
    global: {
      mocks: { $t: (key: string) => key, $route: { meta: { layout: Layout } } },
      stubs: { WaitingAnimation: true, FeedbackForm: true }
    }
  })

const networkError = () => new AxiosError('Network Error', AxiosError.ERR_NETWORK)

const responseError = (status: number, data = '') =>
  new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_RESPONSE,
    undefined,
    undefined,
    {
      status,
      data,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() }
    } as AxiosResponse
  )

describe('PaymentVivawallet', () => {
  let postOrder: ReturnType<typeof vi.fn>

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    const shopStore = useShopStore()

    shopStore.amount = [
      { item: 1, quantity: 2 },
      { item: 2, quantity: 0 }
    ] as typeof shopStore.amount

    postOrder = vi.fn(() => Promise.resolve())
    usePaymentStore().postOrder = postOrder as never
  })

  it('posts the order without empty items on mount', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(postOrder).toHaveBeenCalledTimes(1)
    expect(postOrder.mock.calls[0][0]).toEqual([{ item: 1, quantity: 2 }])
    expect(wrapper.find('#retry-button').exists()).toBe(false)
  })

  it('offers a retry when the backend could not be reached and posts again', async () => {
    postOrder.mockRejectedValueOnce(networkError())

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Network Error')
    expect(wrapper.find('#retry-button').exists()).toBe(true)

    await wrapper.get('#retry-button').trigger('click')
    await flushPromises()

    expect(postOrder).toHaveBeenCalledTimes(2)
    expect(postOrder.mock.calls[1][0]).toEqual([{ item: 1, quantity: 2 }])
    expect(wrapper.text()).not.toContain('Network Error')
    expect(wrapper.find('#retry-button').exists()).toBe(false)
  })

  it('shows the error and the retry again when the retry fails too', async () => {
    postOrder.mockRejectedValueOnce(networkError()).mockRejectedValueOnce(responseError(503))

    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('#retry-button').trigger('click')
    await flushPromises()

    expect(postOrder).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Request failed with status code 503')
    expect(wrapper.find('#retry-button').exists()).toBe(true)
  })

  it('does not offer a retry when the backend rejected the order', async () => {
    postOrder.mockRejectedValueOnce(responseError(400, 'vendor not found'))

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('vendor not found')
    expect(wrapper.find('#retry-button').exists()).toBe(false)
  })

  it('does not offer a retry on an internal server error', async () => {
    postOrder.mockRejectedValueOnce(responseError(500))

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('Request failed with status code 500')
    expect(wrapper.find('#retry-button').exists()).toBe(false)
  })

  it('does not offer a retry for errors that are not request errors', async () => {
    postOrder.mockRejectedValueOnce(new Error('boom'))

    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.text()).toContain('boom')
    expect(wrapper.find('#retry-button').exists()).toBe(false)
  })
})
