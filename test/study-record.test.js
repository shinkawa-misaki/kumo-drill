import test from 'node:test'
import assert from 'node:assert/strict'
import { labelQuestion } from '../src/application/label-question.js'
import { recordAnswer } from '../src/application/record-answer.js'
import { startFromRecords } from '../src/application/start-quiz.js'
import { countRecords, recordedQuestions } from '../src/application/study-record.js'
import { createBrowserStorage } from '../src/infrastructure/browser-storage.js'
import { fullPool, questions, seededRandom } from './helpers.js'

const setup = (saved = new Map()) => {
  const storage = createBrowserStorage({
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  })
  return {
    bank: fullPool(20),
    history: storage,
    labels: storage,
    mistakes: storage,
    corrects: storage,
    tallies: storage,
    random: seededRandom(),
  }
}
const ids = (items) => items.map(({ id }) => id)
const wrong = ({ answerIndex }) => (answerIndex + 1) % 4

test('最後の答えで、まちがえた・正解したのどちらか一方に入ること', () => {
  const deps = setup()
  const [a] = deps.bank
  recordAnswer(deps, a, a.answerIndex)
  assert.deepEqual(ids(recordedQuestions(deps, 'correct')), [a.id])
  recordAnswer(deps, a, wrong(a))
  assert.deepEqual(recordedQuestions(deps, 'correct'), [])
  assert.deepEqual(ids(recordedQuestions(deps, 'mistaken')), [a.id])
  recordAnswer(deps, a, a.answerIndex)
  assert.deepEqual(recordedQuestions(deps, 'mistaken'), [])
  assert.deepEqual(ids(recordedQuestions(deps, 'correct')), [a.id])
})

test('5つの分け方ごとに数えられること', () => {
  const deps = setup()
  const [a, b, c, d] = deps.bank
  recordAnswer(deps, a, wrong(a))
  recordAnswer(deps, b, b.answerIndex)
  recordAnswer(deps, c, c.answerIndex)
  labelQuestion(deps, a, 'unknown')
  labelQuestion(deps, b, 'vague')
  labelQuestion(deps, c, 'known')
  labelQuestion(deps, d, 'known')
  assert.deepEqual(countRecords(deps), { mistaken: 1, correct: 2, unknown: 1, vague: 1, known: 2 })
})

test('新しく記録した順に並び、選んだ分け方の問題だけで始めること', () => {
  const deps = setup()
  const [a, b, c] = deps.bank
  recordAnswer(deps, a, a.answerIndex)
  recordAnswer(deps, b, b.answerIndex)
  recordAnswer(deps, c, wrong(c))
  assert.deepEqual(ids(recordedQuestions(deps, 'correct')), [b.id, a.id])
  const session = startFromRecords(deps, 'correct', 10)
  assert.deepEqual(ids(session.questions).sort(), [a.id, b.id].sort())
})

test('Claudeが作った問題に正解した記録も、開き直したあとに残っていること', () => {
  const saved = new Map()
  const [made] = questions(1, { stem: '作った問題' })
  recordAnswer(setup(saved), made, made.answerIndex)
  assert.equal(recordedQuestions(setup(saved), 'correct')[0].stem, '作った問題')
})

test('前の版で残した、まちがえた問題の記録を引き継ぐこと', () => {
  const id = fullPool(1)[0].id
  const saved = new Map([['aws-saa-study:mistakes', JSON.stringify([{ id, question: null }])]])
  assert.deepEqual(ids(recordedQuestions(setup(saved), 'mistaken')), [id])
})

test('知らない分け方はエラーにすること', () => {
  assert.throws(() => recordedQuestions(setup(), 'other'), RangeError)
})
