import test from 'node:test'
import assert from 'node:assert/strict'
import { pastResults, recordResult } from '../src/application/session-results.js'
import * as Session from '../src/domain/quiz-session.js'
import { createBrowserStorage } from '../src/infrastructure/browser-storage.js'
import { questions, seededRandom } from './helpers.js'

const setup = (saved = new Map()) => {
  let time = 1000
  const storage = createBrowserStorage({
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  })
  return { results: storage, now: () => time++ }
}
const start = () => Session.startSession(questions(4), { random: seededRandom() })
const answerRight = (session) =>
  Session.next(Session.answer(session, Session.currentQuestion(session).answerIndex))

test('回ごとの成績が積み上がり、開き直しても新しい順に見られること', () => {
  const saved = new Map()
  recordResult(setup(saved), answerRight(start()))
  const later = { ...setup(saved), now: () => 2000 }
  recordResult(later, answerRight(answerRight(start())))
  assert.deepEqual(pastResults(setup(saved)), [
    { finishedAt: 2000, total: 4, correct: 2, percent: 50, unanswered: 2, remembered: 0 },
    { finishedAt: 1000, total: 4, correct: 1, percent: 25, unanswered: 3, remembered: 0 },
  ])
})

test('カードだけで学んだ成績は残し、何もしなかった挑戦は残さないこと', () => {
  const deps = setup()
  recordResult(deps, start())
  assert.deepEqual(pastResults(deps), [])
  recordResult(deps, Session.markCard(start(), true))
  assert.equal(pastResults(deps)[0].remembered, 1)
})

test('壊れた成績は無視すること', () => {
  const broken = [null, {}, { finishedAt: 1, total: 0, correct: 0, percent: 0 }, { total: 'x' }]
  const deps = setup(new Map([['aws-saa-study:results', JSON.stringify(broken)]]))
  assert.deepEqual(pastResults(deps), [])
})
