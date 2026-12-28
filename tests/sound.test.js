import test from 'node:test'
import assert from 'node:assert/strict'
import { enableSound, sound, clearPendingSound } from '../src/sound.js'

test('mobile audio retries on release and plays only fresh gunfire after an interruption', async (t) => {
  let ctx,
    now = 0
  const played = []
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} }
  const node = { frequency: param, gain: param, connect: (next) => next }
  class AudioContext {
    state = 'suspended'
    sampleRate = 44100
    currentTime = 0
    attempts = 0
    constructor() {
      ctx = this
    }
    createBuffer() {
      return { getChannelData: () => new Float32Array(32) }
    }
    createGain() {
      return node
    }
    createBiquadFilter() {
      return node
    }
    createBufferSource() {
      return { ...node, start() {}, stop: (end) => played.push(end) }
    }
    async resume() {
      if (++this.attempts === 1) throw new Error('Waiting for touchend')
      this.state = 'running'
      this.onstatechange()
    }
  }
  t.mock.method(performance, 'now', () => now)
  globalThis.window = { AudioContext }
  t.after(() => {
    delete globalThis.window
  })

  enableSound()
  sound('shot')
  sound('kill')
  assert.deepEqual(played, [])
  enableSound()
  await Promise.resolve()
  assert.deepEqual(played, [0.14])

  ctx.state = 'interrupted'
  sound('shot')
  sound('shot')
  enableSound()
  await Promise.resolve()
  assert.equal(ctx.attempts, 3)
  assert.equal(played.length, 2)

  ctx.state = 'suspended'
  sound('shot')
  now += 1000
  enableSound()
  assert.equal(played.length, 2)

  ctx.state = 'suspended'
  sound('shot')
  clearPendingSound()
  enableSound()
  assert.equal(played.length, 2)
  sound('shot')
  assert.equal(played.length, 3)
})
