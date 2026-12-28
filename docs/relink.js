/*! Relink 0.1.3, MIT. Source: https://github.com/flintglade-tools/relink */
(() => {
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

function isbn13(raw) {
  const s = (raw || '').replace(/-/g, '').toUpperCase()
  const sum = (d, w) => [...d].reduce((n, c, i) => n + (c === 'X' ? 10 : +c) * w(i), 0)
  if (/^97[89]\d{10}$/.test(s)) return sum(s, (i) => (i % 2 ? 3 : 1)) % 10 ? null : s
  if (!/^\d{9}[\dX]$/.test(s) || sum(s, (i) => 10 - i) % 11) return null
  const body = '978' + s.slice(0, 9)
  return body + ((10 - (sum(body, (i) => (i % 2 ? 3 : 1)) % 10)) % 10)
}

// What the new link says: about a product, then about the shop as a whole. In the language of the shop it goes to.
const SAY = { JP: ['Amazonで見る', 'Amazonへ'], DE: ['Bei Amazon ansehen', 'Zu Amazon'], FR: ['Voir sur Amazon', 'Aller sur Amazon'], ES: ['Ver en Amazon', 'Ir a Amazon'], IT: ['Vedi su Amazon', 'Vai su Amazon'] }
const say = (market) => SAY[market] || ['See it on Amazon', 'Shop on Amazon']

const amazon = ({ market = 'US', asin, tag, search }) => {
  const base = `https://www.amazon.${TLD[market] || 'com'}/`
  if (asin) return `${base}dp/${asin}?tag=${tag}`
  if (search) return `${base}s?k=${encodeURIComponent(search)}&tag=${tag}`
  return `${base}?tag=${tag}`
}

/** @returns null when the address is not one of the dead kinds, else {kind, ...} with `to` when it can be repaired. */
function read(address, { bookshop } = {}) {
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

// Runs in the visitor's browser: swaps what died for a working link with the owner's own tag.

const me = document.currentScript, set = (me && me.dataset) || {}
const opts = { bookshop: set.bookshop }
const label = (r) => set.label || say(r.market)[0]
const found = (window.relink = window.relink || [])

const button = (to, text) => {
  const a = document.createElement('a')
  a.href = to; a.rel = 'sponsored nofollow noopener'; a.textContent = text; a.className = 'relink'
  return a
}
const near = (el, r) => {
  // Words the page already uses for the product: the picture's own text, or the heading above it.
  const t = (el.getAttribute('alt') || el.getAttribute('title') || '').trim()
  return t && t.length < 120 && !/^(iframe|amazon)$/i.test(t) ? `${t}: ${label(r)}` : label(r)
}

function run() {
  for (const el of document.querySelectorAll('iframe, img')) {
    // Lazy loaders park the address in an attribute of their own.
    let r = null
    for (const at of ['src', 'data-src', 'data-lazy-src']) r = r || (el.hasAttribute(at) && read(el.getAttribute(at), opts))
    if (!r) continue
    found.push(r)
    if (r.kind === 'pixel') { el.remove(); continue }
    const link = el.closest('a[href]')
    if (link && el.tagName === 'IMG') { el.replaceWith(document.createTextNode(near(el, r))); continue }
    if (!r.to) continue
    const box = document.createElement('span'); box.className = 'relink-box'
    r.to.forEach((to) => box.append(button(to, r.asins.length ? near(el, r) : say(r.market)[1]), ' '))
    el.replaceWith(box)
  }
  // Boxes drawn by a script that is gone: their settings sit in the inline script before it.
  for (const s of document.querySelectorAll('script[src*="/widgets/onejs"], script[src*="/widgets/q?"]')) {
    const r = read(s.getAttribute('src'), opts)
    if (!r) continue
    const text = (s.previousElementSibling && s.previousElementSibling.tagName === 'SCRIPT' && s.previousElementSibling.textContent) || ''
    const val = (k) => (text.match(new RegExp(`amzn_assoc_${k}\\s*=\\s*["']([^"']*)`)) || [])[1]
    const tag = val('tracking_id') || r.tag, market = val('region') || r.market
    found.push({ ...r, tag, kind: 'script' })
    if (!tag) continue
    const asins = (val('asins') || '').split(',').filter(Boolean), search = val('default_search_phrase')
    const box = document.createElement('p'); box.className = 'relink-box'
    if (asins.length) asins.forEach((asin) => box.append(button(amazon({ market, asin, tag }), label({ market })), ' '))
    else box.append(button(amazon({ market, tag, search }), search ? `${search}: ${label({ market })}` : say(market)[1]))
    s.after(box)
  }
  for (const a of document.querySelectorAll('a[href*="astore.amazon"], a[href*="indiebound.org"], a[href*="bookdepository."]')) {
    const r = read(a.getAttribute('href'), opts)
    if (!r) continue
    found.push(r)
    if (r.to) a.href = r.to[0]
  }
}
const style = document.createElement('style')
style.textContent = ':where(.relink-box .relink){display:inline-block;padding:.5em .8em;margin:.2em 0;border:1px solid currentColor;border-radius:.3em;text-decoration:none}'
document.head.prepend(style)
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', run) : run()
})()
