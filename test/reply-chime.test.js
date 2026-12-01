import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import { installTriggers } from '../src/triggers.js'
import { createAudio } from '../src/audio.js'
import { createNotifier } from '../src/notifications.js'
import { createSettings } from '../shared/settings.js'
import { createClient } from '../src/client.js'

function source(snapshot) {
  const listeners = new Set()
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      snapshot = next
      for (const listener of listeners) listener()
    },
    size: () => listeners.size,
  }
}

const turn = (seq, kind) => ({ type: 'event', event: { type: 'turn/end', seq, data: { reason: { kind } } } })
const append = (...entries) => ({ change: { kind: 'append', entries } })
const pending = (key, kind = 'approval') => ({ pendingInteraction: { key, kind } })
const eventHarness = () => {
  const events = { a: source(append(turn(0, 'completed'))), b: source(append()), child: source(append()) }
  const list = source({ byId: { a: { title: 'Alpha' }, b: {}, child: { origin: 'subagent' } } })
  const sessions = { list, binding: id => ({ eventSource: events[id] }) }
  const current = source({ key: 'a' })
  const sessionStatus = source(new Map())
  const emitted = []
  const dispose = installTriggers({ sessions, current, sessionStatus }, cue => emitted.push(cue))
  return { events, list, current, sessionStatus, emitted, dispose }
}

test('accepts completed and max-tokens append entries once, across replay and main-session switches', () => {
  const { events, current, emitted, dispose } = eventHarness()
  assert.equal(emitted.length, 0)
  events.a.set({ change: { kind: 'replace', entries: [turn(1, 'completed')] } })
  events.a.set(append({ type: 'transient', event: { type: 'assistant/live-chunk' } }))
  events.b.set(append(turn(1, 'completed')))
  assert.equal(emitted.length, 0)
  events.a.set(append(turn(1, 'completed'), turn(2, 'max-tokens')))
  events.a.set(append(turn(1, 'completed'), turn(2, 'max-tokens')))
  current.set({ key: 'b' })
  events.a.set(append(turn(3, 'completed')))
  events.b.set(append(turn(2, 'completed')))
  current.set({ key: 'child' })
  events.child.set(append(turn(1, 'completed')))
  assert.deepEqual(emitted.map(cue => [cue.id, cue.key]), [['a', 1], ['a', 2], ['b', 2]])
  dispose()
})

test('ignores stopped, failed, interrupted, forked, blocked, unknown and invalid events', () => {
  const { events, emitted, dispose } = eventHarness()
  for (const [seq, reason] of ['aborted', 'error', 'interrupted', 'forked', 'blocked', 'unknown'].entries()) {
    events.a.set(append(turn(seq, reason), turn(undefined, 'completed')))
  }
  assert.deepEqual(emitted, [])
  dispose()
})

test('attention accepts only the supported kinds, including a background conversation, and remembers old keys', () => {
  const { events, current, list, sessionStatus, emitted, dispose } = eventHarness()
  sessionStatus.set(new Map([['b', pending('1')], ['child', pending('child')]]))
  sessionStatus.set(new Map([['b', pending('2', 'question')]]))
  sessionStatus.set(new Map([['b', pending('1')], ['a', pending('1', 'plan-review')]]))
  sessionStatus.set(new Map([['a', pending('other', 'unsupported')]]))
  assert.deepEqual(emitted.map(cue => [cue.id, cue.interaction]), [
    ['b', 'approval'], ['b', 'question'], ['a', 'plan-review'],
  ])
  dispose()
  assert.equal(current.size() + list.size() + sessionStatus.size() + events.a.size(), 0)
})

function fakeAudio() {
  const frequencies = []
  const oscillators = []
  const gains = []
  const context = {
    destination: {},
    state: 'running',
    currentTime: 1,
    createGain() {
      const node = { connect() {}, disconnect() {}, gain: {
        setValueAtTime(value) { gains.push(value) },
        exponentialRampToValueAtTime() {},
      } }
      return node
    },
    createOscillator() {
      const node = { connect() {}, disconnect() {}, frequency: {
        setValueAtTime(frequency) { frequencies.push(frequency) },
      }, start() {}, stop() { node.stops++ }, stops: 0 }
      oscillators.push(node)
      return node
    },
    resume() { context.state = 'running'; return Promise.resolve() },
    close() { context.state = 'closed'; return Promise.resolve() },
  }
  return { context, oscillators, frequencies, gains, player: createAudio({ AudioContext: function () { return context } }) }
}

test('audio uses quadratic volume, silence at zero and one active cue', () => {
  const { player, oscillators, frequencies, gains, context } = fakeAudio()
  assert.equal(player.play('complete', 'classic', 0), 'silent')
  assert.equal(oscillators.length, 0)
  assert.equal(player.play('complete', 'classic', 50), 'playing')
  assert.deepEqual(frequencies, [880, 1318.51])
  assert.equal(gains[0], .25)
  player.play('attention', 'classic', 100)
  assert.equal(gains[3], 1)
  assert.equal(oscillators[0].stops, 2)
  player.dispose()
  assert.equal(context.state, 'closed')
})

test('every preset has distinct cue variants and unavailable/locked audio degrades cleanly', async () => {
  const { presets } = createSettings()
  const signatures = new Set()
  for (const preset of presets) {
    for (const kind of ['complete', 'attention']) {
      const { player, frequencies } = fakeAudio()
      player.play(kind, preset, 60)
      signatures.add(frequencies.join('|'))
      player.dispose()
    }
  }
  assert.equal(signatures.size, 10)
  assert.equal(createAudio({}).play('complete', 'classic', 50), 'audioUnavailable')
  const { player, context } = fakeAudio()
  context.state = 'suspended'
  assert.equal(await player.playback('complete', 'classic', 60), 'playing')
  context.state = 'suspended'
  const preview = player.playback('complete', 'classic', 60)
  player.cancel()
  assert.equal(await preview, 'superseded')
  player.dispose()
})

test('versioned settings preserve new low volume percentages and migrate legacy fields', () => {
  const { defaults, acceptedSettings, migrate, setFields } = createSettings()
  assert.deepEqual(acceptedSettings({ status: 'unavailable' }).value, defaults)
  assert.equal(migrate({ schemaVersion: 1, volume: 1 }).value.volume, 1)
  const migrated = acceptedSettings({ value: defaults, user: { schemaVersion: 0, gain: .32, tone: 'mellow', active: false } })
  assert.deepEqual(migrated.value, { ...defaults, volume: 32, preset: 'soft', enabled: false })
  assert.deepEqual(migrated.legacyFields, ['gain', 'tone', 'active'])
  assert.equal(migrated.needsMigration, true)
  assert.equal(acceptedSettings({ value: defaults, user: { volume: 1 } }).value.volume, 1)
  assert.equal(migrate({ schemaVersion: 2 }).invalid, true)
  assert.equal(migrate({ schemaVersion: 0, preset: 'wrong' }).value.preset, 'classic')
  assert.deepEqual(setFields({ volume: 42 }), [{ op: 'set', path: ['volume'], value: 42 }])
})

test('notification permission, foreground gate, private fallback title, click and cleanup', async () => {
  const shown = []
  const actions = []
  let focused = true
  let requests = 0
  class Native {
    static permission = 'default'
    static async requestPermission() {
      requests++
      return this.permission = 'granted'
    }
    constructor(title, options) { shown.push(this); Object.assign(this, { title, options }) }
    close() { this.closed = true }
  }
  const notifier = createNotifier({
    Notification: Native,
    document: { visibilityState: 'visible', hasFocus: () => focused },
    focus: () => actions.push('focus'),
  }, { translate: key => key, navigate: cue => actions.push(cue.id), icon: 'icon-data' })
  const cue = { kind: 'complete', id: 'a', key: 7, title: 'Alpha' }
  assert.equal(notifier.show(cue, false), 'default')
  assert.deepEqual(await Promise.all([notifier.enable(), notifier.enable()]), ['granted', 'granted'])
  assert.equal(requests, 1)
  assert.equal(notifier.show(cue, true), 'foreground')
  focused = false
  assert.equal(notifier.show(cue, true), 'notificationSent')
  assert.equal(shown[0].options.body, 'Alpha · finished')
  assert.equal(shown[0].options.silent, true)
  assert.equal(shown[0].options.icon, 'icon-data')
  shown[0].onclick()
  assert.deepEqual(actions, ['focus', 'a'])
  assert.equal(shown[0].closed, true)
  notifier.show({ ...cue, title: 'cat secret.txt' }, false)
  assert.equal(shown[1].options.body, 'conversation · finished')
  notifier.dispose()
  assert.equal(shown[1].onclick, null)
  assert.equal(shown[1].closed, true)
  assert.equal(notifier.show(cue, false), 'unsupported')
})

test('denied and unsupported notifications silently skip requests and display', async () => {
  class Denied { static permission = 'denied' }
  const options = { translate: key => key }
  for (const [environment, status] of [[{ Notification: Denied }, 'denied'], [{}, 'unsupported']]) {
    const notifier = createNotifier(environment, options)
    assert.equal(await notifier.enable(), status)
    assert.equal(notifier.show(undefined, false), status)
    notifier.dispose()
  }
})

test('long session IDs and interaction keys stay within the Electron Windows toast tag limit', () => {
  const tags = []
  class Native {
    static permission = 'granted'
    constructor(_title, { tag }) {
      assert.ok(('n#dsh-app://app#' + tag).length <= 64)
      tags.push(tag)
    }
    close() {}
  }
  const notifier = createNotifier({ Notification: Native }, { translate: key => key })
  const cue = { kind: 'complete', id: 'a'.repeat(100), key: 100 }
  assert.equal(notifier.show(cue, false), 'notificationSent')
  assert.equal(notifier.show(cue, false), 'notificationSent')
  assert.equal(notifier.show({ ...cue, key: 101 }, false), 'notificationSent')
  assert.equal(notifier.show({ ...cue, id: 'b'.repeat(100) }, false), 'notificationSent')
  assert.equal(notifier.show({ ...cue, kind: 'attention', interaction: 'approval', key: '审批'.repeat(100) }, false), 'notificationSent')
  assert.equal(notifier.show(undefined, false), 'notificationSent')
  assert.equal(tags[0], tags[1])
  assert.equal(new Set(tags).size, 5)
  assert.ok(tags.every(tag => tag.length <= 16 && /^rc-[a-z0-9]+$/.test(tag)))
  notifier.dispose()
})

test('generated client uses the manifest module ID and only the shared React runtime', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
  const bundle = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  let registered
  vm.runInNewContext(bundle, { window: { __ModuleLoader__: { load(value) { registered = value } } } })
  assert.equal(registered.id, manifest.name)
  const client = registered.factory(id => { assert.equal(id, 'react'); return {} })
  assert.equal(typeof client.apply, 'function')
  assert.deepEqual(Array.from(client.inject), ['sessions', 'uiSession', 'locale', 'slots'])
})

test('client honors committed settings and tears down cues, audio and window listeners', () => {
  const { defaults } = createSettings()
  const form = source({ status: 'loading' })
  const event = source(append())
  const current = source({ key: 'a' })
  const sessionStatus = source(new Map())
  const list = source({ byId: { a: {} } })
  const effects = []
  const actions = []
  const formService = { get: () => form }
  const doc = {
    head: { append() {} },
    createElement: () => ({ remove: () => actions.push('style removed') }),
    addEventListener() {},
    removeEventListener: type => actions.push(type + ' removed'),
  }
  const ctx = {
    get: key => key === 'configForms' ? formService : undefined,
    inject: (_, receive) => receive({ configForms: formService, effect: start => effects.push(start()) }),
    locale: { register: () => () => {}, bind: () => key => key },
    effect: start => effects.push(start()),
    uiSession: { adapter: { current }, sessionStatus },
    sessions: { list, binding: () => ({ eventSource: event }) },
    slots: { inject: (_, register) => register(), register: () => {} },
  }
  const client = createClient(() => ({}), '0.1.0', {
    createAudio: () => ({
      play: () => actions.push('sound'), cancel: () => actions.push('cancel'), dispose: () => actions.push('audio disposed'),
    }),
    createNotifier: () => ({
      show: () => actions.push('notification'), closeAll: () => actions.push('close notifications'),
      dispose: () => actions.push('notifications disposed'),
    }),
    createSettings, installTriggers, createSettingsPage: () => {}, locales: {}, styles: '',
  })
  try {
    globalThis.window = {}
    globalThis.document = doc
    client.apply(ctx)
    event.set(append(turn(1, 'completed')))
    assert.deepEqual(actions, [])
    form.set({ status: 'ready', value: { ...defaults, completionSound: false } })
    event.set(append(turn(2, 'completed')))
    assert.deepEqual(actions, ['notification'])
    form.set({ status: 'ready', value: { ...defaults, enabled: false } })
    event.set(append(turn(3, 'completed')))
    assert.deepEqual(actions, ['notification', 'cancel', 'close notifications'])
    form.set({ status: 'ready', value: { ...defaults, desktopNotifications: false } })
    event.set(append(turn(4, 'completed')))
    assert.deepEqual(actions.slice(-2), ['close notifications', 'sound'])
    effects.reverse().forEach(dispose => dispose())
    assert.equal(form.size() + current.size() + event.size() + sessionStatus.size() + list.size(), 0)
    assert.deepEqual(actions.slice(-5), ['pointerdown removed', 'keydown removed', 'style removed',
      'audio disposed', 'notifications disposed'])
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})
