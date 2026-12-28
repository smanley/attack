import test from 'node:test'
import assert from 'node:assert/strict'
import { tapTarget, touchControls } from '../src/touch.js'
import { soldierHeight } from '../src/game.js'

test('tap assistance targets soldiers, preserves direct hits and never snaps onto supplies', () => {
  const unit = { x: 0, y: 310 }
  const y = unit.y - soldierHeight(unit) / 2
  const game = { aspect: 1, units: [unit], drops: [], masonry: { stones: [] } }
  assert.deepEqual(tapTarget(game, 36, y, 390, 844), { x: 0, y })
  assert.deepEqual(tapTarget(game, 36, y, 844, 390), { x: 36, y })
  assert.deepEqual(tapTarget(game, 4, y, 390, 844), { x: 4, y })
  game.drops.push({ x: 160, y, kind: 'bomb' })
  assert.deepEqual(tapTarget(game, 120, y, 390, 844), { x: 120, y })
})

function controls() {
  const makeButton = () => ({ setPointerCapture() {}, classList: { add() {}, remove() {} } })
  const field = makeButton(),
    button = makeButton(),
    bomb = makeButton()
  const shots = []
  const touch = touchControls(field, button, bomb, {
    unlock() {},
    fire(shell = false) {
      shots.push(shell ? 'bomb' : 'gun')
    },
    tap() {
      shots.push('tap')
    },
  })
  return { touch, field, button, bomb, shots }
}
const down = { pointerId: 1, button: 0, timeStamp: 0 }
const other = { ...down, pointerId: 2 }
const up = { ...down, timeStamp: 120 }

test('firing with a second finger suppresses the pending tap and stops on cancellation', () => {
  const { touch, field, button, shots } = controls()
  field.onpointerdown(down)
  button.onpointerdown(other)
  field.onpointerup(up)
  assert.equal(touch.firing, true)
  button.onpointercancel(other)
  assert.equal(touch.firing, false)
  button.onclick({ detail: 1 })
  assert.deepEqual(shots, ['gun'])
})

test('bomb press fires once during aiming, and the next independent tap fires normally', () => {
  const { field, bomb, shots } = controls()
  field.onpointerdown(down)
  bomb.onpointerdown(other)
  bomb.onclick({ detail: 1 })
  field.onpointerup(up)
  field.onpointerdown(down)
  field.onpointerup(up)
  assert.deepEqual(shots, ['bomb', 'tap'])
})

test('stopping during two-finger input clears both pointers', () => {
  const { field, button, shots, touch } = controls()
  button.onpointerdown(other)
  field.onpointerdown(down)
  touch.stop()
  field.onpointerup(up)
  assert.equal(touch.firing, false)
  assert.deepEqual(shots, ['gun'])
})
