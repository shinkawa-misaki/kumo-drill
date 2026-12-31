import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareOffline } from '../src/infrastructure/offline.js'

const browser = ({ register = async () => {}, ready = Promise.resolve(), persist } = {}) => ({
  serviceWorker: { register, ready },
  storage: { persist },
})

test('アプリが端末に入ったら、オフラインで使えると答えること', async () => {
  const registered = []
  const register = async (path) => registered.push(path)
  assert.equal(await prepareOffline(browser({ register })), true)
  assert.deepEqual(registered, ['sw.js'])
})

test('アプリが端末に入り終わるまで、オフラインで使えると答えないこと', async () => {
  let finish
  const ready = new Promise((resolve) => (finish = resolve))
  let answered = false
  const answer = prepareOffline(browser({ ready })).then(() => (answered = true))
  await new Promise(setImmediate)
  assert.equal(answered, false)
  finish()
  await answer
})

test('対応していないブラウザや登録の失敗では、使えないと答えること', async () => {
  assert.equal(await prepareOffline({}), false)
  const register = () => Promise.reject(new Error('失敗'))
  assert.equal(await prepareOffline(browser({ register })), false)
})

test('記録を消されにくくする頼みが断られても、オフラインで使えること', async () => {
  let asked = false
  const persist = () => {
    asked = true
    return Promise.reject(new Error('拒否'))
  }
  assert.equal(await prepareOffline(browser({ persist })), true)
  assert.equal(asked, true)
})
