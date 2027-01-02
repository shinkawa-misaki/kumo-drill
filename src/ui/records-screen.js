import { RECORD_GROUPS } from '../domain/record-group.js'
import { confirmStart } from './confirm-start.js'
import { h } from './dom.js'
import { labelButtons, questionTags, sourceLink, syncLabelButtons } from './question-parts.js'
import {
  dateTimeText,
  filteredButtonText,
  recordEmptyText,
  resultHeadline,
  tallyText,
} from './view-model.js'

const resultItem = (result) => {
  const { label, value, percent } = resultHeadline(result)
  return h(
    'li',
    { class: 'panel past' },
    h('p', { class: 'past-date' }, dateTimeText(result.finishedAt)),
    h(
      'p',
      { class: 'past-score' },
      label,
      h('strong', {}, `${value} / ${result.total}（${percent}%）`)
    ),
    h('progress', { max: result.total, value, 'aria-label': label }),
    h(
      'p',
      { class: 'past-date' },
      `未回答 ${result.unanswered}問・おぼえたカード ${result.remembered}枚`
    )
  )
}

/** 端末に残した記録を見る画面。問題は種類ごとに解き直せる。成績は回ごとに並べる */
export const recordsScreen = ({
  count,
  savedSession,
  initialGroup,
  getCounts,
  getQuestions,
  getTallies,
  results,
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

  const item = (question, tally) => {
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
      h('summary', {}, question.stem, tally && h('small', { class: 'tally' }, tallyText(tally))),
      body
    )
    return h('li', {}, element)
  }

  const render = () => {
    const questions = getQuestions(group)
    const tallies = getTallies()
    syncCounts()
    empty.textContent = recordEmptyText(group)
    empty.hidden = questions.length > 0
    list.replaceChildren(...questions.map((question) => item(question, tallies.get(question.id))))
  }
  const select = (id) => {
    group = id
    onGroupChange(id)
    render()
  }
  render()

  const views = [
    {
      name: '問題',
      element: h(
        'section',
        { class: 'view', 'aria-label': '問題' },
        h(
          'div',
          { class: 'groups', role: 'group', 'aria-label': '記録の種類' },
          tabs.map(({ tab }) => tab)
        ),
        startButton,
        empty,
        list
      ),
    },
    {
      name: '成績',
      element: h(
        'section',
        { class: 'view', 'aria-label': '成績' },
        results.length > 0
          ? h('ul', { class: 'records' }, results.map(resultItem))
          : h(
              'p',
              { class: 'panel empty' },
              'まだありません。最後まで解くと、その回の成績がここに入ります。'
            )
      ),
    },
  ]
  const viewTabs = views.map(({ name }, index) =>
    h('button', { class: 'tab', onclick: () => showView(index) }, name)
  )
  const showView = (index) =>
    views.forEach(({ element }, i) => {
      element.hidden = i !== index
      viewTabs[i].setAttribute('aria-pressed', String(i === index))
    })
  showView(0)

  return h(
    'main',
    { class: 'screen records-screen' },
    h(
      'header',
      { class: 'records-header' },
      h('button', { class: 'link', onclick: onHome }, 'ホームへ'),
      h('h1', { tabindex: '-1' }, 'きろく')
    ),
    h('div', { class: 'tabs' }, viewTabs),
    views.map(({ element }) => element),
    h('p', { class: 'note' }, '記録は、この端末の中だけに保存しています。'),
    dialog
  )
}
