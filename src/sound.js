// Short noise transients and pitch envelopes, created only after user input.
let ctx, noise, pending

export function clearPendingSound() {
  pending = undefined
}

function playPending() {
  if (ctx.state !== 'running' || !pending) return
  const { type, time } = pending
  clearPendingSound()
  if (performance.now() - time < 300) sound(type)
}

export function enableSound() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) return
  if (!ctx || ctx.state === 'closed') {
    try {
      ctx = new Audio()
    } catch {
      // The device can be unavailable. Keep the controls usable and retry later.
      return
    }
    ctx.onstatechange = playPending
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
    ctx
      .resume()
      .then(playPending)
      .catch(() => {})
  }
}
export function sound(type) {
  if (!ctx) return
  const weapon = type === 'shot' || type === 'shell'
  if (ctx.state !== 'running') {
    // Keep only the latest report while a phone is unlocking its audio device.
    if (weapon) pending = { type, time: performance.now() }
    return
  }
  if (weapon) clearPendingSound()
  const t = ctx.currentTime
  const [freq, end, volume, duration] = {
    shot: [3500, 130, 0.44, 0.14],
    shell: [1800, 55, 0.92, 0.68],
    break: [4300, 160, 0.56, 0.54],
    lost: [860, 95, 0.1, 0.28],
    supply: [520, 1320, 0.1, 0.24],
    kill: [690, 170, 0.07, 0.13],
    breach: [192, 46, 0.16, 0.56],
  }[type]
  const tone = type === 'lost' || type === 'supply' || type === 'breach' || type === 'kill'
  const src = tone ? ctx.createOscillator() : ctx.createBufferSource()
  const filter = ctx.createBiquadFilter(),
    amp = ctx.createGain()
  if (!tone) src.buffer = noise
  else src.type = 'triangle'
  const pitch = tone ? src.frequency : filter.frequency
  pitch.setValueAtTime(freq, t)
  pitch.exponentialRampToValueAtTime(end, t + duration * 0.8)
  amp.gain.setValueAtTime(volume, t)
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration)
  src.connect(filter).connect(amp).connect(ctx.destination)
  src.start(t)
  src.stop(t + duration)
}
