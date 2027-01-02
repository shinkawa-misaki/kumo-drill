import { QUESTION_COUNTS } from '../domain/exam-domain.js'
import { isLabel } from '../domain/label.js'
import { createQuestion } from '../domain/question.js'
import { restoreSession } from '../domain/quiz-session.js'

const PREFIX = 'aws-saa-study:'

const questionOrNull = (raw) => {
  try {
    return createQuestion(raw)
  } catch {
    return null
  }
}

const isCount = (value) => Number.isInteger(value) && value >= 0

const isTally = (value) =>
  isCount(value?.total) && value.total > 0 && isCount(value.correct) && value.correct <= value.total

const isResult = (value) =>
  isTally(value) &&
  [value.finishedAt, value.percent, value.unanswered, value.remembered].every(isCount)

/**
 * 端末のブラウザに、途中の挑戦・設定・出した問題の記録・ラベル・まちがえた問題・正解した問題・
 * 答えた回数・回ごとの成績を保存する。
 * 保存が禁止された環境でも画面を動かすため、失敗したときはメモリ上の値だけを使う。
 */
export const createBrowserStorage = (area) => {
  const memory = new Map()

  const read = (key) => {
    if (memory.has(key)) return memory.get(key)
    try {
      return JSON.parse(area.getItem(PREFIX + key))
    } catch {
      return null
    }
  }
  const write = (key, value) => {
    try {
      area.setItem(PREFIX + key, JSON.stringify(value))
      memory.delete(key)
    } catch {
      memory.set(key, value)
    }
  }
  const recentIds = () => {
    const ids = read('recent')
    return Array.isArray(ids) ? ids : []
  }

  /** 問題ごとの記録。同じ問題の記録は 1 つだけ持つ */
  const questionEntries = (key, isValid = () => true) => {
    const load = () => {
      const entries = read(key)
      return (Array.isArray(entries) ? entries : [])
        .filter((entry) => typeof entry?.id === 'string' && isValid(entry))
        .map((entry) => ({ ...entry, question: questionOrNull(entry.question) }))
    }
    const except = (id) => load().filter((entry) => entry.id !== id)
    return {
      load,
      save: (entry) => write(key, [...except(entry.id), entry]),
      remove: (id) => write(key, except(id)),
    }
  }
  const labels = questionEntries('labels', ({ label }) => isLabel(label))
  const mistakes = questionEntries('mistakes')
  const corrects = questionEntries('corrects')

  /** 問題の ID ごとの、答えた回数（total）と正解した回数（correct） */
  const loadTallies = () =>
    new Map(Object.entries(read('tallies') ?? {}).filter(([, tally]) => isTally(tally)))
  const loadResults = () => {
    const results = read('results')
    return Array.isArray(results) ? results.filter(isResult) : []
  }

  return {
    loadTallies,
    saveTally: (id, tally) => write('tallies', Object.fromEntries(loadTallies().set(id, tally))),
    loadResults,
    addResult: (result) => write('results', [...loadResults(), result]),
    loadLabels: labels.load,
    saveLabel: labels.save,
    removeLabel: labels.remove,
    loadMistakes: mistakes.load,
    saveMistake: mistakes.save,
    removeMistake: mistakes.remove,
    loadCorrects: corrects.load,
    saveCorrect: corrects.save,
    removeCorrect: corrects.remove,
    recentIds,
    remember: (ids) => {
      const added = new Set(ids)
      write('recent', [...recentIds().filter((id) => !added.has(id)), ...ids])
    },
    loadSettings: () => {
      const saved = read('settings')
      return {
        count: QUESTION_COUNTS.includes(saved?.count) ? saved.count : QUESTION_COUNTS[0],
        includeAi: typeof saved?.includeAi === 'boolean' ? saved.includeAi : true,
      }
    },
    saveSettings: (settings) => write('settings', settings),
    /** 「ブラウザのまま使う」を選んだか。選んだあとは、開くたびに案内を出さない */
    isInstallSkipped: () => read('install-skipped') === true,
    skipInstall: () => write('install-skipped', true),
    loadSession: () => {
      try {
        return restoreSession(read('session'))
      } catch {
        return null
      }
    },
    saveSession: (session) => write('session', session),
  }
}
