import { isCorrect } from '../domain/question.js'
import { toQuestions, toSavedEntry } from './saved-questions.js'

/** 4択の答えを記録する。まちがえた問題は残し、次に正解したら外す */
export const recordAnswer = ({ bank, mistakes }, question, choiceIndex) => {
  if (isCorrect(question, choiceIndex)) mistakes.removeMistake(question.id)
  else mistakes.saveMistake(toSavedEntry(bank, question))
}

/** 最後に答えたときに、まちがえた問題 */
export const mistakenQuestions = ({ bank, mistakes }, settings) =>
  toQuestions(bank, mistakes.loadMistakes(), settings)
