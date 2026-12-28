import { repair } from './repair.mjs'

const $ = (id) => document.getElementById(id)
const JA = document.documentElement.lang === 'ja', t = (en, ja) => (JA ? ja : en)
// Order and bits match the files in sites/, written by shards.py. The last two don't concern Japanese sites.
const KINDS = [
  [1, t('Amazon boxes and images', 'Amazonの商品リンクと画像'), t('Blank for every reader', '空白で表示'), '138,557'],
  [2, t('Amazon tracking pixels', 'Amazonの計測用画像'), t('Load nothing', '読み込めない'), '99,368'],
  [4, t('Amazon aStores', 'インスタントストア'), t('Gone', '終了'), '10,592'],
  [32, 'ShareASale links', 'Dead where the shop didn’t move to Awin', '35,912'],
  [8, 'IndieBound links', 'Reach the book, pay you nothing', '21,316'],
  [16, 'Book Depository links', 'Land on Amazon’s front page', '14,033'],
].slice(0, JA ? 3 : 6)
const show = (bits) => {
  $('kinds').replaceChildren(...KINDS.map(([bit, name, what, count]) => {
    const row = document.createElement('div'), hit = bits & bit
    row.className = 'kind'
    row.innerHTML = '<b></b><small></small><span class="tag"></span>'
    const [b, small, tag] = row.children
    b.textContent = name; small.textContent = what
    tag.textContent = bits === null ? count : hit ? t('On your site', 'あります') : t('None seen', '見つかりません')
    tag.classList.toggle('on', !!hit)
    return row
  }))
}
show(null)

const shard = (s) => { let x = 2166136261; for (const c of new TextEncoder().encode(s)) x = Math.imul(x ^ c, 16777619) >>> 0; return x % 512 }
async function look(raw) {
  const host = raw.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[/?#:].*$/, '').replace(/^www\./, '')
  if (!host.includes('.')) return ($('note').textContent = t('That doesn’t look like a site address.', 'サイトのアドレスを入れてください。'))
  const text = await (await fetch(new URL(`sites/${shard(host)}.txt`, import.meta.url))).text()
  const line = text.split('\n').find((l) => l.startsWith(host + ' '))
  const bits = (line ? +line.split(' ')[1] : 0) & (JA ? 7 : 63)
  show(bits)
  $('note').textContent = bits
    ? t(`Seen on ${host} in the October to December 2026 crawl. Any repairs made since then aren’t counted.`, `2026年10月から12月に${host}で見つかりました。その後に直した分は反映されていません。`)
    : t(`${host} doesn’t link to any of these in the October to December 2026 crawl. The crawl doesn’t read every page, so a page you’re unsure of is worth pasting below.`, `2026年10月から12月の${host}では見つかりませんでした。全ページを読んだわけではないので、気になる記事は下に貼り付けて確かめてください。`)
}
$('look').addEventListener('submit', (e) => { e.preventDefault(); look($('site').value).catch(() => { $('note').textContent = t('The list didn’t load. Try again in a moment.', '一覧を読み込めませんでした。少し待ってからもう一度お試しください。') }) })
const asked = new URLSearchParams(location.search).get('site')
if (asked) { $('site').value = asked; look(asked) }

const SAMPLE = JA ? `<h2>吾輩は猫である</h2>
<iframe src="https://rcm-fe.amazon-adsystem.com/e/cm?t=yourtag-22&o=9&p=8&l=as1&asins=4101010013&f=ifr"
 style="width:120px;height:240px"></iframe>
<p>名前はまだ無い。</p>
<img src="https://ir-jp.amazon-adsystem.com/e/ir?t=yourtag-22&l=ur2&o=9" width="1" height="1">` : `<h2>Review: The City & The City</h2>
<iframe src="http://rcm-na.amazon-adsystem.com/e/cm?t=yourtag-20&o=1&p=8&l=as1&asins=0345497511&f=ifr"
 style="width:120px;height:240px" align="left"></iframe>
<p>Two cities share the same streets.</p>
<img src="https://ir-na.amazon-adsystem.com/e/ir?t=yourtag-20&l=ur2&o=1" width="1" height="1">`
const WORDS = JA ? { link: '件をリンクに変更', words: '件の画像を文字に変更', removed: '件の計測用画像を削除', address: '件のアドレスを修正', left: '件は手作業で確認が必要' } : { link: ['box became a link', 'boxes became links'], words: ['blank picture got words', 'blank pictures got words'], removed: ['dead pixel removed', 'dead pixels removed'], address: ['address corrected', 'addresses corrected'], left: ['left for you to look at', 'left for you to look at'] }
function mend() {
  const { text, log } = repair($('in').value), n = {}
  $('out').value = text
  for (const l of log) n[l.did] = (n[l.did] || 0) + 1
  $('did').textContent = !log.length ? t('Nothing dead in this page.', '古いリンクはありません。') : JA ? Object.entries(n).map(([k, c]) => c + WORDS[k]).join('、') : Object.entries(n).map(([k, c]) => `${c} ${WORDS[k][c > 1 ? 1 : 0]}`).join(', ') + '.'
}
$('in').value = SAMPLE
$('in').addEventListener('input', mend)
$('copy').addEventListener('click', async () => { await navigator.clipboard.writeText($('out').value); const was = $('copy').textContent; $('copy').textContent = t('Copied', 'コピーしました'); setTimeout(() => ($('copy').textContent = was), 1600) })
mend()
