const IMAGE_URL = /^https:\/\/dl\.useall\.top\/(?:media|emoji)\/[\w./%~-]+$/i

export function routeId(value?: string) {
  if (!value) return ''
  try {
    // 微信的导航参数可能还保留百分号编码，例如 official%3AWALL。
    return decodeURIComponent(value)
  } catch (e) {
    if (!(e instanceof URIError)) throw e
    console.warn('社区路由参数无法解码（URIError）。')
    return ''
  }
}

export function allowedImage(url: string) {
  return IMAGE_URL.test(url)
}

export function proseParts(body: string) {
  const parts: { text: string; image?: string }[] = []
  let start = 0
  for (const match of body.matchAll(/!\[([^\]\n]*)\]\(([^)\s]+)\)/g)) {
    const index = match.index!
    if (index > start) parts.push({ text: body.slice(start, index) })
    parts.push(allowedImage(match[2]) ? { text: match[1], image: match[2] } : { text: match[1] || '〔图片〕' })
    start = index + match[0].length
  }
  if (start < body.length) parts.push({ text: body.slice(start) })
  return parts
}

export function dateLabel(iso: string, time = false) {
  const date = new Date(Date.parse(iso) + 8 * 60 * 60 * 1000)
  const day = `${date.getUTCMonth() + 1}月${date.getUTCDate()}日`
  return time ? `${day} ${date.toISOString().slice(11, 16)}` : day
}
