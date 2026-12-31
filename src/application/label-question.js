/** 問題にラベルを付ける。label が null なら外す */
export const labelQuestion = ({ bank, labels }, question, label) => {
  if (label === null) return labels.removeLabel(question.id)
  // Claude が作った問題は内蔵の問題にないため、本文も残さないと、あとで出題できない
  const inBank = bank.some(({ id }) => id === question.id)
  labels.saveLabel({ id: question.id, label, question: inBank ? null : question })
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

/** 「わからない」を付けた問題。AI予想をまぜない設定なら、AI予想の問題は除く */
export const unknownQuestions = ({ bank, labels }, { includeAi }) => {
  const byId = new Map(bank.map((question) => [question.id, question]))
  return labels
    .loadLabels()
    .filter(({ label }) => label === 'unknown')
    .map(({ id, question }) => byId.get(id) ?? question)
    .filter((question) => question !== null && (includeAi || question.kind !== 'ai'))
}
