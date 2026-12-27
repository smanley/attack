import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const bundle = await build({
  entryPoints: ['src/main.js'],
  write: false,
  bundle: true,
  minify: true,
  target: 'es2020',
  format: 'iife',
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl' },
  outdir: 'dist',
})
let html = await readFile('src/index.html', 'utf8')
for (const file of bundle.outputFiles) {
  const tag = file.path.endsWith('.css') ? 'style' : 'script'
  html = html.replace(`<!-- ${tag} -->`, () => `<${tag}>${file.text}</${tag}>`)
}
for (const dependency of [
  '@dimforge/rapier3d-compat',
  '@fontsource/orbitron',
  '@fontsource/ibm-plex-mono',
]) {
  const license = await readFile(`node_modules/${dependency}/LICENSE`, 'utf8')
  html += `
<!-- ${dependency}
${license}
-->
`
}
await mkdir('dist/mobile', { recursive: true })
await writeFile('dist/index.html', html)
await writeFile(
  'dist/mobile/index.html',
  html.replace('<html lang="en">', '<html lang="en" class="mobile">'),
)
if (process.argv.includes('--serve')) {
  createServer(async (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    const mobile = /^\/mobile(?:\/|$)/.test(req.url)
    res.end(await readFile(mobile ? 'dist/mobile/index.html' : 'dist/index.html'))
  }).listen(4174, '127.0.0.1', () => console.log('http://127.0.0.1:4174'))
}
