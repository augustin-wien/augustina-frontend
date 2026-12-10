// Simulates a privacy-hardened browser: an adblocker drops tracking and error-reporting
// requests, and Safari's "Block All Cookies" makes every Web Storage access throw.

const licenseId = 'fl-123'

const blockedRequests = [
  /matomo\.(js|php)/,
  /\/api\/\d+\/envelope\//,
  /\/api\/\d+\/store\//,
  /googletagmanager|google-analytics|doubleclick/
]

const blockTrackers = () => {
  blockedRequests.forEach((pattern) => {
    cy.intercept(pattern, { forceNetworkError: true })
  })
}

const blockStorage = (win: Cypress.AUTWindow) => {
  const securityError = () => {
    throw new win.DOMException('The operation is insecure.', 'SecurityError')
  }

  cy.stub(win.Storage.prototype, 'getItem').callsFake(securityError)
  cy.stub(win.Storage.prototype, 'setItem').callsFake(securityError)
  cy.stub(win.Storage.prototype, 'removeItem').callsFake(securityError)
}

const visitBlocked = (path: string) => {
  cy.visit(path, { onBeforeLoad: blockStorage })
}

describe('Shop with an adblocker and blocked storage', () => {
  beforeEach(blockTrackers)

  it('opens the vendor page and starts a purchase', () => {
    visitBlocked('/v/' + licenseId)
    cy.contains('div', 'Zeitung kaufen bei')
    cy.contains('button', 'Nein, danke').click()
    cy.get('button').contains('Weiter').click()
    cy.url().should('not.include', 'landing-page').and('not.include', '/error')
  })

  it('opens the feedback form on the error page', () => {
    cy.intercept('GET', '**/api/settings/', (req) => {
      req.continue((res) => {
        res.body.FeedbackEnabled = true
      })
    })

    visitBlocked('/error')
    cy.get('.feedback-open').click()
    cy.get('#feedback-email').should('be.visible').and('have.value', '')
  })

  it('shows the payment failure page', () => {
    cy.intercept('GET', '**/api/orders/verify/**', { statusCode: 404, body: {} })
    visitBlocked('/failure?orderCode=abc')
    cy.get('#retry-button').should('be.visible')
  })
})
