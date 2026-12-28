import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const core = readFileSync('core.mjs', 'utf8').replace(/^export /gm, '')
const page = readFileSync('page.mjs', 'utf8').replace(/^import .*\n/m, '')
writeFileSync('docs/relink.js', `/*! Relink ${JSON.parse(readFileSync('package.json')).version}, MIT. Source: https://github.com/flintglade-tools/relink */\n(() => {\n${core}\n${page}})()\n`)
for (const f of ['core.mjs', 'repair.mjs']) copyFileSync(f, `docs/${f}`)

// Two packages: ours, and the one for WordPress.org, which doesn't allow an Update URI.
const php = readFileSync('wordpress/flintglade-relink.php', 'utf8')
for (const [out, code] of [['relink-wordpress', php], ['wordpress-org', php.replace(/^ \* Update URI:.*\n/m, '')]]) {
  const dir = `dist/${out}/flintglade-relink`
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${dir}/flintglade-relink.php`, code)
  copyFileSync('wordpress/readme.txt', `${dir}/readme.txt`)
  copyFileSync('docs/relink.js', `${dir}/relink.js`)
  execFileSync('python3', ['-m', 'zipfile', '-c', `../${out}.zip`, 'flintglade-relink'], { cwd: `dist/${out}` })
}
