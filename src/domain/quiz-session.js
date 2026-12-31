import { EXAM_DOMAINS } from './exam-domain.js'
import { createQuestion, isChoiceIndex, isCorrect, shuffleChoices } from './question.js'
import { shuffle } from './random.js'

/**
 * 1 回分の挑戦（集約ルート）。状態は書き換えず、操作のたびに新しいセッションを返す。
 * position が問題数と等しいとき、終了している。
 */
const begin = (questions) => {
  if (questions.length === 0) throw new RangeError('問題は1問以上必要です')
  return {
    questions,
    answers: questions.map(() => null),
    remembered: questions.map(() => false),
    position: 0,
  }
}

const replaceAt = (items, index, value) => items.map((item, i) => (i === index ? value : item))

const assertInProgress = (session) => {
  if (isFinished(session)) throw new Error('このセッションは終了しています')
}

export const startSession = (questions, { random }) =>
  begin(questions.map((question) => shuffleChoices(question, random)))

export const isFinished = ({ position, questions }) => position >= questions.length

export const currentQuestion = ({ questions, position }) => questions[position]

export const currentAnswer = ({ answers, position }) => answers[position]

export const isRemembered = ({ remembered, position }) => remembered[position]

export const answer = (session, choiceIndex) => {
  assertInProgress(session)
  if (currentAnswer(session) !== null) throw new Error('この問題は回答済みです')
  if (!isChoiceIndex(choiceIndex)) throw new RangeError('選択肢が正しくありません')
  return { ...session, answers: replaceAt(session.answers, session.position, choiceIndex) }
}

export const markCard = (session, value) => {
  assertInProgress(session)
  return { ...session, remembered: replaceAt(session.remembered, session.position, value) }
}

export const next = (session) => ({
  ...session,
  position: Math.min(session.position + 1, session.questions.length),
})

export const previous = (session) => ({ ...session, position: Math.max(session.position - 1, 0) })

const isAnsweredCorrectly = ({ questions, answers }, index) =>
  answers[index] !== null && isCorrect(questions[index], answers[index])

/** 本番と同じく、未回答は不正解と同じ扱いで正答率に含める */
export const summarize = (session) => {
  const { questions, answers, remembered } = session
  const total = questions.length
  const correct = questions.filter((_, i) => isAnsweredCorrectly(session, i)).length
  const unanswered = answers.filter((choice) => choice === null).length
  const byDomain = EXAM_DOMAINS.map(({ id: domain }) => {
    const indexes = [...questions.keys()].filter((i) => questions[i].domain === domain)
    return {
      domain,
      correct: indexes.filter((i) => isAnsweredCorrectly(session, i)).length,
      total: indexes.length,
    }
  }).filter((row) => row.total > 0)
  return {
    total,
    correct,
    wrong: total - correct - unanswered,
    unanswered,
    percent: Math.round((correct / total) * 100),
    remembered: remembered.filter(Boolean).length,
    byDomain,
  }
}

export const retry = (session, { random }) =>
  startSession(shuffle(session.questions, random), { random })

export const retryMistakes = (session, { random }) =>
  startSession(
    shuffle(
      session.questions.filter((_, i) => !isAnsweredCorrectly(session, i)),
      random
    ),
    { random }
  )

/** 保存した内容から戻す。壊れた内容では画面が動かないため、形を確かめて例外にする */
export const restoreSession = (saved) => {
  const session = begin(saved.questions.map(createQuestion))
  const { answers, remembered, position } = saved
  const count = session.questions.length
  const valid =
    Array.isArray(answers) &&
    answers.length === count &&
    answers.every((choice) => choice === null || isChoiceIndex(choice)) &&
    Array.isArray(remembered) &&
    remembered.length === count &&
    remembered.every((value) => typeof value === 'boolean') &&
    Number.isInteger(position) &&
    position >= 0 &&
    position <= count
  if (!valid) throw new TypeError('保存した内容が壊れています')
  return { ...session, answers, remembered, position }
}
