export function createSettingsPage(React, settings) {
  const { createElement: h, useId, useRef, useState, useSyncExternalStore } = React
  const unavailable = { status: 'unavailable', writable: false }
  const emptyForm = { getSnapshot: () => unavailable, subscribe: () => () => {} }

  return function SettingsPage({ t, form = emptyForm, audio, notifier, version, cancelAutomatic }) {
    const host = useSyncExternalStore(
      listener => form.subscribe(listener),
      () => form.getSnapshot(),
    )
    const { value: accepted, invalid, legacyFields, needsMigration } = settings.acceptedSettings(host)
    const [draft, setDraft] = useState({})
    const [notice, setNotice] = useState('')
    const [audioNotice, setAudioNotice] = useState('')
    const [notificationNotice, setNotificationNotice] = useState('')
    const [permission, setPermission] = useState(notifier.permission)
    const [saving, setSaving] = useState(false)
    const writing = useRef(false)
    const editRevision = useRef(undefined)
    const volumeGesture = useRef(false)
    const currentVolume = useRef(undefined)
    const lastVolumePreview = useRef(-Infinity)
    const volumeId = useId()
    const radioName = useId()
    const value = { ...accepted, ...draft }
    const canSave = host.status === 'ready' && host.writable
    const changes = Object.fromEntries(Object.entries(draft).filter(([key, next]) => next !== accepted[key]))
    const dirty = Object.keys(changes).length > 0

    function edit(next) {
      if (Object.keys(draft).length === 0) editRevision.current = host.revision
      setDraft(previous => ({ ...previous, ...next }))
      setNotice('')
    }

    async function readPermission() {
      const next = await notifier.enable()
      setPermission(notifier.permission())
      return next
    }

    async function save(fields, revision = editRevision.current ?? host.revision) {
      if (!canSave || writing.current) return
      writing.current = true
      setSaving(true)
      setNotice('saving')
      try {
        const operations = settings.setFields({
          ...(needsMigration ? accepted : {}),
          ...fields,
          schemaVersion: settings.defaults.schemaVersion,
        })
        for (const key of legacyFields ?? []) operations.push({ op: 'unset', path: [key] })
        const saved = await form.mutate(operations, revision)
        editRevision.current = form.getSnapshot().revision
        if (saved) {
          setDraft(previous => Object.fromEntries(Object.entries(previous)
            .filter(([key]) => !Object.hasOwn(fields, key))))
          setNotice('saved')
        } else setNotice('saveRefused')
      } catch {
        editRevision.current = form.getSnapshot().revision
        setNotice('saveFailed')
      } finally {
        setSaving(false)
        writing.current = false
      }
    }

    async function preview(kind, preset = value.preset, volume = value.volume) {
      const result = await audio.playback(kind, preset, volume)
      setAudioNotice(result === 'playing' || result === 'superseded' ? '' : result)
    }

    function finishVolume() {
      volumeGesture.current = false
      const next = currentVolume.current
      currentVolume.current = undefined
      if (next !== undefined && next !== accepted.volume) {
        void save({ volume: next })
      }
    }

    async function testNotification() {
      if (!value.enabled || !value.desktopNotifications) {
        setNotificationNotice('testDisabled')
        return
      }
      setNotificationNotice('testing')
      const next = await readPermission()
      if (next === 'granted') {
        setNotificationNotice(notifier.show(undefined, false, setNotificationNotice))
      } else {
        setNotificationNotice(next === 'notificationFailed' ? next : '')
      }
    }

    function button(label, onClick, props = {}) {
      return h('button', { type: 'button', onClick, ...props }, label)
    }

    function hint(key, props = {}) {
      return h('p', { className: 'rc-hint', ...props }, key ? t(key) : '')
    }

    function toggle(key) {
      return h('label', { className: 'rc-switch' },
        h('input', {
          type: 'checkbox', role: 'switch', checked: value[key], 'aria-checked': value[key],
          disabled: !canSave || saving,
          onChange: event => {
            const checked = event.target.checked
            edit({ [key]: checked })
            if ((!checked && key === 'enabled') || (!checked && key === 'desktopNotifications')) {
              cancelAutomatic(key)
            }
            if (checked && key === 'desktopNotifications') void readPermission()
          },
        }),
        h('span', null, t(key)))
    }

    const permissionLabels = {
      granted: 'permissionGranted', default: 'permissionDefault',
      denied: 'permissionDenied', unsupported: 'permissionUnsupported',
    }

    return h('article', { className: 'dsh-reply-chime' },
      h('header', null,
        h('div', { className: 'rc-line' }, h('h2', null, t('title')), h('small', null, version)),
        hint('description')),
      h('section', null,
        h('h3', null, t('general')),
        toggle('enabled'),
        h('div', { className: 'rc-line' },
          h('label', { htmlFor: volumeId }, t('volume')),
          h('output', { htmlFor: volumeId }, value.volume + '%')),
        h('input', {
          type: 'range', id: volumeId, min: 0, max: 100, value: value.volume,
          'aria-describedby': volumeId + '-hint', disabled: saving,
          onPointerDown: () => { volumeGesture.current = true },
          onPointerUp: finishVolume,
          onPointerCancel: finishVolume,
          onKeyUp: event => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) finishVolume()
          },
          onBlur: finishVolume,
          onChange: event => {
            const next = Number(event.target.value)
            currentVolume.current = next
            edit({ volume: next })
            const now = performance.now()
            if (!volumeGesture.current || now - lastVolumePreview.current >= 250) {
              lastVolumePreview.current = now
              void preview('complete', value.preset, next)
            }
          },
        }),
        hint('volumeHint', { id: volumeId + '-hint' }),
        h('fieldset', null, h('legend', null, t('preset')),
          h('div', { className: 'rc-tones' }, settings.presets.map(preset =>
            h('div', { key: preset, className: 'rc-tone', 'data-selected': value.preset === preset },
              h('label', null, h('input', {
                type: 'radio', name: radioName, value: preset, checked: value.preset === preset,
                disabled: saving, onChange: () => edit({ preset }),
              }), t(preset)),
              button(h('span', { 'aria-hidden': true }, '▶'), () => preview('complete', preset),
                { className: 'rc-play', 'aria-label': t('previewTone', { tone: t(preset) }) })))),
        ),
        h('div', { className: 'rc-actions' },
          button(t('previewComplete'), () => preview('complete')),
          button(t('previewAttention'), () => preview('attention'))),
        hint(audioNotice, { 'aria-live': 'polite' }),
        toggle('completionSound'), toggle('attentionSound')),
      h('section', null,
        h('h3', null, t('notifications')),
        toggle('desktopNotifications'), toggle('notifyCompletion'), toggle('notifyApproval'),
        toggle('notifyOnlyWhenUnfocused'),
        h('div', { className: 'rc-actions' }, button(t('test'), testNotification, {
          disabled: ['denied', 'unsupported'].includes(permission) || notificationNotice === 'testing',
        })),
        hint(permissionLabels[permission], { role: 'status' }),
        hint(notificationNotice, { 'aria-live': 'polite' })),
      h('div', { className: 'rc-actions' },
        button(t('save'), () => save(changes), { className: 'rc-primary', disabled: !canSave || (!dirty && !needsMigration) || saving }),
        button(t('discard'), () => { setDraft({}); setNotice(''); editRevision.current = undefined }, { disabled: !dirty || saving }),
        button(t('restore'), () => { edit(settings.defaults); setNotice('restoreHint') }, { disabled: !canSave || saving })),
      hint(notice || (host.status === 'loading' ? 'loading' : (!canSave ? 'unwritable' : (invalid ? 'migration' : ''))),
        { 'aria-live': 'polite' }),
      h('section', null,
        h('h3', null, t('about')),
        hint('compatibility'),
        h('details', null, h('summary', null, t('guide')), hint('guideBody'), hint('license'))))
  }
}
