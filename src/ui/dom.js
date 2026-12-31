/**
 * 要素を作る。文字は必ずテキストとして入れるので、Claude が作った問題に HTML が混ざっても実行されない。
 * on で始まる属性はイベントの登録になる。
 */
export const h = (tag, props = {}, ...children) => {
  const element = document.createElement(tag)
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value)
    else element.setAttribute(name, value === true ? '' : value)
  }
  element.append(
    ...children.flat().filter((child) => child !== null && child !== undefined && child !== false)
  )
  return element
}

/** mood: happy / cheer / think */
export const mascot = (mood) => {
  const svg = document.getElementById('mascot').content.firstElementChild.cloneNode(true)
  svg.dataset.mood = mood
  return svg
}
