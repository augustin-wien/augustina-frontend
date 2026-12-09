import { BASE_URL, NEWSLETTER_API_URL, SETTINGS_API_URL } from '@/api/endpoints'

export interface NewsletterFormSettings {
  NewsletterEnabled?: boolean
  NewsletterFreeIssueEnabled?: boolean
  NewsletterFormTitle?: string
  NewsletterFormIntro?: string
  NewsletterFreeIssueText?: string
  NewsletterConsentText?: string
  NewsletterSuccessText?: string
  NewsletterCustomCSS?: string
  NewsletterLogo?: string
  NewspaperName?: string
  PrivacyPolicyUrl?: string
  Color?: string
  FontColor?: string
}

export interface NewsletterSubscription {
  Email: string
  FirstName: string
  LastName: string
  Captcha: string
}

export class NewsletterRequestError extends Error {
  constructor(public readonly status: number) {
    super(`newsletter request failed with status ${status}`)
  }
}

export async function fetchNewsletterFormSettings(): Promise<NewsletterFormSettings> {
  const res = await fetch(SETTINGS_API_URL, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new NewsletterRequestError(res.status)

  const body = (await res.json()) as { Settings?: NewsletterFormSettings }
  return body.Settings ?? {}
}

// The backend stores uploaded images as paths below its own address
export function backendImageUrl(path: string): string {
  return BASE_URL.replace(/\/$/, '') + path
}

export async function subscribeToNewsletter(data: NewsletterSubscription): Promise<void> {
  const res = await fetch(`${NEWSLETTER_API_URL}subscribe/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(data)
  })

  if (!res.ok) throw new NewsletterRequestError(res.status)
}
