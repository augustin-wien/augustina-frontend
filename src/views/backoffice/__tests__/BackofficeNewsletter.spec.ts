import { AxiosError, type AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { defineComponent, h } from 'vue'
import BackofficeNewsletter from '@/views/backoffice/BackofficeNewsletter.vue'
import { useKeycloakStore } from '@/stores/keycloak'
import { useSettingsStore } from '@/stores/settings'
import {
  addNewsletterSubscriber,
  deleteNewsletterSubscriber,
  fetchNewsletterSubscribers,
  resendNewsletterConfirmation,
  setNewsletterSynced,
  unsubscribeNewsletterSubscriber
} from '@/api/api'
import type { NewsletterSubscriber } from '@/api/api'
import { exportAsCsv } from '@/utils/utils'

vi.mock('@/api/api', () => ({
  fetchNewsletterSubscribers: vi.fn(),
  addNewsletterSubscriber: vi.fn(),
  deleteNewsletterSubscriber: vi.fn(),
  resendNewsletterConfirmation: vi.fn(),
  setNewsletterSynced: vi.fn(),
  unsubscribeNewsletterSubscriber: vi.fn()
}))

vi.mock('@/utils/utils', () => ({ exportAsCsv: vi.fn() }))

const subscriber = (overrides: Partial<NewsletterSubscriber>): NewsletterSubscriber => ({
  ID: 1,
  Email: 'anna@example.com',
  FirstName: 'Anna',
  LastName: 'Berger',
  Status: 'confirmed',
  Source: 'form',
  RequestedAt: '2026-11-01T10:00:00Z',
  ConfirmedAt: '2026-11-01T10:05:00Z',
  UnsubscribedAt: null,
  FreeIssueItemID: null,
  FreeIssueAt: null,
  SyncedAt: null,
  UnsubscribeURL: 'https://shop.test/newsletter/unsubscribe?token=a',
  ...overrides
})

const list = [
  subscriber({}),
  subscriber({
    ID: 2,
    Email: 'bert@example.com',
    FirstName: 'Bert',
    LastName: '',
    Status: 'pending',
    ConfirmedAt: null
  }),
  subscriber({
    ID: 3,
    Email: 'cora@example.com',
    FirstName: '',
    LastName: '',
    Status: 'unsubscribed',
    Source: 'checkout',
    ConfirmedAt: null,
    UnsubscribedAt: '2026-11-03T10:00:00Z'
  })
]

const Layout = defineComponent({
  setup:
    (_, { slots }) =>
    () =>
      h('div', [slots.header?.(), slots.main?.()])
})

const mountPage = async (newsletterEnabled = true) => {
  const pinia = createPinia()
  setActivePinia(pinia)
  useKeycloakStore().authenticated = true
  useSettingsStore().settings.NewsletterEnabled = newsletterEnabled

  const wrapper = mount(BackofficeNewsletter, {
    attachTo: document.body,
    global: {
      plugins: [pinia, createI18n({ legacy: false, locale: 'de', missingWarn: false })],
      mocks: { $route: { meta: { layout: Layout } } },
      stubs: {
        Toast: { props: ['toast'], template: '<div class="toast">{{ toast.type }}</div>' }
      }
    }
  })

  await flushPromises()

  return wrapper
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>

const rows = (wrapper: Wrapper) => wrapper.findAll('tbody tr')

const rowButton = (wrapper: Wrapper, row: number, text: string) => {
  const button = rows(wrapper)
    [row]!.findAll('button')
    .find((b) => b.text() === text)

  if (!button) throw new Error(`button ${text} not found`)

  return button
}

const httpError = new AxiosError('failed', '500', undefined, undefined, {
  status: 500,
  data: { error: { message: 'kaputt' } }
} as AxiosResponse)

describe('BackofficeNewsletter', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(fetchNewsletterSubscribers).mockResolvedValue({
      data: { Subscribers: list, Counts: { confirmed: 1, pending: 1, unsubscribed: 1 } }
    } as never)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('lists the subscribers with their state and counts', async () => {
    const wrapper = await mountPage()

    expect(rows(wrapper)).toHaveLength(3)
    expect(rows(wrapper)[0]!.get('.email').text()).toBe('anna@example.com')
    expect(rows(wrapper)[0]!.text()).toContain('Anna Berger')
    expect(rows(wrapper)[2]!.text()).toContain('newsletterLegacy')
    expect(wrapper.text()).toContain('newsletterStatus_confirmed: 1')
    expect(wrapper.find('#newsletter-disabled-hint').exists()).toBe(false)

    // Pending ones can get the mail again, unsubscribed ones only be deleted
    expect(rows(wrapper)[1]!.text()).toContain('newsletterResend')
    expect(rows(wrapper)[0]!.text()).not.toContain('newsletterResend')
    expect(rows(wrapper)[2]!.text()).not.toContain('newsletterUnsubscribe')
  })

  it('copies an address from the list', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const wrapper = await mountPage()

    await rows(wrapper)[2]!.get('.copy-email').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith('cora@example.com')
    expect(wrapper.get('.toast').text()).toBe('success')

    writeText.mockRejectedValue(new Error('denied'))
    await rows(wrapper)[2]!.get('.copy-email').trigger('click')
    await flushPromises()
    expect(wrapper.get('.toast').text()).toBe('error')
  })

  it('marks single entries as synced and removes the mark', async () => {
    vi.mocked(fetchNewsletterSubscribers).mockResolvedValue({
      data: {
        Subscribers: [list[0], list[1], { ...list[2]!, SyncedAt: '2026-11-04T10:00:00Z' }],
        Counts: { confirmed: 1, pending: 1, unsubscribed: 1 }
      }
    } as never)

    vi.mocked(setNewsletterSynced).mockResolvedValue({ data: { Updated: 1 } } as never)
    const wrapper = await mountPage()

    expect(wrapper.get('#newsletter-open-count').text()).toContain('1')
    expect(rows(wrapper)[1]!.find('.synced-toggle').exists()).toBe(false)
    expect((rows(wrapper)[2]!.get('.synced-toggle').element as HTMLInputElement).checked).toBe(true)

    await rows(wrapper)[0]!.get('.synced-toggle').trigger('change')
    await flushPromises()
    expect(setNewsletterSynced).toHaveBeenLastCalledWith([1], true)

    await rows(wrapper)[2]!.get('.synced-toggle').trigger('change')
    await flushPromises()
    expect(setNewsletterSynced).toHaveBeenLastCalledWith([3], false)
    expect(fetchNewsletterSubscribers).toHaveBeenCalledTimes(3)

    await wrapper.get('#newsletter-sync-filter').setValue('open')
    expect(rows(wrapper)).toHaveLength(1)
    expect(rows(wrapper)[0]!.get('.email').text()).toBe('anna@example.com')

    await wrapper.get('#newsletter-sync-filter').setValue('synced')
    expect(rows(wrapper)[0]!.get('.email').text()).toBe('cora@example.com')
  })

  it('marks all shown open entries as synced after asking', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    vi.mocked(setNewsletterSynced).mockResolvedValue({ data: { Updated: 2 } } as never)
    const wrapper = await mountPage()

    const button = wrapper.get('#newsletter-mark-synced')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(setNewsletterSynced).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await button.trigger('click')
    await flushPromises()
    expect(setNewsletterSynced).toHaveBeenCalledWith([1, 3], true)

    await wrapper.get('#newsletter-sync-filter').setValue('synced')
    expect(wrapper.get('#newsletter-mark-synced').attributes('disabled')).toBeDefined()
  })

  it('reports a failed sync mark', async () => {
    vi.mocked(setNewsletterSynced).mockRejectedValue(httpError)
    const wrapper = await mountPage()

    await rows(wrapper)[0]!.get('.synced-toggle').trigger('change')
    await flushPromises()

    expect(wrapper.get('.toast').text()).toBe('error')
    expect(fetchNewsletterSubscribers).toHaveBeenCalledTimes(1)
  })

  it('filters by status and search', async () => {
    const wrapper = await mountPage()

    await wrapper.get('select').setValue('pending')
    expect(rows(wrapper)).toHaveLength(1)
    expect(rows(wrapper)[0]!.text()).toContain('Bert')

    await wrapper.get('select').setValue('')
    await wrapper.get('input[type="text"]').setValue('berg')
    expect(rows(wrapper)).toHaveLength(1)
    expect(rows(wrapper)[0]!.text()).toContain('Anna')

    await wrapper.get('input[type="text"]').setValue('niemand')
    expect(rows(wrapper)[0]!.text()).toContain('newsletterNoSubscribers')
  })

  it('warns when the newsletter is switched off', async () => {
    const wrapper = await mountPage(false)

    expect(wrapper.find('#newsletter-disabled-hint').exists()).toBe(true)
  })

  it('reports a failed load', async () => {
    vi.mocked(fetchNewsletterSubscribers).mockRejectedValue(httpError)
    const wrapper = await mountPage()

    expect(wrapper.get('.toast').text()).toBe('error')
  })

  it('exports the confirmed subscribers', async () => {
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-export').trigger('click')

    const [rowsArg, fileName] = vi.mocked(exportAsCsv).mock.calls[0]!
    expect(rowsArg).toHaveLength(2)

    expect(rowsArg[1]).toEqual([
      'anna@example.com',
      'Anna',
      'Berger',
      '2026-11-01',
      'https://shop.test/newsletter/unsubscribe?token=a'
    ])

    expect(fileName).toMatch(/^newsletter_\d{4}-\d{2}-\d{2}$/)
  })

  it('resends the confirmation mail', async () => {
    vi.mocked(resendNewsletterConfirmation).mockResolvedValue({} as never)
    const wrapper = await mountPage()

    await rowButton(wrapper, 1, 'newsletterResend').trigger('click')
    await flushPromises()

    expect(resendNewsletterConfirmation).toHaveBeenCalledWith(2)
    expect(wrapper.get('.toast').text()).toBe('success')
    expect(fetchNewsletterSubscribers).toHaveBeenCalledTimes(2)
  })

  it('reports a failed resend', async () => {
    vi.mocked(resendNewsletterConfirmation).mockRejectedValue(httpError)
    const wrapper = await mountPage()

    await rowButton(wrapper, 1, 'newsletterResend').trigger('click')
    await flushPromises()

    expect(wrapper.get('.toast').text()).toBe('error')
  })

  it('unsubscribes and deletes only after asking', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    vi.mocked(unsubscribeNewsletterSubscriber).mockResolvedValue({} as never)
    vi.mocked(deleteNewsletterSubscriber).mockResolvedValue({} as never)
    const wrapper = await mountPage()

    await rowButton(wrapper, 0, 'newsletterUnsubscribe').trigger('click')
    await rowButton(wrapper, 0, 'delete').trigger('click')
    expect(unsubscribeNewsletterSubscriber).not.toHaveBeenCalled()
    expect(deleteNewsletterSubscriber).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await rowButton(wrapper, 0, 'newsletterUnsubscribe').trigger('click')
    await flushPromises()
    await rowButton(wrapper, 0, 'delete').trigger('click')
    await flushPromises()

    expect(unsubscribeNewsletterSubscriber).toHaveBeenCalledWith(1)
    expect(deleteNewsletterSubscriber).toHaveBeenCalledWith(1)
  })

  it('reports failed unsubscribing and deleting', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(unsubscribeNewsletterSubscriber).mockRejectedValue(httpError)
    vi.mocked(deleteNewsletterSubscriber).mockRejectedValue(httpError)
    const wrapper = await mountPage()

    await rowButton(wrapper, 0, 'newsletterUnsubscribe').trigger('click')
    await flushPromises()
    expect(wrapper.get('.toast').text()).toBe('error')

    await rowButton(wrapper, 0, 'delete').trigger('click')
    await flushPromises()
    expect(wrapper.get('.toast').text()).toBe('error')
  })

  it('adds an address, which gets the confirmation mail', async () => {
    vi.mocked(addNewsletterSubscriber).mockResolvedValue({} as never)
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-add').trigger('click')
    await wrapper.get('#newsletter-add-email').setValue(' neu@example.com ')
    await wrapper.get('#newsletter-add-firstname').setValue('Nora')
    await wrapper.get('#newsletter-add-form').trigger('submit')
    await flushPromises()

    expect(addNewsletterSubscriber).toHaveBeenCalledWith({
      Email: 'neu@example.com',
      FirstName: 'Nora',
      LastName: ''
    })

    expect(wrapper.get('.toast').text()).toBe('success')
  })

  it('reports a failed add and keeps the form', async () => {
    vi.mocked(addNewsletterSubscriber).mockRejectedValue(httpError)
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-add').trigger('click')
    await wrapper.get('#newsletter-add-email').setValue('neu@example.com')
    await wrapper.get('#newsletter-add-form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('.toast').text()).toBe('error')

    expect((wrapper.get('#newsletter-add-email').element as HTMLInputElement).value).toBe(
      'neu@example.com'
    )
  })

  it('shows the embed code and copies it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-embed').trigger('click')
    const code = (wrapper.get('#newsletter-embed-code').element as HTMLTextAreaElement).value
    expect(code).toContain(`src="${window.location.origin}/newsletter?title=0"`)
    expect(code).toContain('augustin-newsletter-height')
    expect(code).toContain('</script>')

    const copyButton = wrapper.findAll('button').find((b) => b.text() === 'newsletterCopy')!
    await copyButton.trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith(code)
    expect(wrapper.get('.toast').text()).toBe('success')

    writeText.mockRejectedValue(new Error('denied'))
    await copyButton.trigger('click')
    await flushPromises()
    expect(wrapper.get('.toast').text()).toBe('error')
  })
})
