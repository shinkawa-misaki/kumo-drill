import { isFinished } from '../domain/quiz-session.js'
import { h } from './dom.js'

/** 途中の挑戦は 1 つしか残せないため、新しく始めて消す前に確かめる */
export const confirmStart = (savedSession) => {
  const inProgress = Boolean(savedSession) && !isFinished(savedSession)
  const progress = inProgress && `${savedSession.position + 1} / ${savedSession.questions.length}`
  let startNew = null
  const closeThen = (action) => {
    dialog.close()
    action()
  }
  const dialog = h(
    'dialog',
    { 'aria-labelledby': 'confirm-title' },
    h('h2', { id: 'confirm-title' }, '新しく始める？'),
    h('p', {}, `途中の挑戦（${progress}）は消えます。`),
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'button', onclick: () => closeThen(startNew) }, '新しく始める'),
      h('button', { class: 'button plain', onclick: () => dialog.close() }, 'もどる')
    )
  )
  const confirmFirst = (action) => () => {
    if (!inProgress) return action()
    startNew = action
    dialog.showModal()
  }
  return { dialog, confirmFirst, progress }
}
