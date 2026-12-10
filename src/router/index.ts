import keycloak, { initKeycloak } from '@/keycloak/keycloak'
import Default from '@/layouts/DefaultLayout.vue'
import { defineAsyncComponent } from 'vue'
import { useKeycloakStore } from '@/stores/keycloak'
import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'
import { isBackendUnreachable } from '@/api/api'
import { useShopStore } from '@/stores/ShopStore'
import { useCampaignsStore } from '@/stores/campaigns'

// The donation step can be switched off in the settings; the purchase then goes straight on to
// the confirmation, without a donation in the cart
const skipDonationIfDisabled = async (to: RouteLocationNormalized) => {
  const settingsStore = useSettingsStore()

  await settingsStore.getSettingsFromApi()

  if (settingsStore.settings.DonationPageEnabled !== false) return true

  useShopStore().setDonation(0)

  return { name: 'Confirmation', params: to.params, replace: true }
}

// Only the shop layout is part of the entry bundle that every customer loads
const BackofficeDefault = defineAsyncComponent(() => import('@/layouts/BackofficeLayout.vue'))
const VendorLayoutVue = defineAsyncComponent(() => import('@/layouts/VendorLayout.vue'))

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Home',
      meta: {
        layout: Default
      },
      component: () => import('@/views/ParentPaymentProcess.vue')
    },
    {
      path: '/v/:id',
      name: 'Parent',
      meta: {
        layout: Default
      },
      component: () => import('@/views/ParentPaymentProcess.vue'),
      children: [
        {
          // The landing page is shown right away; the vendor is checked meanwhile and an
          // unknown vendor id still leads to the "Go to Vendor" page
          path: '',
          name: 'Vendor',
          redirect: (to) => ({ name: 'LandingPage', params: to.params })
        },
        {
          path: '/v/:id/check-id',
          name: 'Check ID',
          component: () => import('@/views/CheckVendorID.vue')
        },
        {
          path: '/v/:id/steckbrief',
          name: 'Shop Steckbrief',
          component: () => import('@/views/ShopSteckbrief.vue')
        },
        {
          path: '/v/:id/landing-page',
          name: 'LandingPage',
          component: () => import('@/views/LandingPage.vue')
        },
        {
          path: '/v/:id/additionalproducts',
          name: 'Additional Products',
          component: () => import('@/views/AdditionalProducts.vue')
        },
        {
          path: '/v/:id/print-digital',
          name: 'Version choice',
          component: () => import('@/views/PrintDigital.vue')
        },
        {
          path: '/v/:id/tipping',
          name: 'Tippingpage',
          beforeEnter: skipDonationIfDisabled,
          component: () => import('@/views/TippingPage.vue')
        },
        {
          path: '/v/:id/information',
          name: 'InformationPrintEpaper',
          component: () => import('@/views/InformationPrintEpaper.vue')
        },
        {
          path: '/v/:id/confirmation',
          name: 'Confirmation',
          component: () => import('@/views/FinalPurchaseConfirmation.vue')
        },
        {
          path: '/v/:id/payment',
          name: 'Payment',
          component: () => import('@/views/PaymentVivawallet.vue')
        },
        {
          path: '/v/:id/custom-tip',
          name: 'Custom Tip',
          beforeEnter: skipDonationIfDisabled,
          component: () => import('@/views/CustomTip.vue')
        },
        {
          path: '/v/:id/shop',
          name: 'Shop',
          component: () => import('@/views/ShopPage.vue')
        },
        {
          path: '/v/:id/item-available',
          name: 'Item Available',
          component: () => import('@/views/ItemAvailable.vue')
        },
        {
          path: '/v/:id/items',
          name: 'Items',
          component: () => import('@/views/SelectedItems.vue')
        }
      ]
    },
    {
      path: '/go-to-vendor',
      name: 'Go to Vendor',
      component: () => import('@/views/GoToVendor.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/paymentconfirmation',
      name: 'Payment Confirmation',
      component: () => import('@/views/PaymentConfirmation.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/success',
      name: 'Success',
      component: () => import('@/views/WaitingCountdown.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/failure',
      alias: '/fail',
      name: 'Failure',
      component: () => import('@/views/FailureVivawallet.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/backoffice',
      name: 'Backoffice',
      redirect: '/backoffice/vendorsummary'
    },
    {
      path: '/backoffice/credits',
      name: 'Backoffice Credit',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Credits'
      },
      component: () => import('@/views/backoffice/BackofficeVendorsCredits.vue')
    },

    {
      path: '/backoffice/credits/payout/:ID',
      name: 'Credit Payout',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Payout'
      },
      props: true,
      component: () => import('@/views/backoffice/BackofficeVendorCreditPayout.vue')
    },
    {
      path: '/backoffice/payments',
      name: 'Backoffice Accounting',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Accounting'
      },
      component: () => import('@/views/backoffice/BackofficeAccountingPayments.vue')
    },
    {
      path: '/backoffice/pos-accounting',
      name: 'Backoffice POS Accounting',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'POS Accounting'
      },
      component: () => import('@/views/backoffice/BackofficePOSAccounting.vue')
    },
    {
      path: '/backoffice/payouts',
      name: 'Backoffice Logs',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Payouts'
      },
      component: () => import('@/views/backoffice/BackofficeAccountingPayouts.vue')
    },
    {
      path: '/backoffice/sales',
      name: 'Backoffice Inbox',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Sales'
      },
      component: () => import('@/views/backoffice/BackofficeAccountingSales.vue')
    },
    {
      path: '/backoffice/sales-extended',
      name: 'Backoffice Sales Extended',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Sales (extended)'
      },
      component: () => import('@/views/backoffice/BackofficeAccountingSalesExtended.vue')
    },
    {
      path: '/backoffice/mails',
      name: 'Backoffice Mails',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Mails'
      },
      component: () => import('@/views/backoffice/BackofficeMailTasks.vue')
    },
    {
      path: '/backoffice/unverified-orders',
      name: 'Backoffice Unverified Orders',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Unverified Orders'
      },
      component: () => import('@/views/backoffice/BackofficeUnverifiedOrders.vue')
    },
    {
      path: '/backoffice/vendorsummary',
      name: 'Vendor Summary',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Vendors'
      },
      component: () => import('@/views/backoffice/BackofficeVendorsSummary.vue')
    },
    {
      path: '/backoffice/scan-id',
      name: 'Scan ID Card',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Scan ID card'
      },
      component: () => import('@/views/backoffice/BackofficeScanIdCard.vue')
    },
    {
      path: '/backoffice/newvendor',
      name: 'New Vendor',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'New Vendor'
      },
      component: () => import('@/views/backoffice/BackofficeVendorNew.vue')
    },
    {
      path: '/backoffice/userprofile/:ID',
      name: 'Vendor Profile',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Vendor Profile'
      },
      component: () => import('@/views/backoffice/BackofficeVendorProfile.vue')
    },
    {
      path: '/backoffice/userprofile/:ID/update',
      name: 'Update Vendor Profile',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Update Vendor Profile'
      },
      component: () => import('@/views/backoffice/BackofficeVendorUpdate.vue')
    },
    {
      path: '/backoffice/userprofile/:ID/comments',
      name: 'Vendor Comments',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Vendor Comments'
      },
      component: () => import('@/views/backoffice/BackofficeVendorComments.vue')
    },
    {
      path: '/backoffice/userprofile/:ID/steckbrief',
      name: 'Vendor Steckbrief',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Vendor Steckbrief'
      },
      component: () => import('@/views/backoffice/BackofficeVendorSteckbrief.vue')
    },
    {
      path: '/backoffice/settings/update',
      name: 'Update Backoffice Settings',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Update Settings'
      },
      component: () => import('@/views/backoffice/SettingsUpdate.vue')
    },

    {
      path: '/backoffice/vouchers',
      name: 'Backoffice Vouchers',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Vouchers'
      },
      component: () => import('@/views/backoffice/BackofficeVouchers.vue')
    },
    {
      path: '/backoffice/newsletter',
      name: 'Backoffice Newsletter',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Newsletter'
      },
      component: () => import('@/views/backoffice/BackofficeNewsletter.vue')
    },
    {
      path: '/backoffice/productsettings',
      name: 'Backoffice Product Settings',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Products'
      },
      component: () => import('@/views/backoffice/BackofficeProductSettings.vue')
    },
    {
      path: '/backoffice/newproduct',
      name: 'New Product',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'New Product'
      },
      component: () => import('@/views/backoffice/BackofficeProductNew.vue')
    },
    {
      path: '/backoffice/locations',
      name: 'Locations',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Locations'
      },
      component: () => import('@/views/backoffice/BackofficeLocations.vue')
    },
    {
      path: '/backoffice/monthly-report',
      name: 'Monthly Report',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Monthly Report'
      },
      component: () => import('@/views/backoffice/BackofficeMonthlyReport.vue')
    },
    {
      path: '/backoffice/donations',
      name: 'Donations',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Donations'
      },
      component: () => import('@/views/backoffice/BackofficeDonations.vue')
    },
    {
      path: '/backoffice/campaigns',
      name: 'Campaigns',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Campaigns'
      },
      component: () => import('@/views/backoffice/BackofficeCampaigns.vue')
    },
    {
      path: '/backoffice/map',
      name: 'Map',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Map'
      },
      component: () => import('@/views/backoffice/MapView.vue')
    },
    {
      path: '/backoffice/pos',
      name: 'BackofficePOSPickVendor',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'POS'
      },
      component: () => import('@/views/backoffice/BackofficePOSPickVendor.vue')
    },
    {
      path: '/backoffice/pos/:id',
      name: 'BackofficePOS',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'POS'
      },
      component: () => import('@/views/backoffice/BackofficePOS.vue')
    },
    {
      path: '/backoffice/customers',
      name: 'Customers',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Customers'
      },
      component: () => import('@/views/backoffice/BackofficeCustomersSummary.vue')
    },
    {
      path: '/backoffice/customers/:ID',
      name: 'Customer Detail',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Customer'
      },
      component: () => import('@/views/backoffice/BackofficeCustomerUpdate.vue')
    },
    {
      path: '/backoffice/statistics',
      name: 'Statistics',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Settings'
      },
      component: () => import('@/views/backoffice/Statistics.vue')
    },
    {
      path: '/backoffice/productsettings/update/:ID',
      name: 'Update Product',
      meta: {
        layout: BackofficeDefault,
        requiresAuth: true,
        title: 'Product Settings'
      },
      component: () => import('@/views/backoffice/BackofficeProductUpdate.vue')
    },
    {
      path: '/404',
      name: '404',
      component: () => import('@/views/404View.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/error',
      name: 'Error',
      component: () => import('@/views/ErrorPage.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/error-invalid-link',
      name: 'Error invalid link',
      component: () => import('@/views/ErrorPageInvalidLink.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/einloesen',
      name: 'Redeem Voucher',
      component: () => import('@/views/RedeemVoucher.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/newsletter/confirm',
      name: 'Newsletter Confirm',
      component: () => import('@/views/NewsletterConfirm.vue'),
      meta: {
        layout: Default,
        title: 'Newsletter'
      }
    },
    {
      path: '/newsletter/unsubscribe',
      name: 'Newsletter Unsubscribe',
      component: () => import('@/views/NewsletterUnsubscribe.vue'),
      meta: {
        layout: Default,
        title: 'Newsletter'
      }
    },
    {
      path: '/pdf/:id',
      name: 'pdf download link',
      component: () => import('@/views/PDFDownload.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/dashboard',
      name: 'Dashboard',
      meta: {
        requiresAuth: true
      },
      component: () => import('@/views/DashboardView.vue')
    },
    {
      path: '/me',
      name: 'My Info',
      meta: {
        layout: Default,
        requiresAuth: true
      },
      component: () => import('@/views/VendorOverview.vue')
    },
    {
      path: '/me/qrcode',
      name: 'My QR Code',
      meta: {
        layout: VendorLayoutVue,
        requiresAuth: true
      },
      component: () => import('@/views/VendorViewQRCode.vue')
    },
    {
      path: '/me/profile',
      name: 'My Profile',
      meta: {
        layout: VendorLayoutVue,
        requiresAuth: true
      },
      component: () => import('@/views/VendorViewProfil.vue')
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'all',
      component: () => import('@/views/GoToVendor.vue'),
      meta: {
        layout: Default
      }
    },
    {
      path: '/maintenance',
      name: 'Maintenance',
      component: () => import('@/views/MaintenanceWork.vue'),
      meta: {
        layout: Default
      }
    }
  ]
})

//Change tab names
router.afterEach((to) => {
  const settingsStore = useSettingsStore()

  // Use next tick to handle router history correctly
  // see: https://github.com/vuejs/vue-router/issues/914#issuecomment-384477609
  if (settingsStore.settings.NewspaperName == undefined) {
    document.title = 'Augustina'
  } else if (to.meta.title == undefined) {
    document.title = settingsStore.settings.NewspaperName
  } else {
    document.title = settingsStore.settings.NewspaperName + ' | ' + to.meta?.title
  }
})

// Normalize paths with repeated slashes (e.g. /backoffice/vendorsummary// after a Keycloak
// redirect) - otherwise they fall through to the catch-all vendor route. The hash is dropped
// because it only carries the Keycloak callback, which keycloak-js reads from window.location.
router.beforeEach((to) => {
  if (to.path.includes('//')) {
    return { path: to.path.replace(/\/{2,}/g, '/'), query: to.query, replace: true }
  }
})

// The shop pages all need the items and the active campaigns. Requesting them here runs the
// requests in parallel with loading the page's code instead of after it.
router.beforeEach((to) => {
  if (to.matched.some((record) => record.name === 'Parent')) {
    useShopStore()
      .getItems()
      .catch(() => {})

    useCampaignsStore().getActiveCampaigns()
  }
})

// Check if the user is authenticated
router.beforeEach(async (to: RouteLocationNormalized) => {
  if (to.meta.requiresAuth && to.name !== '404') {
    return await isAuthenticated(to)
  }
})

// The realm roles arrive both as the custom "groups" claim and as realm_access.roles
function userRoles(): string[] {
  const token = keycloak.keycloak?.tokenParsed

  return [...(token?.groups ?? []), ...(token?.realm_access?.roles ?? [])]
}

// Users without a vendor or backoffice role (e.g. customers) have nothing to see here and are
// sent to the online paper instead
async function redirectToOnlinePaper() {
  const settingsStore = useSettingsStore()

  await settingsStore.getSettingsFromApi()

  const url = settingsStore.settings.OnlinePaperUrl

  if (url) {
    window.location.replace(url)
    return false
  }

  return { name: 'Home' }
}

async function checkRoles(to: RouteLocationNormalized) {
  const roles = userRoles()
  const isVendor = roles.includes('vendor')
  const isBackoffice = roles.includes('backoffice') || roles.includes('admin')

  if (to.path.startsWith('/backoffice')) {
    if (isBackoffice) return true
    return isVendor ? { name: 'My Info' } : await redirectToOnlinePaper()
  }

  if (to.path.startsWith('/me')) {
    if (isVendor) return true
    return isBackoffice ? { name: 'Backoffice' } : await redirectToOnlinePaper()
  }

  return isVendor || isBackoffice ? true : await redirectToOnlinePaper()
}

// Check if the user is authenticated and has a role that may open the route
async function isAuthenticated(to: RouteLocationNormalized) {
  if (!keycloak.initailizedKeycloak) {
    try {
      await initKeycloak()
    } catch (error) {
      // eslint-disable-next-line no-console
      console.log('init keycloak failed', error)

      // The navigation is aborted below, which would leave a blank page - let App.vue show the
      // error screen instead.
      if (isBackendUnreachable(error)) useSettingsStore().backendUnreachable = true
    }

    const keycloakStore = useKeycloakStore()

    keycloakStore.setAuthenticated(keycloak.keycloak?.authenticated ?? false)

    if (keycloak.keycloak?.tokenParsed) {
      keycloakStore.setUsername(keycloak.keycloak.tokenParsed.preferred_username)
    }
  }

  if (!keycloak.keycloak?.authenticated) return false

  return await checkRoles(to)
}

export default router
