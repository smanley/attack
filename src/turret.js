import { path, ring } from './art.js'

const neon = '#55ffdb',
  mid = '#1fbea9',
  deep = '#0b3941',
  dark = '#041624',
  gold = '#ffba50'

// Draw in gun-local coordinates, mirrored where the armor is symmetrical.
export const GUN_SIZE = 0.82
export function turret(c, angle, recoil, flash, scale, length) {
  c.save()
  c.translate(0, 789)
  c.scale(scale, 1)
  const panel = (points, fill = dark, edge = mid, width = 1.4) => path(c, points, edge, width, fill)
  function mirror(draw) {
    for (const s of [1, -1]) {
      c.save()
      c.scale(s, 1)
      draw(s)
      c.restore()
    }
  }
  panel([-232, 15, -206, -12, -101, -36, 101, -36, 206, -12, 232, 15], '#092934')
  if (scale < 1.15)
    mirror(() => {
      panel([116, -23, 215, -46, 245, -29, 265, 15, 85, 15])
      panel([116, -23, 215, -46, 226, -37, 119, -12], deep)
      for (let j = 0; j < 5; j++) {
        const x = 163 + j * 12,
          y = -15 - j * 2.6
        path(c, [x, y, x + 14, y + 28], '#126670', 4)
      }
    })
  c.rotate(angle)
  c.scale(GUN_SIZE, length * GUN_SIZE)
  c.translate(0, recoil)
  // Receiver and ammunition feed.
  panel([-105, 40, -105, -22, -68, -52, 68, -52, 105, -22, 105, 40], deep, neon)
  mirror((s) => {
    panel([48, 30, 55, -53, 78, -61, 104, -55, 118, -30, 118, 30], dark, neon)
    panel([78, -61, 104, -55, 118, -30, 92, -35], deep)
    panel([92, -35, 118, -30, 118, 30, 92, 30], '#082531')
    panel([58, -46, 78, -52, 85, -36, 85, 32, 58, 32], deep)
    for (let i = 0; i < 6; i++) path(c, [62, -34 + i * 8, 80, -38 + i * 8], s === -1 ? gold : neon, 3.2)
    panel([33, -12, 35, -53, 44, -62, 57, -61, 63, -47, 63, 36, 34, 42], dark, neon)
    panel([36, -53, 44, -62, 57, -61, 51, -51], deep)
    path(c, [51, -51, 51, 28], mid, 1)
    ring(c, 44, -35, 3.8, mid, 1.4, dark)
  })
  // Foreshortened faceted barrel with bands and cooling slots.
  function sleeve(y, y2, w, w2, fill, edge = neon) {
    panel(
      [
        -w,
        y,
        -w * 0.52,
        y - 5,
        w * 0.52,
        y - 5,
        w,
        y,
        w2,
        y2,
        w2 * 0.5,
        y2 - 7,
        -w2 * 0.5,
        y2 - 7,
        -w2,
        y2,
      ],
      fill,
      edge,
    )
    mirror(() => path(c, [w * 0.52, y - 5, w2 * 0.5, y2 - 7], mid, 1.1))
  }
  sleeve(-133, -47, 14, 29, dark)
  sleeve(-143, -129, 15, 16, deep)
  sleeve(-126, -122, 16.5, 17, '#174e53')
  sleeve(-111, -75, 20, 26, deep)
  for (let i = 0; i < 4; i++) {
    const y = -108 + i * 8
    path(c, [-7 - i, y, 7 + i, y], '#010e19', 4.4)
    path(c, [-7 - i, y + 2, 7 + i, y + 2], mid, 1)
  }
  sleeve(-75, -66, 27, 28, '#136061')
  sleeve(-60, -42, 31, 34, deep)
  sleeve(-42, 60, 34, 46, dark)
  panel([-12, 26, -11, -33, 11, -33, 12, 26], '#0c363c')
  path(c, [-6, -21, 0, -26, 6, -21, 0, -16, -6, -21], gold, 1.8)
  if (flash > 0) {
    c.globalAlpha = flash
    c.shadowColor = '#ff9900'
    c.shadowBlur = 24
    panel([-10, -147, -30, -177, -9, -165, -3, -206, 7, -169, 33, -186, 10, -147], '#fff7c0', gold)
  }
  c.restore()
}
