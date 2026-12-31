import test from 'node:test'
import assert from 'node:assert/strict'
import { saveApp } from '../src/infrastructure/app-download.js'

const okFetch = async () => ({ ok: true, blob: async () => 'html' })

test('1ファイル版を保存し、保存できたことを知らせること', async () => {
  const saved = []
  const message = await saveApp({ save: async (file) => saved.push(file) }, okFetch)
  assert.deepEqual(saved, [{ filename: 'kumo-drill.html', data: 'html' }])
  assert.match(message, /保存しました/)
})

test('保存を断ったときは、何も知らせないこと', async () => {
  const downloads = { save: () => Promise.reject({ code: 'declined' }) }
  assert.equal(await saveApp(downloads, okFetch), '')
})

test('保存できない環境では、別の開き方を案内すること', async () => {
  const downloads = { save: () => Promise.reject({ code: 'host_unavailable' }) }
  assert.match(await saveApp(downloads, okFetch), /ブラウザ/)
})

test('ファイルを取得できなければ、保存を始めないこと', async () => {
  const downloads = { save: () => assert.fail('保存を始めた') }
  assert.match(await saveApp(downloads, async () => ({ ok: false })), /保存できません/)
})
