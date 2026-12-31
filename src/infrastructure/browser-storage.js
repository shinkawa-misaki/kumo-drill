import { QUESTION_COUNTS } from '../domain/exam-domain.js'
import { restoreSession } from '../domain/quiz-session.js'

const PREFIX = 'aws-saa-study:'

/**
 * 端末のブラウザに、途中の挑戦・設定・出した問題の記録を保存する。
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

  return {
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
