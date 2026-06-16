import { setTelemetryRegistry } from './index'
import { TelemetryRegistry } from './TelemetryRegistry'
import { DesktopTelemetryProvider } from './providers/desktop/DesktopTelemetryProvider'

export function initDesktopTelemetry(): void {
  if (!window.__comfyDesktop2?.Telemetry) return

  const registry = new TelemetryRegistry()
  registry.registerProvider(new DesktopTelemetryProvider())
  setTelemetryRegistry(registry)
}
