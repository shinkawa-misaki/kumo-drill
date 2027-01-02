import { isCorrect } from '../domain/question.js'
import { toQuestions, toSavedEntry } from './saved-questions.js'

/** 4択の答えを記録する。同じ問題は最後の答えだけを残し、まちがえた・正解したのどちらか一方に入れる */
export const recordAnswer = ({ bank, mistakes, corrects }, question, choiceIndex) => {
  const entry = toSavedEntry(bank, question)
  if (isCorrect(question, choiceIndex)) {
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
