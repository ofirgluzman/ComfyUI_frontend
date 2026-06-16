import { afterEach, describe, expect, it, vi } from 'vitest'

import { setTelemetryRegistry, useTelemetry } from '@/platform/telemetry'
import { initDesktopTelemetry } from '@/platform/telemetry/initDesktopTelemetry'
import { TelemetryEvents } from '@/platform/telemetry/types'

describe('initDesktopTelemetry', () => {
  afterEach(() => {
    setTelemetryRegistry(null)
    delete window.__comfyDesktop2
  })

  it('leaves the registry untouched when the Desktop bridge is absent', () => {
    initDesktopTelemetry()

    expect(useTelemetry()).toBeNull()
  })

  it('registers the Desktop sink when the bridge advertises Telemetry', () => {
    const capture = vi.fn()
    window.__comfyDesktop2 = { isRemote: () => false, Telemetry: { capture } }

    initDesktopTelemetry()
    useTelemetry()?.trackSignupOpened()

    expect(capture).toHaveBeenCalledWith(
      TelemetryEvents.USER_SIGN_UP_OPENED,
      undefined
    )
  })
})
