import { domainLabel } from '../domain/exam-domain.js'
import { LABELS } from '../domain/label.js'
import { h } from './dom.js'

export const questionTags = ({ kind, domain }) =>
  h(
    'p',
    { class: 'tags' },
    kind === 'ai' ? h('span', { class: 'tag ai' }, 'AI予想') : null,
    h('span', { class: 'tag' }, domainLabel(domain))
  )

export const sourceLink = ({ sourceUrl }) =>
  sourceUrl &&
  h('a', { href: sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, 'くわしく見る（AWS）')

export const labelButtons = (onSelect) =>
  h(
    'div',
    { class: 'labels', role: 'group', 'aria-label': 'この問題のラベル' },
    LABELS.map(({ id, text }) =>
      h('button', { class: 'button plain', onclick: () => onSelect(id) }, text)
    )
  )

/** 付いているラベルのボタンを、押した状態にする */
export const syncLabelButtons = (group, current) =>
  LABELS.forEach(({ id }, i) =>
    group.children[i].setAttribute('aria-pressed', String(id === current))
  )
