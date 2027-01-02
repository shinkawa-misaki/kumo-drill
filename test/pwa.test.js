import test from 'node:test'
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { toPwaHtml, toServiceWorker } from '../scripts/pwa.js'

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8')
const [html, source, manifestText] = await Promise.all([
  read('index.html'),
  read('pwa/sw.js'),
  read('pwa/manifest.webmanifest'),
])
const manifest = JSON.parse(manifestText)

test('ホーム画面に入れるための情報を、HTMLに足すこと', () => {
  const output = toPwaHtml(html)
  assert.match(output, /<link rel="manifest" href="manifest\.webmanifest" \/>/)
  assert.match(output, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png" \/>/)
  assert.ok(output.indexOf('rel="manifest"') < output.indexOf('</head>'))
})

test('自分用の置き場なので、検索結果に出さないこと', () => {
  assert.match(toPwaHtml(html), /<meta name="robots" content="noindex" \/>/)
  assert.doesNotMatch(html, /noindex/)
})

test('情報を足す場所がなければエラーにすること', () => {
  assert.throws(() => toPwaHtml('<html></html>'), /見つかりません/)
})

test('元のHTMLには、オフライン版の目印を書かないこと', () => {
  assert.doesNotMatch(html, /rel="manifest"/)
})

test('中身が変わったときだけ、版が変わること', () => {
  const files = { './': 'a', 'icons/a.png': Buffer.from([1]) }
  const original = toServiceWorker(source, files)
  assert.equal(toServiceWorker(source, { ...files }), original)
  assert.notEqual(toServiceWorker(source, { ...files, './': 'b' }), original)
  // ブラウザは sw.js の中身の違いで新しい版に気づくため、処理だけを直したときも版を変える
  const versionOf = (output) => output.match(/VERSION = '(.+)'/)[1]
  assert.notEqual(versionOf(toServiceWorker(`${source}\n// 直した`, files)), versionOf(original))
})

test('端末に入れるファイルの一覧を埋め込むこと', () => {
  const output = toServiceWorker(source, { './': 'a', 'x.png': 'b' })
  assert.ok(output.includes('["./","x.png"]'))
  assert.doesNotMatch(output, /__\w+__/)
})

test('アイコンのファイルがすべてあり、置く場所を選ばないこと', async () => {
  assert.equal(manifest.start_url, './')
  assert.equal(manifest.scope, './')
  assert.equal(manifest.display, 'standalone')
  const icons = [...manifest.icons.map(({ src }) => src), 'icons/apple-touch-icon.png']
  for (const icon of icons) await access(new URL(`../pwa/${icon}`, import.meta.url))
})

test('同じドメインのほかのアプリと同じものとみなされる id を書かないこと', () => {
  // id はドメインの直下を基準に解決されるため、'./' ではどのアプリも同じになる。なければ start_url が使われる
  assert.equal(manifest.id, undefined)
})
