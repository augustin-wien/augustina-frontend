import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import NewsletterCaptcha from '@/components/newsletter/NewsletterCaptcha.vue'

vi.mock('altcha', () => ({}))
vi.mock('altcha/i18n/de', () => ({}))
vi.mock('altcha/i18n/en', () => ({}))
vi.mock('altcha/i18n/it', () => ({}))

const mountCaptcha = async (language?: string) => {
  const wrapper = mount(NewsletterCaptcha, { props: { modelValue: '', language } })
  await flushPromises()

  return wrapper
}

const stateChange = (state: string, payload?: string) =>
  new CustomEvent('statechange', { detail: { state, payload } })

describe('NewsletterCaptcha', () => {
  it('loads the widget with the challenge URL and passes on the payload once verified', async () => {
    const wrapper = await mountCaptcha('en')
    const widget = wrapper.get('altcha-widget')

    expect(widget.attributes('challenge')).toBe('http://localhost:3000/api/newsletter/captcha/')
    expect(widget.attributes('language')).toBe('en')

    widget.element.dispatchEvent(stateChange('verifying'))
    widget.element.dispatchEvent(stateChange('verified', 'payload-1'))
    widget.element.dispatchEvent(stateChange('expired'))

    expect(wrapper.emitted('update:modelValue')).toEqual([['payload-1'], ['']])
  })

  it('treats a verified state without payload as unsolved', async () => {
    const wrapper = await mountCaptcha()
    wrapper.get('altcha-widget').element.dispatchEvent(stateChange('verified'))

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('falls back to German for a language without translation', async () => {
    expect((await mountCaptcha('fr')).get('altcha-widget').attributes('language')).toBe('de')
    expect((await mountCaptcha()).get('altcha-widget').attributes('language')).toBe('de')
  })

  it('resets the widget and the payload', async () => {
    const wrapper = await mountCaptcha()
    const reset = vi.fn()
    Object.assign(wrapper.get('altcha-widget').element, { reset })

    wrapper.get('altcha-widget').element.dispatchEvent(stateChange('verified', 'payload-2'))

    ;(wrapper.vm as unknown as { reset: () => void }).reset()

    expect(reset).toHaveBeenCalled()
    expect(wrapper.emitted('update:modelValue')).toEqual([['payload-2'], ['']])
  })
})
