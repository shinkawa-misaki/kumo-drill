import { domainLabel } from '../domain/exam-domain.js'
import { createQuestion } from '../domain/question.js'
import { shuffle } from '../domain/random.js'

// 1 回で多く頼むと答えが途中で切れやすく、同時に多く頼むと回数の制限にかかる
const BATCH_SIZE = 5
const MAX_PARALLEL = 2

/** 依頼ごとに渡すテーマ。同じ分野の依頼どうしで、内容が重ならないようにする */
const THEMES = {
  secure: {
    exam: ['IAM とアカウント管理', 'ネットワークの保護', '暗号化と機密情報', '監査と脅威の検出'],
    ai: ['生成 AI の権限・ガードレール・データ保護'],
  },
  resilient: {
    exam: [
      '疎結合とメッセージング',
      '高可用な構成',
      '災害対策とバックアップ',
      'データベースの可用性',
    ],
    ai: ['生成 AI とエージェントの可用性・再試行・負荷分散'],
  },
  performing: {
    exam: [
      'ストレージの性能',
      'コンピューティングの拡張',
      'キャッシュとデータベース',
      '通信とデータ収集',
    ],
    ai: ['RAG・ベクトル検索・推論の性能'],
  },
  cost: {
    exam: [
      'ストレージの費用',
      'コンピューティングの購入方法',
      '通信とデータベースの費用',
      '費用の管理',
    ],
    ai: ['推論方式とモデルの選び方による費用の削減'],
  },
}

const KIND_INSTRUCTIONS = {
  exam: 'SAA-C03 の公開された試験ガイドの範囲で、本番によくある「要件を読んで最適な構成を選ぶ」形の問題にする。',
  ai: [
    'AWS の AI / 生成 AI の最新の動向（Amazon Bedrock、AgentCore、S3 Vectors、SageMaker AI など）から、今後の出題を予想した問題にする。',
    '一般提供（GA）された機能だけを扱う。プレビューの機能と、確かでない情報は使わない。',
    'sourceUrl に、根拠となる AWS 公式ページ（aws.amazon.com か docs.aws.amazon.com）の URL を必ず入れる。',
  ].join('\n'),
}

const buildPrompt = ({ domain, kind, count, theme, variation }) => `
AWS Certified Solutions Architect - Associate（SAA-C03）の日本語の練習問題を、ちょうど ${count} 問作ってください。

分野: ${domainLabel(domain)}（domain は "${domain}"）
テーマ: ${theme}（${variation}）
${KIND_INSTRUCTIONS[kind]}

守ること:
- 実際の試験問題を再現しない。流出した問題や市販の問題集も写さず、新しく作る
- 4 択で、正解は必ず 1 つ。ほかの 3 つは、もっともらしいが要件に合わないものにする
- 4 つの選択肢の長さをそろえる。正解だけを長くしない
- 選択肢は並べ替えて表示するため、解説で「A」「1 番目」のように位置を指さない
- 問題文は 120 字以内、解説は 120 字以内。スマホで読みやすい短い文にする
- card は、その問題の要点を覚えるフラッシュカード。front は短い問い、back は短い答え

次の形の JSON 配列だけを返してください:
[{"domain":"${domain}","stem":"問題文","choices":["…","…","…","…"],"answerIndex":0,"explanation":"解説","card":{"front":"問い","back":"答え"},"sourceUrl":null}]
`

const toBatches = (plan, random) =>
  plan.flatMap(({ domain, ...counts }) =>
    ['exam', 'ai'].flatMap((kind) => {
      // 問題数が少ないと一部のテーマしか使わないため、作り直すたびに順番を変える
      const themes = shuffle(THEMES[domain][kind], random)
      const batches = []
      for (let rest = counts[kind]; rest > 0; rest -= BATCH_SIZE) {
        const n = batches.length
        batches.push({
          domain,
          kind,
          count: Math.min(rest, BATCH_SIZE),
          theme: themes[n % themes.length],
          variation: `その ${n + 1}`,
        })
      }
      return batches
    })
  )

/**
 * claude.ai のページから Claude に問題を作ってもらう。
 * @param sample `claude.use('sample')` で得た関数
 */
export const createClaudeQuestionGenerator = (
  sample,
  { createId = () => crypto.randomUUID(), random = Math.random } = {}
) => {
  const parse = (reply, { domain, kind, count }, seenStems) => {
    const questions = []
    for (const raw of Array.isArray(reply) ? reply : []) {
      if (questions.length === count) break
      try {
        const question = createQuestion({ ...raw, id: `gen-${createId()}`, domain, kind })
        if (seenStems.has(question.stem)) continue
        seenStems.add(question.stem)
        questions.push(question)
      } catch {
        // 形の壊れた問題だけを捨てる。足りない分は内蔵の問題で埋まる
      }
    }
    return questions
  }

  return {
    /** 途中で失敗しても例外にせず、できた分の問題と、止めた理由（error）を返す */
    async generate(plan, { onProgress = () => {}, signal } = {}) {
      const limits = await sample.limits().catch(() => null)
      const queue = toBatches(plan, random)
      const seenStems = new Set()
      const questions = []
      let error = null

      const work = async () => {
        while (queue.length > 0 && error === null && !signal?.aborted) {
          const batch = queue.shift()
          const options = { cache: false, signal }
          if (batch.kind === 'ai' && limits?.webSearch) options.webSearch = true
          try {
            const reply = await sample.json(buildPrompt(batch), options)
            questions.push(...parse(reply, batch, seenStems))
            onProgress(questions.length)
          } catch (e) {
            if (e?.code !== 'invalid_json') error ??= e?.code ?? 'upstream_error'
          }
        }
      }
      await Promise.all(Array.from({ length: MAX_PARALLEL }, work))
      return { questions, error }
    },
  }
}
