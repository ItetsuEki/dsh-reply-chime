export function createClient(require, version, modules) {
  const { createSettings, createAudio, createNotifier, installTriggers, createSettingsPage, locales, styles, icon } = modules
  const { createElement } = require('react')
  const settings = createSettings()
  const Page = createSettingsPage(require('react'), settings)
  const id = 'dsh-reply-chime'
  const locale = 'replyChime'
  const slot = 'plugins.row.config'

  function apply(ctx) {
    ctx.effect(() => ctx.locale.register(locale, locales))
    const translate = ctx.locale.bind(locale)
    const audio = createAudio(window)
    const notifier = createNotifier(window, {
      translate,
      icon,
      navigate(cue) { ctx.get('uiWorkspace')?.openSession(cue.id) },
    })

    ctx.effect(() => {
      const style = document.createElement('style')
      style.textContent = styles
      document.head.append(style)
      const unlock = () => audio.unlock()
      document.addEventListener('pointerdown', unlock, true)
      document.addEventListener('keydown', unlock, true)
      return () => {
        document.removeEventListener('pointerdown', unlock, true)
        document.removeEventListener('keydown', unlock, true)
        style.remove()
        audio.dispose()
        notifier.dispose()
      }
    })

    const form = () => ctx.get('configForms')?.get(id)
    const current = ctx.uiSession.adapter.current
    const sessionStatus = ctx.uiSession.sessionStatus
    ctx.effect(() => installTriggers({ sessions: ctx.sessions, current, sessionStatus }, cue => {
      const snapshot = form()?.getSnapshot()
      if (snapshot?.status === 'loading') return
      const { value } = settings.acceptedSettings(snapshot)
      if (!value.enabled) return
      const isCompletion = cue.kind === 'complete'
      if (isCompletion ? value.completionSound : value.attentionSound) {
        audio.play(cue.kind, value.preset, value.volume)
      }
      if (value.desktopNotifications && (isCompletion ? value.notifyCompletion : value.notifyApproval)) {
        notifier.show(cue, value.notifyOnlyWhenUnfocused)
      }
    }))

    ctx.inject(['configForms'], child => {
      const form = child.configForms.get(id)
      child.effect(() => form.subscribe(() => {
        const { value } = settings.acceptedSettings(form.getSnapshot())
        if (!value.enabled || value.volume === 0) audio.cancel()
        if (!value.enabled || !value.desktopNotifications) notifier.closeAll()
      }))
    })

    ctx.slots.inject(slot, () => ctx.slots.register({
      name: slot,
      key: id + '#' + id,
      locale,
    }, ({ t, view }) => view === 'summary' ? t('description') : createElement(Page, {
      t, form: form(), audio, notifier, version,
      cancelAutomatic(key) {
        if (key === 'enabled') audio.cancel()
        notifier.closeAll()
      },
    })))
  }

  return { inject: ['sessions', 'uiSession', 'locale', 'slots'], apply }
}
