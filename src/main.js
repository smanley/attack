import './style.css'
import { initPhysics } from './masonry.js'
import { WIDTH, HEIGHT, STEP, clamp, newGame, step, shoot } from './game.js'
import { resize, render, addEffect, clearEffects } from './view.js'
import { enableSound, sound, clearPendingSound } from './sound.js'
import { touchControls, tapTarget } from './touch.js'

const $ = (selector) => document.querySelector(selector)
const field = $('#field'),
  dialog = $('dialog')
const mobile =
  document.documentElement.classList.contains('mobile') || matchMedia('(pointer: coarse)').matches
const aim = { x: 0, y: 390 }
let game,
  touch,
  pointer = null,
  muted = false
let previous = performance.now(),
  elapsed = 0,
  dirty = true
const keys = new Set()
const pad = (n, size = 2) => String(n).padStart(size, '0')

let lastHud
function hud() {
  const key = [game.hp, game.score, game.wave, !!game.nextWave, game.shells, game.shellDelay > 0].join(
    '/',
  )
  if (lastHud === key) return
  lastHud = key
  $('#hp').textContent = game.hp
  $('#meter i').style.width = game.hp + '%'
  $('.health').classList.toggle('low', game.hp <= 30)
  $('#score').textContent = pad(game.score, 6)
  $('#wave').textContent = pad(game.wave)
  $('#notice').hidden = !game.nextWave
  $('#notice').textContent = 'Wave ' + pad(game.wave) + ' clear · Bombs refilled'
  $('#shell').disabled = !!game.nextWave || !game.shells || game.shellDelay > 0
  $('#ammo').setAttribute('aria-label', game.shells + ' bombs')
  document.querySelectorAll('#ammo i').forEach((el, i) => el.classList.toggle('spent', i >= game.shells))
}

function stop() {
  clearPendingSound()
  keys.clear()
  touch?.stop()
  pointer = null
}
function menu(title) {
  if (!game) return
  stop()
  $('#title').textContent = title
  $('#instructions').hidden = title !== 'How to play'
  $('#result').hidden = title === 'How to play'
  $('#result').textContent =
    'Wave ' + pad(game.wave) + '   ·   ' + game.score + ' points   ·   ' + game.hp + ' HP'
  $('#resume').textContent =
    game.phase === 'over' ? 'Play again' : game.phase === 'ready' ? 'Back' : 'Resume'
  $('#restart').hidden = game.phase !== 'playing'
  dialog.showModal()
}
function restart() {
  game?.masonry.dispose()
  game = newGame()
  Object.assign(aim, { x: 0, y: 390 })
  clearEffects()
  resize(game, mobile)
  dirty = true
  dialog.close()
}
function resume() {
  if (!muted) enableSound()
  if (game.phase === 'over') restart()
  else dialog.close()
}
function toggleAudio() {
  muted = !muted
  if (muted) clearPendingSound()
  else enableSound()
  $('#audio').classList.toggle('muted', muted)
  $('#audio').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
}
$('#audio').onclick = toggleAudio
$('#pause').onclick = () => menu('Paused')
$('#help').onclick = () => menu('How to play')
$('#resume').onclick = resume
$('#restart').onclick = restart
dialog.oncancel = (e) => {
  e.preventDefault()
  if (game.phase !== 'over') dialog.close()
}
dialog.onclose = () => document.activeElement.blur()
window.onblur = () => {
  stop()
  if (!dialog.open && game?.phase === 'playing') menu('Paused')
}
document.onvisibilitychange = () => {
  if (document.hidden) window.onblur()
}

function fire(shell = false, automatic = false) {
  if (!game || dialog.open) return
  if (automatic && game.gunDelay > 0) return
  const spread = automatic ? 3.5 : 0
  shoot(
    game,
    aim.x + spread * game.aspect * (Math.random() * 2 - 1),
    aim.y + spread * (Math.random() * 2 - 1),
    shell,
  )
  dirty = true
}

function unlock() {
  if (!muted) enableSound()
  $('#hint').hidden = true
}

function track(e) {
  if (e.type === 'pointermove' && !e.clientX && !e.clientY) return
  if (dialog.open || (pointer !== null && e.pointerId !== pointer)) return
  aim.x = (e.clientX / innerWidth - 0.5) * WIDTH
  aim.y = (e.clientY / innerHeight) * HEIGHT
  dirty = true
}
field.oncontextmenu = (e) => e.preventDefault()
if (mobile) {
  document.documentElement.classList.add('mobile')
  // Some mobile browsers only grant audio playback when a touch ends.
  document.addEventListener(
    'touchend',
    () => {
      if (!muted && !dialog.open) enableSound()
    },
    { passive: true },
  )
  // Safari can start a page pinch even with the viewport locked.
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false })
  }
  $('header').append($('.health'))
  field.setAttribute('aria-label', 'Battlefield. Drag to aim or tap a target to shoot.')
  $('#shell').title = 'Launch bomb at the sight'
  $('#hint').hidden = false
  touch = touchControls(field, $('#fire'), $('#shell'), {
    aim,
    unlock,
    fire,
    invalidate() {
      dirty = true
    },
    tap(e) {
      if (!game) return
      track(e)
      Object.assign(aim, tapTarget(game, aim.x, aim.y, innerWidth, innerHeight))
      fire()
    },
  })
} else {
  field.onpointermove = track
  field.onpointerdown = (e) => {
    if (dialog.open || pointer !== null) return
    unlock()
    track(e)
    if (e.button === 2) return fire(true)
    if (e.button !== 0) return
    field.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    fire()
  }
  field.onpointerup =
    field.onpointercancel =
    field.onlostpointercapture =
      (e) => {
        if (e.pointerId === pointer) pointer = null
      }
  $('#shell').onclick = () => {
    unlock()
    fire(true)
  }
}
for (const button of document.querySelectorAll('button'))
  button.addEventListener('click', () => button.blur())
document.onkeydown = (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
  if (dialog.open) {
    if (e.code === 'KeyP' && game.phase !== 'over') dialog.close()
    return
  }
  if (e.code === 'Space' && document.activeElement.tagName === 'BUTTON') return
  if (e.code === 'Escape' || e.code === 'KeyP') return menu('Paused')
  if (e.key === '?' || e.code === 'KeyH') return menu('How to play')
  if (e.code === 'KeyM') return toggleAudio()
  if (e.code === 'Space' || e.code === 'KeyQ') {
    e.preventDefault()
    unlock()
    fire(e.code === 'KeyQ')
  }
  keys.add(e.code)
}
document.onkeyup = (e) => keys.delete(e.code)
window.onresize = () => {
  if (!game) return
  touch?.stop()
  resize(game, mobile)
  if (dialog.open) render(game, aim, 0)
  dirty = true
}

function frame(now) {
  const dt = clamp((now - previous) / 1000, 0, 0.1)
  previous = now
  if (!dialog.open && (dirty || game.phase === 'playing' || keys.size)) {
    elapsed += dt
    while (elapsed >= STEP) {
      elapsed -= STEP
      const dx = keys.has('ArrowRight') - keys.has('ArrowLeft')
      const dy = keys.has('ArrowDown') - keys.has('ArrowUp')
      aim.x = clamp(aim.x + dx * STEP * 400, -600, 600)
      aim.y = clamp(aim.y + dy * STEP * 400, 0, 800)
      step(game)
      if (pointer !== null || touch?.firing || keys.has('Space')) fire(false, true)
    }
    for (const event of game.events) {
      addEffect(event)
      if (!muted) sound(event.type)
    }
    game.events.length = 0
    render(game, aim, dt)
    hud()
    dirty = false
    if (game.phase === 'over') menu('Game over')
  }
  requestAnimationFrame(frame)
}
initPhysics().then(() => {
  restart()
  requestAnimationFrame(frame)
})
