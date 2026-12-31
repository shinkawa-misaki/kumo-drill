/**
 * SAA-C03 の 4 分野と、採点対象に占める割合（%）。
 * 出典: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html
 */
export const EXAM_DOMAINS = Object.freeze([
  Object.freeze({ id: 'secure', label: 'セキュアな設計', weight: 30 }),
  Object.freeze({ id: 'resilient', label: '弾力性のある設計', weight: 26 }),
  Object.freeze({ id: 'performing', label: '高パフォーマンスな設計', weight: 24 }),
  Object.freeze({ id: 'cost', label: 'コストを最適化した設計', weight: 20 }),
])

/** 本番の問題数（採点対象 50 問 + 採点対象外 15 問） */
export const FULL_EXAM_COUNT = 65

export const QUESTION_COUNTS = Object.freeze([10, 20, 35, 50, FULL_EXAM_COUNT])

export const isExamDomain = (id) => EXAM_DOMAINS.some((domain) => domain.id === id)

export const domainLabel = (id) => EXAM_DOMAINS.find((domain) => domain.id === id).label

export const assertQuestionCount = (count) => {
  if (!QUESTION_COUNTS.includes(count)) {
    throw new RangeError(`問題数は ${QUESTION_COUNTS.join('・')} から選んでください: ${count}`)
  }
}
