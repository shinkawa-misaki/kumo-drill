import { pickLeastRecent, planExam, selectQuestions } from '../domain/exam-composition.js'
import { startSession } from '../domain/quiz-session.js'
import { shuffle } from '../domain/random.js'
import { unknownAmong, unknownQuestions } from './label-question.js'
import { mistakenQuestions } from './record-answer.js'
import { recordedQuestions } from './study-record.js'

const rememberBankQuestions = ({ bank, history }, questions) => {
  const bankIds = new Set(bank.map(({ id }) => id))
  history.remember(questions.map(({ id }) => id).filter((id) => bankIds.has(id)))
}

/** 内蔵の問題から、しばらく出していないものを選んで始める */
export const startFromBank = (deps, { count, includeAi }) => {
  const { bank, history, random } = deps
  const questions = selectQuestions(bank, planExam(count, { includeAi }), {
    random,
    recentIds: history.recentIds(),
  })
  rememberBankQuestions(deps, questions)
  return startSession(questions, { random })
}

/** 絞り込んだ問題だけで始める。count 問に足りなければ、ある分だけを出す */
const startFromSaved = ({ history, random }, candidates, count) => {
  const questions = pickLeastRecent(candidates, count, {
    random,
    recentIds: history.recentIds(),
  })
  // 作った問題も記録しないと、いつも「まだ出していない」と見なされ、内蔵の問題に順番が回らない
  history.remember(questions.map(({ id }) => id))
  return startSession(shuffle(questions, random), { random })
}

/** 「わからない」を付けた問題だけで始める */
export const startFromUnknown = (deps, settings) =>
  startFromSaved(deps, unknownQuestions(deps, settings), settings.count)

/** 最後に答えたときに、まちがえた問題だけで始める */
export const startFromMistakes = (deps, settings) =>
  startFromSaved(deps, mistakenQuestions(deps, settings), settings.count)

/** 記録の画面で選んだ分け方の問題だけで始める */
export const startFromRecords = (deps, group, count) =>
  startFromSaved(deps, recordedQuestions(deps, group), count)

/** 終わった挑戦の問題のうち、「わからない」を付けたものだけで再挑戦する */
export const retryUnknown = (deps, { questions }) => {
  const { random } = deps
  return startSession(shuffle(unknownAmong(deps, questions), random), { random })
}

/**
 * 新しい問題を作って始める。足りない分は内蔵の問題で埋め、頼んだ問題数を必ず守る。
 * 作っている間に利用者がやめたら（isAbandoned）、始めずに null を返す
 */
export const startWithGenerated = async (
  deps,
  { count, includeAi, onProgress, signal, isAbandoned = () => false }
) => {
  const { bank, history, random, generator } = deps
  const plan = planExam(count, { includeAi })
  const { questions: generated, error } = await generator.generate(plan, { onProgress, signal })
  if (isAbandoned()) return null

  // 内蔵の問題をすべて「出題済み」として並べると、作った問題が必ず先に選ばれる
  const recent = history.recentIds()
  const recentSet = new Set(recent)
  const unseenBankIds = bank.map(({ id }) => id).filter((id) => !recentSet.has(id))
  const questions = selectQuestions([...generated, ...bank], plan, {
    random,
    // 並び順が「古く出した順」と見なされるため、混ぜないと毎回同じ問題で埋まる
    recentIds: [...shuffle(unseenBankIds, random), ...recent],
  })
  rememberBankQuestions(deps, questions)

  const generatedIds = new Set(generated.map(({ id }) => id))
  return {
    session: startSession(questions, { random }),
    generatedCount: questions.filter(({ id }) => generatedIds.has(id)).length,
    error,
  }
}
