import { EXAM_DOMAINS, assertQuestionCount } from './exam-domain.js'
import { shuffle } from './random.js'

const AI_SHARE = 0.2

// 最大剰余法。端数を切り捨てたあと、余りの大きい分野から 1 問ずつ足して合計を合わせる
const allocateByWeight = (count) => {
  const shares = EXAM_DOMAINS.map(({ weight }, index) => {
    const hundredths = count * weight
    return { index, whole: Math.floor(hundredths / 100), rest: hundredths % 100 }
  })
  const missing = count - shares.reduce((sum, { whole }) => sum + whole, 0)
  const lucky = [...shares]
    .sort((a, b) => b.rest - a.rest || a.index - b.index)
    .slice(0, missing)
    .map(({ index }) => index)
  return shares.map(({ index, whole }) => whole + (lucky.includes(index) ? 1 : 0))
}

/** 本番の配点比率で、分野ごとの出題数を決める */
export const planExam = (count, { includeAi }) => {
  assertQuestionCount(count)
  const totals = allocateByWeight(count)
  const ais = allocateByWeight(includeAi ? Math.round(count * AI_SHARE) : 0)
  return EXAM_DOMAINS.map(({ id }, i) => ({ domain: id, exam: totals[i] - ais[i], ai: ais[i] }))
}

/**
 * まだ出していない問題、古く出した問題の順に、count 問まで選ぶ。
 * @param recentIds これまでに出した問題の ID（古い順）
 */
export const pickLeastRecent = (candidates, count, { random, recentIds = [] }) => {
  const lastSeen = new Map(recentIds.map((id, index) => [id, index]))
  const seenAt = ({ id }) => lastSeen.get(id) ?? -1
  return shuffle(candidates, random)
    .sort((a, b) => seenAt(a) - seenAt(b))
    .slice(0, count)
}

/** 割り振りに沿って問題を選ぶ。選ぶ順は pickLeastRecent と同じ */
export const selectQuestions = (pool, plan, { random, recentIds = [] }) => {
  const pick = (domain, kind, count) => {
    const candidates = pool.filter((q) => q.domain === domain && q.kind === kind)
    if (candidates.length < count) {
      throw new RangeError(
        `${domain} / ${kind} の問題が足りません: ${candidates.length} / ${count}`
      )
    }
    return pickLeastRecent(candidates, count, { random, recentIds })
  }

  const picked = plan.flatMap(({ domain, exam, ai }) => [
    ...pick(domain, 'exam', exam),
    ...pick(domain, 'ai', ai),
  ])
  return shuffle(picked, random)
}
