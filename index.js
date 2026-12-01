import Schema from '@deepseek-ai/schemastery'
import { createSettings } from './shared/settings.js'

const { defaults, presets } = createSettings()

export const name = 'dsh-reply-chime'
export const Config = Schema.object({
  enabled: Schema.boolean().default(defaults.enabled).volatile(),
  volume: Schema.number().min(0).max(100).default(defaults.volume).volatile(),
  preset: Schema.union([...presets, 'default', 'original', 'mellow', 'bright', 'deep']).default(defaults.preset).volatile(),
  completionSound: Schema.boolean().default(defaults.completionSound).volatile(),
  attentionSound: Schema.boolean().default(defaults.attentionSound).volatile(),
  notifyCompletion: Schema.boolean().default(defaults.notifyCompletion).volatile(),
  notifyApproval: Schema.boolean().default(defaults.notifyApproval).volatile(),
  desktopNotifications: Schema.boolean().default(defaults.desktopNotifications).volatile(),
  notifyOnlyWhenUnfocused: Schema.boolean().default(defaults.notifyOnlyWhenUnfocused).volatile(),
  schemaVersion: Schema.union([0, defaults.schemaVersion]).default(defaults.schemaVersion).volatile(),
  gain: Schema.number().volatile(),
  tone: Schema.string().volatile(),
  active: Schema.boolean().volatile(),
})

export function apply(ctx) {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
