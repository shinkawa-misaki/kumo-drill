import { createQuestion } from '../domain/question.js'
import ai from './questions/ai.js'
import aiMore from './questions/ai-more.js'
import cost from './questions/cost.js'
import costMore from './questions/cost-more.js'
import performing from './questions/performing.js'
import performingMore from './questions/performing-more.js'
import resilient from './questions/resilient.js'
import resilientMore from './questions/resilient-more.js'
import secure from './questions/secure.js'
import secureMore from './questions/secure-more.js'

const EXAM_ROWS = {
  secure: [...secure, ...secureMore],
  resilient: [...resilient, ...resilientMore],
  performing: [...performing, ...performingMore],
  cost: [...cost, ...costMore],
}

const toQuestion = (domain, kind, [id, stem, choices, explanation, front, back, sourceUrl]) =>
  createQuestion({
    id,
    domain,
    kind,
    stem,
    choices,
    answerIndex: 0,
    explanation,
    card: { front, back },
    sourceUrl,
  })

/** 内蔵の問題。Claude を使えない環境でも、本番と同じ問題数を出題できるだけの数を持つ */
export const loadQuestionBank = () => [
  ...Object.entries(EXAM_ROWS).flatMap(([domain, rows]) =>
    rows.map((row) => toQuestion(domain, 'exam', row))
  ),
  ...[...ai, ...aiMore].map(([domain, ...row]) => toQuestion(domain, 'ai', row)),
]
