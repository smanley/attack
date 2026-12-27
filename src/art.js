import { soldierHeight } from './game.js'

// Small vector primitives shared by the field, infantry and weapon.
export function path(c, pts, ink, width = 1, fill) {
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  if (fill) {
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  if (ink) {
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke()
  }
}

export function ring(c, x, y, r, ink, width, fill) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  c.strokeStyle = ink
  c.lineWidth = width
  c.stroke()
}

export function block(c, stone) {
  for (const { points: p, id } of stone.faces) {
    const top = id === 2,
      front = id === 0
    const fill = top ? '#11577b' : front ? '#082845' : '#041a30'
    const edge = stone.chip ? '#31a7cd' : top ? '#63eeff' : front ? '#2ed5fa' : '#20a4d0'
    path(c, p, edge, stone.chip ? 0.89 : 1.12, fill)
    if (front && !stone.chip) {
      // Narrow inset highlights along the upper edges.
      const [a, b, d, e, f, g, h, i] = p
      path(
        c,
        [h, i, f, g, f + (d - f) * 0.29, g + (e - g) * 0.29, h + (a - h) * 0.29, i + (b - i) * 0.29],
        null,
        0,
        '#2c97cc20',
      )
    }
    if (!stone.marks.length) continue
    if (front && stone.marks.length >= 6) {
      const [a, b, d, e, f, g, h, i] = p
      const point = (u, v) => [a + (d - a) * u + (h - a) * v, b + (e - b) * u + (i - b) * v]
      path(
        c,
        [...point(0.33, 0), ...point(0.52, 0.36), ...point(0.44, 0.64), ...point(0.65, 1)],
        '#ffbd77',
        1.2,
      )
      if (stone.marks.length >= 8)
        path(c, [...point(0.52, 0.36), ...point(0.73, 0.5), ...point(1, 0.31)], '#ffbd77', 1)
    }
    for (const m of stone.marks) {
      if (m.face !== id) continue
      c.save()
      c.translate(
        p[0] + (p[2] - p[0]) * m.u + (p[6] - p[0]) * m.v,
        p[1] + (p[3] - p[1]) * m.u + (p[7] - p[1]) * m.v,
      )
      c.rotate(m.angle)
      path(
        c,
        [-5, -1, -2, -1, -1, -3, 1, -2, 5, -4, 3, 0, 4, 3, 1, 2, -2, 4, -2, 1],
        '#8ecbe0',
        0.85,
        '#010712',
      )
      c.restore()
    }
  }
}

// Join two offset polygon loops with triangular faces. The shock front
// expands to the blast radius while the crater stays flat on the grid.
function loop(n, radius, offset = 0, rough = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + offset) * 2 * Math.PI) / n
    const r = radius * (1 + rough * Math.sin(17 * i))
    return [r * Math.cos(a), r * Math.sin(a)]
  })
}

function facets(c, outer, inner, edge, light, shade) {
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length
    path(c, [...outer[i], ...outer[j], ...inner[i]], edge, 1, light)
    path(c, [...inner[i], ...outer[j], ...inner[j]], edge, 0.9, shade)
  }
}

export function blastWave(c, radius, fraction) {
  const r = radius * (1 - (1 - fraction) ** 4)
  if (r < 1) return
  c.lineJoin = 'miter'
  const outer = loop(16, r)
  const inner = loop(16, r * (0.67 + 0.19 * fraction), 0.5, 0.07)
  path(c, outer.flat(), '#ffda78', 2.3, '#ff712514')
  facets(c, outer, inner, '#ffb34c', '#ff902c42', '#ff63152b')
  path(c, inner.flat(), '#ff8629', 1.5, '#ff772509')
  for (let i = 0; i < 16; i += 2) {
    const [x, y] = outer[i]
    path(c, [x, y, x * 1.1, y * 1.1], '#ffdb8c', 1.5)
  }
}

export function groundTrace(c, m, aspect) {
  c.save()
  const fade = 1 - m.age / m.life
  const size = 0.62 + (m.y - 250) / 540
  c.translate(m.x, m.y)
  c.scale(size, size)
  if (m.shell) {
    c.scale(1, 0.39 * Math.min(1, 1.8 / aspect))
    c.rotate(Math.sin(m.x + m.y) * 2)
    c.lineJoin = 'miter'
    c.globalAlpha = fade ** 0.55
    c.miterLimit = 2.5
    // Seed the fractures by impact location so each scar holds its shape as it fades.
    let seed = (Math.imul(Math.round(m.x * 16), 73856093) ^ Math.round(m.y * 16)) >>> 0
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    const rim = [],
      pit = []
    for (let i = 0; i < 22; i++) {
      const angle = ((i + random() * 0.6) * Math.PI) / 11
      const x = Math.cos(angle),
        y = Math.sin(angle)
      const r = i % 2 ? 27 + random() * 10 : 43 + random() * 21
      const inner = r * (0.5 + random() * 0.24)
      rim.push([r * x, r * y])
      pit.push([inner * x, inner * y])
      if (i % 4 || random() < 0.18) continue
      c.save()
      c.rotate(angle)
      c.translate(r - 2, 0)
      const bend = (random() > 0.5 ? 1 : -1) * (5 + random() * 6)
      path(c, [0, 0, 9, bend, 15, bend * 0.4, 24 + random() * 12, bend * 1.7], '#af6038', 1.5)
      path(c, [9, bend, 12, bend * 2, 21, bend * 2.2], '#89442d', 1.2)
      c.restore()
    }
    path(c, rim.flat(), '#c4733e', 1.7, '#030814')
    facets(c, rim, pit, '#9b5031', '#49202a', '#1d1621')
    path(c, pit.flat(), '#e18540', 1.6, '#000000')
    c.globalAlpha = fade * Math.exp(-m.age * 0.76)
    path(c, [...pit.flat(), ...pit[0]], '#ffce64', 2.5)
  } else {
    c.globalAlpha = fade
    c.rotate(0.22 * Math.sin(m.x * 7 + m.y))
    path(
      c,
      [-3, 0, -1.6, -1.6, 1.2, -1.8, 3, -0.4, 2, 1.2, -0.8, 1.8, -2.6, 0.9],
      '#af855a',
      0.85,
      '#01050b',
    )
    path(c, [-2.5, -0.4, -1.6, -1.6, 0.5, -1.7], '#ffcf83', 0.9)
  }
  c.restore()
}

const shardColors = ['#ffb264', '#ff6148', '#ff433c', '#ffd08a']
export function fragment(c, piece) {
  c.globalAlpha = Math.min(1, piece.life / 0.85)
  for (const { points, id } of piece.faces) {
    path(c, points, shardColors[piece.ink], 1.15, id % 2 ? '#7f1d23' : '#381421')
  }
  c.globalAlpha = 1
}

function canopy(c, ink, wire, tones) {
  // Each band shares vertices with the next. Alternating light and dark
  // panels emphasize folds even when the canopy is only a few pixels tall.
  const crown = [
    [0, -88],
    [17, -84],
    [32, -75],
    [41, -62],
    [43, -48],
  ]
  const ridge = [
    [0, -74],
    [11, -74],
    [24, -70],
    [34, -60],
    [43, -48],
  ]
  const skirt = [
    [0, -46],
    [12, -51],
    [21, -46],
    [33, -51],
    [43, -48],
  ]
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    path(c, [0, -46, 12, -19, 21, -46], wire, 1.15)
    path(c, [33, -51, 17, -17, 43, -48], ink, 1.15)
    for (let i = 0; i < 4; i++) {
      const j = i + 1
      const a = crown[i],
        b = crown[j],
        d = ridge[i],
        e = ridge[j]
      const l = skirt[i],
        r = skirt[j]
      path(c, [...a, ...b, ...d], wire, 0.95, tones[1])
      if (i < 3) path(c, [...b, ...e, ...d], wire, 0.95, tones[2])
      path(c, [...d, ...e, ...l], wire, 1, tones[i % 2 ? 0 : 2])
      if (i < 3) path(c, [...e, ...r, ...l], wire, 1, tones[i % 2 ? 1 : 0])
    }
    path(c, [...crown.flat(), ...skirt.slice(0, -1).reverse().flat()], ink, 1.75)
    path(c, [0, -88, 11, -74, 21, -46], ink, 1.4)
    path(c, [17, -84, 24, -70, 33, -51], ink, 1.1)
    c.restore()
  }
  path(c, [0, -88, 0, -46], ink, 1.2)
}

export function supply(c, drop, aspect) {
  const health = drop.kind === 'health'
  const ink = health ? '#7affde' : '#ffda77'
  const wire = health ? '#31d8b3' : '#ffa637'
  const tones = health ? ['#061f2b', '#12695d', '#0a3c42'] : ['#251922', '#955024', '#513022']
  c.save()
  c.translate(drop.x, drop.y)
  c.scale(Math.min(2, Math.max(0.84, aspect)), Math.max(0.76, Math.min(1, 2 / aspect)))
  c.globalAlpha = Math.min(1, 14 - drop.age)
  c.lineJoin = 'miter'
  if (!drop.landed) {
    c.rotate(0.08 * Math.cos(drop.age * 1.28))
    canopy(c, ink, wire, tones)
  } else {
    path(c, [-28, 18, -14, 13, 16, 13, 28, 18, 14, 23, -16, 23], wire, 1, '#071121')
    c.translate(0, -2 + Math.sin(4 * drop.age) * 1.5)
  }
  // Cut corners and a pitched lid frame the individual supply insignia.
  path(c, [-23, -11, -15, -19, 15, -19, 23, -11, 23, 11, 15, 17, -15, 17, -23, 11], ink, 1.7, tones[0])
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    path(c, [0, -19, 15, -19, 12, -12, 0, -12], wire, 1, tones[1])
    path(c, [0, -19, 12, -12, 0, -12], ink, 0.85, tones[2])
    path(c, [15, -19, 23, -11, 14, -7, 12, -12], ink, 1, tones[2])
    path(c, [14, -7, 23, -11, 23, 11, 14, 9], wire, 1, tones[0])
    path(c, [14, -7, 23, 0, 14, 9], ink, 1, tones[1])
    path(c, [14, 9, 23, 11, 15, 17, 10, 13], ink, 1, tones[2])
    path(c, [15, 17, 0, 17, 0, 13, 10, 13], wire, 1, tones[1])
    c.restore()
  }
  path(c, [-12, -12, 12, -12, 14, -7, 14, 9, 10, 13, -10, 13, -14, 9, -14, -7], ink, 1.2, '#040d1c')
  if (health) {
    path(
      c,
      [-10, -3, -3, -3, -3, -10, 3, -10, 3, -3, 10, -3, 10, 3, 3, 3, 3, 10, -3, 10, -3, 3, -10, 3],
      ink,
      1.55,
      tones[1],
    )
    path(c, [-10, -3, 0, 0, 3, -10, 3, -3, 0, 0, 10, 3], wire, 1)
    path(c, [-3, 10, 0, 0, -10, 3], ink, 1.1)
  } else {
    path(c, [-10, 0, -6, -5, 0, -6, 6, -2, 7, 5, 2, 10, -5, 10, -10, 5], ink, 1.6, tones[2])
    path(c, [-10, 0, -4, 1, 0, -6, 2, 3, -4, 1, -5, 10, 2, 3, 7, 5], wire, 1.1)
    path(c, [2, -5, 4, -8, 7, -7, 9, -10], ink, 1.8)
  }
  c.restore()
}

export function soldier(c, u, aspect) {
  const gait = Math.sin(u.phase),
    h = soldierHeight(u)
  c.save()
  c.translate(u.x, u.y)
  c.scale((h / 52) * u.face * aspect, h / 52)
  c.fillStyle = '#000918b0'
  c.beginPath()
  c.ellipse(0, 0, 19, 2.5, 0, 0, Math.PI * 2)
  c.fill()
  const hot = '#ff634e',
    light = '#ffab79',
    far = '#ff423e',
    dark = '#160e20'
  const hip = -23 + Math.abs(gait) * 2
  c.lineJoin = 'miter'
  c.miterLimit = 3
  // Angular tapered limbs and lit joints keep the run readable at a distance.
  function limb(x, y, X, Y, width, color) {
    const a = Math.atan2(Y - y, X - x),
      dx = width * Math.sin(a),
      dy = -width * Math.cos(a)
    path(
      c,
      [x + dx, y + dy, X + dx * 0.6, Y + dy * 0.6, X - dx * 0.6, Y - dy * 0.6, x - dx, y - dy],
      color,
      1.45,
      dark,
    )
  }
  for (const side of [-1, 1]) {
    const foot = gait * side * 15 - 2
    const lift = 3.8 * (1 + Math.cos(u.phase) * side)
    const knee = foot * 0.44 + 4 + lift * 0.37,
      ky = -12 - lift * 0.74
    const ink = side > 0 ? hot : far
    limb(-3, hip, knee, ky, 3.15, ink)
    limb(knee, ky, foot, -3 - lift, 2.3, ink)
    path(
      c,
      [foot - 2, -5 - lift, foot - 2, -1 - lift, foot + 5, -1 - lift, foot + 2, -4 - lift],
      ink,
      1.45,
      dark,
    )
    path(c, [knee - 2, ky - 1, knee + 0.5, ky - 2, knee + 2, ky + 1], light, 1.4)
  }
  c.translate(-1, hip + 23)
  c.shadowColor = '#ff3020'
  c.shadowBlur = 3
  path(c, [-7, -37, -11, -35, -13, -26, -8, -26], far, 1.5, dark)
  path(c, [-7, -37, 2, -40, 9, -34, 4, -23, -7, -22, -9, -28], hot, 1.85, dark)
  path(c, [-7, -37, 1, -31, 9, -34, 2, -27, -7, -22], far, 1.25)
  path(c, [-3, -43, 0, -50, 7, -52, 13, -48, 14, -43, 10, -38, 3, -37], hot, 1.65, dark)
  c.shadowBlur = 0
  path(c, [-3, -43, 4, -45, 13, -45, 7, -52, 4, -45, 3, -38], light, 1.32)
  path(c, [6, -42, 13, -42], '#ffde94', 2.1)
  path(c, [9, -33, 23, -33, 23, -30, 17, -30, 19, -25, 16, -25, 13, -30, 4, -29], hot, 1.42, dark)
  path(c, [23, -32, 29, -32, 29, -34], light, 1.45)
  limb(-5, -35, -6, -27, 2.7, hot)
  limb(-6, -27, 7, -31, 2.2, light)
  path(c, [9, -28, 13, -27, 15, -30], light, 1.7)
  c.restore()
}
