// Single-stroke glyphs on a 7 by 10 grid. Cache the complete label so its
// outline, glow and bright center all follow exactly the same lines.
const glyphs = {
  '+': 'M0 5H7M3.5 1.5V8.5',
  0: 'M2 0H5L7 2V8L5 10H2L0 8V2Z M.5 8.5L6.5 1.5',
  1: 'M1 2.5L4 0V10M1 10H7',
  2: 'M0 2L2 0H5L7 2V3.5L5.5 5H2L0 7V10H7',
  3: 'M0 0H7V3L5 5H2M5 5L7 7V8L5 10H0',
  4: 'M5.5 10V0L0 6V7H7',
  5: 'M7 0H0V5H5.5L7 6.5V8L5 10H0',
  6: 'M7 0H2L0 2V8L2 10H5L7 8V6.5L5.5 5H0',
  7: 'M0 0H7V2L2 10',
  8: 'M2 0H5L7 2V3.5L5.5 5H1.5L0 3.5V2Z M1.5 5L0 6.5V8L2 10H5L7 8V6.5L5.5 5',
  9: 'M0 10H5L7 8V2L5 0H2L0 2V3.5L1.5 5H7',
  B: 'M0 0H5L7 2V3.5L5.5 5H0M5.5 5L7 6.5V8L5 10H0V0',
  D: 'M0 0H4L7 3V7L4 10H0Z',
  H: 'M0 0V10M7 0V10M0 5H7',
  L: 'M0 0V10H7',
  M: 'M0 10V0L3.5 5L7 0V10',
  O: 'M2 0H5L7 2V8L5 10H2L0 8V2Z',
  P: 'M0 10V0H5L7 2V4L5 6H0',
  R: 'M0 10V0H5L7 2V4L5 5H0M3 5L7 10',
  S: 'M7 0H2L0 2V4L2 5H5L7 6V8L5 10H0',
  T: 'M0 0H7M3.5 0V10',
}
const labels = new Map()

export function vectorText(c, label, color, size) {
  if (!labels.has(label)) {
    const strokes = new Path2D()
    let x = 0
    for (const ch of label) {
      if (ch !== ' ') strokes.addPath(new Path2D(glyphs[ch]), { e: x })
      x += ch === ' ' ? 5 : 11
    }
    labels.set(label, { strokes, width: x - 4 })
  }
  const { strokes, width } = labels.get(label)
  c.save()
  c.scale(size / 10, size / 10)
  c.transform(1, 0, -0.14, 1, -width / 2 + 0.7, -5)
  c.lineCap = 'square'
  c.lineJoin = 'bevel'
  c.lineWidth = 4
  c.strokeStyle = '#030a16'
  c.stroke(strokes)
  c.shadowBlur = 5
  c.shadowColor = color
  c.lineWidth = 1.45
  c.strokeStyle = color
  c.stroke(strokes)
  c.restore()
}
