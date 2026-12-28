import { Masonry, covered, faceAt, markStone } from './masonry.js'
import { heading, soldierHeight } from './infantry.js'
import { groundZ, scaleAt } from './space.js'
export { soldierHeight }

// Coordinates on the projection plane, with (0,0) at top center.
// Depth is the projected ground position of a pair of boots or a wall.
export const WIDTH = 1200,
  HEIGHT = 800,
  HORIZON = 250
export const STEP = 1 / 120,
  BREACH = 696,
  DAMAGE = 10,
  SHELLS = 3,
  BRICK_HITS = 10,
  BLAST = 102
export const clamp = (n, low, high) => Math.min(high, Math.max(n, low))

// Test the same silhouettes in front-to-back order as the painter's algorithm.
// Aiming through a wall cannot hit the soldier crouched behind it.
export function pick(game, x, y) {
  let front = null,
    depth = -Infinity
  for (const stone of game.masonry.stones) {
    if (stone.depth >= depth && faceAt(stone, x, y)) {
      front = stone
      depth = stone.depth
    }
  }
  for (const u of game.units) {
    if (depth > u.y) continue
    const h = soldierHeight(u)
    if (Math.abs(u.x - x) <= h * 0.39 * game.aspect && y >= u.y - h - 3 && y <= u.y + 2) {
      front = u
      depth = u.y
    }
  }
  return front
}

export function newGame(random = Math.random) {
  const masonry = new Masonry(STEP)
  const game = {
    random,
    masonry,
    walls: masonry.walls,
    traces: [],
    units: [],
    events: [],
    aspect: 1,
    phase: 'ready',
    hp: 100,
    score: 0,
    wave: 1,
    shells: SHELLS,
    gunDelay: 0,
    shellDelay: 0,
    remaining: 13,
    drops: [],
    waveTime: 0,
    spawnDelay: 2,
    nextWave: 0,
    serial: 0,
  }
  // The opening patrol has already entered. The clock starts on the first shot.
  for (const [x, y, row, index] of [
    [-553, 315, 0, 0],
    [548, 329, 0, 3],
    [-319, 329, 0, 1],
    [368, 316, 0, 2],
    [217, 306, 0, 2],
    [-60, 310, 0, 1],
  ]) {
    const u = recruit(game, x, y)
    approach(game, u, row, index)
  }
  return game
}

function recruit(g, x, y) {
  const u = { x, y, phase: 1.08 + g.serial++ * 2.3, hold: 0, speed: 0.91 + g.random() * 0.18 }
  g.units.push(u)
  return u
}

function approach(g, u, row, index) {
  u.row = row
  u.stage = 'approach'
  if (row === 3) {
    u.wall = null
    u.tx = (g.random() - 0.5) * 100
    u.ty = BREACH
  } else {
    const candidates = g.walls.filter((w) => w.row === row)
    const wall =
      index === undefined
        ? candidates.reduce((a, b) => (Math.abs(a.x - u.x) < Math.abs(b.x - u.x) ? a : b))
        : candidates[index]
    u.wall = wall
    u.tx = wall.x + (g.random() - 0.5) * wall.w * 0.64
    u.ty = wall.y - wall.cap - 3
  }
  if (u.yaw === undefined) u.yaw = heading(u)
}

function advance(g, u, dt) {
  const wall = u.wall
  const turn = heading(u) - u.yaw
  u.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -dt * 10, dt * 10)
  u.duck = clamp((u.duck ?? 0) + (u.hold > 0 ? 1 : -1) * dt * 7, 0, 1)
  u.velocity = 0
  // Still head for the gap if cover was destroyed during the approach.
  // Turning early could send a runner through a neighboring segment.
  if (wall && u.hold > 0 && !covered(wall, u.x)) {
    u.hold = 0
    approach(g, u, u.row + 1)
    return false
  }
  if (u.hold > 0) {
    u.hold = Math.max(0, u.hold - dt)
    return false
  }
  const dx = u.tx - u.x,
    dy = u.ty - u.y
  const distance = Math.hypot(dx, dy * 2.4)
  const stride = 0.78 * dt * (88 + (u.y - 300) * 0.21) * u.speed * Math.min(2.1, 1 + (g.wave - 1) * 0.08)
  if (distance > stride) {
    const z = groundZ(u.y),
      oldX = u.x / scaleAt(z)
    u.x += (stride * dx) / distance
    u.y += (stride * dy) / distance
    const nextZ = groundZ(u.y)
    u.velocity = Math.hypot(u.x / scaleAt(nextZ) - oldX, nextZ - z) / dt
    // Match foot speed to distance traveled, with a cap on steep approaches.
    const legSwing = (soldierHeight(u) * 0.19) / scaleAt(nextZ)
    u.phase += dt * Math.min(18, (1.25 * u.velocity) / legSwing)
    return false
  }
  u.x = u.tx
  u.y = u.ty
  if (!wall) return true
  if (u.stage === 'approach' && covered(wall, u.x)) {
    u.hold = 0.68 + g.random() * 1.22
    u.stage = 'flank'
    const side = g.random() < 0.68 ? -Math.sign(wall.x || u.x || 1) : u.x < wall.x ? -1 : 1
    u.tx = wall.x + side * (wall.w / 2 + 32)
  } else if (u.stage === 'flank') {
    u.stage = 'pass'
    u.ty = wall.y + 24
  } else {
    approach(g, u, u.row + 1)
  }
  return false
}

// Intact crates deliver on landing or wait for capacity for up to seven seconds.
const supplies = [
  { kind: 'bomb', time: 5, side: -1 },
  { kind: 'health', time: 11, side: 1 },
]

function updateDrops(g, dt) {
  for (const { kind, time, side } of supplies) {
    if (g.waveTime < time && g.waveTime + dt >= time) {
      const base = side * (g.wave % 2 ? 1 : -1) * (427 + 53 * g.random())
      g.drops.push({ kind, base, age: 0 })
    }
  }
  g.waveTime += dt
  for (let i = g.drops.length - 1; i >= 0; i--) {
    const d = g.drops[i]
    d.age += dt
    const t = Math.min(1, d.age / 7)
    d.x = d.base + 32 * Math.sin(t * 9)
    d.y = 104 + 508 * t
    d.landed = t === 1
    d.tilt = d.landed ? 0 : 0.08 * Math.cos(d.age * 1.28)
    d.bob = d.landed ? -2 + Math.sin(4 * d.age) * 1.5 : 0
    if (d.age >= 14) g.drops.splice(i, 1)
    else if (d.landed) deliver(g, d)
  }
}

export function dropAt(g, x, y) {
  return g.drops.find((d) => {
    // Undo the sway and screen scaling before testing the crate and canopy.
    const dx = (x - d.x) / g.aspect
    const dy = (y - d.y) / (g.dropScaleY ?? 1)
    const c = Math.cos(d.tilt ?? 0),
      s = Math.sin(d.tilt ?? 0)
    const across = Math.abs(dx * c + dy * s)
    const height = dy * c - dx * s
    if (across <= 23 && Math.abs(height - (d.bob ?? 0) + 1) <= 18) return true
    return !d.landed && height <= -48 && (across / 43) ** 2 + ((height + 48) / 40) ** 2 <= 1
  })
}

function deliver(g, d) {
  const health = d.kind === 'health'
  const amount = health ? Math.min(20, 100 - g.hp) : Math.min(1, SHELLS - g.shells)
  if (!amount) return
  if (health) g.hp += amount
  else g.shells += amount
  g.drops.splice(g.drops.indexOf(d), 1)
  g.events.push({ type: 'supply', x: d.x, y: d.y, label: health ? '+' + amount + ' HP' : '+1 BOMB' })
}

export function shoot(g, x, y, shell = false) {
  if (g.phase !== 'playing' && g.phase !== 'ready') return
  if (shell ? g.nextWave || g.shellDelay > 0 || !g.shells : g.gunDelay > 0) return
  g.phase = 'playing'
  const hit = pick(g, x, y)
  const stone = hit?.marks ? hit : null
  g.events.push({ type: shell ? 'shell' : 'shot', x, y })
  const drop = dropAt(g, x, y)
  if (drop) {
    g.drops.splice(g.drops.indexOf(drop), 1)
    g.events.push({ type: 'lost', x: drop.x, y: drop.y, label: 'DROP LOST' })
  }
  if (shell) {
    g.shells--
    g.shellDelay = 0.55
    if (y > HORIZON && g.masonry.blast(x, y, stone)) g.events.push({ type: 'break', x, y })
  } else {
    g.gunDelay = 0.1
    if (drop) return
    if (stone) {
      markStone(stone, x, y, g.random() * Math.PI)
      if (stone.marks.length === BRICK_HITS) {
        g.masonry.remove(stone)
        g.events.push({ type: 'break', x, y, small: true })
      }
    }
  }
  if (y > HORIZON && (shell || !hit)) {
    const ground = stone ? Math.max(y, stone.y) : y
    g.traces.push({ x, y: ground, shell, age: 0, life: 30 })
  }
  const points = shell ? 200 : 100
  g.units = g.units.filter((u) => {
    const cy = u.y - soldierHeight(u) / 2
    if (hit !== u && !(shell && Math.hypot((u.x - x) / g.aspect, cy - y) < BLAST)) return true
    g.masonry.scatter(u, x, y, shell, g.aspect)
    g.score += points
    g.events.push({ type: 'kill', x: u.x, y: cy, points })
    return false
  })
}

export function step(g, dt = STEP) {
  if (g.phase !== 'playing') return
  g.masonry.step()
  if (!g.nextWave) updateDrops(g, dt)
  for (let i = g.traces.length - 1; i >= 0; i--) {
    const mark = g.traces[i]
    mark.age += dt
    if (mark.age >= mark.life) g.traces.splice(i, 1)
  }
  g.gunDelay = Math.max(0, g.gunDelay - dt)
  g.shellDelay = Math.max(0, g.shellDelay - dt)
  if (g.remaining && (g.spawnDelay -= dt) <= 0) {
    const side = g.serial % 2 ? 1 : -1
    const unit = recruit(g, side * 624, 298 + g.random() * 26)
    const lane = Math.floor(g.random() * 2.25)
    approach(g, unit, 0, side > 0 ? 3 - lane : lane)
    g.remaining--
    g.spawnDelay = 1.25 * Math.max(0.39, 1.22 - g.wave * 0.09) * (0.65 + 0.7 * g.random())
  }
  for (let i = g.units.length - 1; i >= 0; i--) {
    const u = g.units[i]
    if (!advance(g, u, dt)) continue
    g.units.splice(i, 1)
    g.hp = Math.max(0, g.hp - DAMAGE)
    g.events.push({ type: 'breach', x: u.x, y: BREACH })
    if (!g.hp) {
      g.phase = 'over'
      return
    }
  }
  if (g.remaining || g.units.length) return
  if (!g.nextWave) {
    g.nextWave = 2
    g.shells = SHELLS
    g.shellDelay = 0
    g.drops.length = 0
  }
  if ((g.nextWave -= dt) <= 0) {
    g.wave++
    g.waveTime = 0
    g.remaining = 16 + g.wave * 3
    g.nextWave = g.spawnDelay = 0
  }
}
