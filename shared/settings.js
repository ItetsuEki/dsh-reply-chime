export function createSettings() {
  const presets = ['classic', 'soft', 'crisp', 'wood', 'low']
  const defaults = Object.freeze({
    enabled: true,
    volume: 60,
    preset: 'classic',
    completionSound: true,
    attentionSound: true,
    notifyCompletion: true,
    notifyApproval: true,
    desktopNotifications: true,
    notifyOnlyWhenUnfocused: true,
    schemaVersion: 1,
  })

  function migrate(raw, accepted = defaults) {
    if (!raw || typeof raw !== 'object' ||
        (raw.schemaVersion !== undefined && ![0, 1].includes(raw.schemaVersion))) {
      return { value: { ...accepted }, invalid: raw !== undefined }
    }
    const value = { ...accepted, schemaVersion: 1 }
    const old = raw.schemaVersion !== 1
    const volume = raw.volume ?? raw.gain
    const preset = raw.preset ?? raw.tone
    const aliases = { default: 'classic', original: 'classic', mellow: 'soft', bright: 'crisp', deep: 'low' }
    const migratedPreset = old && Object.hasOwn(aliases, preset) ? aliases[preset] : preset
    let invalid = false

    if (volume !== undefined) {
      if (typeof volume === 'number' && Number.isFinite(volume)) {
        const scaled = old && volume >= 0 && volume <= 1 ? volume * 100 : volume
        value.volume = Math.round(Math.min(100, Math.max(0, scaled)))
      } else invalid = true
    }
    if (preset !== undefined) {
      if (presets.includes(migratedPreset)) value.preset = migratedPreset
      else invalid = true
    }
    for (const [key, defaultValue] of Object.entries(defaults)) {
      if (typeof defaultValue !== 'boolean') continue
      const setting = raw[key] ?? (key === 'enabled' ? raw.active : undefined)
      if (typeof setting === 'boolean') value[key] = setting
      else if (setting !== undefined) invalid = true
    }
    return { value, invalid }
  }

  function setFields(value) {
    return Object.entries(value).map(([key, field]) => ({ op: 'set', path: [key], value: field }))
  }

  function acceptedSettings(snapshot) {
    const resolved = migrate(snapshot?.value)
    const raw = snapshot?.user
    if (!raw || raw.schemaVersion === 1) return resolved
    const legacy = { ...raw }
    // A pre-versioned percentage may already use whole units. Scale only an explicit legacy gain.
    if (Object.hasOwn(legacy, 'volume') && !Object.hasOwn(legacy, 'gain') && legacy.schemaVersion === undefined) {
      legacy.schemaVersion = 1
    }
    const migrated = migrate(legacy, resolved.value)
    const legacyFields = ['gain', 'tone', 'active'].filter(key => Object.hasOwn(raw, key))
    return {
      value: migrated.value,
      invalid: migrated.invalid || resolved.invalid,
      legacyFields,
      needsMigration: raw.schemaVersion === 0 || legacyFields.length > 0,
    }
  }

  return { presets, defaults, migrate, acceptedSettings, setFields }
}
