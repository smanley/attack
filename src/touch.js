import { WIDTH, HEIGHT, clamp, pick, soldierHeight, dropAt } from './game.js'

// Give taps on empty ground a little leeway around small, visible targets.
// A direct hit on a brick always stays on that brick.
export function tapTarget(game, x, y, width, height) {
  if (dropAt(game, x, y) || pick(game, x, y)) return { x, y }
  let nearest = 17
  let target = { x, y }
  for (const actor of [...game.drops, ...game.units]) {
    const cy = actor.kind ? actor.y : actor.y - soldierHeight(actor) / 2
    const distance = Math.hypot(((actor.x - x) * width) / WIDTH, ((cy - y) * height) / HEIGHT)
    if (distance < nearest && (actor.kind || pick(game, actor.x, cy) === actor)) {
      target = { x: actor.x, y: cy }
      nearest = distance
    }
  }
  return target
}

export function touchControls(field, button, bomb, { aim, unlock, fire, invalidate, tap }) {
  let drag = null
  let trigger = null

  function release() {
    trigger = null
    button.classList.remove('held')
  }

  field.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    unlock()
    field.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      moved: false,
      armed: trigger === null,
    }
  }
  field.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    drag.moved = true
    drag.x = e.clientX
    drag.y = e.clientY
    // Relative motion lets either thumb steer without covering the target.
    const gain = Math.max(1.15, Math.min(1.65, innerWidth / 540))
    aim.x = clamp(aim.x + (dx * gain * WIDTH) / innerWidth, -WIDTH / 2, WIDTH / 2)
    aim.y = clamp(aim.y + (dy * gain * HEIGHT) / innerHeight, 0, HEIGHT)
    invalidate()
  }
  field.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved && drag.armed && e.timeStamp - drag.time < 350) tap(e)
    drag = null
  }
  field.onlostpointercapture = field.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) drag = null
  }

  button.onpointerdown = (e) => {
    if (trigger !== null || e.button !== 0) return
    unlock()
    button.setPointerCapture(e.pointerId)
    trigger = e.pointerId
    button.classList.add('held')
    if (drag) drag.armed = false
    fire()
  }
  button.onpointerup =
    button.onpointercancel =
    button.onlostpointercapture =
      (e) => {
        if (trigger === e.pointerId) release()
      }
  // Secondary touches can dispatch pointer events without a click.
  bomb.onpointerdown = (e) => {
    if (bomb.disabled || e.button !== 0) return
    unlock()
    if (drag) drag.armed = false
    fire(true)
  }
  // Retain keyboard and assistive activation without duplicating a touch.
  for (const control of [button, bomb]) {
    control.onclick = (e) => {
      if (e.detail) return
      unlock()
      fire(control === bomb)
    }
  }
  return {
    get firing() {
      return trigger !== null
    },
    stop() {
      drag = null
      release()
    },
  }
}
