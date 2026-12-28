#!/usr/bin/env node
// Repairs dead affiliate links in the files of a website. Prints what it would do; --write does it.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { repair } from './repair.mjs'

export function* files(root) {
  if (statSync(root).isFile()) { yield root; return }
  for (const e of readdirSync(root, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue
    const p = join(root, e.name)
    if (e.isDirectory()) yield* files(p)
    else if (/^\.(html?|md|markdown|mdx|njk|liquid|php|erb|hbs|xml|rst|adoc)$/i.test(extname(e.name))) yield p
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const args = process.argv.slice(2), opt = (n) => (args.find((a) => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=')
  const roots = args.filter((a) => !a.startsWith('--'))
  if (!roots.length) { console.log('relink <folder or file> [--write] [--bookshop=ID] [--products=file.json]'); process.exit(1) }
  const products = opt('products') ? JSON.parse(readFileSync(opt('products'), 'utf8')) : {}
  const sum = {}
  for (const root of roots) for (const f of files(root)) {
    const before = readFileSync(f, 'utf8'), { text, log } = repair(before, { bookshop: opt('bookshop') || undefined, products })
    for (const l of log) { sum[l.kind + ' ' + l.did] = (sum[l.kind + ' ' + l.did] || 0) + 1; if (args.includes('--list')) console.log(f, l.kind, l.did, l.market || '-', (l.asins || []).join(',') || l.isbn || '-', l.tag || l.was || '-') }
    if (args.includes('--write') && text !== before) writeFileSync(f, text)
  }
  console.log(Object.keys(sum).length ? sum : 'Nothing dead found.')
}
