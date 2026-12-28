import { groundZ, scaleAt, rotate, multiply } from './space.js'

// Each section is [height, half width, half depth, forward offset].
// The same vertices define the vector surface and the convex physics hull.
function armor(name, sections, cut = 0.62) {
  const vertices = [],
    faces = []
  for (const [y, w, d, z = 0] of sections) {
    const n = vertices.length
    for (const [a, b] of [
      [-cut, 1],
      [cut, 1],
      [1, cut],
      [1, -cut],
      [cut, -1],
      [-cut, -1],
      [-1, -cut],
      [-1, cut],
    ]) {
      vertices.push([a * w, y, z + b * d])
    }
    if (!n) continue
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      faces.push([n - 8 + i, n - 8 + j, n + j, n + i])
    }
  }
  const ring = Array.from({ length: 8 }, (_, i) => i)
  faces.push(
    ring.map((i) => vertices.length - 8 + i),
    ring.reverse(),
  )
  return { name, vertices, faces }
}

const helmet = armor('helmet', [
  [-6, 4.4, 4.5, 1],
  [-1.4, 6.6, 6.7],
  [1.6, 6.9, 7.2],
  [5.6, 4.5, 4.7, -0.7],
  [6.6, 2.5, 3, -1],
])
const chest = armor('chest', [
  [-9, 5.4, 4],
  [4, 9, 5.8],
  [9, 6.2, 4],
])
const belt = armor('belt', [
  [-3, 5.2, 3.7],
  [2.6, 7, 4.3],
])
const pack = armor('pack', [
  [-7, 5.6, 2.8],
  [5, 5.8, 3.1],
  [7, 4.4, 2.2],
])
const arm = armor('upper arm', [
  [-0.5, 2.2, 2.3],
  [0.25, 3.5, 3.5],
  [0.5, 2.8, 3],
])
const sleeve = armor('forearm', [
  [-0.5, 2, 2.2],
  [0.5, 2.6, 2.7],
])
const thigh = armor('thigh', [
  [-0.5, 2.45, 2.65],
  [0.5, 3.4, 3.8],
])
const shin = armor('shin', [
  [-0.5, 1.9, 2],
  [0.29, 2.65, 2.8],
  [0.5, 2.55, 3.1, 0.7],
])
const boot = armor('boot', [
  [-1.9, 2.5, 4.4, 1.6],
  [0.3, 2.5, 4.2, 1.6],
  [2, 2.1, 2.3],
])
// Side profile of a carbine with a raised sight, magazine, stock and muzzle.
function carbine() {
  const profile = [
    [-1, -13],
    [-1, -6],
    [-5, -4],
    [-5, -1],
    [-1, 0],
    [-1, 6],
    [0, 6],
    [0, 14],
    [2, 14],
    [2, 6],
    [3, 6],
    [3, 0],
    [4, 0],
    [4, -4],
    [2, -4],
    [2, -13],
  ]
  const vertices = [-1.35, 1.35].flatMap((x) => profile.map(([y, z]) => [x, y, z]))
  const ring = profile.map((_, i) => i),
    n = ring.length
  const faces = ring.map((i) => {
    const j = (i + 1) % n
    return [i, j, j + n, i + n]
  })
  faces.push(
    ring.map((i) => i + n),
    ring.reverse(),
  )
  return { name: 'rifle', vertices, faces }
}
const rifle = carbine()
const yaw = (a) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
const pitch = (a) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) })

const crouchAmount = (u) => u.duck ?? (u.hold > 0 ? 1 : 0)
const standingHeight = (u) => 36 + (u.y - 300) * 0.101
export function soldierHeight(u) {
  return standingHeight(u) * (1 - 0.29 * crouchAmount(u))
}

// Convert the projected route into a world-space heading for the pelvis.
export function heading(u) {
  const z = groundZ(u.y),
    target = groundZ(u.ty)
  return Math.atan2(u.tx / scaleAt(target) - u.x / scaleAt(z), target - z)
}

export function pose(u) {
  const parts = []
  const z = groundZ(u.y),
    scale = scaleAt(z)
  const size = standingHeight(u) / (64 * scale)
  const facing = yaw(u.yaw ?? 0)
  const local = ([x, y, z]) => rotate(facing, x * size, y * size, z * size)
  const origin = { x: u.x / scale, y: 0, z }
  function point(p) {
    const r = local(p)
    return { x: origin.x + r.x, y: r.y, z: origin.z + r.z }
  }
  function add(mesh, p, q, parent, joint, length = 1) {
    const part = {
      mesh,
      center: point(p),
      rotation: multiply(facing, q),
      size,
      length,
      parent,
      joint: joint && point(joint),
    }
    parts.push(part)
    return part
  }
  // Rotate a segment's long axis (+Y) from its distal end to its socket.
  function link(mesh, a, b, parent) {
    const dx = a[0] - b[0],
      dy = a[1] - b[1],
      dz = a[2] - b[2]
    const length = Math.hypot(dx, dy, dz),
      n = Math.hypot(dx, dz, length + dy)
    const q = n < 1e-6 ? pitch(Math.PI) : { x: dz / n, y: 0, z: -dx / n, w: (length + dy) / n }
    return add(
      mesh,
      a.map((v, i) => (v + b[i]) / 2),
      q,
      parent,
      a,
      length,
    )
  }
  const crouch = crouchAmount(u)
  const stride = Math.sin(u.phase) * (1 - crouch)
  const hip = 29 - 13.6 * crouch - 2.4 * stride * stride
  const twist = 0.22 * stride
  const lean = 0.23 + 0.31 * crouch + 0.04 * Math.cos(2 * u.phase) * (1 - crouch)
  const torso = multiply(yaw(twist), pitch(lean))
  const base = add(belt, [0, hip, 0], yaw(-twist))
  const spine = (x, y, z = 0) => {
    const v = rotate(torso, x, y, z)
    return [v.x, hip + v.y, v.z]
  }
  const body = add(chest, spine(0, 11), torso, base, spine(0, 2))
  add(pack, spine(0, 11, -7), torso, body, spine(0, 11, -5))
  add(helmet, spine(0, 26, 1.5), yaw(twist * 0.45), body, spine(0, 20))
  // The hands follow opposite ends of the same rigid rifle as the shoulders twist.
  const grip = spine(-1, 12, 12),
    gunTurn = twist + 0.55
  const gunPoint = (d) => [grip[0] + Math.sin(gunTurn) * d, grip[1], grip[2] + Math.cos(gunTurn) * d]
  add(rifle, grip, yaw(gunTurn), body, gunPoint(-10))
  for (const side of [-1, 1]) {
    const shoulder = spine(8.6 * side, 16)
    const elbow = spine(10 * side, 5, side < 0 ? 0 : 5)
    const upper = link(arm, shoulder, elbow, body)
    link(sleeve, elbow, gunPoint(side < 0 ? -5 : 5.5), upper)
    const x = side * 4.4
    const lift = 10 * Math.max(0, side * Math.cos(u.phase)) * (1 - crouch)
    const ankle = [x * 1.18, 3.1 + lift, side * stride * 11.8 + (side * 8.2 + 3.8) * crouch]
    // Equal-length thigh and shin meet at the forward intersection of two circles.
    const reach = hip - ankle[1],
      step = ankle[2],
      distance = Math.hypot(reach, step)
    const bend = Math.sqrt(Math.max(0, 14.3 ** 2 - distance ** 2 / 4)) / distance
    const knee = [x + side * (1.4 + 2 * crouch), hip - reach / 2 + step * bend, step / 2 + reach * bend]
    const leg = link(thigh, [x, hip, 0], knee, base)
    const lower = link(shin, knee, ankle, leg)
    add(boot, [ankle[0], ankle[1] - 1.1, ankle[2]], pitch(0.07 * lift), lower, ankle)
  }
  return parts
}
