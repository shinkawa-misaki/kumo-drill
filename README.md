# くもドリル（AWS SAA 学習アプリ）

AWS Certified Solutions Architect - Associate（SAA-C03）を、4 択とフラッシュカードで学ぶアプリ。

- 左右のスワイプで、同じ問題の 4 択とカードを切り替える
- 問題数は 10・20・35・50・65（本番と同じ）の 5 段階。分野は本番の配点比率で割り振る
- 終わったら、同じ問題に再挑戦するか、まちがいだけ解き直すか、新しい問題にする
- 途中の挑戦・設定・出題の記録は、使っている端末のブラウザ（localStorage）だけに保存する

## 使い方

| 開き方                        | 新しい問題                               |
| ----------------------------- | ---------------------------------------- |
| claude.ai のページ            | Claude が作る。足りない分は内蔵の問題    |
| `dist/kumo-drill.html` を開く | 内蔵の問題から、しばらく出していないもの |

```bash
npm ci
npm run build   # dist/kumo-drill.html を作る。この 1 ファイルだけで動く
npm start       # 開発用に http://127.0.0.1:4173 で開く
npm test
```

claude.ai に公開するときは、`index.html`・`styles.css`・`src/`・`dist/kumo-drill.html`（`kumo-drill.html` として）を置き、`sample`（`webSearch: true`）と `downloads` を宣言する。

## 問題について

- 実際の過去問は AWS が公開しておらず、受験者には守秘義務がある。そのため、過去問や流出した問題は入れない。公開された[試験ガイド](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html)の範囲に沿って、新しく作る
- 「AI 予想」は、AI の動向から今後の出題を予想した問題。Amazon Bedrock は、2026-12 時点で対象サービスの一覧にない。プレビューの機能は扱わず、根拠の URL を必ず付ける
- 本番には複数の答えを選ぶ問題もあるが、このアプリは 1 つを選ぶ問題だけを扱う
- 問題を足すときは `src/infrastructure/questions/` に行を足す。正解は先頭に書く（表示のときに並べ替える）

## 構成

| 場所                  | 役割                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `src/domain/`         | 試験のルール。問題（`question`）、出題の割り振り（`exam-composition`）、1 回分の挑戦（`quiz-session`） |
| `src/application/`    | 挑戦を始める手順。問題の入手先と記録は引数で受け取る                                                   |
| `src/infrastructure/` | 内蔵の問題、Claude による問題作り、ブラウザへの保存                                                    |
| `src/ui/`             | 画面                                                                                                   |

`domain` はほかの層を読み込まない。`application` と `infrastructure` は `domain` だけを、`ui` の各画面は `domain` だけを読み込む。全層を組み立てるのは `src/ui/app.js` だけにする。
