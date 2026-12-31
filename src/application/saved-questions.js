/** 端末に残す形にする。Claude が作った問題は内蔵の問題にないため、本文も残さないと、あとで出題できない */
export const toSavedEntry = (bank, question) => ({
  id: question.id,
  question: bank.some(({ id }) => id === question.id) ? null : question,
})

/** 端末に残した記録から、出題できる問題に戻す。AI予想をまぜない設定なら、AI予想の問題は除く */
export const toQuestions = (bank, entries, { includeAi }) => {
  const byId = new Map(bank.map((question) => [question.id, question]))
  return entries
    .map(({ id, question }) => byId.get(id) ?? question)
    .filter((question) => question !== null && (includeAi || question.kind !== 'ai'))
}
