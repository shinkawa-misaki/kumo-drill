/** 横スクロールの位置から、見えている画面（0: 4択 / 1: カード）を求める */
export const paneAt = (scrollLeft, width) =>
  width > 0 ? Math.min(1, Math.max(0, Math.round(scrollLeft / width))) : 0

const REASONS = {
  rate_limited: 'Claude の利用回数の上限に達しました。',
  not_granted: 'Claude の利用が許可されていません。',
  sampling_disabled: 'このアカウントでは Claude を使えません。',
  session_expired: 'claude.ai にもう一度ログインしてください。',
  cancelled: '',
}

/** 頼んだとおりに作れなかったときだけ、何が出題されるかを伝える */
export const generationNotice = ({ generatedCount, total, error }) => {
  if (generatedCount === total) return null
  const reason = error === null ? '' : REASONS[error] ?? '新しい問題を最後まで作れませんでした。'
  const mix =
    generatedCount === 0
      ? '内蔵の問題で始めます。'
      : `新しい問題${generatedCount}問と、内蔵の問題${total - generatedCount}問で始めます。`
  return reason + mix
}

/** 設定した問題数より多くあるときは、そのうち何問が出るかも伝える */
export const filteredButtonText = (name, available, count) =>
  available > count ? `${name}（${available}問から${count}問）` : `${name}（${available}問）`

/** カードだけで学んだ人に「正解 0 問」と見せないため、使ったほうの成果を見出しにする */
export const resultHeadline = ({ total, correct, percent, unanswered, remembered }) =>
  unanswered === total
    ? {
        label: 'おぼえたカード',
        value: remembered,
        percent: Math.round((remembered / total) * 100),
      }
    : { label: '4択の正解', value: correct, percent }

const SHARED_RECORD = '記録は、このブラウザで使っていた分を引き継ぎます。'
// Safari では、入れたアプリとブラウザで記録の置き場が分かれる
const SEPARATE_RECORD = '入れたアプリの記録は、このブラウザの記録とは別になります。'

const INSTALL_GUIDES = [
  {
    platform: 'ios',
    name: 'iPhone・iPad',
    steps: [
      'Safari でこのページを開く',
      '共有ボタン（□に↑）を押す',
      '「ホーム画面に追加」を選び、「追加」を押す',
    ],
    note: SEPARATE_RECORD,
  },
  {
    platform: 'android',
    name: 'Android',
    steps: [
      'Chrome でこのページを開く',
      '右上のメニュー（︙）を押す',
      '「ホーム画面に追加」を選び、「インストール」を押す',
    ],
    note: SHARED_RECORD,
  },
  {
    platform: 'pc',
    name: 'パソコンの Chrome・Edge',
    steps: [
      'Chrome か Edge でこのページを開く',
      'アドレスバーの右の、インストールのアイコンを押す',
      '「インストール」を押す',
    ],
    note: SHARED_RECORD,
  },
  {
    platform: 'mac-safari',
    name: 'Mac の Safari',
    steps: ['メニューの「ファイル」を開く', '「Dock に追加」を選び、「追加」を押す'],
    note: SEPARATE_RECORD,
  },
]

/** 端末に入れる手順と、入れる前に知っておくこと */
export const installGuide = (platform) =>
  INSTALL_GUIDES.find((guide) => guide.platform === platform)

export const otherInstallGuides = (platform) =>
  INSTALL_GUIDES.filter((guide) => guide.platform !== platform)

/** 記録がないときに、どうすれば入るかを伝える */
export const recordEmptyText = (group) =>
  ({
    mistaken: 'まだありません。4択でまちがえた問題が、ここに入ります。',
    correct: 'まだありません。4択で正解した問題が、ここに入ります。',
  }[group] ?? 'まだありません。解答のあとにラベルを付けると、ここに入ります。')

/** 回数を数え始める前の記録には、回数がない */
export const tallyText = (tally) =>
  tally === undefined ? '' : `${tally.total}回中 ${tally.correct}回正解`

const DATE_TIME = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

export const dateTimeText = (time) => DATE_TIME.format(time)
