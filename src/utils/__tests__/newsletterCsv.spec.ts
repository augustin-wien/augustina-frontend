import { describe, expect, it } from 'vitest'
import { newsletterCsvRows } from '@/utils/newsletterCsv'
import type { NewsletterSubscriber } from '@/api/api'

const subscriber = (overrides: Partial<NewsletterSubscriber>): NewsletterSubscriber => ({
  ID: 1,
  Email: '',
  FirstName: '',
  LastName: '',
  Status: 'confirmed',
  Source: 'form',
  RequestedAt: '2026-10-01T10:00:00Z',
  ConfirmedAt: null,
  UnsubscribedAt: null,
  FreeIssueItemID: null,
  FreeIssueAt: null,
  SyncedAt: null,
  UnsubscribeURL: '',
  ...overrides
})

const header: Parameters<typeof newsletterCsvRows>[1] = [
  'E-Mail',
  'Vorname',
  'Nachname',
  'Bestätigt am',
  'Abmeldelink'
]

describe('newsletterCsvRows', () => {
  it('lists only confirmed subscribers, sorted by email, with date and unsubscribe link', () => {
    const rows = newsletterCsvRows(
      [
        subscriber({
          Email: 'zoe@example.com',
          ConfirmedAt: '2026-10-20T16:00:00Z',
          UnsubscribeURL: 'https://shop.test/newsletter/unsubscribe?token=z'
        }),
        subscriber({ Email: 'pending@example.com', Status: 'pending' }),
        subscriber({ Email: 'gone@example.com', Status: 'unsubscribed' }),
        subscriber({
          Email: 'anna@example.com',
          FirstName: 'Anna',
          LastName: 'Müller',
          UnsubscribeURL: 'https://shop.test/newsletter/unsubscribe?token=a'
        })
      ],
      header
    )

    expect(rows).toEqual([
      [...header],
      [
        'anna@example.com',
        'Anna',
        'Müller',
        '2026-10-01',
        'https://shop.test/newsletter/unsubscribe?token=a'
      ],
      ['zoe@example.com', '', '', '2026-10-20', 'https://shop.test/newsletter/unsubscribe?token=z']
    ])
  })

  it('returns only the header without confirmed subscribers', () => {
    expect(newsletterCsvRows([subscriber({ Status: 'pending' })], header)).toEqual([[...header]])
  })
})
