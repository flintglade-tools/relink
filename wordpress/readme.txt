=== Flintglade Relink ===
Contributors: flintglade
Tags: affiliate, amazon associates, broken links, iframe, bookshop
Requires at least: 5.2
Tested up to: 7.2
Requires PHP: 7.0
Stable tag: 0.1.4
License: MIT
License URI: https://opensource.org/license/mit

Turns the Amazon product boxes that went blank into working links with your own tag.

== Description ==

Amazon's old product boxes, banners and product images no longer load, so readers see an empty space. The product number and your tag are still in the post. This plugin reads them and shows a link to the same product, in the same country's shop.

It also:

* removes the dead tracking pixels that slow a page down
* sends old aStore links to the product or the shop
* sends IndieBound and Book Depository book links to the same book at Bookshop.org, if you enter your affiliate number under Settings, General

Your posts aren't edited. Deactivate the plugin and everything is as it was.

Amazon closes affiliate accounts that go quiet, so check that yours is still open.

== Installation ==

1. Install and activate the plugin.
2. Open a post that had an Amazon box. A link stands in its place.

== Frequently Asked Questions ==

= Which boxes does it repair? =

Iframes and images from ws-na, ws-eu, ws-fe, rcm-na, rcm-eu, rcm-fe and the older rcm and assoc-amazon addresses, in every country Amazon ran them.

= Can I change the words on the links? =

Give the links your own style with the `relink` class. Their words follow the country of the shop.

== Changelog ==

= 0.1.4 =
* First release here.
