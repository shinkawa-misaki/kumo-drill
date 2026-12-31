# くもドリル（AWS SAA 学習アプリ）

AWS Certified Solutions Architect - Associate（SAA-C03）を、4 択とフラッシュカードで学ぶアプリ。

- 左右のスワイプで、同じ問題の 4 択とカードを切り替える
- 問題数は 10・20・35・50・65（本番と同じ）の 5 段階。分野は本番の配点比率で割り振る
- 終わったら、同じ問題に再挑戦するか、まちがいだけ・「わからない」だけを解き直すか、新しい問題にする
- 解答のあと（カードはめくったあと）に「わからない・あいまい・おぼえた」のラベルを付けられる。「わからない」を付けた問題だけを出題できる
- 途中の挑戦・設定・出題の記録・ラベルは、使っている端末のブラウザ（localStorage）だけに保存する

## 使い方

| 開き方                                                               | 新しい問題                               |
| -------------------------------------------------------------------- | ---------------------------------------- |
| claude.ai のページ                                                   | Claude が作る。足りない分は内蔵の問題    |
| `dist/kumo-drill.html` を開く                                        | 内蔵の問題から、しばらく出していないもの |
| `app/` を https の置き場に置いて開く（スマホ向け。オフラインで動く） | 内蔵の問題から、しばらく出していないもの |

```bash
npm ci
npm run build   # dist/kumo-drill.html（1 ファイルだけで動く）と、app/ を作る
npm start       # 開発用に http://127.0.0.1:4173 で開く
npm test
```

claude.ai に公開するときは、`index.html`・`styles.css`・`src/`・`dist/kumo-drill.html`（`kumo-drill.html` として）を置き、`sample`（`webSearch: true`）と `downloads` を宣言する。

### オフラインで使う（`app/`）

- 通信できる場所で一度開き、「準備完了！」が出たら、以後は通信がなくても使える。ホーム画面に入れたときは、そのアイコンからも一度、通信できる場所で開く
- 直したあとに置き直すと、通信できるときに開いた端末が新しい版を取り込み、その次に開いたときに切り替わる
- 丸文字のフォントは、通信できるときに画面で使った文字の分だけを残す。残っていない文字は、端末のフォントで表示する
- 記録は置き場の住所ごとに分かれる。claude.ai のページの記録は引き継がない
- `pwa/icon.svg` を直したら、`pwa/icons/` の PNG も作り直す（Mac: `sips -s format png -z 512 512 pwa/icon.svg --out pwa/icons/icon-512.png`。ほかに 192 と、`apple-touch-icon.png` の 180）

### GitHub Pages に置く

`main` を公開しているので、`npm run build` で作り直した `app/` をコミットしてプッシュすると、数分で https://shinkawa-misaki.github.io/kumo-drill/app/ に反映される。`app/` は直接直さない。リポジトリの直下の URL は開発用の画面で、オフラインでは動かない。

### AWS に置く

```bash
AWS_PROFILE=<個人用の設定の名前> AWS_ACCOUNT=<アカウント番号> aws/deploy.sh
```

- 直したあとに同じコマンドを実行すると更新になる。番号が接続先と違えば、何もせずに止まる
- 使うのは S3 と CloudFront だけ。CloudFront の無料枠（毎月 1TB・1,000 万リクエスト、2026-12 時点）に収まる使い方なら、かかるのは S3 の分だけで、ふつうは月 1 円に満たない。無料枠を超えた分は請求される
- 住所を知っている人は誰でも開ける。学習の記録は、それぞれの端末の外に出ない
- やめるときは、S3 のバケットを空にしてから、CloudFormation のスタック `kumo-drill` を消す

## 問題について

- 実際の過去問は AWS が公開しておらず、受験者には守秘義務がある。そのため、過去問や流出した問題は入れない。公開された[試験ガイド](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html)の範囲に沿って、新しく作る
- 「AI 予想」は、AI の動向から今後の出題を予想した問題。Amazon Bedrock は、2026-12 時点で対象サービスの一覧にない。プレビューの機能は扱わず、根拠の URL を必ず付ける
- 本番には複数の答えを選ぶ問題もあるが、このアプリは 1 つを選ぶ問題だけを扱う
- 問題を足すときは `src/infrastructure/questions/` に行を足す。正解は先頭に書く（表示のときに並べ替える）

## 構成

| 場所                  | 役割                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `src/domain/`         | 試験のルール。問題（`question`）、出題の割り振り（`exam-composition`）、1 回分の挑戦（`quiz-session`）、ラベル（`label`） |
| `src/application/`    | 挑戦を始める手順と、ラベルを付ける手順。問題の入手先と記録は引数で受け取る                                                   |
| `src/infrastructure/` | 内蔵の問題、Claude による問題作り、ブラウザへの保存、オフラインの準備                                  |
| `pwa/`                | ホーム画面に入れて使う版だけに置くファイル（`sw.js`・アイコンなど）                                    |
| `aws/`                | AWS の設定（`template.yaml`）と、置く手順（`deploy.sh`）                                               |
| `src/ui/`             | 画面                                                                                                   |

`domain` はほかの層を読み込まない。`application` と `infrastructure` は `domain` だけを、`ui` の各画面は `domain` だけを読み込む。全層を組み立てるのは `src/ui/app.js` だけにする。
