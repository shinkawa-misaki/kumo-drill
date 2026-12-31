import { domainLabel } from '../domain/exam-domain.js'
import { LABELS, labelText } from '../domain/label.js'
import { isCorrect } from '../domain/question.js'
import * as Session from '../domain/quiz-session.js'
import { h } from './dom.js'
import { paneAt } from './view-model.js'

const MODES = ['4択', 'カード']

const questionTags = ({ kind, domain }) =>
  h(
    'p',
    { class: 'tags' },
    kind === 'ai' ? h('span', { class: 'tag ai' }, 'AI予想') : null,
    h('span', { class: 'tag' }, domainLabel(domain))
  )

/**
 * 挑戦中の画面。左右のスワイプで、同じ問題の 4 択とカードを切り替える。
 * 問題を進めても見ている側を保つため、枠は作り直さず中身だけを入れ替える。
 */
export const quizScreen = ({
  session,
  initialPane = 0,
  notice,
  getLabel,
  onLabel,
  onAnswer,
  onUpdate,
  onPaneChange,
  onQuit,
}) => {
  let pane = initialPane

  const progress = h('progress', { 'aria-label': '進み具合' })
  const counter = h('h1', { class: 'counter', tabindex: '-1' })
  const panes = MODES.map((label) => h('section', { class: 'pane', 'aria-label': label }))
  const pager = h('div', { class: 'pager' }, panes)
  const tabs = MODES.map((label, index) =>
    h('button', { class: 'tab', onclick: () => showPane(index) }, label)
  )
  const back = h(
    'button',
    { class: 'button plain', onclick: () => move(Session.previous) },
    'まえへ'
  )
  const forward = h('button', { class: 'button', onclick: () => move(Session.next) })
  const closeNotice = () => {
    noticeBox.remove()
    counter.focus({ preventScroll: true })
  }
  const noticeText = h('p', { role: 'status' })
  const noticeBox =
    notice &&
    h(
      'div',
      { class: 'notice' },
      noticeText,
      h('button', { class: 'close', onclick: closeNotice }, 'とじる')
    )

  const update = (nextSession) => {
    session = nextSession
    onUpdate(session)
  }

  const move = (step) => {
    update(step(session))
    if (Session.isFinished(session)) return
    render()
    counter.focus({ preventScroll: true })
  }

  const syncPane = () => {
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === pane)))
    // 隠れる側にフォーカスが残っていると失われ、矢印キーでの切り替えも効かなくなる
    if (panes[1 - pane].contains(document.activeElement)) tabs[pane].focus({ preventScroll: true })
    // 見えていない側のボタンに、キーボードや読み上げで入れないようにする
    panes.forEach((element, i) => {
      element.inert = i !== pane
    })
  }

  const showPane = (index, behavior = 'smooth') => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    pager.scrollTo({ left: index * pager.clientWidth, behavior: reduced ? 'auto' : behavior })
  }

  const labelButtons = (onSelect) =>
    h(
      'div',
      { class: 'labels', role: 'group', 'aria-label': 'この問題のラベル' },
      LABELS.map(({ id, text }) =>
        h('button', { class: 'button plain', onclick: () => onSelect(id) }, text)
      )
    )

  // 作り直すと、押したボタンのフォーカスと、カードの表裏が失われるため、表示だけを変える
  const syncLabel = () => {
    const current = getLabel(Session.currentQuestion(session))
    for (const group of pager.querySelectorAll('.labels')) {
      LABELS.forEach(({ id }, i) =>
        group.children[i].setAttribute('aria-pressed', String(id === current))
      )
    }
    const note = panes[1].querySelector('.label-note')
    note.hidden = current === null
    note.textContent = current === null ? '' : `ラベル：${labelText(current)}`
  }

  /** 付けたラベルをもう一度押すと外れる */
  const toggleLabel = (label) => {
    const question = Session.currentQuestion(session)
    onLabel(question, getLabel(question) === label ? null : label)
    syncLabel()
  }

  const renderChoices = () => {
    const question = Session.currentQuestion(session)
    const chosen = Session.currentAnswer(session)
    const answered = chosen !== null

    const choices = question.choices.map((text, index) => {
      const correct = isCorrect(question, index)
      const state = !answered ? '' : correct ? 'correct' : index === chosen ? 'wrong' : 'rest'
      const mark = { correct: '正解', wrong: 'あなたの答え' }[state]
      return h(
        'button',
        {
          class: `choice ${state}`,
          disabled: answered,
          onclick: () => {
            update(Session.answer(session, index))
            onAnswer(question, index)
            renderChoices()
            syncLabel()
            const result = panes[0].querySelector('.result')
            result.focus({ preventScroll: true })
            result.scrollIntoView({ block: 'nearest' })
          },
        },
        h('span', {}, text),
        mark ? h('strong', {}, mark) : null
      )
    })

    const success = answered && isCorrect(question, chosen)
    const result =
      answered &&
      h(
        'div',
        { class: `result ${success ? 'success' : 'miss'}`, tabindex: '-1' },
        h('h3', {}, success ? 'せいかい！' : 'ざんねん…'),
        h('p', {}, question.explanation),
        question.sourceUrl &&
          h(
            'a',
            { href: question.sourceUrl, target: '_blank', rel: 'noopener noreferrer' },
            'くわしく見る（AWS）'
          ),
        labelButtons(toggleLabel)
      )

    panes[0].replaceChildren(
      ...[
        questionTags(question),
        h('h2', { class: 'stem' }, question.stem),
        h('div', { class: 'choices' }, choices),
        result,
      ].filter(Boolean)
    )
  }

  const renderCard = () => {
    const question = Session.currentQuestion(session)
    let flipped = false

    const side = h('small', {})
    const text = h('span', { 'aria-live': 'polite' })
    const card = h('button', { class: 'card', onclick: () => flip() }, side, text)
    const rating = labelButtons((label) => {
      onLabel(question, label)
      move((s) => Session.next(Session.markCard(s, label === 'known')))
    })
    const show = () => {
      card.classList.toggle('back', flipped)
      side.textContent = flipped ? 'こたえ' : 'タップでめくる'
      text.textContent = flipped ? question.card.back : question.card.front
      rating.classList.toggle('waiting', !flipped)
      rating.inert = !flipped
    }
    const flip = () => {
      flipped = !flipped
      show()
    }
    show()

    panes[1].replaceChildren(
      questionTags(question),
      h('p', { class: 'label-note' }),
      card,
      rating
    )
    syncLabel()
  }

  const render = () => {
    const { position, questions } = session
    progress.max = questions.length
    progress.value = position + 1
    counter.textContent = `${position + 1} / ${questions.length}`
    back.disabled = position === 0
    forward.textContent = position === questions.length - 1 ? 'けっかを見る' : 'つぎへ'
    renderChoices()
    renderCard()
    for (const element of panes) element.scrollTop = 0
  }

  pager.addEventListener('scroll', () => {
    const visible = paneAt(pager.scrollLeft, pager.clientWidth)
    if (visible === pane) return
    pane = visible
    syncPane()
    onPaneChange(pane)
  })

  const element = h(
    'main',
    {
      class: 'screen quiz',
      onkeydown: (event) => {
        if (event.key === 'ArrowLeft') showPane(0)
        if (event.key === 'ArrowRight') showPane(1)
      },
    },
    h(
      'header',
      { class: 'topbar' },
      h('button', { class: 'quit', onclick: onQuit }, 'やめる'),
      progress,
      counter
    ),
    noticeBox || null,
    h('div', { class: 'tabs' }, tabs),
    pager,
    h('footer', { class: 'bottombar' }, back, forward)
  )

  render()
  syncPane()
  // 画面に出たあとで文字を入れないと、読み上げソフトがお知らせとして読まない
  if (notice) setTimeout(() => noticeText.append(notice), 100)

  // 画面の回転などで幅が変わっても、見ていた側にとどまる。最初の表示の位置もここで決まる
  new ResizeObserver(() => showPane(pane, 'instant')).observe(pager)

  return element
}
