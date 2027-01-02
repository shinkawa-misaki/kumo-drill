import { RECORD_GROUPS } from '../domain/record-group.js'
import { confirmStart } from './confirm-start.js'
import { h } from './dom.js'
import { labelButtons, questionTags, sourceLink, syncLabelButtons } from './question-parts.js'
import { filteredButtonText, recordEmptyText } from './view-model.js'

/** 端末に残した記録を、まちがえた・正解した・ラベルごとに見て、解き直す画面 */
export const recordsScreen = ({
  count,
  savedSession,
  initialGroup,
  getCounts,
  getQuestions,
  getLabel,
  onLabel,
  onGroupChange,
  onStart,
  onHome,
}) => {
  let group = initialGroup
  const { dialog, confirmFirst } = confirmStart(savedSession)

  const tabs = RECORD_GROUPS.map(({ id, text }) => {
    const number = h('strong', {})
    const tab = h('button', { class: 'group', onclick: () => select(id) }, text, number)
    return { id, tab, number }
  })
  const startButton = h('button', { class: 'button', onclick: confirmFirst(() => onStart(group)) })
  const empty = h('p', { class: 'panel empty' })
  const list = h('ul', { class: 'records' })

  const syncCounts = () => {
    const counts = getCounts()
    for (const { id, tab, number } of tabs) {
      number.textContent = counts[id]
      tab.setAttribute('aria-pressed', String(id === group))
    }
    startButton.textContent = filteredButtonText('この問題を解く', counts[group], count)
    startButton.disabled = counts[group] === 0
  }

  const details = (question) => {
    const labels = labelButtons((label) => {
      onLabel(question, getLabel(question) === label ? null : label)
      syncLabelButtons(labels, getLabel(question))
      // 一覧から消すと、押しまちがえたときに戻せないため、数だけを直す
      syncCounts()
    })
    syncLabelButtons(labels, getLabel(question))
    return [
      questionTags(question),
      h(
        'p',
        { class: 'right-answer' },
        h('strong', {}, '正解'),
        question.choices[question.answerIndex]
      ),
      h('p', {}, question.explanation),
      sourceLink(question),
      labels,
    ].filter(Boolean)
  }

  const item = (question) => {
    const body = h('div', { class: 'record-body' })
    const element = h(
      'details',
      {
        class: 'panel record',
        // 数百問になることがあるため、中身は開いたときに作る
        ontoggle: () => {
          if (element.open) body.replaceChildren(...details(question))
        },
      },
      h('summary', {}, question.stem),
      body
    )
    return h('li', {}, element)
  }

  const render = () => {
    const questions = getQuestions(group)
    syncCounts()
    empty.textContent = recordEmptyText(group)
    empty.hidden = questions.length > 0
    list.replaceChildren(...questions.map(item))
  }
  const select = (id) => {
    group = id
    onGroupChange(id)
    render()
  }
  render()

  return h(
    'main',
    { class: 'screen records-screen' },
    h(
      'header',
      { class: 'records-header' },
      h('button', { class: 'link', onclick: onHome }, 'ホームへ'),
      h('h1', { tabindex: '-1' }, 'きろく')
    ),
    h(
      'div',
      { class: 'groups', role: 'group', 'aria-label': '記録の種類' },
      tabs.map(({ tab }) => tab)
    ),
    startButton,
    empty,
    list,
    h('p', { class: 'note' }, '記録は、この端末の中だけに保存しています。'),
    dialog
  )
}
