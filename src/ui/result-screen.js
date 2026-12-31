import { domainLabel } from '../domain/exam-domain.js'
import { h, mascot } from './dom.js'
import { resultHeadline } from './view-model.js'

const cheer = (percent) => {
  if (percent >= 80) return 'すごい！ この調子！'
  if (percent >= 50) return 'いい感じ。あと少し！'
  return 'ここからのびるよ。もう一回！'
}

export const resultScreen = ({
  summary,
  unknownCount,
  onRetry,
  onRetryMistakes,
  onRetryUnknown,
  onNew,
  onHome,
}) => {
  const { label, value, percent } = resultHeadline(summary)
  const mistakes = summary.total - summary.correct
  const answeredAny = summary.unanswered < summary.total

  return h(
    'main',
    { class: 'screen result-screen' },
    h(
      'header',
      { class: 'hero' },
      mascot(percent >= 50 ? 'cheer' : 'happy'),
      h('h1', { tabindex: '-1' }, cheer(percent))
    ),
    h(
      'section',
      { class: 'panel' },
      h('p', { class: 'score' }, label, h('strong', {}, `${value} / ${summary.total}`)),
      answeredAny &&
        h(
          'p',
          { class: 'detail' },
          `正答率 ${percent}%・未回答 ${summary.unanswered}問・おぼえたカード ${summary.remembered}枚`
        ),
      answeredAny &&
        h(
          'ul',
          { class: 'domains' },
          summary.byDomain.map(({ domain, correct, total }) =>
            h(
              'li',
              {},
              h('span', {}, domainLabel(domain)),
              h('span', {}, `${correct} / ${total}`),
              h('progress', { max: total, value: correct, 'aria-label': domainLabel(domain) })
            )
          )
        )
    ),
    h(
      'div',
      { class: 'actions' },
      h('button', { class: 'button', onclick: onNew }, '新しい問題にする'),
      h('button', { class: 'button sky', onclick: onRetry }, '同じ問題に再挑戦'),
      answeredAny &&
        mistakes > 0 &&
        h(
          'button',
          { class: 'button plain', onclick: onRetryMistakes },
          `まちがいだけ再挑戦（${mistakes}問）`
        ),
      unknownCount > 0 &&
        h(
          'button',
          { class: 'button plain', onclick: onRetryUnknown },
          `わからないだけ再挑戦（${unknownCount}問）`
        ),
      h('button', { class: 'button plain', onclick: onHome }, 'ホームへ')
    )
  )
}
