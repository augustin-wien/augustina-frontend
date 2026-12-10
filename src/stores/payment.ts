import { defineStore } from 'pinia'
import type { VivaWalletResponse } from '@/models/responseVivaWallet'
import type { VivaWalletVerification } from '@/models/verificationVivaWallet'
import router from '@/router'
import agent from '@/api/agent'
import { getSentry } from '@/utils/sentry'
import { readStorage, writeStorage } from '@/utils/storage'

// Called once verifyPayment gives up retrying (failedCount > 5) - a customer paid and
// the order never confirmed, without this nothing would ever have surfaced it.
function reportUnverifiedPayment(transactionID: string, failedCount: number, error?: unknown) {
  const Sentry = getSentry()

  Sentry?.withScope((scope) => {
    scope.setTag('error_type', 'payment_verification_failed')
    scope.setContext('payment', { transactionID, failedCount })

    if (error) {
      Sentry.captureException(error)
    } else {
      Sentry.captureMessage('Payment verification exhausted retries with no timestamp', 'error')
    }
  })
}

export interface orderItem {
  item: number
  quantity: number
}

export const usePaymentStore = defineStore('payment', {
  state: () => {
    const email = readStorage('email')

    return {
      //Payment service (0: Stripe, 1: vivawallet)
      paymentservice: 1,

      agbChecked: false,
      // Opt-in for the newsletter, offered with digital items
      newsletter: false,
      // Printed on the PDF of an abonement voucher
      giftRecipientName: '',
      giftMessage: '',
      testamount: 1,
      pricePerPaper: 300,
      digital: { digital: true },
      //the unit for price is cents (smallest unit)
      sum: 0,
      price: 300,
      //the unit for tip is euros
      tipItem: 2,

      //vivawallet
      response: [] as VivaWalletResponse[],
      transactionID: '',
      verification: {} as VivaWalletVerification | null,
      timeStamp: '',
      firstName: '',
      url: '',
      failedCount: 0,
      email: email ? email : ''
    }
  },
  actions: {
    setSum(sum: number) {
      this.sum = sum
    },
    epaper() {
      this.digital.digital = true
    },

    print() {
      this.digital.digital = false
    },
    addN(n: number) {
      this.testamount++
      this.price = this.price + this.pricePerPaper * n
    },

    //AGB
    checkAgb(vendorId: string, agbRequired = true) {
      if (this.agbChecked || !agbRequired) {
        router.push({ name: 'Payment', params: { id: vendorId } })
        return true
      }

      return false
    },
    setPrice(price: number) {
      this.price = price
    },
    setPricePerPaper(price: number) {
      this.pricePerPaper = price
    },
    toAGB() {
      window.open(import.meta.env.VITE_AGB_URL, '_blank')
    },
    resetVerification() {
      this.failedCount = 0
      this.verification = null
    },
    setEmail(email: string) {
      this.email = email
      writeStorage('email', email)
    },

    //vivawallet methodes
    async postOrder(
      items: Array<orderItem>,
      quantity: number,
      vendorLicenseID: string,
      customerEmail: string
    ) {
      this.response[0] = await agent.VivaWallet.postOrder(
        items,
        vendorLicenseID,
        customerEmail,
        this.newsletter,
        this.giftRecipientName,
        this.giftMessage
      )

      this.url = this.response[0].SmartCheckoutURL
      window.location.href = this.url
    },
    async verifyPayment() {
      // dont reverify an already verified order
      if (this.verification != null) {
        return true
      }

      if (this.transactionID === '') {
        // eslint-disable-next-line no-console
        console.log('id undefined')
      } else {
        try {
          this.verification = await agent.VivaWallet.verifyPayment(this.transactionID)
          this.timeStamp = this.verification.TimeStamp
          this.firstName = this.verification.FirstName
        } catch (_error) {
          this.failedCount++

          // eslint-disable-next-line no-console
          console.log('failed to verify payment', _error)

          if (this.failedCount > 5) {
            reportUnverifiedPayment(this.transactionID, this.failedCount, _error)
            router.push({ path: '/failure', query: { orderCode: this.transactionID } })
          }

          return false
        }
      }

      if (this.timeStamp != '') {
        router.push('/paymentconfirmation')
      } else {
        this.failedCount++

        if (this.failedCount > 5) {
          reportUnverifiedPayment(this.transactionID, this.failedCount)
          router.push({ path: '/failure', query: { orderCode: this.transactionID } })
        }

        return false
      }
    }
  }
})
