import test, { afterEach } from 'node:test'
import { pose } from '../src/infantry.js'
import { rotate, scaleAt, EYE, CENTER } from '../src/space.js'
import { initPhysics, covered } from '../src/masonry.js'
import assert from 'node:assert/strict'
import { newGame, STEP, DAMAGE, SHELLS, step, shoot, pick, soldierHeight } from '../src/game.js'

await initPhysics()
let game
const start = () => (game = newGame(() => 0.5))
afterEach(() => game.masonry.dispose())
function advance(game, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(game)
}

test('four, three, then two segments, with no danger until the first shot', () => {
  const game = start()
  assert.deepEqual(
    [0, 1, 2].map((n) => game.walls.filter((w) => w.row === n).length),
    [4, 3, 2],
  )
  assert.equal(game.units.length + game.remaining, 19)
  assert.ok(game.units.every((u) => u.row === 0 && u.y < game.walls[0].y - game.walls[0].h))
  const positions = () => game.units.map((u) => [u.x, u.y, u.hold, u.phase])
  const before = positions()
  advance(game, 30)
  assert.deepEqual(positions(), before)
  assert.equal(game.hp, 100)
  shoot(game, 0, 260)
  assert.equal(game.phase, 'playing')
})

test('both edges of the rear field dispatch reinforcements', () => {
  const game = start()
  game.units = []
  shoot(game, 0, 260)
  advance(game, 3.6)
  assert.equal(game.units.length, 2)
  assert.ok(game.units.some((u) => u.x < -400 && u.y < 384))
  assert.ok(game.units.some((u) => u.x > 400 && u.y < 384))
})

test('an individual runner pauses behind each row and uses the gaps', () => {
  const g = start()
  const u = g.units[0]
  g.units = [u]
  g.remaining = 0
  const visited = new Set()
  shoot(g, 0, 0)
  for (let i = 0; i < 30 / STEP && g.units.length; i++) {
    step(g)
    if (u.hold) {
      visited.add(u.row)
      assert.ok(pick(g, u.x, u.y - 5)?.wall === u.wall)
    }
    if (u.stage === 'pass') assert.ok(Math.abs(u.x - u.wall.x) > u.wall.w / 2)
  }
  assert.deepEqual([...visited], [0, 1, 2])
  assert.equal(g.hp, 100 - DAMAGE)
  assert.equal(g.units.length, 0)
})

test('gunfire marks and stops at cover but can hit an exposed head or closer runner', () => {
  const g = start()
  const wall = g.walls[4],
    u = g.units[0]
  g.units = [u]
  u.x = wall.x
  u.y = wall.y - 12
  const block = pick(g, u.x, u.y - 8)
  assert.ok(block.wall === wall)
  shoot(g, u.x, u.y - 8)
  assert.equal(wall.stones.length, 26)
  assert.equal(block.marks.length, 1)
  assert.deepEqual(g.units, [u])
  u.y = wall.y + 10
  assert.ok(pick(g, u.x, wall.y - 8) === u)
  u.y = wall.y - 30
  g.gunDelay = 0
  shoot(g, u.x, u.y - soldierHeight(u) + 5)
  assert.equal(g.units.length, 0)
  assert.equal(g.score, 100)
  assert.equal(g.events.find((e) => e.type === 'kill').points, 100)
})

test('all 178 dynamic blocks rest on their courses under gravity', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 30
  const heights = g.masonry.stones.map((s) => s.center.y)
  assert.equal(heights.length, 178)
  assert.ok(g.walls[8].y < 600)
  const middle = g.walls.filter((w) => w.row === 1)
  for (const w of g.walls.filter((w) => w.row !== 1)) {
    assert.ok(middle.every((m) => m.h > w.h && m.w > w.w))
  }
  assert.ok(middle[1].w > middle[0].w)
  for (const [i, w] of g.walls.entries()) {
    const next = g.walls[i + 1]
    if (next?.row === w.row) assert.ok(next.x - w.x - (next.w + w.w) / 2 > 64)
  }
  shoot(g, 0, 200)
  advance(g, 5)
  assert.ok(!g.masonry.active)
  g.masonry.stones.forEach((s, i) => {
    assert.ok(s.body.isDynamic())
    assert.ok(Math.abs(s.center.y - heights[i]) < 0.02)
  })
  for (const w of g.walls) {
    assert.ok(pick(g, w.x, w.y - 3)?.wall === w)
    assert.ok(pick(g, w.x, w.y - w.h - 2)?.wall === w)
    assert.ok(covered(w, w.x))
  }
})

test('the tenth hit removes just that brick and wakes a resting stack', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  shoot(g, 0, 50)
  advance(g, 4)
  const stone = pick(g, 17, 419)
  const neighbor = pick(g, 417, 419)
  shoot(g, 417, 419)
  advance(g, 0.12)
  for (let n = 1; n <= 9; n++) {
    shoot(g, 17, 419)
    shoot(g, 17, 419) // ignored during cooldown
    advance(g, 0.12)
    assert.equal(stone.marks.length, n)
    assert.ok(pick(g, 17, 419) === stone)
  }
  shoot(g, 17, 419)
  assert.equal(g.masonry.stones.length, 177)
  assert.equal(stone.wall.stones.length, 29)
  assert.ok(!stone.body.isValid())
  assert.ok(!pick(g, 17, 419))
  assert.equal(neighbor.marks.length, 1)
  assert.ok(g.masonry.active)
  assert.equal(g.events.filter((e) => e.type === 'break').length, 1)
  assert.equal(g.traces.length, 0)
})

test('removing the bottom course with gunfire makes unsupported bricks fall', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  const upper = pick(g, 17, 419)
  const initial = upper.center.y
  const wall = upper.wall
  for (let j = 0; j < wall.columns; j++) {
    const x = wall.x + ((j + 0.5) / wall.columns - 0.5) * wall.w
    for (let i = 0; i < 10; i++) {
      shoot(g, x, wall.y - 6)
      advance(g, 0.115)
    }
  }
  advance(g, 4)
  assert.ok(upper.center.y < initial - 0.4)
})

test('a bomb fractures actual supports, conserves mass and opens a path through cover', () => {
  const g = start(),
    w = g.walls[5]
  g.units = []
  g.spawnDelay = 50
  const mass = () => w.stones.reduce((sum, s) => sum + s.body.mass(), 0)
  const original = mass()
  assert.equal(pick(g, 0, 440).wall, w)
  shoot(g, 0, 457, true)
  assert.ok(w.stones.some((s) => s.chip))
  assert.ok(Math.abs(mass() - original) < 0.001)
  assert.ok(g.events.some((e) => e.type === 'break'))
  advance(g, 0.25)
  assert.ok(w.stones.some((s) => s.body.angvel().x ** 2 > 0.05))
  advance(g, 6)
  assert.ok(!covered(w, 0))
  assert.ok(pick(g, 0, 440) === null)
  assert.ok(w.stones.some((s) => Math.abs(s.y - w.base) > w.cap))
  assert.ok(w.stones.every((s) => s.center.y > 0 && s.body.isSleeping()))
  assert.ok(covered(g.walls[4], g.walls[4].x))
})

test('blast damage also reaches nearby soldiers, with cooldown and limited ammo', () => {
  const g = start()
  g.units = g.units.slice(0, 2)
  g.units.forEach((u, i) => Object.assign(u, { x: i * 40, y: 630 }))
  shoot(g, 0, 612, true)
  assert.equal(g.units.length, 0)
  assert.equal(g.score, 400)
  shoot(g, 0, 612, true)
  assert.equal(g.shells, 2)
  for (let i = 0; i < 3; i++) {
    advance(g, 0.65)
    shoot(g, 0, 612, true)
  }
  assert.equal(g.shells, 0)
  assert.equal(g.events.filter((e) => e.type === 'shell').length, 3)
})

test('ground bullet holes and bomb craters last 30 seconds and never appear in the sky', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  shoot(g, 0, 200)
  advance(g, 0.2)
  assert.equal(g.traces.length, 0)
  shoot(g, -300, 620)
  shoot(g, 300, 650, true)
  advance(g, 1)
  assert.equal(g.traces.length, 2)
  assert.ok(g.traces.every((m) => m.age > 0 && m.age < m.life))
  advance(g, 28.9)
  assert.deepEqual(
    g.traces.map((m) => m.shell),
    [false, true],
  )
  advance(g, 0.2)
  assert.equal(g.traces.length, 0)
})

test('a survivor abandons broken cover and progresses to the next wall', () => {
  const g = start()
  const unit = g.units[0]
  g.units = [unit]
  shoot(g, 0, 260)
  while (!unit.hold && g.hp === 100) step(g)
  assert.equal(unit.row, 0)
  g.masonry.blast(unit.x, 354, pick(g, unit.x, 354))
  advance(g, 0.25)
  assert.equal(unit.hold, 0)
  assert.equal(unit.row, 1)
  assert.ok(unit.ty > unit.y)
})

test('without repairs ten breaches end the game, freeze play and prevent further shots', () => {
  const g = start()
  shoot(g, 0, 265)
  advance(g, 13)
  const repair = g.drops.find((d) => d.kind === 'health')
  shoot(g, repair.x, repair.y)
  advance(g, 47)
  assert.equal(g.hp, 0)
  assert.equal(g.phase, 'over')
  assert.equal(g.events.filter((e) => e.type === 'breach').length, 10)
  const snapshot = () =>
    JSON.stringify([g.units.map((u) => [u.x, u.y]), g.score, g.hp, g.events, g.shells])
  const end = snapshot()
  shoot(g, 0, 465, true)
  advance(g, 1)
  assert.equal(snapshot(), end)
})

test('a new wave replenishes shells but preserves damage and score', () => {
  const g = start()
  g.hp = 80
  g.masonry.blast(-417, 366, pick(g, -417, 366))
  g.remaining = 0
  g.units = [g.units[0]]
  shoot(g, g.units[0].x, g.units[0].y - 15, true)
  assert.equal(g.shells, 2)
  advance(g, 0.1)
  assert.equal(g.wave, 1)
  assert.ok(g.nextWave > 0)
  assert.equal(g.shells, SHELLS)
  assert.equal(g.shellDelay, 0)
  shoot(g, 0, 550, true)
  assert.equal(g.shells, SHELLS)
  advance(g, 2)
  assert.equal(g.wave, 2)
  assert.equal(g.hp, 80)
  assert.equal(g.score, 200)
  assert.ok(g.walls[0].stones.some((s) => s.chip))
  assert.equal(g.shells, SHELLS)
  assert.ok(g.units.length)
})

test('incoming troops use a destroyed segment as a gap and avoid intact walls', () => {
  const g = start()
  g.units = []
  g.remaining = 1
  g.spawnDelay = 0
  g.masonry.blast(-139, 354, pick(g, -139, 354))
  shoot(g, 0, 260)
  step(g)
  const u = g.units[0]
  assert.ok(u.wall === g.walls[1])
  u.y = 298
  for (let i = 0; i < 15 / STEP && u.y < 390; i++) {
    step(g)
    for (const w of g.walls.filter((w) => w !== g.walls[1] && w.row === 0)) {
      if (u.y >= w.y - w.cap && u.y <= w.y) assert.ok(Math.abs(u.x - w.x) > w.w / 2)
    }
  }
  assert.ok(u.y >= 390)
  assert.equal(u.row, 1)
})

test('shooting the crate or its canopy destroys the entire delivery', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  g.hp = 70
  shoot(g, 0, 620, true)
  advance(g, 6)
  const bomb = g.drops[0]
  assert.equal(bomb.kind, 'bomb')
  const height = bomb.y
  advance(g, 0.5)
  assert.ok(bomb.y > height && !bomb.landed)
  shoot(g, bomb.x, bomb.y)
  assert.equal(g.shells, 2)
  assert.equal(g.drops.length, 0)
  advance(g, 5)
  const health = g.drops[0]
  assert.equal(health.kind, 'health')
  g.aspect = 2
  g.dropScaleY = 0.76
  shoot(g, health.x, health.y - 65 * g.dropScaleY)
  advance(g, 7)
  assert.equal(g.hp, 70)
  assert.equal(g.drops.length, 0)
  assert.equal(g.events.filter((e) => e.type === 'lost').length, 2)
  assert.equal(g.events.filter((e) => e.type === 'supply').length, 0)
})

test('intact supplies deliver automatically on landing, once per crate', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  g.hp = 70
  shoot(g, 0, 620, true)
  advance(g, 11.8)
  assert.equal(g.drops.length, 2)
  assert.equal(g.shells, 2)
  advance(g, 0.4)
  assert.equal(g.shells, 3)
  assert.equal(g.hp, 70)
  assert.equal(g.drops.length, 1)
  advance(g, 6)
  assert.equal(g.hp, 90)
  assert.equal(g.drops.length, 0)
  assert.deepEqual(
    g.events.filter((e) => e.type === 'supply').map((e) => e.label),
    ['+1 BOMB', '+20 HP'],
  )
})

test('full supplies wait after landing, respect limits and expire', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  shoot(g, 0, 200)
  advance(g, 18.2)
  assert.equal(g.drops.length, 2)
  assert.ok(g.drops.every((d) => d.landed))
  g.hp = 90
  step(g)
  assert.equal(g.hp, 100)
  assert.equal(g.events.at(-1).label, '+10 HP')
  assert.equal(g.drops.length, 1)
  advance(g, 1)
  assert.equal(g.drops.length, 0)
  assert.equal(g.shells, 3)
})

test('direct hits destroy even full landed crates, and bombs still cost ammo', () => {
  const g = start()
  g.units = []
  g.spawnDelay = 50
  shoot(g, 0, 200)
  advance(g, 18.2)
  const [bomb, health] = g.drops
  shoot(g, bomb.x, bomb.y, true)
  step(g)
  assert.equal(g.shells, 2)
  assert.equal(g.drops.length, 1)
  shoot(g, health.x, health.y)
  g.hp = 60
  step(g)
  assert.equal(g.hp, 60)
  assert.equal(g.drops.length, 0)
  assert.equal(g.events.filter((e) => e.type === 'lost').length, 2)
})

test('a bullet stopped by a supply crate cannot also hit a soldier behind it', () => {
  const g = start()
  const u = g.units[0]
  g.units = [u]
  g.drops = [{ kind: 'health', x: u.x, y: u.y - 12, age: 3 }]
  shoot(g, u.x, u.y - 12)
  assert.equal(g.drops.length, 0)
  assert.equal(g.score, 0)
  assert.equal(g.units.length, 1)
  assert.equal(g.traces.length, 0)
})

test('the gait alternates legs in depth, turns with the route and bends into cover', () => {
  const g = start()
  const u = g.units[0]
  Object.assign(u, { x: 0, y: 410, phase: Math.PI / 2, yaw: 0 })
  const a = pose(u)
  const foot = (parts) => parts.find((p) => p.mesh.name === 'boot').center
  const head = (parts) => parts.find((p) => p.mesh.name === 'helmet').center
  u.phase += Math.PI
  const b = pose(u)
  assert.ok(foot(a).z < foot(b).z)
  u.yaw = Math.PI / 2
  const c = pose(u)
  assert.ok(foot(c).x > foot(b).x)
  u.hold = 1
  const d = pose(u)
  assert.ok(head(d).y < head(c).y * 0.8)
  for (const { mesh, center, rotation, size, length } of d) {
    for (const [x, y, z] of mesh.vertices) {
      const v = rotate(rotation, x * size, y * length * size, z * size)
      assert.ok(center.y + v.y >= -0.001, mesh.name + ' intersects the floor')
    }
  }
})

test('a shot transfers the animated pose to a jointed rig that recoils, splits, bounces and expires', () => {
  const g = start()
  const u = g.units[0]
  g.units = [u]
  g.spawnDelay = 30
  u.x = 0
  u.y = 630
  const bodies = g.masonry.world.bodies.len()
  const before = pose(u)
  shoot(g, 0, 603)
  const pieces = [...g.masonry.fragments]
  assert.equal(pieces.length, 15)
  assert.equal(g.masonry.world.impulseJoints.len(), 14)
  for (const [i, part] of pieces.entries()) {
    assert.equal(part.mesh, before[i].mesh)
    assert.deepEqual(part.center, before[i].center)
    assert.deepEqual(part.rotation, before[i].rotation)
    assert.ok(part.body.linvel().z < 0)
  }
  assert.equal(g.masonry.world.bodies.len(), bodies + pieces.length)
  assert.equal(pick(g, 0, 603), null)
  assert.ok(pieces.every((p) => p.body.isDynamic() && p.mesh.faces.length && p.life > 0))
  const rising = pieces.find((p) => p.body.linvel().y > 6)
  const height = rising.center.y,
    vy = rising.body.linvel().y
  advance(g, 0.14)
  assert.equal(g.masonry.world.impulseJoints.len(), 0)
  assert.ok(pieces.every((p, i) => p.center.z < before[i].center.z))
  assert.ok(rising.center.y > height && rising.body.linvel().y < vy)
  assert.ok(Math.abs(rising.body.rotation().w) < 0.99)
  let bounced = false
  for (let i = 0; i < 140; i++) {
    const prev = pieces.map((p) => p.body.linvel().y)
    step(g)
    if (pieces.some((p, j) => prev[j] < -2 && p.body.linvel().y > 0.5 && p.center.y < 0.5))
      bounced = true
  }
  assert.ok(bounced)
  assert.ok(pieces.every((p) => p.center.y > 0))
  advance(g, 1)
  assert.equal(g.masonry.fragments.length, pieces.length)
  advance(g, 1.2)
  assert.equal(g.masonry.fragments.length, 0)
  assert.equal(g.masonry.world.bodies.len(), bodies)
})

test('the shot gives the struck helmet or boot an extra impulse', () => {
  const g = start()
  const [a, b] = g.units
  g.units = [a, b]
  for (const [i, u] of g.units.entries()) {
    Object.assign(u, { x: 100 * i, y: 630, yaw: 0, phase: 0 })
    const target = pose(u).find((p) => p.mesh.name === (i ? 'boot' : 'helmet'))
    const scale = scaleAt(target.center.z)
    g.gunDelay = 0
    shoot(g, target.center.x * scale, CENTER + (EYE - target.center.y) * scale)
    const parts = g.masonry.fragments.slice(i * 15)
    assert.equal(parts.length, 15)
    const struck = parts.reduce((a, b) => (a.body.linvel().z < b.body.linvel().z ? a : b))
    assert.equal(struck.mesh.name, target.mesh.name)
  }
})

test('a bomb instantly separates both rigs and throws them away from the blast center', () => {
  const g = start()
  g.units = g.units.slice(0, 2)
  g.units.forEach((u, i) => Object.assign(u, { x: i * 45, y: 645 }))
  shoot(g, 20, 615, true)
  assert.equal(g.masonry.fragments.length, 30)
  assert.equal(g.masonry.world.impulseJoints.len(), 0)
  const vx = (parts) => parts.reduce((sum, p) => sum + p.body.linvel().x, 0) / parts.length
  assert.ok(vx(g.masonry.fragments.slice(0, 15)) < -3)
  assert.ok(vx(g.masonry.fragments.slice(15)) > 3)
  assert.ok(g.masonry.fragments.some((p) => p.body.linvel().y > 13))
  assert.deepEqual(
    g.events.filter((e) => e.type === 'kill').map((e) => e.points),
    [200, 200],
  )
  assert.equal(g.score, 400)
  advance(g, 2.5)
  assert.equal(g.masonry.fragments.length, 30)
  advance(g, 1)
  assert.equal(g.masonry.fragments.length, 0)
})
