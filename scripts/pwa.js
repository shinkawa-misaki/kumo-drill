import { createHash } from 'node:crypto'
import { replaceOnce } from './single-file.js'

const HEAD = `    <link rel="manifest" href="manifest.webmanifest" />
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png" />
    <meta name="theme-color" content="#ffa9cb" />
    <meta name="robots" content="noindex" />
  </head>`

/** 1 つにまとめた HTML に、ホーム画面に入れるための情報を足す */
export const toPwaHtml = (html) => replaceOnce(html, '  </head>', HEAD)

/**
 * sw.js に、版と、端末に入れるファイルの一覧を埋め込む。
 * @param files パスごとの中身
 */
export const toServiceWorker = (source, files) => {
  const hash = createHash('sha256').update(source)
  for (const [path, content] of Object.entries(files)) hash.update(path).update(content)
  return source
    .replace('__VERSION__', hash.digest('hex').slice(0, 12))
    .replace("['__FILES__']", () => JSON.stringify(Object.keys(files)))
}
