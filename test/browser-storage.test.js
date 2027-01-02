import test from 'node:test'
import assert from 'node:assert/strict'
import { createBrowserStorage } from '../src/infrastructure/browser-storage.js'
import { answer, isFinished, next, startSession } from '../src/domain/quiz-session.js'
import { questions, seededRandom } from './helpers.js'

const fakeStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  }
}
const broken = {
  getItem: () => {
    throw new Error('使えません')
  },
  setItem: () => {
    throw new Error('使えません')
  },
  removeItem: () => {
    throw new Error('使えません')
  },
}

test('途中のセッションを保存して戻せること', () => {
  const area = fakeStorage()
  const session = answer(startSession(questions(2), { random: seededRandom() }), 1)
  createBrowserStorage(area).saveSession(session)
  assert.deepEqual(createBrowserStorage(area).loadSession(), session)
})

test('終わった挑戦も戻せ、結果を見直せること', () => {
  const area = fakeStorage()
  const finished = next(startSession(questions(1), { random: seededRandom() }))
  createBrowserStorage(area).saveSession(finished)
  assert.equal(isFinished(createBrowserStorage(area).loadSession()), true)
})

test('設定を保存して戻せ、知らない問題数は初期値に戻すこと', () => {
  const area = fakeStorage()
  const storage = createBrowserStorage(area)
  assert.deepEqual(storage.loadSettings(), { count: 10, includeAi: true })
  storage.saveSettings({ count: 65, includeAi: false })
  assert.deepEqual(storage.loadSettings(), { count: 65, includeAi: false })
  storage.saveSettings({ count: 12, includeAi: 'yes' })
  assert.deepEqual(storage.loadSettings(), { count: 10, includeAi: true })
})

test('出した問題は、最後に出した順に並ぶこと', () => {
  const storage = createBrowserStorage(fakeStorage())
  storage.remember(['a', 'b', 'c'])
  storage.remember(['a'])
  assert.deepEqual(storage.recentIds(), ['b', 'c', 'a'])
})

test('壊れた内容が入っていても、初期状態で動くこと', () => {
  const area = {
    ...fakeStorage(),
    getItem: () => '{"questions":',
  }
  const storage = createBrowserStorage(area)
  assert.equal(storage.loadSession(), null)
  assert.deepEqual(storage.recentIds(), [])
  assert.deepEqual(storage.loadSettings(), { count: 10, includeAi: true })
})

test('保存できない環境でも、例外を出さず記録を保つこと', () => {
  const storage = createBrowserStorage(broken)
  storage.remember(['a'])
  storage.saveSettings({ count: 20, includeAi: false })
  assert.deepEqual(storage.recentIds(), ['a'])
  assert.deepEqual(storage.loadSettings(), { count: 20, includeAi: false })
  assert.equal(storage.loadSession(), null)
})

test('別のタブで保存した記録を、古い値で上書きしないこと', () => {
  const area = fakeStorage()
  const [tabA, tabB] = [createBrowserStorage(area), createBrowserStorage(area)]
  tabA.remember(['a'])
  tabB.remember(['b'])
  tabA.remember(['c'])
  assert.deepEqual(tabB.recentIds(), ['a', 'b', 'c'])
})

test('「ブラウザのまま使う」を選んだことを、開き直しても覚えていること', () => {
  const values = new Map()
  const area = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
  assert.equal(createBrowserStorage(area).isInstallSkipped(), false)
  createBrowserStorage(area).skipInstall()
  assert.equal(createBrowserStorage(area).isInstallSkipped(), true)
})
