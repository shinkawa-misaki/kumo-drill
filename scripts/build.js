import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { toSingleFile } from './single-file.js'

const at = (path) => new URL(`../${path}`, import.meta.url)

// ES モジュールは file:// で読み込めないため、1 つのスクリプトにまとめる
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(at('src/ui/app.js'))],
  bundle: true,
  charset: 'utf8',
  format: 'iife',
  write: false,
})
const [html, css] = await Promise.all([
  readFile(at('index.html'), 'utf8'),
  readFile(at('styles.css'), 'utf8'),
])

await mkdir(at('dist/'), { recursive: true })
await writeFile(at('dist/kumo-drill.html'), toSingleFile({ html, css, js: outputFiles[0].text }))
