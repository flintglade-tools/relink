// Reads a dead affiliate address and says what working link its owner should have.
// The owner's own tag is always kept. Nothing here adds anybody else's.

const TLD = {
  US: 'com', GB: 'co.uk', UK: 'co.uk', DE: 'de', FR: 'fr', JP: 'co.jp', CA: 'ca', IT: 'it', ES: 'es',
  IN: 'in', BR: 'com.br', MX: 'com.mx', AU: 'com.au', NL: 'nl', AE: 'ae', SG: 'sg', SA: 'sa',
}
// "o=" in the oldest boxes was a number for the country.
const OLD = { 1: 'US', 2: 'GB', 3: 'DE', 8: 'FR', 9: 'JP', 15: 'CA', 29: 'IT', 30: 'ES', 31: 'IN', 33: 'BR' }

const BOX = /^(?:ws|wms|rcm|z)(?:-[a-z]{2})?\.(?:amazon-adsystem|assoc-amazon)\.|^rcm(?:-[a-z]{2})?\.amazon\./
const PIXEL = /^ir-[a-z]{2}\.amazon-adsystem\.com$|^www\.assoc-amazon\./
const isTag = (t) => /^[a-z0-9][a-z0-9_-]*-2[0-9]$/i.test(t || '')
const isAsin = (a) => /^(?:B[0-9A-Z]{9}|[0-9]{9}[0-9X])$/.test(a || '')

export function isbn13(raw) {
  const s = (raw || '').replace(/-/g, '').toUpperCase()
  const sum = (d, w) => [...d].reduce((n, c, i) => n + (c === 'X' ? 10 : +c) * w(i), 0)
  if (/^97[89]\d{10}$/.test(s)) return sum(s, (i) => (i % 2 ? 3 : 1)) % 10 ? null : s
  if (!/^\d{9}[\dX]$/.test(s) || sum(s, (i) => 10 - i) % 11) return null
  const body = '978' + s.slice(0, 9)
  return body + ((10 - (sum(body, (i) => (i % 2 ? 3 : 1)) % 10)) % 10)
}

// What the new link says: about a product, then about the shop as a whole. In the language of the shop it goes to.
const SAY = { JP: ['Amazonで見る', 'Amazonへ'], DE: ['Bei Amazon ansehen', 'Zu Amazon'], FR: ['Voir sur Amazon', 'Aller sur Amazon'], ES: ['Ver en Amazon', 'Ir a Amazon'], IT: ['Vedi su Amazon', 'Vai su Amazon'] }
export const say = (market) => SAY[market] || ['See it on Amazon', 'Shop on Amazon']

export const amazon = ({ market = 'US', asin, tag, search }) => {
  const base = `https://www.amazon.${TLD[market] || 'com'}/`
  if (asin) return `${base}dp/${asin}?tag=${tag}`
  if (search) return `${base}s?k=${encodeURIComponent(search)}&tag=${tag}`
  return `${base}?tag=${tag}`
}

/** @returns null when the address is not one of the dead kinds, else {kind, ...} with `to` when it can be repaired. */
export function read(address, { bookshop } = {}) {
  let u
  try { u = new URL(address.trim().replace(/&(?:amp|#0*38);/g, '&'), 'https://x.invalid') } catch { return null }
  const host = u.hostname, q = u.searchParams

  if (PIXEL.test(host) && u.pathname.startsWith('/e/ir')) return { kind: 'pixel' }

  if (BOX.test(host)) {
    // Carousels keep "country/tag" inside ID=V20070822/US/some-20/8001/...
    const packed = (q.get('ID') || '').split('/')
    const market = (q.get('MarketPlace') || q.get('region') || OLD[q.get('o')] || packed[1] || 'US').toUpperCase()
    const tag = [q.get('tag'), q.get('tracking_id'), q.get('t'), packed[2]].find(isTag)
    const asins = (q.get('asins') || q.get('ASIN') || q.get('placement') || '').split(',').filter(isAsin)
    const image = q.get('ID') === 'AsinImage'
    const out = { kind: image ? 'image' : 'box', market, tag, asins }
    if (tag) {
      out.to = asins.length ? asins.map((asin) => amazon({ market, asin, tag })) : [amazon({ market, tag, search: q.get('keywords') })]
    }
    return out
  }

  const store = host.match(/^astore\.amazon\.([a-z.]+)$/)
  if (store) {
    const [, tag, , asin] = u.pathname.match(/^\/([^/]+)(?:\/(detail|asin))?(?:\/([0-9A-Z]{10}))?/i) || []
    const market = Object.keys(TLD).find((k) => TLD[k] === store[1]) || 'US'
    return isTag(tag) ? { kind: 'store', market, tag, asins: isAsin(asin) ? [asin] : [], to: [amazon({ market, asin: isAsin(asin) ? asin : undefined, tag })] } : { kind: 'store' }
  }

  if (/(^|\.)indiebound\.org$/.test(host) || /(^|\.)bookdepository\.(com|co\.uk)$/.test(host)) {
    const kind = host.includes('indiebound') ? 'indiebound' : 'bookdepository'
    const isbn = isbn13(q.get('isbn') || (u.pathname.match(/\b(97[89]\d{10}|\d{9}[\dXx])\b/) || [])[1])
    const id = q.get('aff') || q.get('affiliateId') || q.get('a_aid') || q.get('ref')
    const out = { kind, isbn, was: id || undefined }
    if (isbn && bookshop) out.to = [`https://bookshop.org/a/${bookshop}/${isbn}`]
    return out
  }
  return null
}
