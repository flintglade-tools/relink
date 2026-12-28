import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
const core = readFileSync('core.mjs', 'utf8').replace(/^export /gm, '')
const page = readFileSync('page.mjs', 'utf8').replace(/^import .*\n/m, '')
writeFileSync('docs/relink.js', `/*! Relink ${JSON.parse(readFileSync('package.json')).version}, MIT. Source: https://github.com/flintglade-tools/relink */\n(() => {\n${core}\n${page}})()\n`)
for (const f of ['core.mjs', 'repair.mjs']) copyFileSync(f, `docs/${f}`)
