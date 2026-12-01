import type { Settings } from '@/models/settings'
import type { VivaWalletResponse } from '@/models/responseVivaWallet'
import type { VivaWalletVerification } from '@/models/verificationVivaWallet'
import type { Name } from '@/models/vendorName'
import { type AxiosResponse } from 'axios'
import {
  VIVAWALLET_TRANSACTION_ORDER,
  SETTINGS_API_URL,
  VIVAWALLET_TRANSACTION_VERIFICATION,
  VIVAWALLET_PAYMENT_FAILURE,
  VENDOR_CHECK_ID,
  ORDERS_UNVERIFIED_API_URL,
  ORDERS_RESEND_API_URL
} from '@/api/endpoints'
import { apiInstance } from './api'
import type { orderItem } from '@/stores/payment'

const responseBody = (response: AxiosResponse) => response.data

export interface PaymentFailure {
  eventId: number | null
  retryable: boolean
}

const sleep = (ms: number) => (response: AxiosResponse) =>
  new Promise<AxiosResponse>((resolve) => setTimeout(() => resolve(response), ms))

const SettingsConfiguration = {
  current: (): Promise<Settings> => apiInstance.get(SETTINGS_API_URL).then(responseBody)
}

const VivaWallet = {
  postOrder: (
    items: Array<orderItem>,
    vendorLicenseID: string,
    customerEmail: string,
    newsletter = false,
    giftRecipientName = '',
    giftMessage = ''
  ): Promise<VivaWalletResponse> =>
    apiInstance
      .post(
        VIVAWALLET_TRANSACTION_ORDER,
        {
          entries: items,
          user: 'user',
          vendorLicenseID: vendorLicenseID,
          customerEmail: customerEmail,
          newsletter: newsletter,
          giftRecipientName: giftRecipientName,
          giftMessage: giftMessage
        },
        { headers: { 'Content-Type': 'application/json' } }
      )
      .then(sleep(100))
      .then(responseBody),
  verifyPayment: (vivaTransactionID: string): Promise<VivaWalletVerification> =>
    apiInstance
      .get(VIVAWALLET_TRANSACTION_VERIFICATION + '?' + vivaTransactionID, {
        headers: { 'Content-Type': 'application/json' },
        skipUnreachableReport: true
      })
      .then(sleep(100))
      .then(responseBody),
  reportFailure: (orderCode: string, eventId: string): Promise<void> =>
    apiInstance.post(VIVAWALLET_PAYMENT_FAILURE, { orderCode, eventId }).then(() => undefined),
  paymentFailure: (orderCode: string): Promise<PaymentFailure> =>
    apiInstance.get(`${VIVAWALLET_PAYMENT_FAILURE}${orderCode}/`).then(responseBody),
  retryOrder: (orderCode: string): Promise<VivaWalletResponse> =>
    apiInstance.post(`${VIVAWALLET_PAYMENT_FAILURE}${orderCode}/retry/`).then(responseBody),
  verifyAdminPayment: (orderCode: string): Promise<VivaWalletVerification> =>
    apiInstance
      .get(ORDERS_UNVERIFIED_API_URL + 'code/' + orderCode + '/verify/', {
        headers: { 'Content-Type': 'application/json' }
      })
      .then(sleep(100))
      .then(responseBody),
  addTransactionID: (orderCode: string, transactionID: string): Promise<unknown> =>
    apiInstance
      .post(ORDERS_UNVERIFIED_API_URL + 'code/' + orderCode + '/transactionID/', {
        transactionID: transactionID
      })
      .then(sleep(100))
      .then(responseBody),
  resendWebhook: (orderID: number): Promise<{ sent_at?: string } | undefined> =>
    apiInstance
      .post(
        `${ORDERS_RESEND_API_URL}${orderID}/`,
        {},
        { headers: { 'Content-Type': 'application/json' } }
      )
      .then(sleep(100))
      .then(responseBody)
}

const Vendor = {
  checkID: (vendorId: string | string[]): Promise<Name> =>
    apiInstance
      .get(VENDOR_CHECK_ID + vendorId + '/')
      .then(sleep(100))
      .then(responseBody)
}

export default {
  SettingsConfiguration,
  VivaWallet,
  Vendor
}
