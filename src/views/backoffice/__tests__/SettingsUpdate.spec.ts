import { describe, expect, it } from 'vitest'
import { on, requested } from '@/__tests__/support/backend'
import { mountRoute, settle } from '@/__tests__/support/mount'

const healthPath = /api\/settings\/system\/health\/$/

describe('SettingsUpdate', () => {
  it('runs the system checks only on the system tab', async () => {
    on('get', healthPath, { Status: 'ok', Sections: [] })
    const { wrapper } = await mountRoute('/backoffice/settings/update')

    expect(requested('get', healthPath)).toHaveLength(0)
    expect(wrapper.find('.save-footer').exists()).toBe(true)

    const tab = wrapper.findAll('.tab-btn').find((b) => b.text() === 'System')
    expect(tab).toBeDefined()
    await tab!.trigger('click')
    await settle()

    expect(requested('get', healthPath)).toHaveLength(1)
    expect(wrapper.find('.system-health').exists()).toBe(true)
    expect(wrapper.find('.save-footer').exists()).toBe(false)
  })
})
