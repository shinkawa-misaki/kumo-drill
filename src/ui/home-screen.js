import { FULL_EXAM_COUNT, QUESTION_COUNTS } from '../domain/exam-domain.js'
import { isFinished } from '../domain/quiz-session.js'
import { h, mascot } from './dom.js'
import { filteredButtonText, installGuide } from './view-model.js'

export const homeScreen = ({
  settings,
  savedSession,
  countMistakes,
  countUnknown,
  onChange,
  onStart,
  onStartMistakes,
  onStartUnknown,
  onGenerate,
  onResume,
  onSaveApp,
  onInstall,
}) => {
  const saveMessage = h('p', { class: 'note', role: 'status' })
  const inProgress = Boolean(savedSession) && !isFinished(savedSession)
  const progress = inProgress && `${savedSession.position + 1} / ${savedSession.questions.length}`

  // 途中の挑戦は 1 つしか残せないため、消す前に確かめる
  let startNew = null
  const confirmation = h(
    'dialog',
    { 'aria-labelledby': 'confirm-title' },
    h('h2', { id: 'confirm-title' }, '新しく始める？'),
    h('p', {}, `途中の挑戦（${progress}）は消えます。`),
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'button', onclick: () => closeThen(startNew) }, '新しく始める'),
      h('button', { class: 'button plain', onclick: () => confirmation.close() }, 'もどる')
    )
  )
  const closeThen = (action) => {
    confirmation.close()
    action()
  }
  const confirmFirst = (action) => () => {
    if (!inProgress) return action()
    startNew = action
    confirmation.showModal()
  }

  const filteredButton = (name, countAvailable, onclick) => {
    const element = h('button', { class: 'button plain', onclick: confirmFirst(onclick) })
    const refresh = () => {
      const available = countAvailable()
      element.textContent = filteredButtonText(name, available, settings.count)
      element.disabled = available === 0
    }
    return { element, refresh }
  }
  const mistakes = filteredButton('まちがえた問題だけ', countMistakes, onStartMistakes)
  const unknown = filteredButton('わからない問題だけ', countUnknown, onStartUnknown)
  const unknownNote = h(
    'p',
    { class: 'note' },
    '解答のあとに「わからない」を付けると、その問題だけを出せます。'
  )
  const refreshFiltered = () => {
    mistakes.refresh()
    unknown.refresh()
    unknownNote.hidden = !unknown.element.disabled
  }
  const change = (changed) => {
    settings = { ...settings, ...changed }
    onChange(changed)
    refreshFiltered()
  }
  refreshFiltered()

  const generateButton = h(
    'button',
    { class: 'button plain', hidden: true, onclick: confirmFirst(onGenerate) },
    'Claudeに新しく作ってもらう'
  )
  const saveButton = h(
    'button',
    {
      class: 'link',
      hidden: true,
      onclick: async () => {
        saveMessage.textContent = await onSaveApp()
      },
    },
    'アプリを端末に保存'
  )
  const offlineNote = h('p', { class: 'note', hidden: true }, '準備完了！ 通信がなくても使えます。')
  const title = h('h1', { tabindex: '-1' }, 'くもドリル')
  const installButton = h('button', { class: 'button', onclick: onInstall }, 'インストール')
  const installTitle = h('h2', { id: 'install-title', tabindex: '-1' }, 'アプリとして入れる')
  const installSteps = h('p', {})
  const installNote = h('p', { class: 'detail' })
  const installPanel = h(
    'section',
    { class: 'panel install', hidden: true, 'aria-labelledby': 'install-title' },
    installTitle,
    installButton,
    installSteps,
    installNote
  )
  const counts = QUESTION_COUNTS.map((count) =>
    h(
      'label',
      { class: 'count' },
      h('input', {
        type: 'radio',
        name: 'count',
        value: count,
        checked: count === settings.count,
        onchange: () => change({ count }),
      }),
      h('span', {}, `${count}`, count === FULL_EXAM_COUNT ? h('small', {}, '本番') : null)
    )
  )

  const element = h(
    'main',
    { class: 'screen home' },
    h(
      'header',
      { class: 'hero' },
      mascot('happy'),
      title,
      h('p', {}, 'AWS SAA（SAA-C03）を、4択とカードでさくっと。')
    ),
    installPanel,
    h(
      'section',
      { class: 'panel' },
      h('fieldset', {}, h('legend', {}, '何問やる？'), h('div', { class: 'counts' }, counts)),
      h(
        'label',
        { class: 'switch' },
        h('input', {
          type: 'checkbox',
          role: 'switch',
          checked: settings.includeAi,
          onchange: (event) => change({ includeAi: event.target.checked }),
        }),
        h('span', {}, 'AI予想問題をまぜる', h('small', {}, '最新のAI動向から2割'))
      )
    ),
    h(
      'div',
      { class: 'actions' },
      savedSession &&
        h(
          'button',
          { class: 'button sky', onclick: onResume },
          inProgress ? `つづきから（${progress}）` : '前回の結果を見る'
        ),
      h('button', { class: 'button', onclick: confirmFirst(onStart) }, 'スタート'),
      mistakes.element,
      unknown.element,
      unknownNote,
      generateButton
    ),
    saveButton,
    saveMessage,
    offlineNote,
    h(
      'p',
      { class: 'note' },
      '問題は、公開された試験ガイドをもとにしたオリジナルです。実際の過去問ではありません。'
    ),
    confirmation
  )

  const showInstall = (install) => {
    const wasFocused = document.activeElement === installButton
    installPanel.hidden = install === null || install.installed
    if (!installPanel.hidden) {
      const { steps, note } = installGuide(install.platform)
      installButton.hidden = !install.canPrompt
      installSteps.hidden = install.canPrompt
      installSteps.textContent = steps
      installNote.textContent = note
    }
    // 押したボタンが消えると、キーボードや読み上げの位置が失われるため、近くの見出しに移す
    if (!wasFocused || (!installPanel.hidden && !installButton.hidden)) return
    const heading = installPanel.hidden ? title : installTitle
    heading.focus({ preventScroll: true })
  }

  /** 使えるようになった機能のボタンだけを出す。作り直すと、操作中のフォーカスが外れる */
  const setAvailable = ({ generate, save, offline, install }) => {
    generateButton.hidden = !generate
    saveButton.hidden = !save
    offlineNote.hidden = !offline
    showInstall(install)
  }
  return { element, setAvailable }
}
