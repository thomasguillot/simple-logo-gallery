=== Simple Logo Gallery ===
Contributors: thomasguillot
Tags: logo, gallery, clients, marquee, block
Requires at least: 7.0
Tested up to: 7.2
Requires PHP: 8.3
Stable tag: 1.5.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A block that shows a row of logos sized to look balanced next to each other.

== Description ==

Put a wide wordmark next to a square badge and one of them always looks wrong. Give them the same height and the wordmark shouts; give them the same width and the badge does.

Simple Logo Gallery fixes that. Pick your logos from the Media Library and the block sizes each one by its shape and how much ink it has, trims the transparent space around the artwork, and lines them up on their visual center. The result is a row that reads as even.

* **No front-end JavaScript.** The block measures your logos once, in the editor. Visitors get plain images and a small stylesheet.
* **Works on every screen.** Logos wrap onto evenly filled rows, or shrink together to stay on one row. Set a separate size for small screens.
* **Marquee.** Logos scroll in a seamless loop, at the speed and in the direction you choose. It pauses while the pointer is over the logos. A pause button shows when someone reaches it with the keyboard, and a setting shows it to everybody. Visitors who ask for reduced motion get the wrapping row instead.
* **Simple controls.** Size, spacing and alignment. Each logo is its own block: move, replace, link or remove it right in the editor, like images in the core Gallery block.
* **Alt text for each logo.** A new logo starts with the text of the Media Library. Change it in the logo's settings, as for an image in the core Gallery block.
* **Coming from a Gallery?** Turn a core Gallery block, or several Image blocks, into a logo gallery from the block's toolbar, and back into a Gallery.
* **Fits your theme.** Supports wide and full alignment, margin and padding, a background color, and duotone filters, so a set of mixed-color logos can share one look. A logo can have a duotone of its own.

The sizing uses [logo-soup](https://github.com/sanity-labs/logo-soup) by Sanity, which is bundled with the plugin under the MIT license and runs in your browser while you edit. The plugin makes no requests to any outside service.

= Source code =

The block's JavaScript and CSS are built with `@wordpress/scripts`. The source, build steps and issue tracker are on [GitHub](https://github.com/thomasguillot/simple-logo-gallery).

== Installation ==

1. In WP Admin, go to Plugins > Add Plugin, search for "Simple Logo Gallery", install it, and activate it.
2. Edit a post or page and add the Simple Logo Gallery block.
3. Upload your logos or choose them from the Media Library.
4. Adjust the size and spacing in the block settings.

== Frequently Asked Questions ==

= Which image formats work best? =

A PNG with a transparent background. SVG looks sharp too, but WordPress blocks SVG uploads unless you add a plugin that allows them.

= What happens to a logo on a solid background, such as a JPG? =

The block shows the whole picture, background included, and sizes it by the artwork inside. On a page of the same color you only see the logo. On any other color you see a box around it, so use a transparent PNG there. Cut wide margins off the file first: a small logo in a large picture is shown smaller than its neighbors.

= My logos are dark and so is my section. =

Select the gallery, choose "Apply duotone filter" in its toolbar and set both Shadows and Highlights to white. It works on single-color logos with a transparent background. The gallery can have a dark background color of its own: pick it under Styles in the sidebar.

= I already have a Gallery of logos. Do I need to start again? =

No. Select the Gallery, or several Image blocks, click the block's icon in the toolbar and choose Simple Logo Gallery. The order, links and alt text stay. Captions do not move along. The same menu turns the logos back into a Gallery.

= Where do I change the alt text of a logo? =

Select the logo and fill in "Alternative text" in the sidebar. The text belongs to that logo, and the Media Library keeps its own. A logo you added before version 1.6.0 shows the text of the Media Library until you change it in the sidebar.

= Why do my logos wrap onto two rows? =

The row is as wide as your content area. When the logos don't fit, they wrap, and the browser evens out the rows. A gallery long enough for many rows can still end with a single logo. To give them more room, set the block to wide or full width, reduce the size or spacing, or set the layout to "One row" to make the logos shrink instead of wrapping, or to "Marquee" to scroll them. "One row" is best with a few logos: many logos in a narrow column get very small.

= I replaced a logo's file and it looks the wrong size. =

Open the page in the editor, select the gallery and save. The editor looks at the files and corrects the size of a logo that changed. If the new file has a different name, or the size stays wrong, select the logo and use Replace in its toolbar.

= Does it load anything on the front end? =

One small stylesheet, and it loads only on pages that use the block. There is no JavaScript.

= Does the marquee need JavaScript? =

No. It is a CSS animation. The logos pause while the pointer is over them. A pause button stops them until it is used again. In a gallery that you add in the editor it shows only when someone reaches it with the Tab key, unless you turn on "Show pause button". When someone tabs to a linked logo, the scrolling stops and that logo is brought into view. Visitors whose device asks for reduced motion get the normal wrapping row instead, without the button.

= Should I show the pause button? =

Turn on "Show pause button" in the block's settings if your site has to meet accessibility rules. Some visitors cannot read or use a page while something on it keeps moving, and WCAG 2.2.2 asks for a way to stop it. The button is small and sits at the end of the row.

When it is off, which is how a gallery that you add in the editor starts, people who use a keyboard or a screen reader can still reach the button. People who use touch cannot stop the logos then. A gallery saved without this setting, such as one you already have or one written by code, shows the button until you turn it off.

= Can each logo link somewhere? =

Yes. Select a logo and use the link button in its toolbar. The gallery's settings can make links open in a new tab.

== Screenshots ==

1. The same eight logos at one height, and in a Simple Logo Gallery block.
2. The block in the editor, with the list of its logos in the sidebar.
3. Select a logo to move, link, replace or remove it, or to edit its alt text.
4. On a phone, logos wrap onto evenly filled rows.

== Changelog ==

= 1.6.0 =

* A marquee scrolls in the editor too, as on your site. While you select the gallery or one of its logos, you see all of them in rows, without the fade and the pause button
* Give the gallery a background color. The pause button of a marquee is then black or white, whichever is easier to see
* Give the pause button of a marquee more room. In a full-width gallery it keeps away from the edge of the screen, and the row of logos is a little shorter
* Give a logo a duotone of its own, for example to correct its color. It takes the place of the one of the gallery
* Edit the alt text of a logo in the sidebar, as for an image in the core Gallery block. New logos copy it from the Media Library. Logos you already have keep following the Media Library until you change their text
* Add logos with a menu that has Upload too. The Media Library opens on "Add to gallery", ready to pick from
* Find the first new logo selected after you add some. A marquee brings it into view
* See logos at once while they upload
* Open the link of a single logo in a new tab
* Add a logo after the one you select, with the plus beside the icon of the gallery, as for an image in the core Gallery block. It needs WordPress 7.2
* See all logos in a list when you open the sidebar of the gallery. A selected logo has an arrow back to its gallery
* Choose the layout from a list
* See real-looking logos when you point at the block in the inserter
* Find the spacing in Styles, under Dimensions, as "Block spacing"
* Find the same link icon as on an image
* Keep Link and Replace out of the way while several logos are selected. Before, Replace put one logo in place of all of them
* Drop files from your computer between two logos to add them, or on a logo to replace it
* Drop a dragged logo where you let it go. Before, it jumped to the front of the gallery
* Put a new file only in the logo you chose it for, also when you select other logos while it uploads
* Hide Add in a gallery whose layout is locked
* Show a logo without a saved size in a synced pattern as large as on the page
* Get the right size after a logo's file changed: select the gallery and save the page. "Measure logos again" and the panel "Logos" are gone
* Lay out the gallery from right to left on sites in such a language. This was missing in the editor, and on sites that link the stylesheet of the block instead of printing it in the page: there, galleries aligned left or right change sides, and a marquee no longer has an empty stretch

= 1.5.1 =

* Stop trimming the soft edges of logos, which showed most on round ones. Logos you already have need no changes
* Show the whole focus ring of a linked logo, also next to other logos, at the edge of a gallery and in a marquee
* Fix the position of galleries under Astra and Kadence. Kadence still adds 8px below some
* Keep logos copied from another site when choosing "Add logos"
* Measure the file the Media Library has now with "Measure logos again", also after you edit an image there
* Keep a measured size when the editor cannot read an image
* Give a linked logo without alt text a name for screen readers
* Make the pause button of a marquee smaller and place it at the end of the row. It no longer adds height, and no longer follows the alignment
* Hide the pause button of new marquees until someone reaches it with the keyboard. Turn on "Show pause button" to show it to everybody. Galleries you already have keep showing it, unless you turned it off
* Let keyboard and screen reader users pause a marquee whose pause button is hidden
* Bring each linked logo of a marquee fully into view when tabbing, if it fits

= 1.5.0 =

* Replace the marquee's "Pause logos" checkbox with a pause button that becomes a play button
* Add a setting to hide the pause button
* Choose the alignment of a marquee: the pause button follows it, and so do the logos for visitors who ask for reduced motion

= 1.4.0 =

* Turn a core Gallery block or several Image blocks into a logo gallery, and back into a Gallery
* Show a logo on a solid background whole instead of trimming it close to the artwork. To update logos you already have, use "Measure logos again"
* Start new galleries with a spacing of 32. Existing galleries keep theirs
* Show each logo's alt text in its settings, and its name in List View
* Say when to measure logos again and that it worked
* Keep uploaded logos in the order you selected them
* Draw the outline of a selected logo around its artwork
* Find the block when searching for "marquee" or "carousel"
* Shorten the help texts

= 1.3.0 =

* Require WordPress 7.0 and PHP 8.3
* Add a "Pause logos" checkbox to the marquee
* Let authors change the logos of a pattern
* Give logos in one row more room on small screens
* Show the marquee inside Row and Stack blocks
* Keep a short marquee at the speed you set, and scroll linked logos into view when tabbing
* Keep every logo and its link when adding more, and show upload errors
* Apply a logo's Hide setting and CSS class on the site
* Respect alt text that was cleared in the Media Library
* Position cropped logos correctly on right-to-left sites
* Print each logo once in feeds
* Load images at the size they are shown

= 1.2.0 =

* Add a marquee layout

= 1.1.0 =

* Make each logo its own block inside the gallery
* Render logos in PHP and make the row responsive
* Redraw the block icon on the WordPress icon grid
* Use the site logo icon for logos

= 1.0.1 =

* Add Duotone support

= 1.0.0 =

* Initial release