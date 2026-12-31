import test from 'node:test'
import assert from 'node:assert/strict'
import { labelOf, labelQuestion, unknownQuestions } from '../src/application/label-question.js'
import { retryUnknown, startFromUnknown } from '../src/application/start-quiz.js'
import { createBrowserStorage } from '../src/infrastructure/browser-storage.js'
import { fullPool, questions, seededRandom } from './helpers.js'

const setup = (saved = new Map()) => {
  const storage = createBrowserStorage({
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  })
  return { bank: fullPool(20), history: storage, labels: storage, random: seededRandom() }
}
const all = { includeAi: true }
const ids = (items) => items.map(({ id }) => id).sort()

test('ラベルを付け、付け直し、外せること', () => {
  const deps = setup()
  const [question] = deps.bank
  assert.equal(labelOf(deps, question), null)
  labelQuestion(deps, question, 'unknown')
  labelQuestion(deps, question, 'vague')
  assert.equal(labelOf(deps, question), 'vague')
  assert.equal(deps.labels.loadLabels().length, 1)
  labelQuestion(deps, question, null)
  assert.equal(labelOf(deps, question), null)
})

test('「わからない」の問題だけで始めること', () => {
  const deps = setup()
  const [a, b, c, d] = deps.bank
  labelQuestion(deps, a, 'unknown')
  labelQuestion(deps, b, 'vague')
  labelQuestion(deps, c, 'known')
  labelQuestion(deps, d, 'unknown')
  const session = startFromUnknown(deps, { count: 10, ...all })
  assert.deepEqual(ids(session.questions), ids([a, d]))
})

test('AI予想をまぜない設定なら、AI予想の問題を除くこと', () => {
  const deps = setup()
  const exam = deps.bank.find(({ kind }) => kind === 'exam')
  const ai = deps.bank.find(({ kind }) => kind === 'ai')
  labelQuestion(deps, exam, 'unknown')
  labelQuestion(deps, ai, 'unknown')
  assert.deepEqual(ids(unknownQuestions(deps, { includeAi: false })), [exam.id])
  assert.equal(unknownQuestions(deps, all).length, 2)
})

test('Claudeが作った問題も、開き直したあとに出題できること', () => {
  const saved = new Map()
  const [made] = questions(1, { stem: '作った問題' })
  labelQuestion(setup(saved), made, 'unknown')
  const session = startFromUnknown(setup(saved), { count: 10, ...all })
  assert.equal(session.questions[0].stem, '作った問題')
})

test('設定した問題数までを出し、続けると残りの問題に順番が回ること', () => {
  const deps = setup()
  const made = questions(10)
  const labeled = [...made, ...deps.bank.slice(0, 10)]
  for (const question of labeled) labelQuestion(deps, question, 'unknown')
  const first = startFromUnknown(deps, { count: 10, ...all })
  const second = startFromUnknown(deps, { count: 10, ...all })
  assert.equal(first.questions.length, 10)
  assert.deepEqual(ids([...first.questions, ...second.questions]), ids(labeled))
})

test('壊れたラベルの記録は無視すること', () => {
  const entries = [null, { id: 'x', label: '?' }, { id: 'gone', label: 'unknown', question: {} }]
  const deps = setup(new Map([['aws-saa-study:labels', JSON.stringify(entries)]]))
  assert.deepEqual(unknownQuestions(deps, all), [])
})

test('わからないだけの再挑戦は、その回の問題のうち「わからない」だけを出すこと', () => {
  const deps = setup()
  const [a, b, c, other] = deps.bank
  labelQuestion(deps, a, 'unknown')
  labelQuestion(deps, b, 'known')
  labelQuestion(deps, other, 'unknown')
  const session = retryUnknown(deps, { questions: [a, b, c] })
  assert.deepEqual(ids(session.questions), [a.id])
})
