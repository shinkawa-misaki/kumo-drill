import { h, mascot } from './dom.js'
import { installGuide, otherInstallGuides } from './view-model.js'

const stepList = (steps) =>
  h(
    'ol',
    { class: 'steps' },
    steps.map((step) => h('li', {}, step))
  )

/** 端末に入れる前に見せる案内。ボタンで入れられないブラウザでは、手順を見せる */
export const installScreen = ({ state, onInstall, onSkip }) => {
  const guide = installGuide(state.platform)
  const title = h('h1', { tabindex: '-1' })
  const lead = h('p', {})
  const installButton = h('button', { class: 'button', onclick: onInstall }, 'インストール')
  const steps = h(
    'div',
    { class: 'guide' },
    h('h2', {}, `${guide.name}での入れ方`),
    stepList(guide.steps)
  )
  const panel = h(
    'section',
    { class: 'panel' },
    installButton,
    steps,
    h('p', { class: 'detail' }, guide.note)
  )
  const others = h(
    'details',
    { class: 'panel others' },
    h('summary', {}, 'ほかの端末での入れ方'),
    otherInstallGuides(state.platform).map(({ name, steps }) =>
      h('div', { class: 'guide' }, h('h2', {}, name), stepList(steps))
    )
  )

  const element = h(
    'main',
    { class: 'screen install-screen' },
    h('header', { class: 'hero' }, mascot('happy'), title, lead),
    panel,
    others,
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'link', onclick: onSkip }, 'ブラウザのまま使う')
    )
  )

  const setState = ({ installed, canPrompt }) => {
    const wasFocused = document.activeElement === installButton
    title.textContent = installed ? '入りました！' : 'くもドリルを入れる'
    lead.textContent = installed
      ? 'この画面は閉じて、入れたアプリから開いてください。'
      : 'ホーム画面やアプリの一覧から、すぐに開けます。'
    installButton.hidden = !canPrompt
    steps.hidden = canPrompt
    panel.hidden = installed
    others.hidden = installed
    // 押したボタンが消えると、キーボードや読み上げの位置が失われるため、見出しに移す
    if (wasFocused && (installed || !canPrompt)) title.focus({ preventScroll: true })
  }
  setState(state)
  return { element, setState }
}
