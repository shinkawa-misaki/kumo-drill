import { isCorrect } from '../domain/question.js'
import { toQuestions, toSavedEntry } from './saved-questions.js'

/** 4択の答えを記録する。最後の答えで、まちがえた・正解したのどちらか一方に入れ、答えた回数も数える */
export const recordAnswer = ({ bank, mistakes, corrects, tallies }, question, choiceIndex) => {
  const entry = toSavedEntry(bank, question)
  const success = isCorrect(question, choiceIndex)
  const { total, correct } = tallies.loadTallies().get(question.id) ?? { total: 0, correct: 0 }
  tallies.saveTally(question.id, { total: total + 1, correct: correct + (success ? 1 : 0) })
  if (success) {
    mistakes.removeMistake(question.id)
    corrects.saveCorrect(entry)
  } else {
    corrects.removeCorrect(question.id)
    mistakes.saveMistake(entry)
  }
}

/** 最後に答えたときに、まちがえた問題 */
export const mistakenQuestions = ({ bank, mistakes }, settings) =>
  toQuestions(bank, mistakes.loadMistakes(), settings)

/** 最後に答えたときに、正解した問題 */
export const correctQuestions = ({ bank, corrects }, settings) =>
  toQuestions(bank, corrects.loadCorrects(), settings)
