import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  backendImageUrl,
  fetchNewsletterFormSettings,
  NewsletterRequestError,
  subscribeToNewsletter
} from '@/newsletter/api'

const respond = (status: number, body: unknown = {}) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }))

afterEach(() => vi.unstubAllGlobals())

describe('newsletter api', () => {
  it('builds image URLs below the backend address', () => {
    expect(backendImageUrl('/img/newsletter-logo.png?v=1')).toBe(
      'http://localhost:3000/img/newsletter-logo.png?v=1'
    )
  })

  it('loads the public settings', async () => {
    const fetch = respond(200, { Settings: { NewsletterEnabled: true }, Keycloak: {} })
    vi.stubGlobal('fetch', fetch)

    expect(await fetchNewsletterFormSettings()).toEqual({ NewsletterEnabled: true })
    expect(fetch).toHaveBeenCalledWith('http://localhost:3000/api/settings/', expect.any(Object))
  })

  it('treats an answer without settings as empty', async () => {
    vi.stubGlobal('fetch', respond(200, {}))

    expect(await fetchNewsletterFormSettings()).toEqual({})
  })

  it('reports the status when the settings fail to load', async () => {
    vi.stubGlobal('fetch', respond(503))

    await expect(fetchNewsletterFormSettings()).rejects.toMatchObject({ status: 503 })
  })

  it('posts the sign-up as JSON', async () => {
    const fetch = respond(200, { OK: true })
    vi.stubGlobal('fetch', fetch)
    const data = { Email: 'a@example.com', FirstName: '', LastName: '', Captcha: 'p' }

    await subscribeToNewsletter(data)

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:3000/api/newsletter/subscribe/',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(data) })
    )
  })

  it('rejects a refused sign-up with its status', async () => {
    vi.stubGlobal('fetch', respond(429))

    const error = await subscribeToNewsletter({
      Email: 'a@example.com',
      FirstName: '',
      LastName: '',
      Captcha: 'p'
    }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(NewsletterRequestError)
    expect((error as NewsletterRequestError).status).toBe(429)
  })

  it('passes on network failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      })
    )

    await expect(fetchNewsletterFormSettings()).rejects.toBeInstanceOf(TypeError)
  })
})
