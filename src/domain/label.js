/** 解答のあとに、利用者が問題に付けるラベル。並び順は、画面のボタンの並び順 */
export const LABELS = Object.freeze([
  Object.freeze({ id: 'unknown', text: 'わからない' }),
  Object.freeze({ id: 'vague', text: 'あいまい' }),
  Object.freeze({ id: 'known', text: 'おぼえた' }),
])

export const isLabel = (id) => LABELS.some((label) => label.id === id)

export const labelText = (id) => LABELS.find((label) => label.id === id).text
