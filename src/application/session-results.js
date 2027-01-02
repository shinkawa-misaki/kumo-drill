import { summarize } from '../domain/quiz-session.js'

/** 終わった挑戦の成績を残す。何も答えず、カードも覚えずに進めただけの挑戦は残さない */
export const recordResult = ({ results, now }, session) => {
  const { total, correct, percent, unanswered, remembered } = summarize(session)
  if (unanswered === total && remembered === 0) return
  results.addResult({ finishedAt: now(), total, correct, percent, unanswered, remembered })
}

/** これまでの成績。新しい順に並べる */
export const pastResults = ({ results }) => results.loadResults().reverse()
