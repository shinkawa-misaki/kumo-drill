import test from 'node:test'
import assert from 'node:assert/strict'
import * as Session from '../src/domain/quiz-session.js'
import { questions, seededRandom } from './helpers.js'

const start = (count = 3) => Session.startSession(questions(count), { random: seededRandom() })
const correctIndex = (session) => Session.currentQuestion(session).answerIndex
const wrongIndex = (session) => (correctIndex(session) + 1) % 4

test('問題がなければ始められないこと', () => {
  assert.throws(() => Session.startSession([], { random: seededRandom() }), /1問/)
})

test('最初の問題から始まり、未回答であること', () => {
  const session = start()
  assert.equal(session.position, 0)
  assert.equal(Session.currentAnswer(session), null)
  assert.equal(Session.isFinished(session), false)
})

test('一度答えたら答えを変えられないこと', () => {
  const answered = Session.answer(start(), 0)
  assert.equal(Session.currentAnswer(answered), 0)
  assert.throws(() => Session.answer(answered, 1), /回答済み/)
})

test('存在しない選択肢では答えられないこと', () => {
  assert.throws(() => Session.answer(start(), 4), /選択肢/)
})

test('元のセッションを書き換えないこと', () => {
  const session = start()
  Session.answer(session, 0)
  assert.equal(Session.currentAnswer(session), null)
})

test('前後の問題に移動でき、最初より前には戻れないこと', () => {
  const second = Session.next(start())
  assert.equal(second.position, 1)
  assert.equal(Session.previous(second).position, 0)
  assert.equal(Session.previous(start()).position, 0)
})

test('最後の問題の次は終了になり、その先へは進まないこと', () => {
  const finished = Session.next(start(1))
  assert.equal(Session.isFinished(finished), true)
  assert.equal(Session.next(finished).position, finished.position)
  assert.throws(() => Session.answer(finished, 0), /終了/)
})

test('正解・不正解・未回答とおぼえたカードを集計すること', () => {
  let session = start(4)
  session = Session.markCard(session, true)
  session = Session.next(Session.answer(session, correctIndex(session)))
  session = Session.next(Session.answer(session, wrongIndex(session)))
  session = Session.next(Session.next(session))
  const result = Session.summarize(session)
  assert.equal(result.total, 4)
  assert.equal(result.correct, 1)
  assert.equal(result.wrong, 1)
  assert.equal(result.unanswered, 2)
  assert.equal(result.percent, 25)
  assert.equal(result.remembered, 1)
  assert.deepEqual(result.byDomain, [{ domain: 'secure', correct: 1, total: 4 }])
})

test('おぼえた印は付け直せること', () => {
  const session = Session.markCard(Session.markCard(start(), true), false)
  assert.equal(Session.isRemembered(session), false)
  assert.equal(Session.summarize(session).remembered, 0)
})

test('再挑戦は同じ問題で、回答を消して最初から始めること', () => {
  let session = start()
  session = Session.next(Session.markCard(Session.answer(session, 0), true))
  const retried = Session.retry(session, { random: seededRandom(9) })
  const ids = (s) => s.questions.map(({ id }) => id).sort()
  assert.deepEqual(ids(retried), ids(session))
  assert.equal(retried.position, 0)
  assert.equal(Session.summarize(retried).unanswered, 3)
  assert.equal(Session.summarize(retried).remembered, 0)
})

test('まちがいだけの再挑戦は、不正解と未回答の問題だけを出すこと', () => {
  let session = start(3)
  const correctId = Session.currentQuestion(session).id
  session = Session.next(Session.answer(session, correctIndex(session)))
  session = Session.next(Session.answer(session, wrongIndex(session)))
  session = Session.next(session)
  const retried = Session.retryMistakes(session, { random: seededRandom() })
  assert.equal(retried.questions.length, 2)
  assert.ok(retried.questions.every(({ id }) => id !== correctId))
})

test('全問正解なら、まちがいだけの再挑戦はできないこと', () => {
  let session = start(1)
  session = Session.next(Session.answer(session, correctIndex(session)))
  assert.throws(() => Session.retryMistakes(session, { random: seededRandom() }), /1問/)
})

test('保存した内容から途中の状態を戻せること', () => {
  let session = start()
  session = Session.next(Session.markCard(Session.answer(session, 2), true))
  assert.deepEqual(Session.restoreSession(JSON.parse(JSON.stringify(session))), session)
})

for (const [name, breakIt] of [
  ['空', () => null],
  ['問題が壊れている', (s) => ({ ...s, questions: [{}] })],
  ['位置が範囲外', (s) => ({ ...s, position: 99 })],
  ['回答の数が合わない', (s) => ({ ...s, answers: [] })],
  ['回答が範囲外', (s) => ({ ...s, answers: [7, null, null] })],
  ['印の数が合わない', (s) => ({ ...s, remembered: [true] })],
]) {
  test(`保存した内容が壊れていたら（${name}）戻さないこと`, () => {
    assert.throws(() => Session.restoreSession(breakIt(JSON.parse(JSON.stringify(start())))))
  })
}
