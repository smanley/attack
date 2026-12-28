import RAPIER from '@dimforge/rapier3d-compat'
import { rotate, scaleAt, groundZ, EYE, CENTER, FOCAL } from './space.js'
import { pose, soldierHeight } from './infantry.js'

// Rapier joint sockets are relative to each body's center and orientation.
function socket(part, p) {
  const { rotation: q, center: c } = part
  return rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, p.x - c.x, p.y - c.y, p.z - c.z)
}

function release(part) {
  const { body, kick, spin } = part
  const v = body.linvel()
  body.setLinvel({ x: v.x + kick.x, y: v.y + kick.y, z: v.z + kick.z }, true)
  body.setAngvel(spin, true)
}

function depth(part) {
  const p = part.center
  part.depth = CENTER + EYE * scaleAt(p.z) + p.y * 0.88
}

export function breakApart(world, u, x, y, bomb, aspect) {
  const parts = pose(u)
  const scale = scaleAt(groundZ(u.y))
  const dx = (u.x - x) / aspect,
    dy = u.y - soldierHeight(u) / 2 - y
  const distance = Math.hypot(dx, dy)
  const power = bomb ? 1 - 0.004 * distance : 1
  const speed = bomb ? 15 * power : 12
  const run = u.hold ? 0 : Math.min(4, u.velocity || 0) * 0.55
  // A bullet drives the rig downrange. A blast also pushes away from its center.
  const vx = run * Math.sin(u.yaw) + speed * (bomb ? dx / (distance + 15) : u.x / 1050)
  const vz = run * Math.cos(u.yaw) - speed * (bomb ? 0.83 - (0.53 * dy) / (distance + 15) : 1)
  const vy = bomb ? 10 * power : 6
  let closest = Infinity,
    struck
  for (const [i, part] of parts.entries()) {
    const { mesh, center: p, rotation, size, length, parent, joint } = part
    const vertices = mesh.vertices.flatMap(([a, b, c]) => [a * size, b * size * length, c * size])
    const collider = RAPIER.ColliderDesc.convexHull(new Float32Array(vertices))
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .setRotation(rotation)
        .setLinvel(vx, vy, vz)
        .setLinearDamping(0.52)
        .setAngularDamping(1.1)
        .setCcdEnabled(true),
    )
    // Hit debris collides with the ground and masonry. Adjacent armor can
    // separate cleanly without overlapping sockets kicking the pieces apart.
    world.createCollider(
      collider.setCollisionGroups(0x00020001).setDensity(0.12).setRestitution(0.48).setFriction(0.7),
      body,
    )
    part.body = body
    part.origin = u.x
    part.age = 0
    const angle = 2.4 * i + u.x * 0.13 + u.phase
    part.life = 3.12 + 0.28 * Math.sin(angle)
    const separation = bomb ? 9 * power : 4.8
    const projection = scaleAt(p.z)
    const impact = Math.hypot(p.x * projection - u.x + dx, CENTER + (EYE - p.y) * projection - y)
    if (impact < closest) {
      closest = impact
      struck = body
    }
    const hit = Math.max(0, 1 - impact / (size * scale * 18))
    part.kick = {
      x: separation * (Math.cos(angle) + (0.35 * (p.x * scale - u.x)) / (size * scale * 12)),
      y: separation * (Math.sin(angle * 3) * 0.74 + 0.25) + hit * 2,
      z: separation * Math.sin(angle) - hit * (bomb ? 3 : 5),
    }
    const spin = (bomb ? 16 : 10) + hit * 6
    part.spin = {
      x: -spin * (0.45 + Math.sin(angle)),
      y: spin * Math.cos(angle),
      z: spin * Math.sin(3 * angle),
    }
    if (parent && !bomb) {
      // Keep the struck pose together for the first few frames of recoil.
      const data = RAPIER.JointData.spherical(socket(parent, joint), socket(part, joint))
      part.constraint = world.createImpulseJoint(data, parent.body, body, true)
      part.detach = 0.045 + 0.055 * (1 - hit) + 0.018 * Math.cos(angle)
    } else release(part)
    depth(part)
  }
  if (!bomb) {
    // The nearest link takes the bullet impulse before its sockets give way.
    const impulse = 6 * struck.mass()
    struck.applyImpulse({ x: (impulse * x) / FOCAL, y: impulse * 0.4, z: -impulse }, true)
  }
  return parts
}

export function stepParts(world, parts) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]
    part.age += world.timestep
    part.life -= world.timestep
    if (part.life <= 0) {
      world.removeRigidBody(part.body)
      parts.splice(i, 1)
      continue
    }
    if (part.constraint && part.age >= part.detach) {
      world.removeImpulseJoint(part.constraint, true)
      part.constraint = null
      release(part)
    }
    if (!part.body.isSleeping()) {
      part.center = part.body.translation()
      part.rotation = part.body.rotation()
      depth(part)
    }
  }
}
