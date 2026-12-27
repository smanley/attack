// Short noise transients and pitch envelopes, created only after user input.
let ctx, noise
export function enableSound() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  // A device can be unavailable. Retry on the next user gesture.
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
export function sound(type) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  const [freq, end, volume, duration] = {
    shot: [3500, 130, 0.44, 0.14],
    shell: [1800, 55, 0.92, 0.68],
    break: [4300, 160, 0.56, 0.54],
    supply: [520, 1320, 0.1, 0.24],
    kill: [690, 170, 0.07, 0.13],
    breach: [192, 46, 0.16, 0.56],
  }[type]
  const tone = type === 'supply' || type === 'breach' || type === 'kill'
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
