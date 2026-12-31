import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { toPwaHtml, toServiceWorker } from './pwa.js'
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

const singleFile = toSingleFile({ html, css, js: outputFiles[0].text })
await rm(at('dist/'), { recursive: true, force: true })
await mkdir(at('dist/'), { recursive: true })
await writeFile(at('dist/kumo-drill.html'), singleFile)

// ホーム画面に入れて使う版。app/ の中身を、そのまま https の置き場に置く
const icons = (await readdir(at('pwa/icons/'))).filter((name) => name.endsWith('.png'))
const assets = ['manifest.webmanifest', ...icons.map((name) => `icons/${name}`)]
const pwaHtml = toPwaHtml(singleFile)
const files = { './': pwaHtml }
await rm(at('app/'), { recursive: true, force: true })
await mkdir(at('app/icons/'), { recursive: true })
await writeFile(at('app/index.html'), pwaHtml)
for (const path of assets) {
  files[path] = await readFile(at(`pwa/${path}`))
  await writeFile(at(`app/${path}`), files[path])
}
const worker = await readFile(at('pwa/sw.js'), 'utf8')
await writeFile(at('app/sw.js'), toServiceWorker(worker, files))
