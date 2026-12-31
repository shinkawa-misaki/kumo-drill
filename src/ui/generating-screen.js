import { h, mascot } from './dom.js'

export const generatingScreen = ({ total, onStartNow, onBack }) => {
  const bar = h('progress', { max: total, value: 0, 'aria-label': '作った問題の数' })
  const label = h('p', { class: 'making-count', 'aria-live': 'polite' }, `0 / ${total}問`)
  const startNow = h(
    'button',
    { class: 'button', disabled: true, onclick: onStartNow },
    'できた分ではじめる'
  )
  const element = h(
    'main',
    { class: 'screen making' },
    mascot('think'),
    h('h1', { tabindex: '-1' }, '問題を作っています'),
    label,
    bar,
    h('p', { class: 'note' }, `${total}問だと、数分かかることがあります。`),
    h(
      'div',
      { class: 'actions' },
      startNow,
      h('button', { class: 'button plain', onclick: onBack }, 'やめてもどる')
    )
  )
  const setProgress = (count) => {
    bar.value = count
    label.textContent = `${count} / ${total}問`
    startNow.disabled = count === 0
  }
  return { element, setProgress }
}
