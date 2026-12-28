import { repair } from './repair.mjs'

const $ = (id) => document.getElementById(id)
// Order and bits match the files in sites/, written by shards.py.
const KINDS = [
  [1, 'Amazon boxes and images', 'Blank for every reader', '151,422'],
  [2, 'Amazon tracking pixels', 'Load nothing', '99,368'],
  [32, 'ShareASale links', 'Dead where the shop didn’t move to Awin', '35,912'],
  [8, 'IndieBound links', 'Reach the book, pay you nothing', '21,316'],
  [16, 'Book Depository links', 'Land on Amazon’s front page', '14,033'],
  [4, 'Amazon aStores', 'Gone', '10,592'],
]
const show = (bits) => {
  $('kinds').replaceChildren(...KINDS.map(([bit, name, what, count]) => {
    const row = document.createElement('div'), hit = bits & bit
    row.className = 'kind'
    row.innerHTML = '<b></b><small></small><span class="tag"></span>'
    const [b, small, tag] = row.children
    b.textContent = name; small.textContent = what
    tag.textContent = bits === null ? count : hit ? 'On your site' : 'None seen'
    tag.classList.toggle('on', !!hit)
    return row
  }))
}
show(null)

const shard = (s) => { let x = 2166136261; for (const c of new TextEncoder().encode(s)) x = Math.imul(x ^ c, 16777619) >>> 0; return x % 512 }
async function look(raw) {
  const host = raw.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#:].*$/, '').replace(/^www\./, '')
  if (!host.includes('.')) return ($('note').textContent = 'That doesn’t look like a site address.')
  const text = await (await fetch(`sites/${shard(host)}.txt`)).text()
  const line = text.split('\n').find((l) => l.startsWith(host + ' '))
  const bits = line ? +line.split(' ')[1] : 0
  show(bits)
  $('note').textContent = bits
    ? `Seen on ${host} in the October to December 2026 crawl. Any repairs made since then aren’t counted.`
    : `${host} doesn’t link to any of these in the October to December 2026 crawl. The crawl doesn’t read every page, so a page you’re unsure of is worth pasting below.`
}
$('look').addEventListener('submit', (e) => { e.preventDefault(); look($('site').value).catch(() => { $('note').textContent = 'The list didn’t load. Try again in a moment.' }) })
const asked = new URLSearchParams(location.search).get('site')
if (asked) { $('site').value = asked; look(asked) }

const SAMPLE = `<h2>Review: The City & The City</h2>
<iframe src="http://rcm-na.amazon-adsystem.com/e/cm?t=yourtag-20&o=1&p=8&l=as1&asins=0345497511&f=ifr"
 style="width:120px;height:240px" align="left"></iframe>
<p>Two cities share the same streets.</p>
<img src="https://ir-na.amazon-adsystem.com/e/ir?t=yourtag-20&l=ur2&o=1" width="1" height="1">`
const WORDS = { link: ['box became a link', 'boxes became links'], words: ['blank picture got words', 'blank pictures got words'], removed: ['dead pixel removed', 'dead pixels removed'], address: ['address corrected', 'addresses corrected'], left: ['left for you to look at', 'left for you to look at'] }
function mend() {
  const { text, log } = repair($('in').value), n = {}
  $('out').value = text
  for (const l of log) n[l.did] = (n[l.did] || 0) + 1
  $('did').textContent = log.length ? Object.entries(n).map(([k, c]) => `${c} ${WORDS[k][c > 1 ? 1 : 0]}`).join(', ') + '.' : 'Nothing dead in this page.'
}
$('in').value = SAMPLE
$('in').addEventListener('input', mend)
$('copy').addEventListener('click', async () => { await navigator.clipboard.writeText($('out').value); $('copy').textContent = 'Copied'; setTimeout(() => ($('copy').textContent = 'Copy the repaired page'), 1600) })
mend()
