#!/bin/bash
# スマホに入れる版（dist/pwa/）を、自分の AWS アカウントに置く。直したあとに実行し直すと更新になる
#   AWS_PROFILE=<個人用> AWS_ACCOUNT=<アカウント番号> aws/deploy.sh
# 会社用の設定で動かしてしまわないように、番号が一致しなければ止まる
set -euo pipefail
cd "$(dirname "$0")/.."
export AWS_PAGER="" AWS_DEFAULT_REGION=ap-northeast-1 AWS_REGION=ap-northeast-1
STACK=kumo-drill
: "${AWS_PROFILE:?AWS_PROFILE に個人用の設定の名前を入れてください}"
: "${AWS_ACCOUNT:?AWS_ACCOUNT に置き先のアカウント番号を入れてください}"
ACTUAL="$(aws sts get-caller-identity --query Account --output text)"
# 変数のすぐ後ろに全角文字が続くときは ${} で囲む（Mac の bash 3.2 は、全角文字を変数名の続きと読むことがある）
[ "$ACTUAL" = "$AWS_ACCOUNT" ] || { echo "接続先は ${ACTUAL} です。${AWS_ACCOUNT} ではないので止めます"; exit 1; }

echo "1/3 アプリを組み立てる"
npm test --silent >/dev/null || { echo "テストが通らないので止めます。npm test で確かめてください"; exit 1; }
npm run --silent build

echo "2/3 AWS の設定を作る（初回は数分かかる）"
aws cloudformation deploy --stack-name "$STACK" --template-file aws/template.yaml --no-fail-on-empty-changeset
out() { aws cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
BUCKET="$(out Bucket)"
[ -n "$BUCKET" ] && [ "$BUCKET" != None ] || { echo "AWS の設定を読み取れませんでした"; exit 1; }

echo "3/3 アプリのファイルを置く"
# 版の目印になる sw.js は、ほかのファイルがそろってから最後に置く
put() { aws s3 cp "dist/pwa/$1" "s3://$BUCKET/$1" --content-type "$2" --cache-control no-cache --only-show-errors; }
for ICON in dist/pwa/icons/*.png; do put "icons/${ICON##*/}" image/png; done
put manifest.webmanifest application/manifest+json
put index.html "text/html; charset=utf-8"
put sw.js "text/javascript; charset=utf-8"
echo "できました: $(out Url)"
