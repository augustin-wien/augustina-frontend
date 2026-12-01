import { describe, expect, it } from 'vitest'
import { vivaEventIds, vivaEventText } from '@/utils/vivaEventTexts'
import { vivaFailureReason } from '@/utils/vivaFailure'

describe('vivaEventText', () => {
  it('returns the text in the requested language', () => {
    expect(vivaEventText('10051', 'de')).toBe('Die Karte hat keine ausreichende Deckung.')
    expect(vivaEventText('10051', 'en')).toBe('The card has insufficient funds.')
    expect(vivaEventText('10051', 'it')).toBe('La carta non ha fondi sufficienti.')
  })

  it('falls back to German for other languages', () => {
    expect(vivaEventText('10051', 'fr')).toBe('Die Karte hat keine ausreichende Deckung.')
  })

  it.each([undefined, null, '', '0', '12006', 'abc'])('returns nothing for %s', (eventId) => {
    expect(vivaEventText(eventId, 'de')).toBe('')
  })

  it('has a text in every language for each EventId', () => {
    for (const id of vivaEventIds) {
      for (const locale of ['de', 'en', 'it']) {
        expect(vivaEventText(String(id), locale)).not.toBe('')
      }
    }
  })

  it('covers every EventId that has a reason', () => {
    for (const id of [2061, 2062, 2102, 6311, 10051, 10210, 12005, 101407, 116500]) {
      expect(vivaFailureReason(String(id))).not.toBe('unknown')
      expect(vivaEventIds).toContain(id)
    }
  })
})
