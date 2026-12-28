// Text in, repaired text out. Pure, so the command, the page and the tests share it.
import { read, amazon, say } from './core.mjs'

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')) || []).slice(1).find((x) => x !== undefined)

/**
 * `products` maps an ASIN to { name, gone }. A product Amazon no longer sells becomes a search for its name.
 * @returns {{text: string, log: object[]}}
 */
export function repair(text, { bookshop, products = {}, label } = {}) {
  const log = []
  const about = (r, i = 0) => products[r.asins[i]] || {}
  const name = (r, i) => {
    const [see, shop] = say(r.market), named = about(r, i).name
    if (named) return see === 'See it on Amazon' ? `${named} on Amazon` : `${named}: ${see}`
    return r.asins.length ? label || see : shop
  }
  const link = (r) => r.to.map((to, i) => {
    const p = about(r, i)
    if (p.gone) to = amazon({ market: r.market, tag: r.tag, search: p.name })
    return `<a href="${esc(to)}" rel="sponsored nofollow">${esc(name(r, i))}</a>`
  }).join('<br>')
  const stuck = (r) => !r.to || r.asins.some((a) => products[a]?.gone && !products[a].name)

  // Whole boxes: <iframe src="...dead...">...</iframe>
  text = text.replace(/<iframe\b[^>]*>(?:\s*<\/iframe>)?/gi, (tag, at, all) => {
    const src = attr(tag, 'src'), r = src && read(src)
    if (!r || r.kind !== 'box') return tag
    if (stuck(r)) { log.push({ ...r, src, did: 'left' }); return tag }
    log.push({ ...r, src, did: 'link' })
    // A box that floated beside a paragraph becomes a line of its own above it.
    const floated = (at === 0 || all[at - 1] === '\n') && /^[ \t]*\S/.test(all.slice(at + tag.length))
    return floated ? `<p>${link(r)}</p>\n\n` : link(r)
  })

  // Pictures from the dead image host. Inside a link the link stays and gets words; alone it becomes a link.
  text = text.replace(/(<a\b[^>]*>\s*)?(<img\b[^>]*>)(\s*<\/a>)?/gi, (all, open, img, close) => {
    const src = attr(img, 'src'), r = src && read(src)
    if (!r) return all
    if (r.kind === 'pixel') { log.push({ ...r, src, did: 'removed' }); return (open || '') + (close || '') }
    if (r.kind !== 'image') return all
    const alt = (attr(img, 'alt') || '').trim()
    const words = esc(about(r).name ? name(r) : alt || name(r))
    if (open && close) { log.push({ ...r, src, did: 'words' }); return open + words + close }
    if (stuck(r) || open || close) { log.push({ ...r, src, did: 'left' }); return all }
    log.push({ ...r, src, did: 'link' })
    return link(r)
  })

  // The same pictures written in Markdown: [![words](dead)](link) and ![words](dead).
  text = text.replace(/(\[)?!\[([^\]]*)\]\(((?:https?:)?\/\/[^\s)]+)(?:\s+"[^"]*")?\)(\]\()?/g, (all, open, alt, src, close) => {
    const r = read(src)
    if (!r || (r.kind !== 'pixel' && r.kind !== 'image')) return all
    const linked = open && close
    if (r.kind === 'pixel') {
      if (linked) return all
      log.push({ ...r, src, did: 'removed' }); return open || ''
    }
    const words = (about(r).name ? name(r) : alt.trim() || name(r)).replace(/[[\]]/g, '\\$&')
    if (linked) { log.push({ ...r, src, did: 'words' }); return `[${words}](` }
    if (stuck(r)) { log.push({ ...r, src, did: 'left' }); return all }
    log.push({ ...r, src, did: 'link' })
    const p = about(r), to = p.gone ? amazon({ market: r.market, tag: r.tag, search: p.name }) : r.to[0]
    return `${open || ''}[${words}](${to.replace(/\(/g, '%28').replace(/\)/g, '%29')})${close || ''}`
  })

  // Plain addresses: old Amazon stores, IndieBound, Book Depository.
  text = text.replace(/(?:https?:)?\/\/(?:astore\.amazon|(?:www\.)?indiebound|(?:www\.)?bookdepository)\.[a-z.]+\/[^\s"'<>)\]]*/gi, (src) => {
    const r = read(src)
    if (!r) return src
    if (!r.to) { log.push({ ...r, src, did: 'left' }); return src }
    log.push({ ...r, src, did: 'address' })
    return src.includes('&amp;') ? esc(r.to[0]) : r.to[0]
  })
  return { text, log }
}
