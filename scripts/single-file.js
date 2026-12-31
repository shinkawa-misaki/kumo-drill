export const replaceOnce = (html, target, replacement) => {
  if (!html.includes(target)) throw new Error(`埋め込む場所が見つかりません: ${target}`)
  // 文字列で渡すと $& などが置換の記号として解釈されるため、関数で渡す
  return html.replace(target, () => replacement)
}

/** 画面一式を、ダブルクリックで開ける 1 つの HTML にまとめる */
export const toSingleFile = ({ html, css, js }) => {
  const safeJs = js.replaceAll('</script', '<\\/script')
  const withStyle = replaceOnce(
    html,
    '<link rel="stylesheet" href="styles.css" />',
    `<style>\n${css}\n</style>`
  )
  return replaceOnce(
    withStyle,
    '<script type="module" src="src/ui/app.js"></script>',
    `<script>\n${safeJs}\n</script>`
  )
}
