import { createQuestion } from '../src/domain/question.js'
import { EXAM_DOMAINS } from '../src/domain/exam-domain.js'
import { QUESTION_KINDS } from '../src/domain/question.js'

export const rawQuestion = (overrides = {}) => ({
  id: 'q1',
  domain: 'secure',
  kind: 'exam',
  stem: '問題文',
  choices: ['正解', '誤り1', '誤り2', '誤り3'],
  answerIndex: 0,
  explanation: '解説',
  card: { front: '表', back: '裏' },
  sourceUrl: 'https://docs.aws.amazon.com/',
  ...overrides,
})

export const questions = (count, overrides = {}) =>
  Array.from({ length: count }, (_, i) =>
    createQuestion(rawQuestion({ id: `q${i}`, ...overrides }))
  )

/** 分野 × 種類ごとに perBucket 問ずつ持つ問題の集まり */
export const fullPool = (perBucket) =>
  EXAM_DOMAINS.flatMap(({ id: domain }) =>
    QUESTION_KINDS.flatMap((kind) =>
      Array.from({ length: perBucket }, (_, i) =>
        createQuestion(rawQuestion({ id: `${domain}-${kind}-${i}`, domain, kind }))
      )
    )
  )

/** 再現できる乱数（線形合同法） */
export const seededRandom =
  (seed = 1) =>
  () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
