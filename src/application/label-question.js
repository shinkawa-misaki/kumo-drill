import { toQuestions, toSavedEntry } from './saved-questions.js'

/** 問題にラベルを付ける。label が null なら外す */
export const labelQuestion = ({ bank, labels }, question, label) => {
  if (label === null) return labels.removeLabel(question.id)
  labels.saveLabel({ ...toSavedEntry(bank, question), label })
}

export const labelOf = ({ labels }, { id }) =>
  labels.loadLabels().find((entry) => entry.id === id)?.label ?? null

/** 渡した問題のうち、「わからない」を付けたもの */
export const unknownAmong = ({ labels }, questions) => {
  const unknownIds = new Set(
    labels
      .loadLabels()
      .filter(({ label }) => label === 'unknown')
      .map(({ id }) => id)
  )
  return questions.filter(({ id }) => unknownIds.has(id))
}

/** 指定したラベルを付けた問題 */
export const labeledQuestions = ({ bank, labels }, target, settings) =>
  toQuestions(
    bank,
    labels.loadLabels().filter(({ label }) => label === target),
    settings
  )

/** 「わからない」を付けた問題 */
export const unknownQuestions = (deps, settings) => labeledQuestions(deps, 'unknown', settings)
