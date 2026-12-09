import { getSentry } from '@/utils/sentry'

export type VivaFailureReason =
  | 'cancelled'
  | 'authentication'
  | 'cardDetails'
  | 'insufficientFunds'
  | 'declined'
  | 'technical'
  | 'unknown'

// EventIds from https://developer.viva.com/integration-reference/response-codes/
const reasonsByEventId: Record<number, VivaFailureReason> = {
  2061: 'cancelled',
  101407: 'cancelled',
  100918: 'cancelled',
  100919: 'cancelled',
  2062: 'authentication',
  10065: 'authentication',
  10300: 'authentication',
  10301: 'authentication',
  10302: 'authentication',
  12005: 'authentication',
  2102: 'declined',
  2107: 'declined',
  2119: 'declined',
  2106: 'declined',
  2108: 'declined',
  10012: 'cardDetails',
  10014: 'cardDetails',
  10054: 'cardDetails',
  10210: 'cardDetails',
  10211: 'cardDetails',
  10051: 'insufficientFunds',
  10061: 'insufficientFunds',
  2054: 'technical',
  2118: 'technical',
  3500: 'technical',
  6302: 'technical',
  6311: 'technical',
  6614: 'technical',
  6624: 'technical',
  6650: 'technical',
  7001: 'technical',
  10019: 'technical',
  10091: 'technical',
  10096: 'technical',
  10199: 'technical',
  10200: 'technical',
  10401: 'technical',
  307: 'technical',
  10013: 'technical',
  10021: 'technical',
  10030: 'technical',
  10090: 'technical',
  10094: 'technical',
  18202: 'technical',
  101003: 'technical',
  101004: 'technical',
  116500: 'technical'
}

const isIssuerResponse = (eventId: number) =>
  (eventId >= 10000 && eventId < 11000) || (eventId >= 300 && eventId < 400) || eventId === 2101

export function vivaFailureReason(eventId: string | null | undefined): VivaFailureReason {
  if (!eventId || !/^\d+$/.test(eventId)) {
    return 'unknown'
  }

  const id = Number(eventId)

  if (reasonsByEventId[id]) {
    return reasonsByEventId[id]
  }

  return isIssuerResponse(id) ? 'declined' : 'unknown'
}

export interface VivaFailure {
  orderCode: string
  eventId: string
  eci: string
}

export function reportVivaFailure(failure: VivaFailure) {
  // Without an EventId the customer cancelled on the Viva page; nothing failed
  if (!failure.eventId) {
    return
  }

  const reason = vivaFailureReason(failure.eventId)
  const Sentry = getSentry()

  Sentry?.withScope((scope) => {
    scope.setTag('error_type', 'payment_failed')
    scope.setTag('payment_event_id', failure.eventId)
    scope.setTag('payment_failure_reason', reason)
    scope.setContext('payment', { ...failure, reason })
    scope.setFingerprint(['payment_failed', failure.eventId])

    Sentry.captureMessage(`Payment failed at VivaWallet (EventId ${failure.eventId})`, 'warning')
  })
}
