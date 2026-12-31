import { isExamDomain } from './exam-domain.js'
import { shuffle } from './random.js'

/** exam: 本番の出題傾向に沿った問題 / ai: AI の動向から、今後の出題を予想した問題 */
export const QUESTION_KINDS = Object.freeze(['exam', 'ai'])

export const CHOICE_COUNT = 4

const requireText = (value, name) => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`問題の${name}がありません`)
  }
  return value.trim()
}

// 生成された問題の URL は信用できない。「AWS の説明」として見せるため、AWS のページだけを残す
const awsUrlOrNull = (value) => {
  if (typeof value !== 'string') return null
  try {
    const { protocol, hostname, href } = new URL(value)
    const isAws = hostname === 'aws.amazon.com' || hostname.endsWith('.aws.amazon.com')
    return protocol === 'https:' && isAws ? href : null
  } catch {
    return null
  }
}

/** 形の正しい問題だけを作る。内蔵の問題も Claude が作った問題も、必ずここを通す */
export const createQuestion = (raw) => {
  if (raw === null || typeof raw !== 'object') throw new TypeError('問題の形が正しくありません')
  if (!isExamDomain(raw.domain)) throw new TypeError(`問題の分野が正しくありません: ${raw.domain}`)
  if (!QUESTION_KINDS.includes(raw.kind)) {
    throw new TypeError(`問題の種類が正しくありません: ${raw.kind}`)
  }
  if (!Array.isArray(raw.choices) || raw.choices.length !== CHOICE_COUNT) {
    throw new TypeError(`問題の選択肢は ${CHOICE_COUNT} つ必要です`)
  }
  const choices = raw.choices.map((choice) => requireText(choice, '選択肢'))
  if (new Set(choices).size !== CHOICE_COUNT) throw new TypeError('問題の選択肢が重複しています')
  if (!isChoiceIndex(raw.answerIndex)) throw new TypeError('問題の正解の位置が正しくありません')

  const sourceUrl = awsUrlOrNull(raw.sourceUrl)
  // 予想の問題は正しさを確かめにくいため、根拠を必ず付ける
  if (raw.kind === 'ai' && sourceUrl === null) throw new TypeError('AI予想の問題に根拠がありません')

  return Object.freeze({
    id: requireText(raw.id, 'ID'),
    domain: raw.domain,
    kind: raw.kind,
    stem: requireText(raw.stem, '問題文'),
    choices: Object.freeze(choices),
    answerIndex: raw.answerIndex,
    explanation: requireText(raw.explanation, '解説'),
    card: Object.freeze({
      front: requireText(raw.card?.front, 'カードの表'),
      back: requireText(raw.card?.back, 'カードの裏'),
    }),
    sourceUrl,
  })
}

export const isChoiceIndex = (index) =>
  Number.isInteger(index) && index >= 0 && index < CHOICE_COUNT

export const isCorrect = (question, choiceIndex) => question.answerIndex === choiceIndex

/** 正解の位置を覚えてしまわないように、選択肢を並べ替えた問題を返す */
export const shuffleChoices = (question, random) => {
  const order = shuffle([...question.choices.keys()], random)
  return createQuestion({
    ...question,
    choices: order.map((index) => question.choices[index]),
    answerIndex: order.indexOf(question.answerIndex),
  })
}
