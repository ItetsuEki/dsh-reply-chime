export function createNotifier(environment, { translate, navigate, icon }) {
  const displayed = new Set()
  let disposed = false
  let request

  function permission() {
    const Native = environment.Notification
    return typeof Native === 'function' ? Native.permission : 'unsupported'
  }

  async function enable() {
    if (permission() !== 'default') return permission()
    if (!request) {
      try {
        request = Promise.resolve(environment.Notification.requestPermission())
          .catch(() => 'notificationFailed').finally(() => { request = undefined })
      } catch {
        return 'notificationFailed'
      }
    }
    return request
  }

  function foreground() {
    const { document } = environment
    return document?.visibilityState === 'visible' && document.hasFocus()
  }

  function closeAll() {
    for (const toast of displayed) {
      toast.onclose = null
      toast.onclick = null
      toast.close()
    }
    displayed.clear()
  }

  function notificationTag(cue) {
    if (!cue) return 'rc-test'
    // Older Electron versions include the origin and this tag in the 64-character Windows toast tag.
    const key = JSON.stringify([cue.id, cue.kind, cue.key])
    let hash = 0xcbf29ce484222325n
    for (let i = 0; i < key.length; i++) {
      hash = BigInt.asUintN(64, (hash ^ BigInt(key.charCodeAt(i))) * 0x100000001b3n)
    }
    return 'rc-' + hash.toString(36)
  }

  function show(cue, onlyWhenUnfocused, onError) {
    if (disposed) return 'unsupported'
    const status = permission()
    if (status !== 'granted') return status
    if (onlyWhenUnfocused && foreground()) return 'foreground'
    const title = typeof cue?.title === 'string' ? cue.title.trim() : ''
    const unsafeTitle = /[\u0000-\u001f\u007f\\/`<>=]|\.[a-z0-9]{1,8}\b|\b(?:sk|ghp|github_pat|xox[baprs])[-_]|\b(?:powershell|cmd|curl|wget|rm|sudo)\s/i
    const headline = title && !unsafeTitle.test(title) ? title.slice(0, 100) : translate('conversation')
    const message = cue?.kind === 'attention' ? cue.interaction : 'finished'

    try {
      const toast = new environment.Notification(translate('brand'), {
        body: cue ? headline + ' · ' + translate(message) : translate('testBody'),
        tag: notificationTag(cue),
        silent: true,
        icon,
      })
      displayed.add(toast)
      toast.onclose = () => { displayed.delete(toast) }
      toast.onerror = () => {
        displayed.delete(toast)
        onError?.('notificationFailed')
      }
      toast.onclick = () => {
        try {
          try {
            environment.focus()
          } finally {
            if (cue) navigate(cue)
          }
        } finally {
          toast.close()
          displayed.delete(toast)
        }
      }
      return 'notificationSent'
    } catch {
      return 'notificationFailed'
    }
  }

  function dispose() {
    disposed = true
    closeAll()
  }

  return { enable, permission, show, closeAll, dispose }
}
