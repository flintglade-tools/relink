#!/usr/bin/env node
// Reads a site's pages from Common Crawl, so the site itself isn't crawled, and lists what is dead on each and what it should be.
import { gunzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { read } from './core.mjs'

const CRAWLS = ['CC-MAIN-2026-51', 'CC-MAIN-2026-47', 'CC-MAIN-2026-43']
const AGENT = { 'user-agent': 'relink (+https://github.com/flintglade-tools/relink)' }
const DEAD = /(?:https?:)?\/\/[a-z0-9.-]*(?:amazon-adsystem\.com|assoc-amazon\.[a-z.]+|rcm[a-z-]*\.amazon\.[a-z.]+|astore\.amazon\.[a-z.]+|indiebound\.org|bookdepository\.com)\/[^\s"'<>\\]*/g
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** The first thing in the text that looks like a website address, or null. */
export function hostIn(text) {
  for (const w of (text || '').slice(0, 5000).split(/[\s<>()[\]"'`,]+/)) {
    const m = w.toLowerCase().match(/^(?:https?:\/\/)?((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24})(?:[/:?#].*)?\.?$/)
    if (m && !/^(www\.)?github\.com$|^flintglade-tools\.github\.io$|(^|\.)example\.com$/.test(m[1])) return m[1]
  }
  return null
}

// null when the archive has nothing there, undefined when it didn't answer.
async function get(url, headers = {}) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { ...AGENT, ...headers }, signal: AbortSignal.timeout(120000) })
      if (r.status === 404) return null
      if (r.ok) return Buffer.from(await r.arrayBuffer())
    } catch {}
    await wait(5000 * (i + 1))
  }
}

export async function check(host, cap = 1000) {
  const bare = host.replace(/^www\./, ''), pages = new Map()
  let unanswered = 0
  for (const h of [`www.${bare}`, bare]) for (const c of CRAWLS) {
    if (pages.size >= cap) break
    const q = new URLSearchParams({ url: h, matchType: 'host', output: 'json', filter: '=status:200', limit: String(cap * 3) })
    const answer = await get(`https://index.commoncrawl.org/${c}-index?${q}`)
    if (answer === undefined) unanswered++
    const lines = answer?.toString().split('\n') || []
    for (const l of lines) {
      try {
        const r = JSON.parse(l)
        if (/html/.test(r['mime-detected'] || r.mime) && !pages.has(r.urlkey)) pages.set(r.urlkey, r)
      } catch {}
    }
    await wait(1000)
  }
  const list = [...pages.values()].slice(0, cap), hits = []
  let seen = 0, next = 0
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (next < list.length) {
      const r = list[next++], from = +r.offset
      const raw = await get(`https://data.commoncrawl.org/${r.filename}`, { range: `bytes=${from}-${from + +r.length - 1}` })
      let html
      try { html = gunzipSync(raw).toString('utf8') } catch { continue }
      seen++
      for (const src of new Set(html.match(DEAD) || [])) {
        const d = read(src)
        if (d && d.kind !== 'pixel' && !/\/\/z(-[a-z]{2})?\./.test(src)) hits.push({ page: r.url, src, ...d })
      }
    }
  }))
  return { host: bare, read: seen, hits, unanswered }
}

const NAMES = { box: 'Amazon boxes', image: 'Amazon images', store: 'Amazon aStore links', indiebound: 'IndieBound links', bookdepository: 'Book Depository links' }
const ONE = { box: 'a box that becomes', image: 'a picture that becomes', store: 'an aStore link that becomes', indiebound: 'a book link that becomes', bookdepository: 'a book link that becomes' }
const n = (x) => x.toLocaleString('en-US')
const safe = (s) => String(s).replace(/[|<>`\s]/g, encodeURIComponent)

export function report({ host, read: seen, hits, unanswered }) {
  if (!seen && unanswered) return `Common Crawl's index didn't answer just now, so I couldn't look up the pages of ${host}. Close and reopen this issue in an hour or two and I'll try again.`
  if (!seen) return `I looked for ${host} in the October to December 2026 Common Crawl and it isn't there, so I can't list its pages. The [repair page](https://flintglade-tools.github.io/relink/#paste) works on any page you paste into it, and the script and the plugin don't need the crawl.`
  const intro = `I read ${n(seen)} pages of ${host} from the October to December 2026 Common Crawl. The site itself wasn't touched.`
  if (!hits.length) return `${intro} None of them has a dead Amazon box, aStore, IndieBound or Book Depository link. If you know of one, reply with its address.`
  const per = new Map(), kinds = new Map()
  for (const h of hits) {
    per.set(h.page, [...(per.get(h.page) || []), h])
    kinds.set(h.kind, (kinds.get(h.kind) || 0) + 1)
  }
  // Whatever sits on a third of the pages is in the template. Say it once, and give the list to the rest.
  const on = new Map()
  for (const h of hits) on.set(h.src, (on.get(h.src) || new Set()).add(h.page))
  const everywhere = [...on].filter(([, p]) => p.size > 5 && p.size > seen / 3).map(([src]) => hits.find((h) => h.src === src)).filter((h) => h.to || h.isbn)
  const own = new Map()
  for (const [p, hs] of per) {
    const left = hs.filter((h) => (h.to || h.isbn) && !everywhere.some((e) => e.src === h.src))
    if (left.length) own.set(p, left)
  }
  const listed = [...own].sort((a, b) => b[1].length - a[1].length)
  const tags = [...new Set(hits.map((h) => h.tag).filter(Boolean))]
  const fix = (h) => (h.to ? h.to.slice(0, 2).map((t) => `<${safe(t)}>`).join(' ') : h.isbn ? `<https://bookshop.org/a/YOUR-NUMBER/${h.isbn}>` : 'no tag or product in it')
  return [
    intro, '',
    `${n(per.size)} of those pages carry something dead:`, '',
    '| What | Times |', '| --- | --- |', ...[...kinds].map(([k, c]) => `| ${NAMES[k]} | ${n(c)} |`), '',
    tags.length ? `The tags in them are ${tags.slice(0, 6).map((t) => `\`${safe(t)}\``).join(', ')}. Check that they're yours and that the accounts are still open.` : 'I found no tag in them, so there may be nothing to earn from repairing these.', '',
    everywhere.length ? `In your template, on most pages: ${everywhere.map((h) => `${ONE[h.kind]} ${fix(h)}`).slice(0, 8).join(', ')}.` : '', '',
    ...(listed.length ? [
      `${n(listed.length)} pages have dead links of their own. The working link for each, fullest pages first:`, '',
      '| Page | Links |', '| --- | --- |',
      ...listed.slice(0, 40).map(([p, hs]) => `| <${safe(p)}> | ${hs.slice(0, 3).map(fix).join('<br>')}${hs.length > 3 ? `<br>and ${hs.length - 3} more` : ''} |`), ''] : []),
    `The full list is a spreadsheet attached to [this run](${process.env.RUN_URL || ''}).`, '',
    'To fix them all at once, add the [script or the WordPress plugin](https://flintglade-tools.github.io/relink/#add). If your site is a folder of files, `npx github:flintglade-tools/relink ./content --write` rewrites the posts themselves.',
  ].join('\n')
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const host = hostIn(process.env.ISSUE || process.argv[2])
  const found = host ? await check(host, +(process.argv[3] || 1000)) : null
  const text = found ? report(found) : "I couldn't find a site address in this. Edit it to include one, such as `Site: yourblog.com`, then close and reopen the issue to try again."
  // A cell that starts with one of these would run as a formula in a spreadsheet.
  const cell = (s) => `"${String(s || '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&")}"`
  writeFileSync('report.md', text + '\n')
  writeFileSync('dead-links.csv', 'page,kind,tag,dead,working\n' + (found?.hits || []).map((h) => [h.page, h.kind, h.tag || h.was, h.src, (h.to || []).join(' ')].map(cell).join(',') + '\n').join(''))
  console.log(text)
}
