import RAPIER from '@dimforge/rapier3d-compat'

export const initPhysics = () => RAPIER.init()

// Screen coordinates are measured from the top center. Positive z points
// toward the turret. Inverse projection gives a world point at a given depth.
const FOCAL = 800,
  EYE = 22,
  CENTER = 140
const scaleAt = (z) => -FOCAL / z
const groundZ = (y) => (-FOCAL * EYE) / (y - CENTER)

function worldPoint(x, y, z) {
  const scale = scaleAt(z)
  return { x: x / scale, y: EYE - (y - CENTER) / scale, z }
}

function rotate(q, x, y, z) {
  const tx = 2 * (q.y * z - q.z * y),
    ty = 2 * (q.z * x - q.x * z),
    tz = 2 * (q.x * y - q.y * x)
  return {
    x: x + q.w * tx + q.y * tz - q.z * ty,
    y: y + q.w * ty + q.z * tx - q.x * tz,
    z: z + q.w * tz + q.x * ty - q.y * tx,
  }
}

// Consistent winding lets the same projected faces drive drawing and picking.
const sides = [
  [4, 5, 7, 6],
  [2, 3, 1, 0],
  [6, 7, 3, 2],
  [0, 1, 5, 4],
  [5, 1, 3, 7],
  [0, 4, 6, 2],
]
// Four alternating corners form a tetrahedron for pointed debris.
const shardSides = [
  [0, 3, 5],
  [0, 6, 3],
  [0, 5, 6],
  [3, 6, 5],
]

function project(stone) {
  const { body, w, h, d } = stone
  const center = body.translation(),
    q = body.rotation()
  stone.center = center
  const vertices = []
  for (let i = 0; i < 8; i++) {
    const v = rotate(q, i & 1 ? w : -w, i & 2 ? h : -h, i & 4 ? d : -d)
    const s = scaleAt(center.z + v.z)
    vertices.push([(center.x + v.x) * s, CENTER + (EYE - center.y - v.y) * s])
  }
  stone.faces = []
  const faces = stone.pointed ? shardSides : sides
  for (let i = 0; i < faces.length; i++) {
    const [a, b, c, e = c] = faces[i].map((j) => vertices[j])
    if ((b[0] - a[0]) * (e[1] - a[1]) >= (b[1] - a[1]) * (e[0] - a[0])) continue
    stone.faces.push({ id: i, points: stone.pointed ? [...a, ...b, ...c] : [...a, ...b, ...c, ...e] })
  }
  const scale = scaleAt(center.z)
  stone.x = center.x * scale
  stone.y = CENTER + EYE * scale
  stone.depth = stone.y + center.y * 0.88 - Math.abs(stone.x) * 0.01
  stone.radius = Math.hypot(w, h, d) * scale * 2
}

function contains(points, x, y) {
  for (let i = 0; i < 8; i += 2) {
    const j = (i + 2) % 8
    if (
      (points[j] - points[i]) * (y - points[i + 1]) >
      (points[j + 1] - points[i + 1]) * (x - points[i]) + 0.01
    )
      return false
  }
  return true
}

export function faceAt(stone, x, y) {
  if (Math.abs(stone.x - x) > stone.radius) return
  return stone.faces.find((f) => contains(f.points, x, y))
}

// Store bullet holes in the hit face's local coordinates so they move with it.
export function markStone(stone, x, y, angle) {
  const face = faceAt(stone, x, y)
  const [a, b, c, d, , , e, f] = face.points
  const det = (c - a) * (f - b) - (d - b) * (e - a)
  const u = ((x - a) * (f - b) - (y - b) * (e - a)) / det
  const v = ((y - b) * (c - a) - (x - a) * (d - b)) / det
  stone.marks.push({ face: face.id, u, v, angle })
}

// Find standing masonry at the runner's destination. Loose fragments and
// fallen bottom courses still intercept rounds, but don't offer a hiding place.
export function covered(wall, x) {
  return wall.stones.some(
    (s) =>
      !s.chip &&
      Math.abs(s.y - wall.base) < wall.cap &&
      s.center.y > s.h * 2.2 &&
      Math.abs(s.x - x) < s.w * scaleAt(s.center.z) + 1,
  )
}

export class Masonry {
  constructor(dt) {
    this.world = new RAPIER.World({ x: 0, y: -24, z: 0 })
    this.world.timestep = dt
    this.world.numSolverIterations = 6
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(100, 1, 120).setTranslation(0, -1, -65).setFriction(0.94),
    )
    this.walls = []
    this.stones = []
    this.fragments = []
    this.active = true
    // The longer center spans have more bricks, with clear lanes at both ends.
    for (const [row, y, cap, courses, spans] of [
      [
        0,
        372,
        6,
        3,
        [
          [-417, 142, 32, 5],
          [-139, 174, 36, 5],
          [139, 174, 36, 5],
          [417, 142, 32, 5],
        ],
      ],
      [
        1,
        477,
        11,
        4,
        [
          [-352, 246, 56, 6],
          [0, 274, 60, 7],
          [352, 246, 56, 6],
        ],
      ],
      [
        2,
        582,
        14,
        3,
        [
          [-207, 224, 50, 5],
          [207, 224, 50, 5],
        ],
      ],
    ]) {
      for (const [x, w, h, columns] of spans)
        this.stack({ row, x, y, w, h, cap, courses, columns, stones: [] })
    }
  }

  stack(wall) {
    this.walls.push(wall)
    const { x, y, w, h, cap, courses, columns } = wall
    const front = groundZ(y),
      scale = scaleAt(front)
    const d = (front - groundZ(y - cap)) / 2
    wall.base = CENTER + EYE * scaleAt(front - d)
    const width = w / columns,
      height = h / courses
    // Alternate full and half bricks at the ends of each course.
    for (let course = 0; course < courses; course++) {
      for (let j = -(course % 2) * 0.5; j < columns; j++) {
        const a = x - w / 2 + Math.max(0, j) * width
        const b = x - w / 2 + Math.min(columns, j + 1) * width
        this.add(
          wall,
          { x: (a + b) / (2 * scale), y: ((course + 0.5) * height) / scale, z: front - d },
          (b - a) / (2 * scale),
          height / (2 * scale),
          d,
        )
      }
    }
  }

  add(wall, p, w, h, d, chip = false) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .setAngularDamping(0.62)
        .setLinearDamping(0.32),
    )
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(w, h, d).setFriction(0.82).setRestitution(0.1).setDensity(2.3),
      body,
    )
    const stone = { wall, body, w, h, d, chip, marks: [] }
    wall.stones.push(stone)
    this.stones.push(stone)
    project(stone)
    return stone
  }

  split(s) {
    const { body, wall, w, h, d, center } = s
    const q = body.rotation(),
      parts = []
    // Quarter the stone in its local frame. Each piece inherits the motion
    // at its center, including the parent stone's angular velocity.
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const v = rotate(q, (i * w) / 2, (j * h) / 2, 0)
        const p = { x: center.x + v.x, y: center.y + v.y, z: center.z + v.z }
        const part = this.add(wall, p, w / 2, h / 2, d, true)
        part.body.setRotation(q, true)
        part.body.setLinvel(body.velocityAtPoint(p), true)
        part.body.setAngvel(body.angvel(), true)
        project(part)
        parts.push(part)
      }
    this.remove(s)
    return parts
  }

  remove(s) {
    this.world.removeRigidBody(s.body)
    s.wall.stones.splice(s.wall.stones.indexOf(s), 1)
    this.stones.splice(this.stones.indexOf(s), 1)
    // A missing support can unsettle a stack even after the solver has slept.
    for (const neighbor of s.wall.stones) neighbor.body.wakeUp()
    this.active = true
  }

  blast(x, y, hit) {
    const origin = worldPoint(x, y, hit ? hit.center.z : groundZ(y))
    let affected = false
    for (const stone of [...this.stones]) {
      const p = stone.center
      const distance = Math.hypot(p.x - origin.x, p.y - origin.y, p.z - origin.z)
      if (distance > 5.8) continue
      // Give the deeper four-course stacks enough rearward impulse to clear a breach.
      const strength = stone.wall.courses === 4 ? 1.45 : 1
      const pieces = !stone.chip && (stone === hit || distance < 2.1) ? this.split(stone) : [stone]
      for (const part of pieces) {
        const { body, center } = part
        const dx = center.x - origin.x,
          dy = center.y - origin.y,
          dz = center.z - origin.z
        const falloff = Math.max(0, 1 - distance / 5.8)
        const push = body.mass() * strength * falloff ** 1.45
        const force = (push * 15) / Math.max(1, Math.hypot(dx, dy, dz))
        body.applyImpulse(
          {
            x: dx * force,
            y: Math.max(0, dy * force * 0.55) + push * 8,
            z:
              dz * force +
              push * (Math.sin(31 * center.x + 17 * center.y) * 14 - 5 - (strength - 1) * 18),
          },
          true,
        )
        body.applyTorqueImpulse({ x: push * 1.9, y: -dx * push, z: push * dx * 1.7 }, true)
      }
      affected = true
    }
    if (affected) this.active = true
    return affected
  }

  scatter(x, feet, height, bomb) {
    const z = groundZ(feet),
      scale = scaleAt(z)
    const count = bomb ? 15 : 11
    // Distribute shards around the runner. Their pattern doesn't consume
    // gameplay randomness, so it cannot change later spawns or airdrops.
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4 + x * 0.13
      const pointed = i % 3 !== 0
      const w = pointed ? 0.25 : 0.37,
        h = pointed ? 0.16 : 0.08,
        d = 0.105
      const speed = (bomb ? 12.5 : 9.6) * (1 + 0.35 * Math.cos(5 * angle))
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(
            x / scale + 0.28 * Math.cos(angle),
            (height * (0.2 + (0.66 * i) / count)) / scale,
            z,
          )
          .setLinvel(
            speed * Math.cos(angle),
            (bomb ? 6.3 : 5) + 6.2 * Math.sin(3 * angle),
            speed * 0.65 * Math.sin(angle),
          )
          .setAngvel({ x: 11 * Math.sin(angle), y: 9 * Math.cos(angle), z: 16 * Math.cos(3 * angle) })
          .setLinearDamping(0.55)
          .setAngularDamping(1.2),
      )
      const collider = pointed
        ? RAPIER.ColliderDesc.convexHull(new Float32Array([-w, -h, -d, w, h, -d, w, -h, d, -w, h, d]))
        : RAPIER.ColliderDesc.cuboid(w, h, d)
      // Light pieces collide with the terrain and blocks, but pass through
      // each other and never enter the bullet hit test.
      this.world.createCollider(
        collider.setCollisionGroups(0x00020001).setDensity(0.025).setRestitution(0.62).setFriction(0.62),
        body,
      )
      const piece = { body, w, h, d, pointed, life: 3.1 + 0.35 * Math.sin(angle), ink: i % 4 }
      project(piece)
      this.fragments.push(piece)
    }
    this.active = true
  }

  step() {
    if (!this.active) return
    this.world.step()
    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const piece = this.fragments[i]
      piece.life -= this.world.timestep
      if (piece.life <= 0) {
        this.world.removeRigidBody(piece.body)
        this.fragments.splice(i, 1)
      } else if (!piece.body.isSleeping()) project(piece)
    }
    this.active = this.fragments.length > 0
    for (const stone of this.stones) {
      if (stone.body.isSleeping()) continue
      project(stone)
      this.active = true
    }
  }

  dispose() {
    this.world.free()
  }
}
