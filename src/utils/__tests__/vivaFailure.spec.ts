import { beforeEach, describe, expect, it, vi } from 'vitest'
import { registerSentry } from '@/utils/sentry'
import { reportVivaFailure, vivaFailureReason } from '@/utils/vivaFailure'

const { scope, captureMessage, withScope } = vi.hoisted(() => {
  const scope = { setTag: vi.fn(), setContext: vi.fn(), setFingerprint: vi.fn() }

  return {
    scope,
    captureMessage: vi.fn(),
    withScope: vi.fn((callback: (s: typeof scope) => void) => callback(scope))
  }
})

vi.mock('@sentry/vue', () => ({ captureMessage, withScope }))
registerSentry((await import('@sentry/vue')) as unknown as Parameters<typeof registerSentry>[0])

describe('vivaFailureReason', () => {
  it.each([
    ['2061', 'cancelled'],
    ['2062', 'authentication'],
    ['10301', 'authentication'],
    ['12005', 'authentication'],
    ['2102', 'declined'],
    ['10054', 'cardDetails'],
    ['10210', 'cardDetails'],
    ['10051', 'insufficientFunds'],
    ['10005', 'declined'],
    ['10062', 'declined'],
    ['304', 'declined'],
    ['7001', 'technical'],
    ['10096', 'technical'],
    ['6311', 'technical'],
    ['100918', 'cancelled'],
    ['100919', 'cancelled'],
    ['2106', 'declined'],
    ['2108', 'declined'],
    ['10211', 'cardDetails'],
    ['307', 'technical'],
    ['10013', 'technical'],
    ['10030', 'technical'],
    ['10090', 'technical'],
    ['18202', 'technical'],
    ['101004', 'technical'],
    ['116500', 'technical']
  ])('maps EventId %s to %s', (eventId, reason) => {
    expect(vivaFailureReason(eventId)).toBe(reason)
  })

  it.each([undefined, null, '', '0', '12006', 'abc', '10005x'])(
    'returns unknown for %s',
    (eventId) => {
      expect(vivaFailureReason(eventId)).toBe('unknown')
    }
  )
})

describe('reportVivaFailure', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sends a warning tagged with the EventId and reason', () => {
    reportVivaFailure({ orderCode: '1234567890123456', eventId: '10051', eci: '5' })

    expect(scope.setTag).toHaveBeenCalledWith('error_type', 'payment_failed')
    expect(scope.setTag).toHaveBeenCalledWith('payment_event_id', '10051')
    expect(scope.setTag).toHaveBeenCalledWith('payment_failure_reason', 'insufficientFunds')

    expect(scope.setContext).toHaveBeenCalledWith('payment', {
      orderCode: '1234567890123456',
      eventId: '10051',
      eci: '5',
      reason: 'insufficientFunds'
    })

    expect(captureMessage).toHaveBeenCalledWith(
      'Payment failed at VivaWallet (EventId 10051)',
      'warning'
    )
  })

  it('groups reports by EventId', () => {
    reportVivaFailure({ orderCode: '1', eventId: '10051', eci: '' })

    expect(scope.setFingerprint).toHaveBeenCalledWith(['payment_failed', '10051'])
  })

  it('does not report a payment cancelled without an EventId', () => {
    reportVivaFailure({ orderCode: '1', eventId: '', eci: '' })

    expect(withScope).not.toHaveBeenCalled()
    expect(captureMessage).not.toHaveBeenCalled()
  })
})
