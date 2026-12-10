import en from './src/platform/i18n/locales/en'
import id from './src/platform/i18n/locales/id'
import ar from './src/platform/i18n/locales/ar'
import { writeFileSync } from 'node:fs'
const S = '/private/tmp/claude-501/-Users-dfdenni-Repositories-TelemetryFlow-telemetryflow-platform-monolith/b7838cbf-e4de-490e-a66f-2527a8e63fd9/scratchpad'
for (const [name, o] of [['en',en],['id',id],['ar',ar]] as const) {
  const keys = Object.keys(o as any).sort()
  writeFileSync(`${S}/${name}.json`, JSON.stringify(keys))
  console.log(name, 'keys=', keys.length)
}
