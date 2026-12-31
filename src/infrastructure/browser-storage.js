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

/**
 * 端末のブラウザに、途中の挑戦・設定・出した問題の記録・ラベルを保存する。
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

  const loadLabels = () => {
    const entries = read('labels')
    return (Array.isArray(entries) ? entries : [])
      .filter((entry) => typeof entry?.id === 'string' && isLabel(entry.label))
      .map(({ id, label, question }) => ({ id, label, question: questionOrNull(question) }))
  }
  const labelsExcept = (id) => loadLabels().filter((entry) => entry.id !== id)

  return {
    loadLabels,
    saveLabel: (entry) => write('labels', [...labelsExcept(entry.id), entry]),
    removeLabel: (id) => write('labels', labelsExcept(id)),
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
