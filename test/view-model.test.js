import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dateTimeText,
  filteredButtonText,
  generationNotice,
  installGuide,
  otherInstallGuides,
  paneAt,
  resultHeadline,
  tallyText,
} from '../src/ui/view-model.js'

test('指を離した位置に近いほうの画面を選ぶこと', () => {
  assert.equal(paneAt(0, 390), 0)
  assert.equal(paneAt(180, 390), 0)
  assert.equal(paneAt(210, 390), 1)
  assert.equal(paneAt(390, 390), 1)
  assert.equal(paneAt(-30, 390), 0)
  assert.equal(paneAt(500, 390), 1)
  assert.equal(paneAt(0, 0), 0)
})

test('全問を新しく作れたときは、お知らせを出さないこと', () => {
  assert.equal(generationNotice({ generatedCount: 10, total: 10, error: null }), null)
})

test('足りない分を内蔵の問題で埋めたことを、理由とともに知らせること', () => {
  const notice = generationNotice({ generatedCount: 4, total: 10, error: 'rate_limited' })
  assert.match(notice, /4問/)
  assert.match(notice, /6問/)
  assert.match(notice, /利用回数/)
})

test('1問も作れなかったときは、内蔵の問題で始めたことを知らせること', () => {
  const notice = generationNotice({ generatedCount: 0, total: 10, error: 'not_granted' })
  assert.match(notice, /内蔵の問題/)
  assert.match(notice, /許可/)
})

test('自分で途中から始めたときは、失敗とは言わないこと', () => {
  const notice = generationNotice({ generatedCount: 4, total: 10, error: 'cancelled' })
  assert.doesNotMatch(notice, /できません|失敗/)
})

test('4択に1問も答えていなければ、おぼえたカードの数を見出しにすること', () => {
  const base = { total: 10, correct: 0, percent: 0, remembered: 7 }
  assert.deepEqual(resultHeadline({ ...base, unanswered: 10 }), {
    label: 'おぼえたカード',
    value: 7,
    percent: 70,
  })
  assert.deepEqual(resultHeadline({ ...base, correct: 8, percent: 80, unanswered: 0 }), {
    label: '4択の正解',
    value: 8,
    percent: 80,
  })
})

test('絞り込んだ問題が設定した問題数より多いときだけ、出る数も示すこと', () => {
  assert.equal(filteredButtonText('わからない問題だけ', 0, 10), 'わからない問題だけ（0問）')
  assert.equal(filteredButtonText('わからない問題だけ', 10, 10), 'わからない問題だけ（10問）')
  assert.equal(
    filteredButtonText('わからない問題だけ', 23, 10),
    'わからない問題だけ（23問から10問）'
  )
})

test('端末に合った入れ方を示し、記録が分かれる端末ではそれも伝えること', () => {
  const stepsOf = (platform) => installGuide(platform).steps.join()
  assert.match(stepsOf('ios'), /Safari.*ホーム画面に追加/)
  assert.match(stepsOf('android'), /Chrome.*ホーム画面に追加/)
  assert.match(stepsOf('pc'), /アドレスバー/)
  assert.match(stepsOf('mac-safari'), /Dock/)
  for (const platform of ['ios', 'mac-safari']) assert.match(installGuide(platform).note, /別/)
  for (const platform of ['android', 'pc']) assert.doesNotMatch(installGuide(platform).note, /別/)
})

test('ほかの端末での入れ方には、いまの端末を含めないこと', () => {
  const platforms = otherInstallGuides('ios').map(({ platform }) => platform)
  assert.deepEqual(platforms, ['android', 'pc', 'mac-safari'])
})

test('回数と日時を、読める形にすること', () => {
  assert.equal(tallyText({ total: 3, correct: 2 }), '3回中 2回正解')
  assert.equal(tallyText(undefined), '')
  assert.match(dateTimeText(new Date(2027, 0, 2, 14, 5).getTime()), /2027.*1.*2.*土.*14:05/)
})
