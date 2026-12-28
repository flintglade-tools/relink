# Relink

[日本語のページ](https://flintglade-tools.github.io/relink/ja/)

Amazon's old product boxes and product images don't load any more. The servers behind them (`ws-na.amazon-adsystem.com`, `rcm-na.amazon-adsystem.com` and the rest) no longer have an address, so readers see an empty space and you earn nothing from it. The product number and your tag are still in the page, so the link can be rebuilt.

Relink rebuilds it, with your tag and in the same country's shop. **[Look up your site or paste a page](https://flintglade-tools.github.io/relink/)**

In the October to December 2026 Common Crawl, 138,557 sites still link to those boxes.

## Three ways to use it

**Any site.** One line before `</body>`:

```html
<script src="https://flintglade-tools.github.io/relink/relink.js"></script>
```

**WordPress.** [Download the plugin](https://github.com/flintglade-tools/relink/releases/latest/download/relink-wordpress.zip) and upload it under Plugins.

**A site kept as files** (Hugo, Jekyll, Eleventy, plain HTML). Without `--write` it only counts.

```sh
npx github:flintglade-tools/relink ./content --write
```

**Not sure where they are?** [Open an issue](https://github.com/flintglade-tools/relink/issues/new?title=Please%20repair%20my%20site&body=Site%3A%20) with your site's address. A check runs over your pages in Common Crawl and answers with every dead link it found and the working one for each.

## What it changes

| On the page | Becomes |
| --- | --- |
| Amazon box (`ws-*`, `rcm-*` iframes, `onejs` scripts) | a link to the same product with your tag |
| Amazon image from the dead image server, inside a link | the same link, with words in place of the picture |
| Amazon tracking pixel | removed |
| Old Amazon aStore address | the product, or Amazon's front page, with your tag |
| IndieBound and Book Depository book links | the book at Bookshop.org, if you give your number with `data-bookshop` or `--bookshop=` |

A box with no tag in it is reported and left alone. Relink never adds a tag of ours.

`--products=products.json` gives links the product's name and turns products Amazon no longer sells into a search: `{"B000FRU0NU": {"name": "Halo 3", "gone": true}}`.

Amazon closes affiliate accounts that go quiet, so check yours is open first.

## Where the site list comes from

`docs/sites/` lists 239,229 sites that link to a dead affiliate address, taken from the host-level [Common Crawl web graph](https://commoncrawl.org/blog/host--and-domain-level-web-graphs) (crawls 2026-43, 47 and 51). It says a site links there. It doesn't say how often. Sites that only load Amazon's old `z-*` scripts aren't counted as having boxes, because most of those scripts sent readers to their own country's shop and never showed a box.

Made by Flintglade. MIT.
