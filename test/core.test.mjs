import test from 'node:test'
import assert from 'node:assert/strict'
import { read, isbn13 } from '../core.mjs'
import { repair } from '../repair.mjs'
import { hostIn } from '../site.mjs'

test('product box keeps the owner’s tag and country', () => {
  const r = read('//ws-eu.amazon-adsystem.com/widgets/q?ServiceVersion=20070822&OneJS=1&Operation=GetAdHtml&MarketPlace=GB&ad_type=product_link&tracking_id=compromisedru-21&region=GB&placement=B07GQ73ZC9&asins=B07GQ73ZC9')
  assert.deepEqual(r.to, ['https://www.amazon.co.uk/dp/B07GQ73ZC9?tag=compromisedru-21'])
})
test('oldest box reads the country from its number', () => {
  assert.deepEqual(read('http://rcm-fe.amazon-adsystem.com/e/cm?lt1=_blank&t=driftking-22&o=9&asins=B00IPRVJSW').to, ['https://www.amazon.co.jp/dp/B00IPRVJSW?tag=driftking-22'])
})
test('carousel without products goes to the shop with the tag', () => {
  assert.deepEqual(read('http://ws-na.amazon-adsystem.com/widgets/q?MarketPlace=US&ID=V20070822%2FUS%2Fodyeda-20%2F8009%2Ff3516965&Operation=NoScript').to, ['https://www.amazon.com/?tag=odyeda-20'])
})
test('a box without a tag is reported and not given one', () => {
  assert.equal(read('//ws-na.amazon-adsystem.com/widgets/q?MarketPlace=US&asins=B01AF7WIHU').to, undefined)
})
test('old Amazon store', () => {
  assert.deepEqual(read('http://astore.amazon.com/rjbs-20/detail/0520271440').to, ['https://www.amazon.com/dp/0520271440?tag=rjbs-20'])
})
test('book links need the owner’s Bookshop number', () => {
  const u = 'https://www.indiebound.org/book/9780141439518?aff=someone'
  assert.equal(read(u).to, undefined)
  assert.equal(read(u).was, 'someone')
  assert.deepEqual(read(u, { bookshop: '123' }).to, ['https://bookshop.org/a/123/9780141439518'])
  assert.deepEqual(read('http://www.indiebound.org/product/info.jsp?affiliateId=x&isbn=0141439513', { bookshop: '123' }).to, ['https://bookshop.org/a/123/9780141439518'])
})
test('isbn checks its digits', () => { assert.equal(isbn13('0141439513'), '9780141439518'); assert.equal(isbn13('0141439514'), null) })
test('working addresses are left alone', () => {
  for (const u of ['https://www.amazon.com/dp/0141439513?tag=a-20', 'https://c.amazon-adsystem.com/aax2/apstag.js', 'https://amzn.to/abc', '/x', '']) assert.equal(read(u), null)
})
test('files: box, linked picture, pixel', () => {
  const html = '<p><iframe style="width:120px" src="//ws-na.amazon-adsystem.com/widgets/q?MarketPlace=US&tracking_id=me-20&asins=0345497511"></iframe></p>' +
    '<a href="https://www.amazon.com/dp/B0016L6JA2?tag=me-20"><img border="0" src="//ws-na.amazon-adsystem.com/widgets/q?_encoding=UTF8&ASIN=B0016L6JA2&ID=AsinImage&MarketPlace=US&tag=me-20" ></a><img src="https://ir-na.amazon-adsystem.com/e/ir?t=me-20&l=li1&o=1&a=B0016L6JA2" width="1">'
  const { text, log } = repair(html, { products: { '0345497511': { name: 'The City & The City' } } })
  assert.equal(text, '<p><a href="https://www.amazon.com/dp/0345497511?tag=me-20" rel="sponsored nofollow">The City &amp; The City on Amazon</a></p><a href="https://www.amazon.com/dp/B0016L6JA2?tag=me-20">See it on Amazon</a>')
  assert.deepEqual(log.map((l) => l.did), ['link', 'words', 'removed'])
  assert.equal(repair(text).text, text)
})
test('a floated box gets its own line, a product no longer sold becomes a search', () => {
  const box = (a) => `<iframe align="left" src="http://rcm-na.amazon-adsystem.com/e/cm?t=me-20&o=1&asins=${a}"></iframe>`
  assert.equal(repair(`${box('B000FRU0NU')} I finished it.`).text, '<p><a href="https://www.amazon.com/dp/B000FRU0NU?tag=me-20" rel="sponsored nofollow">See it on Amazon</a></p>\n\n I finished it.')
  assert.match(repair(box('B000FRU0NU'), { products: { B000FRU0NU: { name: 'Halo 3', gone: true } } }).text, /amazon\.com\/s\?k=Halo%203&amp;tag=me-20/)
  assert.equal(repair(box('B000FRU0NU'), { products: { B000FRU0NU: { gone: true } } }).log[0].did, 'left')
})
test('WordPress writes & as &#038;', () => {
  assert.deepEqual(read('//ws-na.amazon-adsystem.com/widgets/q?MarketPlace=CA&#038;tracking_id=me-20&#038;asins=0345497511').to, ['https://www.amazon.ca/dp/0345497511?tag=me-20'])
})
test('Markdown pictures', () => {
  const src = 'https://ws-na.amazon-adsystem.com/widgets/q?_encoding=UTF8&ASIN=051756338X&ID=AsinImage&MarketPlace=US&tag=me-20'
  assert.equal(repair(`x [![Sarum](${src})](https://www.amazon.com/dp/051756338X?tag=me-20)![](https://ir-na.amazon-adsystem.com/e/ir?t=me-20&l=li3&o=1) y`).text, 'x [Sarum](https://www.amazon.com/dp/051756338X?tag=me-20) y')
  assert.equal(repair(`![Sarum](${src})`).text, '[Sarum](https://www.amazon.com/dp/051756338X?tag=me-20)')
  assert.equal(repair('![cat](https://example.com/cat.jpg)').text, '![cat](https://example.com/cat.jpg)')
})
test('a banner with no product keeps paying through the shop front', () => {
  assert.equal(repair('<iframe src="https://rcm-na.amazon-adsystem.com/e/cm?o=1&amp;p=48&amp;l=ur1&amp;category=amazonhomepage&amp;t=me-20&amp;tracking_id=me-20" width="728"></iframe>').text, '<a href="https://www.amazon.com/?tag=me-20" rel="sponsored nofollow">Shop on Amazon</a>')
})
test('the site address is read out of an issue, and nothing else', () => {
  assert.equal(hostIn('Site: https://www.My-Blog.co.uk/post?x=1 thanks'), 'www.my-blog.co.uk')
  assert.equal(hostIn('see https://github.com/a/b then blog.example.org'), 'blog.example.org')
  assert.equal(hostIn('$(id) `id`; http://127.0.0.1/ localhost'), null)
})
test('the new link speaks the language of its shop', () => {
  const box = (host, tag) => `<iframe src="https://${host}/e/cm?t=${tag}&o=9&asins=4873119030&region=JP"></iframe>`
  assert.match(repair(box('rcm-fe.amazon-adsystem.com', 'yourtag-22')).text, /amazon\.co\.jp\/dp\/4873119030\?tag=yourtag-22[^>]*>Amazonで見る</)
  assert.match(repair('<iframe src="https://rcm-eu.amazon-adsystem.com/e/cm?t=yourtag-21&o=3&p=48&l=ur1"></iframe>').text, /amazon\.de\/\?tag=yourtag-21[^>]*>Zu Amazon</)
})
