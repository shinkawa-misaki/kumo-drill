import { LABELS } from './label.js'

/** 記録を見るときの分け方。まちがえた・正解したは 4 択の最後の答え、残りは利用者が付けたラベルで分ける */
export const RECORD_GROUPS = Object.freeze([
  Object.freeze({ id: 'mistaken', text: 'まちがえた' }),
  Object.freeze({ id: 'correct', text: '正解した' }),
  ...LABELS,
])
