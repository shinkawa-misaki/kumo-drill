import test from 'node:test'
import assert from 'node:assert/strict'
import { mistakenQuestions, recordAnswer } from '../src/application/record-answer.js'
import { startFromMistakes } from '../src/application/start-quiz.js'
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
    mistakes: storage,
    corrects: storage,
    tallies: storage,
    random: seededRandom(),
  }
}
const ids = (items) => items.map(({ id }) => id).sort()
const wrong = ({ answerIndex }) => (answerIndex + 1) % 4

test('まちがえた問題だけで始め、正解した問題は出さないこと', () => {
  const deps = setup()
  const [a, b, c] = deps.bank
  recordAnswer(deps, a, wrong(a))
  recordAnswer(deps, b, b.answerIndex)
  recordAnswer(deps, c, wrong(c))
  const session = startFromMistakes(deps, { count: 10, includeAi: true })
  assert.deepEqual(ids(session.questions), ids([a, c]))
})

test('まちがえた問題は重複せず、次に正解したら外れること', () => {
  const deps = setup()
  const [a] = deps.bank
  recordAnswer(deps, a, wrong(a))
  recordAnswer(deps, a, wrong(a))
  assert.equal(mistakenQuestions(deps, { includeAi: true }).length, 1)
  recordAnswer(deps, a, a.answerIndex)
  assert.equal(mistakenQuestions(deps, { includeAi: true }).length, 0)
})

test('AI予想をまぜない設定なら、まちがえたAI予想の問題を除くこと', () => {
  const deps = setup()
  const ai = deps.bank.find(({ kind }) => kind === 'ai')
  recordAnswer(deps, ai, wrong(ai))
  assert.equal(mistakenQuestions(deps, { includeAi: false }).length, 0)
  assert.equal(mistakenQuestions(deps, { includeAi: true }).length, 1)
})

test('Claudeが作った問題も、開き直したあとに出題できること', () => {
  const saved = new Map()
  const [made] = questions(1, { stem: '作った問題' })
  recordAnswer(setup(saved), made, wrong(made))
  const session = startFromMistakes(setup(saved), { count: 10, includeAi: true })
  assert.equal(session.questions[0].stem, '作った問題')
})

test('問題ごとに、答えた回数と正解した回数を数え続けること', () => {
  const saved = new Map()
  const [a, b] = setup().bank
  recordAnswer(setup(saved), a, wrong(a))
  recordAnswer(setup(saved), a, a.answerIndex)
  recordAnswer(setup(saved), a, a.answerIndex)
  recordAnswer(setup(saved), b, wrong(b))
  const tallies = setup(saved).tallies.loadTallies()
  assert.deepEqual(tallies.get(a.id), { total: 3, correct: 2 })
  assert.deepEqual(tallies.get(b.id), { total: 1, correct: 0 })
})

test('壊れた回数の記録は無視して、数え直すこと', () => {
  const [a] = setup().bank
  const broken = JSON.stringify({ [a.id]: { total: 1, correct: 5 } })
  const deps = setup(new Map([['aws-saa-study:tallies', broken]]))
  recordAnswer(deps, a, a.answerIndex)
  assert.deepEqual(deps.tallies.loadTallies().get(a.id), { total: 1, correct: 1 })
})
