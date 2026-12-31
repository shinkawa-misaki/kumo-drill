import test from 'node:test'
import assert from 'node:assert/strict'
import { startFromBank, startWithGenerated } from '../src/application/start-quiz.js'
import { createQuestion } from '../src/domain/question.js'
import { fullPool, rawQuestion, seededRandom } from './helpers.js'

const memoryHistory = (ids = []) => ({
  recentIds: () => ids,
  remember: (added) => {
    ids = [...ids.filter((id) => !added.includes(id)), ...added]
  },
})

const setup = (overrides = {}) => ({
  bank: fullPool(20),
  history: memoryHistory(),
  random: seededRandom(),
  ...overrides,
})

const generatorReturning = (makeQuestions, error = null) => ({
  generate: async (plan) => ({ questions: makeQuestions(plan), error }),
})

const generated = (domain, kind, count) =>
  Array.from({ length: count }, (_, i) =>
    createQuestion(rawQuestion({ id: `new-${domain}-${kind}-${i}`, domain, kind }))
  )

const all = (plan) =>
  plan.flatMap(({ domain, exam, ai }) => [
    ...generated(domain, 'exam', exam),
    ...generated(domain, 'ai', ai),
  ])

test('内蔵の問題で始め、出した問題を記録すること', () => {
  const deps = setup()
  const session = startFromBank(deps, { count: 10, includeAi: true })
  assert.equal(session.questions.length, 10)
  assert.deepEqual(deps.history.recentIds().sort(), session.questions.map(({ id }) => id).sort())
})

test('続けて始めると、前回と違う問題が出ること', () => {
  const deps = setup()
  const first = startFromBank(deps, { count: 10, includeAi: true })
  const second = startFromBank(deps, { count: 10, includeAi: true })
  const firstIds = new Set(first.questions.map(({ id }) => id))
  assert.ok(second.questions.every(({ id }) => !firstIds.has(id)))
})

test('Claudeが全問作れたら、すべて新しい問題で始めること', async () => {
  const deps = setup({ generator: generatorReturning(all) })
  const { session, generatedCount, error } = await startWithGenerated(deps, {
    count: 20,
    includeAi: true,
  })
  assert.equal(session.questions.length, 20)
  assert.ok(session.questions.every(({ id }) => id.startsWith('new-')))
  assert.equal(generatedCount, 20)
  assert.equal(error, null)
})

test('足りない分は、同じ分野と種類の内蔵の問題で埋めること', async () => {
  const deps = setup({
    generator: generatorReturning(() => generated('secure', 'exam', 1), 'rate_limited'),
  })
  const { session, generatedCount, error } = await startWithGenerated(deps, {
    count: 10,
    includeAi: true,
  })
  assert.equal(session.questions.length, 10)
  assert.equal(session.questions.filter(({ domain }) => domain === 'secure').length, 3)
  assert.equal(session.questions.filter(({ kind }) => kind === 'ai').length, 2)
  assert.equal(generatedCount, 1)
  assert.equal(error, 'rate_limited')
})

test('内蔵の問題だけを記録し、作った問題は記録しないこと', async () => {
  const deps = setup({ generator: generatorReturning(all) })
  await startWithGenerated(deps, { count: 10, includeAi: false })
  assert.deepEqual(deps.history.recentIds(), [])
})

test('作っている途中でやめたら、挑戦を始めず、出題の記録も残さないこと', async () => {
  const deps = setup({ generator: generatorReturning(() => [], 'cancelled') })
  const result = await startWithGenerated(deps, {
    count: 10,
    includeAi: true,
    isAbandoned: () => true,
  })
  assert.equal(result, null)
  assert.deepEqual(deps.history.recentIds(), [])
})

test('埋め合わせの内蔵の問題も、毎回違う組になること', async () => {
  const idsWith = async (seed) => {
    const deps = setup({
      random: seededRandom(seed),
      generator: generatorReturning(() => [], 'rate_limited'),
    })
    const { session } = await startWithGenerated(deps, { count: 10, includeAi: true })
    return session.questions.map(({ id }) => id).sort()
  }
  assert.notDeepEqual(await idsWith(1), await idsWith(99))
})
