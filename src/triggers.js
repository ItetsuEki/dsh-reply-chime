export function installTriggers({ sessions, current, sessionStatus }, emit) {
  const lastTurn = new Map()
  const lastAttention = new Map()
  const interactionKinds = new Set(['approval', 'question', 'plan-review'])
  let attached

  function row(id) {
    return sessions.list.getSnapshot().byId[id]
  }

  function child(id) {
    return row(id)?.origin === 'subagent'
  }

  function onEvents(source, id) {
    const delta = source.getSnapshot()?.change
    if (delta?.kind !== 'append') return
    for (const entry of delta.entries) {
      if (entry.type !== 'event' || entry.event.type !== 'turn/end') continue
      const { seq, data } = entry.event
      if (!Number.isSafeInteger(seq) || seq <= (lastTurn.get(id) ?? -1)) continue
      lastTurn.set(id, seq)
      if (['completed', 'max-tokens'].includes(data?.reason?.kind)) {
        emit({ kind: 'complete', id, key: seq, title: row(id)?.title })
      }
    }
  }

  function attach() {
    const id = current.getSnapshot()?.key
    const source = id && !child(id) ? sessions.binding(id)?.eventSource : undefined
    if (source && source === attached?.source && id === attached.id) return
    attached?.stop()
    attached = source ? { id, source, stop: source.subscribe(() => onEvents(source, id)) } : undefined
  }

  function attention() {
    for (const [id, status] of sessionStatus.getSnapshot()) {
      const pending = status?.pendingInteraction
      if (!pending || child(id) || !interactionKinds.has(pending.kind) || typeof pending.key !== 'string') continue
      let seen = lastAttention.get(id)
      if (!seen) lastAttention.set(id, seen = new Set())
      if (seen.has(pending.key)) continue
      seen.add(pending.key)
      emit({ kind: 'attention', id, key: pending.key, interaction: pending.kind, title: row(id)?.title })
    }
  }

  const disposers = [current.subscribe(attach), sessions.list.subscribe(attach), sessionStatus.subscribe(attention)]
  attach()
  attention()
  return () => {
    for (const dispose of disposers) dispose()
    attached?.stop()
  }
}
