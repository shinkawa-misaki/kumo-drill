import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { toSingleFile } from '../scripts/single-file.js'

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')

test('CSSとJSを埋め込み、ほかのファイルを読まないHTMLにすること', () => {
  const output = toSingleFile({ html, css: 'body { color: red }', js: 'start()' })
  assert.match(output, /<style>\s*body \{ color: red \}\s*<\/style>/)
  assert.match(output, /<script>\s*start\(\)\s*<\/script>/)
  assert.doesNotMatch(output, /href="styles\.css"|src="src\//)
})

test('通信を待たずに始まるように、外部のファイルをHTMLから読まないこと', () => {
  const output = toSingleFile({ html, css: '', js: '' })
  assert.doesNotMatch(output, /<(link|script)[^>]+(href|src)=/)
})

test('スクリプトは、使う要素より後ろに置くこと', () => {
  const output = toSingleFile({ html, css: '', js: 'start()' })
  assert.ok(output.indexOf('start()') > output.indexOf('id="mascot"'))
})

test('JSの中に閉じタグがあっても、途中で切れないこと', () => {
  const output = toSingleFile({ html, css: '', js: 'const a = "</script>"' })
  assert.ok(output.includes('const a = "<\\/script>"'))
})

test('置換用の記号を含むJSを、そのまま埋め込むこと', () => {
  const output = toSingleFile({ html, css: '', js: "const a = '$&$1'" })
  assert.ok(output.includes("const a = '$&$1'"))
})

test('埋め込む場所がなければエラーにすること', () => {
  assert.throws(() => toSingleFile({ html: '<html></html>', css: '', js: '' }), /見つかりません/)
})
