import { isLabel } from '../domain/label.js'
import { RECORD_GROUPS } from '../domain/record-group.js'
import { labeledQuestions } from './label-question.js'
import { correctQuestions, mistakenQuestions } from './record-answer.js'

// 記録には、出題の設定にかかわらず、残したものをすべて見せる
const EVERYTHING = { includeAi: true }

/** 分け方ごとの問題。新しく記録した順に並べる */
export const recordedQuestions = (deps, group) => {
  if (group === 'mistaken') return mistakenQuestions(deps, EVERYTHING).reverse()
  if (group === 'correct') return correctQuestions(deps, EVERYTHING).reverse()
  if (isLabel(group)) return labeledQuestions(deps, group, EVERYTHING).reverse()
  throw new RangeError(`記録の分け方が正しくありません: ${group}`)
}

export const countRecords = (deps) =>
  Object.fromEntries(RECORD_GROUPS.map(({ id }) => [id, recordedQuestions(deps, id).length]))
