import type { NewsletterSubscriber } from '@/api/api'

export type NewsletterCsvHeader = [
  email: string,
  firstName: string,
  lastName: string,
  confirmedAt: string,
  unsubscribeUrl: string
]

// Rows of the newsletter export, header first: only confirmed subscribers, each with the
// personal link that unsubscribes without asking for the address. Subscribers taken over
// from before the double opt-in have no confirmation date; their sign-up date is used.
export function newsletterCsvRows(
  subscribers: NewsletterSubscriber[],
  header: NewsletterCsvHeader
): string[][] {
  const rows = subscribers
    .filter((s) => s.Status === 'confirmed')
    .sort((a, b) => a.Email.localeCompare(b.Email))
    .map((s) => [
      s.Email,
      s.FirstName,
      s.LastName,
      (s.ConfirmedAt ?? s.RequestedAt ?? '').slice(0, 10),
      s.UnsubscribeURL
    ])

  return [[...header], ...rows]
}
