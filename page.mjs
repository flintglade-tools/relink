// Runs in the visitor's browser: swaps what died for a working link with the owner's own tag.
import { read, amazon, say } from './core.mjs'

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
