import { describe, expect, it } from 'vitest'
import SystemHealth from '@/components/settings/SystemHealth.vue'
import type { SystemHealth as SystemHealthReport } from '@/api/api'
import { fail, on, requested } from '@/__tests__/support/backend'
import { mountComponent, settle } from '@/__tests__/support/mount'

const healthPath = /api\/settings\/system\/health\/$/

const report: SystemHealthReport = {
  Status: 'error',
  Sections: [
    {
      ID: 'keycloak',
      Title: 'Keycloak',
      Summary: 'https://sso.example.com · Realm „augustin“',
      Status: 'warning',
      Checks: [
        {
          ID: 'connection',
          Title: 'Verbindung und Anmeldung',
          Status: 'ok',
          Message: 'Angemeldet',
          Details: null
        },
        {
          ID: 'service-account-roles',
          Title: 'Rechte des Service-Accounts',
          Status: 'warning',
          Message: 'Mehr Rechte als nötig:',
          Details: ['realm-admin', 'manage-realm']
        }
      ]
    },
    {
      ID: 'mail',
      Title: 'Mailserver',
      Summary: '',
      Status: 'error',
      Checks: [
        {
          ID: 'connection',
          Title: 'Verbindung',
          Status: 'error',
          Message: 'Nicht erreichbar',
          Details: []
        }
      ]
    }
  ]
}

describe('SystemHealth', () => {
  it('shows the sections and checks of the report', async () => {
    on('get', healthPath, report)
    const { wrapper } = await mountComponent(SystemHealth)

    expect(requested('get', healthPath)).toHaveLength(1)
    expect(wrapper.find('.health-overall-error').text()).toContain('There are errors')
    expect(wrapper.findAll('.health-section')).toHaveLength(2)
    expect(wrapper.text()).toContain('Realm „augustin“')

    const roles = wrapper.get('[data-test="check-keycloak-service-account-roles"]')
    expect(roles.find('.check-icon-warning').exists()).toBe(true)

    expect(roles.findAll('.check-details li').map((li) => li.text())).toEqual([
      'realm-admin',
      'manage-realm'
    ])

    expect(
      wrapper.get('[data-test="check-keycloak-connection"]').find('.check-details').exists()
    ).toBe(false)

    expect(wrapper.get('[data-test="check-mail-connection"]').text()).toContain('Nicht erreichbar')
    expect(wrapper.findAll('.aug-badge').map((b) => b.text())).toEqual(['Warning', 'Error'])
  })

  it('shows that everything is fine', async () => {
    on('get', healthPath, { Status: 'ok', Sections: [] })
    const { wrapper } = await mountComponent(SystemHealth)
    expect(wrapper.find('.health-overall-ok').text()).toContain('Everything is fine')
  })

  it('shows warnings', async () => {
    on('get', healthPath, { Status: 'warning', Sections: [] })
    const { wrapper } = await mountComponent(SystemHealth)
    expect(wrapper.find('.health-overall-warning').text()).toContain('There are warnings')
  })

  it('runs the checks again', async () => {
    on('get', healthPath, report)
    const { wrapper } = await mountComponent(SystemHealth)

    on('get', healthPath, { Status: 'ok', Sections: [] })
    await wrapper.get('[data-test="rerun"]').trigger('click')
    await settle()

    expect(requested('get', healthPath)).toHaveLength(2)
    expect(wrapper.find('.health-overall-ok').exists()).toBe(true)
    expect(wrapper.findAll('.health-section')).toHaveLength(0)
  })

  it('reports a failed request and keeps the last result', async () => {
    fail('get', healthPath)
    const { wrapper } = await mountComponent(SystemHealth)

    expect(wrapper.find('[role="alert"]').text()).toContain('could not be run')
    expect(wrapper.find('.health-overall').exists()).toBe(false)

    on('get', healthPath, report)
    await wrapper.get('[data-test="rerun"]').trigger('click')
    await settle()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)

    fail('get', healthPath)
    await wrapper.get('[data-test="rerun"]').trigger('click')
    await settle()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.findAll('.health-section')).toHaveLength(2)
  })
})
