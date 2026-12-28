// Screen coordinates are measured from the top center. Positive z points
// toward the turret. Inverse projection gives a world point at a given depth.
export const FOCAL = 800,
  EYE = 22,
  CENTER = 140
export const scaleAt = (z) => -FOCAL / z
export const groundZ = (y) => (-FOCAL * EYE) / (y - CENTER)

export function worldPoint(x, y, z) {
  const scale = scaleAt(z)
  return { x: x / scale, y: EYE - (y - CENTER) / scale, z }
}

export function rotate(q, x, y, z) {
  const tx = 2 * (q.y * z - q.z * y),
    ty = 2 * (q.z * x - q.x * z),
    tz = 2 * (q.x * y - q.y * x)
  return {
    x: x + q.w * tx + q.y * tz - q.z * ty,
    y: y + q.w * ty + q.z * tx - q.x * tz,
    z: z + q.w * tz + q.x * ty - q.y * tx,
  }
}

export function multiply(a, b) {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  }
}
