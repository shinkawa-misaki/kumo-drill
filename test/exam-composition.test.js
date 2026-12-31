import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EXAM_DOMAINS,
  QUESTION_COUNTS,
  FULL_EXAM_COUNT,
  assertQuestionCount,
} from '../src/domain/exam-domain.js'
import { planExam, selectQuestions } from '../src/domain/exam-composition.js'
import { fullPool, questions, seededRandom } from './helpers.js'

const countBy = (items, key) =>
  items.reduce((acc, item) => ({ ...acc, [item[key]]: (acc[item[key]] ?? 0) + 1 }), {})

test('問題数は10問から本番と同じ65問までの5段階であること', () => {
  assert.equal(QUESTION_COUNTS.length, 5)
  assert.equal(QUESTION_COUNTS[0], 10)
  assert.equal(QUESTION_COUNTS.at(-1), FULL_EXAM_COUNT)
  assert.equal(FULL_EXAM_COUNT, 65)
  assert.throws(() => assertQuestionCount(11), /問題数/)
})

test('分野の配点の合計が100%であること', () => {
  assert.equal(
    EXAM_DOMAINS.reduce((sum, { weight }) => sum + weight, 0),
    100
  )
})

test('10問と65問を本番の配点比率で割り振ること', () => {
  const totals = (count) => planExam(count, { includeAi: false }).map(({ exam }) => exam)
  assert.deepEqual(totals(10), [3, 3, 2, 2])
  assert.deepEqual(totals(65), [19, 17, 16, 13])
})

for (const count of QUESTION_COUNTS) {
  test(`${count}問の割り振りは合計が一致し、AI予想は2割であること`, () => {
    const plan = planExam(count, { includeAi: true })
    const ai = plan.reduce((sum, slot) => sum + slot.ai, 0)
    const exam = plan.reduce((sum, slot) => sum + slot.exam, 0)
    assert.equal(ai + exam, count)
    assert.equal(ai, Math.round(count * 0.2))
    assert.ok(plan.every((slot) => slot.ai >= 0 && slot.exam >= 0))
  })
}

test('割り振りどおりに重複なく出題すること', () => {
  const picked = selectQuestions(fullPool(20), planExam(20, { includeAi: true }), {
    random: seededRandom(),
  })
  assert.equal(picked.length, 20)
  assert.equal(new Set(picked.map(({ id }) => id)).size, 20)
  assert.deepEqual(countBy(picked, 'domain'), { secure: 6, resilient: 5, performing: 5, cost: 4 })
  assert.equal(countBy(picked, 'kind').ai, 4)
})

test('最近出した問題より、まだ出していない問題を先に選ぶこと', () => {
  const pool = fullPool(10)
  const plan = planExam(10, { includeAi: false })
  const first = selectQuestions(pool, plan, { random: seededRandom(1) })
  const second = selectQuestions(pool, plan, {
    random: seededRandom(2),
    recentIds: first.map(({ id }) => id),
  })
  assert.deepEqual(
    second.filter(({ id }) => first.some((q) => q.id === id)),
    []
  )
})

test('全部出題済みなら、古く出した問題から選ぶこと', () => {
  const pool = questions(4)
  const plan = [{ domain: 'secure', exam: 2, ai: 0 }]
  const picked = selectQuestions(pool, plan, {
    random: seededRandom(),
    recentIds: ['q2', 'q0', 'q3', 'q1'],
  })
  assert.deepEqual(picked.map(({ id }) => id).sort(), ['q0', 'q2'])
})

test('問題が足りなければ、少ないまま出題せずエラーにすること', () => {
  assert.throws(
    () =>
      selectQuestions(questions(1), [{ domain: 'secure', exam: 2, ai: 0 }], {
        random: seededRandom(),
      }),
    /足りません/
  )
})
