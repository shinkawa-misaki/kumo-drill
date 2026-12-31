import test from 'node:test'
import assert from 'node:assert/strict'
import { loadQuestionBank } from '../src/infrastructure/question-bank.js'
import { planExam, selectQuestions } from '../src/domain/exam-composition.js'
import { QUESTION_COUNTS } from '../src/domain/exam-domain.js'
import { seededRandom } from './helpers.js'

const bank = loadQuestionBank()

test('IDと問題文が重複していないこと', () => {
  assert.equal(new Set(bank.map(({ id }) => id)).size, bank.length)
  assert.equal(new Set(bank.map(({ stem }) => stem)).size, bank.length)
})

for (const count of QUESTION_COUNTS) {
  for (const includeAi of [true, false]) {
    test(`内蔵の問題だけで${count}問を出題できること（AI予想：${includeAi}）`, () => {
      const picked = selectQuestions(bank, planExam(count, { includeAi }), {
        random: seededRandom(),
      })
      assert.equal(picked.length, count)
    })
  }
}

test('AI予想をまぜた本番と同じ65問の模試を、重複なしで5回できること', () => {
  const recentIds = []
  for (let round = 0; round < 5; round++) {
    const picked = selectQuestions(bank, planExam(65, { includeAi: true }), {
      random: seededRandom(round + 1),
      recentIds,
    })
    recentIds.push(...picked.map(({ id }) => id))
  }
  assert.equal(new Set(recentIds).size, 325)
})

test('AI予想の問題には、根拠のURLがあること', () => {
  const missing = bank.filter(({ kind, sourceUrl }) => kind === 'ai' && !sourceUrl)
  assert.deepEqual(missing, [])
})

test('選択肢は並べ替えるため、解説が選択肢の記号や番号を指さないこと', () => {
  for (const { id, explanation, stem } of bank) {
    assert.doesNotMatch(
      explanation + stem,
      /選択肢\s*[A-DＡ-Ｄ1-4]|[1-4]\s*番目の選択肢|[A-D]\s*が正解/,
      id
    )
  }
})

test('いちばん長い選択肢を選ぶだけでは正解できないこと', () => {
  const longestIsAnswer = bank.filter(({ choices, answerIndex }) =>
    choices.every((c, i) => i === answerIndex || c.length < choices[answerIndex].length)
  )
  const ratio = longestIsAnswer.length / bank.length
  assert.ok(ratio <= 0.4, `正解が単独で最長の割合: ${ratio.toFixed(2)}`)
})
