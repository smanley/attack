import { rotate, scaleAt, EYE, FOCAL, CENTER } from './space.js'
import { pose, soldierHeight } from './infantry.js'
import { path } from './art.js'

// Shared edges become silhouette strokes when just one adjacent face is visible.
function adjacency(mesh) {
  const edges = new Map()
  mesh.faces.forEach((face, i) => {
    let a = face[face.length - 1]
    for (const b of face) {
      const key = Math.min(a, b) * mesh.vertices.length + Math.max(a, b)
      if (edges.has(key)) edges.get(key).second = i
      else edges.set(key, { a, b, first: i })
      a = b
    }
  })
  return [...edges.values()]
}

function drawPart(c, part, aspect, origin) {
  const { mesh, center, rotation, size, length } = part
  const pts = mesh.vertices.map(([x, y, z]) => {
    const p = rotate(rotation, x * size, y * size * length, z * size)
    const scale = scaleAt(center.z + p.z)
    return [
      origin + ((center.x + p.x) * scale - origin) * aspect,
      CENTER + (EYE - center.y - p.y) * scale,
    ]
  })
  const helmet = mesh.name === 'helmet',
    gun = mesh.name === 'rifle'
  const edge = Math.max(0.92, Math.min(1.55, size * scaleAt(center.z) * 1.44))
  const visible = mesh.faces.map((face, i) => {
    let area = 0,
      prev = pts[face[face.length - 1]]
    for (const v of face) {
      const next = pts[v]
      area += prev[0] * next[1] - prev[1] * next[0]
      prev = next
    }
    if (area >= 0) return false
    const visor = helmet && (i === 8 || i === 9 || i === 15)
    const top = i === mesh.faces.length - 2
    const front = i % 8 === 0
    const fill = visor ? '#fff49a' : gun ? '#271727' : top ? '#a23332' : front ? '#571d2b' : '#240f20'
    c.beginPath()
    for (const v of face) c.lineTo(...pts[v])
    c.closePath()
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = visor ? '#ffcc63' : helmet ? '#ff6347' : '#d63736'
    c.lineWidth = edge * (visor ? 0.9 : 0.49)
    c.stroke()
    if (mesh.name === 'chest' && i === 0) {
      const [a, b, d, e] = face.map((v) => pts[v])
      path(
        c,
        [...e, (a[0] + b[0] + d[0] + e[0]) / 4, (a[1] + b[1] + d[1] + e[1]) / 4, ...d],
        '#ffac68',
        edge,
      )
    }
    return true
  })
  mesh.edges ??= adjacency(mesh)
  c.beginPath()
  for (const { a, b, first, second } of mesh.edges) {
    if (visible[first] === visible[second]) continue
    c.moveTo(...pts[a])
    c.lineTo(...pts[b])
  }
  c.strokeStyle = gun ? '#ffb574' : helmet ? '#ff7954' : '#ff543e'
  c.lineWidth = gun ? edge * 0.88 : edge
  c.stroke()
}

export function soldier(c, u, aspect) {
  const parts = pose(u)
  c.fillStyle = '#000918bf'
  c.beginPath()
  c.ellipse(u.x, u.y, soldierHeight(u) * 0.33 * aspect, 2.6, 0, 0, Math.PI * 2)
  c.fill()
  // Sort along the sightline, including the oblique view near the edges.
  for (const p of parts) {
    const { x, y, z } = p.center
    p.depth = z + (y * (u.y - CENTER) - x * u.x) / FOCAL
  }
  parts.sort((a, b) => a.depth - b.depth)
  for (const part of parts) drawPart(c, part, aspect, u.x)
}

export function fragment(c, part, aspect) {
  c.globalAlpha = Math.min(1, part.life / 0.85)
  const x = part.center.x * scaleAt(part.center.z)
  const origin = part.origin + (x - part.origin) * Math.min(1, part.age * 6)
  drawPart(c, part, aspect, origin)
  c.globalAlpha = 1
}
