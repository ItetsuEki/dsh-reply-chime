export function createAudio(environment) {
  const classic = {
    complete: [[0, .18, 880, .24, 'sine'], [.1, .32, 1318.51, .20, 'sine']],
    attention: [[0, .1, 932.33, .28, 'triangle'], [.14, .1, 1244.51, .28, 'triangle'], [.28, .2, 932.33, .28, 'triangle']],
  }
  const tones = {
    classic,
    soft: {
      complete: [[0, .28, 523.25, .24, 'sine'], [.15, .41, 698.46, .22, 'sine']],
      attention: [[0, .32, 587.33, .23, 'sine'], [.20, .38, 493.88, .23, 'sine']],
    },
    crisp: {
      complete: [[0, .085, 1050, .26, 'triangle'], [.095, .12, 1575, .23, 'triangle']],
      attention: [[0, .075, 1175, .25, 'triangle'], [.095, .075, 880, .26, 'triangle'], [.19, .085, 1175, .25, 'triangle']],
    },
    wood: {
      complete: [[0, .12, 392, .26, 'triangle'], [0, .06, 784, .07, 'sine'], [.12, .14, 523.25, .24, 'triangle']],
      attention: [[0, .13, 329.63, .25, 'triangle'], [.16, .13, 293.66, .25, 'triangle'], [.32, .13, 329.63, .24, 'triangle']],
    },
    low: {
      complete: [[0, .28, 220, .28, 'triangle'], [.18, .32, 330, .23, 'sine']],
      attention: [[0, .26, 330, .24, 'triangle'], [.18, .34, 220, .29, 'triangle']],
    },
  }
  let context
  let active
  let generation = 0

  function cancel() {
    generation++
    if (!active) return
    const { master, notes } = active
    active = undefined
    master.disconnect()
    for (const oscillator of notes) {
      oscillator.onended = null
      oscillator.stop()
    }
  }

  function getContext() {
    if (context && context.state !== 'closed') return context
    const AudioContext = environment.AudioContext ?? environment.webkitAudioContext
    if (typeof AudioContext !== 'function') return undefined
    try {
      context = new AudioContext({ latencyHint: 'interactive' })
      return context
    } catch {
      return undefined
    }
  }

  function unlock() {
    const audio = getContext()
    if (audio?.state === 'suspended') void audio.resume().catch(() => {})
  }

  function play(kind, preset, volume) {
    cancel()
    if (volume <= 0) return 'silent'
    const audio = getContext()
    if (!audio) return 'audioUnavailable'
    if (audio.state !== 'running') return 'audioLocked'
    const token = generation
    const master = audio.createGain()
    const level = Math.min(100, volume) / 100
    // Every preset has a sum of overlapping envelopes below 0.6, even at full volume.
    master.gain.setValueAtTime(level ** 2, audio.currentTime)
    master.connect(audio.destination)
    const notes = new Set()
    active = { master, notes }
    const origin = audio.currentTime + .015

    for (const [offset, duration, frequency, gain, wave] of tones[preset][kind]) {
      const oscillator = audio.createOscillator()
      const envelope = audio.createGain()
      const start = origin + offset
      const end = start + duration
      oscillator.type = wave
      oscillator.frequency.setValueAtTime(frequency, start)
      envelope.gain.setValueAtTime(.0001, start)
      envelope.gain.exponentialRampToValueAtTime(gain, start + .012)
      envelope.gain.exponentialRampToValueAtTime(.0001, end)
      oscillator.connect(envelope)
      envelope.connect(master)
      notes.add(oscillator)
      oscillator.onended = () => {
        oscillator.disconnect()
        envelope.disconnect()
        notes.delete(oscillator)
        if (token === generation && !notes.size) {
          master.disconnect()
          active = undefined
        }
      }
      oscillator.start(start)
      oscillator.stop(end)
    }
    return 'playing'
  }

  function playback(kind, preset, volume) {
    const result = play(kind, preset, volume)
    if (result !== 'audioLocked') return
    const token = generation
    // A user-initiated preview can finish unlocking in the same gesture.
    return context.resume().then(() => token === generation ? play(kind, preset, volume) : 'superseded',
      () => 'audioLocked')
  }

  function dispose() {
    cancel()
    if (context && context.state !== 'closed') void context.close().catch(() => {})
    context = undefined
  }

  return { play, playback, unlock, cancel, dispose }
}
