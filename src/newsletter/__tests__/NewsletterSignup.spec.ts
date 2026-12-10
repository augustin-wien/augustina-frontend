import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, onMounted } from 'vue'
import NewsletterSignup from '@/newsletter/NewsletterSignup.vue'
import { backendImageUrl, NewsletterRequestError } from '@/newsletter/api'

const { settings, fetchSettings, subscribeNewsletter, captchaReset } = vi.hoisted(() => ({
  settings: { value: {} as Record<string, unknown> },
  fetchSettings: vi.fn(),
  subscribeNewsletter: vi.fn(),
  captchaReset: vi.fn()
}))

vi.mock('@/newsletter/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/newsletter/api')>()),
  fetchNewsletterFormSettings: fetchSettings,
  subscribeToNewsletter: subscribeNewsletter
}))

vi.mock('@/newsletter/messages', () => ({
  newsletterLocale: () => 'en',
  createTranslator: () => (key: string) => key
}))

// The captcha is solved right away unless the test says otherwise
const captchaSolves = { value: true }

vi.mock('@/components/newsletter/NewsletterCaptcha.vue', () => ({
  default: defineComponent({
    props: { modelValue: { type: String, default: '' }, language: { type: String, default: '' } },
    emits: ['update:modelValue'],
    setup(props, { emit, expose }) {
      expose({ reset: captchaReset })

      onMounted(() => {
        if (captchaSolves.value) emit('update:modelValue', 'solved-payload')
      })

      return () => h('div', { class: 'captcha', 'data-language': props.language })
    }
  })
}))

const setQuery = (search: string) => window.history.replaceState(null, '', `/newsletter${search}`)

type Wrapper = Awaited<ReturnType<typeof mountPage>>

const fillForm = async (wrapper: Wrapper, emailAddress = 'leser@example.com') => {
  await wrapper.get('#newsletter-email').setValue(emailAddress)
  await wrapper.get('#newsletter-firstname').setValue('Lea')
  await wrapper.get('#newsletter-lastname').setValue('Lang')
}

const mountPage = async () => {
  const wrapper = mount(NewsletterSignup)
  await flushPromises()

  return wrapper
}

describe('NewsletterSignup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setQuery('')
    captchaSolves.value = true
    fetchSettings.mockImplementation(async () => settings.value)

    settings.value = {
      NewsletterEnabled: true,
      NewsletterFreeIssueEnabled: false,
      PrivacyPolicyUrl: 'https://example.com/datenschutz',
      Color: '#000',
      FontColor: '#fff'
    }
  })

  it('signs up with the solved captcha', async () => {
    subscribeNewsletter.mockResolvedValue(undefined)
    const wrapper = await mountPage()

    expect(wrapper.find('h1').exists()).toBe(true)
    expect(wrapper.find('#newsletter-free-issue').exists()).toBe(false)
    expect(wrapper.get('a').attributes('href')).toBe('https://example.com/datenschutz')

    await wrapper.get('#newsletter-email').setValue(' leser@example.com ')
    await wrapper.get('#newsletter-firstname').setValue(' Lea ')
    await wrapper.get('#newsletter-lastname').setValue(' Lang ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(subscribeNewsletter).toHaveBeenCalledWith({
      Email: 'leser@example.com',
      FirstName: 'Lea',
      LastName: 'Lang',
      Captcha: 'solved-payload'
    })

    expect(wrapper.get('#newsletter-signup-done').text()).toContain('newsletterCheckMailTitle')
  })

  it('offers the free issue and hides the title when embedded with title=0', async () => {
    setQuery('?title=0')
    settings.value.NewsletterFreeIssueEnabled = true
    const wrapper = await mountPage()

    expect(wrapper.find('h1').exists()).toBe(false)
    expect(wrapper.find('#newsletter-free-issue').exists()).toBe(true)
  })

  it('shows the texts from the backoffice instead of the defaults', async () => {
    subscribeNewsletter.mockResolvedValue(undefined)

    settings.value = {
      ...settings.value,
      NewsletterFreeIssueEnabled: true,
      NewsletterFormTitle: 'Bleib dran',
      NewsletterFormIntro: 'Einmal im Monat',
      NewsletterFreeIssueText: 'Erste Ausgabe gratis',
      NewsletterConsentText: 'Ich bin einverstanden.',
      NewsletterSuccessText: 'Schau in dein Postfach'
    }

    const wrapper = await mountPage()

    expect(wrapper.get('.newsletter-title').text()).toBe('Bleib dran')
    expect(wrapper.get('.newsletter-intro').text()).toBe('Einmal im Monat')
    expect(wrapper.get('#newsletter-free-issue').text()).toBe('Erste Ausgabe gratis')
    expect(wrapper.get('.newsletter-consent').text()).toContain('Ich bin einverstanden.')

    await fillForm(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#newsletter-signup-done').text()).toContain('Schau in dein Postfach')
  })

  it('falls back to the translations for blank texts', async () => {
    subscribeNewsletter.mockResolvedValue(undefined)

    settings.value = {
      ...settings.value,
      NewsletterFreeIssueEnabled: true,
      NewsletterFormTitle: '   ',
      NewsletterFormIntro: '',
      NewsletterSuccessText: ' '
    }

    const wrapper = await mountPage()

    expect(wrapper.get('.newsletter-title').text()).toBe('newsletterSignupTitle')
    expect(wrapper.get('.newsletter-intro').text()).toBe('newsletterSignupIntro')
    expect(wrapper.get('#newsletter-free-issue').text()).toBe('newsletterFreeIssueOffer')
    expect(wrapper.get('.newsletter-consent').text()).toContain('newsletterConsent')

    await fillForm(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#newsletter-signup-done').text()).toContain('newsletterCheckMail')
  })

  it('adds the custom CSS to the page and removes it again', async () => {
    settings.value = {
      ...settings.value,
      NewsletterCustomCSS: '.newsletter-button { color: red; } </style><script>x</script>'
    }

    const wrapper = await mountPage()

    const style = document.head.querySelector('#newsletter-custom-css')
    expect(style?.tagName).toBe('STYLE')

    expect(style?.textContent).toBe('.newsletter-button { color: red; } </style><script>x</script>')

    expect(document.head.querySelector('script')).toBeNull()

    wrapper.unmount()
    expect(document.head.querySelector('#newsletter-custom-css')).toBeNull()
  })

  it('adds no stylesheet without custom CSS', async () => {
    settings.value = { ...settings.value, NewsletterCustomCSS: '  ' }
    const wrapper = await mountPage()

    expect(document.head.querySelector('#newsletter-custom-css')).toBeNull()
    wrapper.unmount()
  })

  it('shows the logo from the backoffice above the form', async () => {
    settings.value.NewsletterLogo = '/img/newsletter-logo.png?v=1a2b'
    settings.value.NewspaperName = 'Augustin'
    const wrapper = await mountPage()

    const logo = wrapper.get('#newsletter-logo')
    expect(logo.attributes('src')).toBe(backendImageUrl('/img/newsletter-logo.png?v=1a2b'))
    expect(logo.attributes('alt')).toBe('Augustin')
    expect(wrapper.get('#newsletter-signup').element.firstElementChild).toBe(logo.element)
  })

  it('shows no logo without one in the backoffice', async () => {
    const wrapper = await mountPage()

    expect(wrapper.find('#newsletter-logo').exists()).toBe(false)
  })

  it('hides the logo when embedded with logo=0', async () => {
    setQuery('?logo=0')
    settings.value.NewsletterLogo = '/img/newsletter-logo.png?v=1a2b'
    const wrapper = await mountPage()

    expect(wrapper.find('#newsletter-logo').exists()).toBe(false)
  })

  it('shows that the newsletter is switched off', async () => {
    settings.value.NewsletterEnabled = false
    const wrapper = await mountPage()

    expect(wrapper.find('#newsletter-disabled').exists()).toBe(true)
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('refuses an invalid address without asking the backend', async () => {
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-email').setValue('kein-at')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(subscribeNewsletter).not.toHaveBeenCalled()
    expect(wrapper.get('#newsletter-error').text()).toBe('newsletterInvalidEmail')
  })

  it.each([
    ['', 'Lang'],
    ['Lea', ''],
    [' ', ' ']
  ])('asks for first and last name (%j, %j)', async (first, last) => {
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-email').setValue('leser@example.com')
    await wrapper.get('#newsletter-firstname').setValue(first)
    await wrapper.get('#newsletter-lastname').setValue(last)
    expect(wrapper.get('#newsletter-submit').attributes('disabled')).toBeDefined()
    expect(wrapper.get('#newsletter-firstname').attributes('required')).toBeDefined()
    expect(wrapper.get('#newsletter-lastname').attributes('required')).toBeDefined()

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(subscribeNewsletter).not.toHaveBeenCalled()
    expect(wrapper.get('#newsletter-error').text()).toBe('newsletterNameMissing')
  })

  it('asks for the captcha first', async () => {
    captchaSolves.value = false
    const wrapper = await mountPage()

    await fillForm(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(subscribeNewsletter).not.toHaveBeenCalled()
    expect(wrapper.get('#newsletter-error').text()).toBe('newsletterCaptchaMissing')
  })

  it('shows the form unavailable when the settings cannot be loaded', async () => {
    fetchSettings.mockRejectedValue(new NewsletterRequestError(502))
    const wrapper = await mountPage()

    expect(wrapper.find('#newsletter-disabled').exists()).toBe(true)
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('reports an unexpected failure as a failed sign-up', async () => {
    subscribeNewsletter.mockRejectedValue(new TypeError('Failed to fetch'))
    const wrapper = await mountPage()

    await fillForm(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#newsletter-error').text()).toBe('newsletterSignupFailed')
  })

  it('uses the language of the page for the document and the captcha', async () => {
    const wrapper = await mountPage()

    expect(document.documentElement.lang).toBe('en')
    expect(wrapper.get('.captcha').attributes('data-language')).toBe('en')
  })

  it.each([
    [429, 'newsletterTooManyAttempts'],
    [400, 'newsletterSignupFailed']
  ])('reports a %s answer and resets the captcha', async (status, message) => {
    subscribeNewsletter.mockRejectedValue(new NewsletterRequestError(status))
    const wrapper = await mountPage()

    await fillForm(wrapper)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('#newsletter-error').text()).toBe(message)
    expect(captchaReset).toHaveBeenCalled()
    expect(wrapper.find('#newsletter-signup-done').exists()).toBe(false)
  })

  it('suggests a correction for a mistyped domain', async () => {
    const wrapper = await mountPage()

    await wrapper.get('#newsletter-email').setValue('leser@gmial.com')
    await wrapper.get('#newsletter-email').trigger('blur')
    const suggestion = wrapper.get('[role="alert"] button')
    await suggestion.trigger('click')

    expect((wrapper.get('#newsletter-email').element as HTMLInputElement).value).toBe(
      'leser@gmail.com'
    )
  })

  describe('in an iframe', () => {
    const postMessage = vi.fn()
    const originalParent = Object.getOwnPropertyDescriptor(window, 'parent')

    beforeEach(() => {
      Object.defineProperty(window, 'parent', { configurable: true, value: { postMessage } })

      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private cb: () => void) {}
          observe() {
            this.cb()
          }

          disconnect() {}
        }
      )
    })

    afterEach(() => {
      if (originalParent) Object.defineProperty(window, 'parent', originalParent)
      vi.unstubAllGlobals()
    })

    it('tells the embedding page its height', async () => {
      const wrapper = await mountPage()

      expect(postMessage).toHaveBeenCalledWith(
        { type: 'augustin-newsletter-height', height: expect.any(Number) },
        '*'
      )

      wrapper.unmount()
    })
  })
})
