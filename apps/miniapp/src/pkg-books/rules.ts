export const MAX_BOOK_PRICE = 100_000

export function parseBookCents(input: string) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.normalize('NFKC').trim())
  if (!match) return null
  const price = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return price <= MAX_BOOK_PRICE ? price : null
}

export function bookYuan(cents: number) {
  return String(cents / 100)
}

function isbn13CheckDigit(prefix: string) {
  const sum = [...prefix].reduce((total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 1 : 3), 0)
  return (10 - sum % 10) % 10
}

export function normalizeBookIsbn(input: string) {
  const value = input.normalize('NFKC').replace(/[\s-]/g, '').toUpperCase()
  if (/^\d{9}[\dX]$/.test(value)) {
    const sum = [...value].reduce((total, digit, i) => total + (digit === 'X' ? 10 : Number(digit)) * (10 - i), 0)
    if (sum % 11 !== 0) return null
    const prefix = '978' + value.slice(0, 9)
    return prefix + isbn13CheckDigit(prefix)
  }
  return /^97[89]\d{10}$/.test(value) && Number(value[12]) === isbn13CheckDigit(value.slice(0, 12)) ? value : null
}

export function scannedBookIsbn(scanType: string, result: string) {
  return scanType === 'EAN_13' && /^\d{13}$/.test(result) ? normalizeBookIsbn(result) : null
}

export function bookRouteParam(value?: string) {
  try {
    return value ? decodeURIComponent(value) : ''
  } catch (e) {
    if (!(e instanceof URIError)) throw e
    console.warn('二手书导航参数无法解码（URIError）')
    return ''
  }
}

export function bookDetailUrl(id: string) {
  return '/pkg-books/detail?id=' + encodeURIComponent(id)
}

export function reservationTime(expires: string | null, now: number) {
  return expires ? Math.max(0, Math.ceil((Date.parse(expires) - now) / 1000)) : 0
}

export function reservationLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  return hours ? `${hours} 小时 ${minutes} 分钟` : minutes ? `${minutes} 分钟` : `${seconds} 秒`
}
