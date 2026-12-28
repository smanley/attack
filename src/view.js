import { vectorText } from './lettering.js'
import { landscape } from './landscape.js'
import { WIDTH, HEIGHT, HORIZON, BLAST, clamp, pick, dropAt } from './game.js'
import { soldier, fragment } from './infantry-view.js'
import { path, ring, block, groundTrace, supply, blastWave } from './art.js'
import { turret, GUN_SIZE } from './turret.js'

const field = document.querySelector('#field')
const c = field.getContext('2d')
let aspect,
  sightScale,
  labelScale,
  gunScale,
  kick = 0,
  damage = 0,
  effects = [],
  popups = []
export function resize(g, mobile) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  aspect = ((innerHeight / innerWidth) * WIDTH) / HEIGHT
  const pixels = innerHeight / HEIGHT
  sightScale = mobile ? clamp(pixels, 0.74, 0.94) / pixels : 1
  labelScale = mobile ? Math.max(1, 0.82 / pixels) : 1
  g.aspect = clamp(aspect, 0.84, 2)
  g.dropScaleY = clamp(2 / aspect, 0.76, 1)
  gunScale = clamp(aspect, 0.74, 1.15)
  for (const canvas of [field, document.querySelector('#sky')]) {
    // Keep the static sky sharp while limiting the work on each animation frame.
    const scale =
      mobile && canvas === field
        ? Math.min(ratio, Math.sqrt(1250000 / (innerWidth * innerHeight)))
        : ratio
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale)
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.setTransform(w / WIDTH, 0, 0, h / HEIGHT, w / 2, 0)
    ctx.lineJoin = ctx.lineCap = 'round'
    if (canvas !== field) {
      const top = mobile
        ? (document.querySelector('header').getBoundingClientRect().bottom + 6) / pixels
        : 0
      landscape(ctx, aspect, top)
    }
  }
}
export function clearEffects() {
  effects = []
  popups = []
  damage = kick = 0
}

export function addEffect({ type, x, y, small, label, points }) {
  if (type === 'kill' || type === 'supply' || type === 'lost') {
    const text = points ? '+' + points : label
    const ink =
      type === 'lost'
        ? '#ff6250'
        : text.endsWith('HP')
          ? '#60ffce'
          : points === 100
            ? '#fff0bb'
            : '#ffbd54'
    popups.push({ x, y, text, ink, age: 0, duration: points ? 0.85 : 1.15 })
    if (type === 'supply') return
  }
  const fire = type === 'shot' || type === 'shell'
  if (fire) kick = type === 'shot' ? 1 : 1.8
  if (type === 'breach') damage = 1
  const heavy = type === 'shell' || (type === 'break' && !small) || type === 'breach'
  const color =
    type === 'kill' || type === 'breach' || type === 'lost'
      ? '#ff5848'
      : type === 'break'
        ? '#46deff'
        : '#ffba44'
  const sparks = Array.from({ length: heavy ? 30 : fire || type === 'kill' ? 4 : 11 }, () => {
    const speed = 70 + Math.random() * (heavy ? 330 : 135)
    const dir = Math.random() * Math.PI * 2
    return {
      x,
      y,
      dx: Math.cos(dir) * speed,
      dy: Math.sin(dir) * speed - 95,
    }
  })
  effects.push({ x, y, type, color, sparks, age: 0, duration: heavy ? 0.54 : fire ? 0.15 : 0.28 })
}

function drawEffects(dt, mx, my) {
  for (const e of effects) {
    const t = e.age,
      f = t / e.duration
    c.globalAlpha = 1 - f
    if ((e.type === 'shot' || e.type === 'shell') && t < 0.055) {
      const trail = c.createLinearGradient(mx, my, e.x, e.y)
      trail.addColorStop(0, '#ffb34718')
      trail.addColorStop(0.77, '#ffb34788')
      trail.addColorStop(1, '#fffbc5')
      path(c, [mx, my, e.x, e.y], trail, e.type === 'shell' ? 5 : 1.9)
    }
    if (e.type === 'shell') {
      c.save()
      c.translate(e.x, e.y)
      c.scale(clamp(aspect, 0.84, 2), 1)
      blastWave(c, BLAST, f)
      c.restore()
    }
    for (const s of e.sparks) {
      const x = s.x + s.dx * t,
        y = s.y + s.dy * t + 415 * t * t
      if (e.type === 'break') path(c, [x, y, x + 9, y - 4, x + 4, y + 7], e.color, 1.1, '#0d3b54')
      else path(c, [x, y, x + s.dx * 0.038, y + (s.dy + 830 * t) * 0.038], e.color, 2.2)
    }
    c.globalAlpha = 1
    e.age += dt
  }
  effects = effects.filter((e) => e.age < e.duration)
  if (damage > 0) {
    c.fillStyle = 'rgba(255,48,47,' + damage * 0.32 + ')'
    c.fillRect(-600, 0, 1200, 800)
  }
  kick = Math.max(0, kick - dt * 12)
  damage = Math.max(0, damage - dt * 2.5)
}

function drawPopups(dt) {
  const placed = []
  for (const p of popups) {
    const t = p.age / p.duration
    const halfWidth = (p.text.length * 8 + 4) * aspect * labelScale
    const x = clamp(p.x, halfWidth - 600, 600 - halfWidth)
    let y = p.y - 32 - 42 * p.age
    // A single blast can hit several nearly overlapping soldiers.
    while (
      placed.some(
        (a) => Math.abs(x - a.x) < a.halfWidth + halfWidth && Math.abs(y - a.y) < 21 * labelScale,
      )
    ) {
      y -= 22 * labelScale
      p.y -= 22 * labelScale
    }
    placed.push({ x, y, halfWidth })
    c.save()
    c.translate(x, y)
    c.scale(aspect * labelScale, labelScale)
    c.globalAlpha = Math.min(1, (1 - t) * 2)
    vectorText(c, p.text, p.ink, 13)
    c.restore()
    p.age += dt
  }
  popups = popups.filter((p) => p.age < p.duration)
}

export function render(g, aim, dt) {
  c.clearRect(-600, 0, 1200, 800)
  if (g.traces.length) {
    c.save()
    c.beginPath()
    c.rect(-WIDTH / 2, HORIZON, WIDTH, HEIGHT - HORIZON)
    c.clip()
    for (const trace of g.traces) groundTrace(c, trace, aspect)
    c.restore()
  }
  c.fillStyle = '#0008165e'
  for (const s of g.masonry.stones) {
    if (s.center.y > s.h * 1.6) continue
    c.beginPath()
    c.ellipse(s.x, s.y + 3, s.w * s.wall.h * 0.43, s.wall.cap * 0.71, 0, 0, Math.PI * 2)
    c.fill()
  }
  const actors = [...g.masonry.stones, ...g.masonry.fragments, ...g.units].sort(
    (a, b) => (a.depth ?? a.y) - (b.depth ?? b.y),
  )
  for (const actor of actors) {
    if (actor.marks) block(c, actor)
    else if (actor.life) fragment(c, actor, g.aspect)
    else soldier(c, actor, g.aspect)
  }
  for (const d of g.drops) supply(c, d, g.aspect, g.dropScaleY)
  const { x, y } = aim
  const angle = clamp(Math.atan2(x / gunScale, Math.max(30, 789 - y)), -1.12, 1.12)
  const length = clamp(Math.hypot(x / gunScale, 789 - y) / 175, 0.61, 1)
  turret(c, angle, kick * 7, clamp(kick * 2 - 0.84, 0, 1), gunScale, length)
  const muzzle = (148 - kick * 7) * length * GUN_SIZE
  drawEffects(dt, muzzle * Math.sin(angle) * gunScale, 789 - muzzle * Math.cos(angle))
  drawPopups(dt)
  const target = pick(g, x, y)
  const drop = dropAt(g, x, y)
  const color = drop || (target && !target.marks) ? '#ff6250' : '#ffbe53'
  c.save()
  c.translate(x, y)
  c.scale(aspect * sightScale, sightScale)
  if (drop) {
    c.save()
    c.translate(0, 34)
    vectorText(c, 'STOP', color, 11)
    c.restore()
  }
  c.shadowBlur = 6
  c.shadowColor = '#ff7900'
  ring(c, 0, 0, 14, color, 1.8)
  ring(c, 0, 0, 1.5, color, 1, color)
  for (let i = 0; i < 4; i++) {
    path(c, [0, 9, 0, 23], color, 2)
    c.rotate(Math.PI / 2)
  }
  c.restore()
}
