import { HORIZON as horizon } from './game.js'

// The sky and ground are deterministic and cached at display resolution.
export function landscape(c, aspect, skyTop = 0) {
  let seed = 554
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function line(points, ink, width, fill) {
    c.beginPath()
    for (const p of points) c.lineTo(...p)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    c.strokeStyle = ink
    c.lineWidth = width
    c.stroke()
  }
  function gradient(y1, y2, stops) {
    const g = c.createLinearGradient(0, y1, 0, y2)
    for (const [pos, color] of stops) g.addColorStop(pos, color)
    return g
  }
  function glow(x, y, w, h, color) {
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, 'transparent')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  c.fillStyle = gradient(0, horizon, [
    [0, '#030714'],
    [0.42, '#09112a'],
    [0.76, '#202059'],
    [1, '#8c4277'],
  ])
  c.fillRect(-600, 0, 1200, horizon + 1)
  glow(0, 248, 540, 110, '#d53ea853')
  for (let i = 0; i < 300; i++) {
    const x = random() * 1200 - 600,
      y = random() * 238,
      size = 0.45 + random() ** 5 * 1.35
    c.fillStyle = 'rgba(188,222,255,' + (0.25 + random() * 0.65) + ')'
    c.fillRect(x, y, size * aspect, size)
    if (random() < 0.043) {
      line(
        [
          [x - 3 * aspect, y],
          [x + 3 * aspect, y],
        ],
        '#c5efffcc',
        0.85,
      )
      line(
        [
          [x, y - 3],
          [x, y + 3],
        ],
        '#c5efffcc',
        0.85 * aspect,
      )
      glow(x, y, 9 * aspect, 9, '#638cff8c')
    }
  }

  // Fit the sun between the mobile HUD and the mountain ridge.
  const sx = 231,
    r = Math.min(71 / Math.max(1, aspect * 0.57), Math.max(30, (228 - skyTop) / 2)),
    sy = Math.min(190, Math.max(168, skyTop + r))
  glow(sx, sy, 3.6 * r * aspect, 2.4 * r, '#ff4a3b70')
  glow(sx, sy, 1.47 * r * aspect, 1.47 * r, '#ff654675')
  c.save()
  c.translate(sx, sy)
  c.scale(r * aspect, r)
  c.beginPath()
  c.arc(0, 0, 1, 0, 2 * Math.PI)
  c.clip()
  c.fillStyle = gradient(-1, 1, [
    [0, '#ffdf79'],
    [0.4, '#ff8c50'],
    [0.72, '#ff4359'],
    [1, '#fb2788'],
  ])
  c.fillRect(-1, -1, 2, 0.77)
  for (let i = 0; i < 10; i++) c.fillRect(-1, -0.196 + i * 0.131, 2, 0.103 - i * 0.009)
  c.restore()

  for (let i = 0; i < 32; i++) {
    const x = random() * 1200 - 600,
      y = 173 + random() * 69
    line(
      [
        [x, y],
        [x + random() * 105, y],
      ],
      '#ff95bc37',
      0.45 + random() * 0.75,
    )
  }

  // Interpolate between chosen peaks, then triangulate successive ridgelines.
  function mountains(heights, top, bottom, ink, outline) {
    const n = heights.length - 1
    let ridge = []
    for (let i = 0; i <= n * 3; i++) {
      const k = Math.floor(i / 3),
        f = (i % 3) / 3
      ridge.push([
        -600 + (i * 400) / n,
        horizon - heights[k] * (1 - f) - (heights[k + 1] || 0) * f - (random() - 0.5) * 9,
      ])
    }
    line(
      [[-601, horizon], ...ridge, [601, horizon]],
      outline,
      1,
      gradient(130, horizon, [
        [0, top],
        [1, bottom],
      ]),
    )
    for (let j = 1; j <= 4; j++) {
      const row = ridge.map(([x, y], i) => [
        x + (i === 0 || i === ridge.length - 1 ? 0 : (random() - 0.5) * 34),
        j === 4 ? horizon : y + ((horizon - y) * (0.65 + random() * 0.65)) / (5 - j),
      ])
      line(row, ink, 0.85)
      for (let i = 1; i < row.length; i++) line([ridge[i - 1], row[i], ridge[i]], ink, 0.83)
      ridge = row
    }
  }
  mountains(
    [
      72, 56, 79, 99, 65, 45, 66, 39, 53, 24, 38, 25, 43, 24, 31, 45, 30, 48, 35, 79, 56, 77, 100, 66,
      56,
    ],
    '#221d50',
    '#18133a',
    '#7352bc91',
    '#ad79ee',
  )
  mountains(
    [58, 84, 65, 47, 30, 48, 24, 16, 34, 21, 8, 15, 24, 9, 14, 27, 19, 40, 65, 39, 53],
    '#101836',
    '#080e26',
    '#355eb0aa',
    '#528cf1',
  )
  mountains(
    [31, 21, 43, 27, 13, 16, 7, 9, 6, 12, 9, 21, 12, 29, 32, 56, 34],
    '#0b1836',
    '#050e20',
    '#1c457fab',
    '#3977a4',
  )

  c.fillStyle = gradient(horizon, 800, [
    [0, '#0a293e'],
    [0.23, '#081c2e'],
    [0.64, '#051222'],
    [1, '#030915'],
  ])
  c.fillRect(-600, horizon, 1200, 800 - horizon)
  glow(0, horizon, 800, 155, '#1a9cb428')
  glow(sx, horizon, 220, 109, '#f144913f')
  const grid = gradient(horizon, 800, [
    [0, '#31cfff00'],
    [0.056, '#31cfff00'],
    [0.14, '#26dbff3c'],
    [0.55, '#16b0df65'],
    [1, '#139dd150'],
  ])
  for (let i = -90; i <= 90; i++)
    line(
      [
        [0, horizon],
        [i * 172, 800],
      ],
      grid,
      0.95,
    )
  for (let i = 0; i < 38; i++) {
    const y = horizon + 571 / (1 + i * 0.247)
    line(
      [
        [-600, y],
        [600, y],
      ],
      grid,
      0.9,
    )
  }
  glow(0, horizon, 780, 35, '#41ebff54')
  line(
    [
      [-600, horizon],
      [600, horizon],
    ],
    '#4acfe2',
    1.3,
  )
}
