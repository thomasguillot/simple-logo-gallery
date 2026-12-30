=== Simple Logo Gallery ===
Contributors: thomasguillot
Tags: logo, gallery, clients, marquee, block
Requires at least: 7.0
Tested up to: 7.2
Requires PHP: 8.3
Stable tag: 1.6.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Adds a block for a row of logos that all look equally large, whatever their shape.

== Description ==

Logos come in all shapes. At the same height, a long name looks huge next to a round badge. At the same width, the badge looks huge instead.

This block makes them look equally large. Upload your logos or choose them from the Media Library. The block looks at the shape of each logo and how bold it is, ignores the transparent space around it, and lines it up with the others.

* **No JavaScript for visitors.** The block works out the sizes in the editor. Your pages get plain images and one small stylesheet.
* **Fits small screens.** Logos wrap onto more rows, or shrink together to stay on one row. You can set another size for small screens.
* **Marquee.** Logos scroll in a loop, at the speed and in the direction you choose. They pause under the pointer, and you can show a pause button. People who use a keyboard can always reach that button. Visitors who ask for less motion see the logos in rows, standing still.
* **Familiar to edit.** Each logo is a block of its own. Move, replace, link or remove it in the editor, as you do with an image in the Gallery block.
* **Alternative text for each logo.** A new logo starts with the text that its image has in the Media Library. You can change it in the sidebar.
* **Starts from a Gallery, too.** Turn a Gallery block, or several Image blocks, into a logo gallery from the toolbar. You can also turn it back into a Gallery.
* **Your colors and widths.** Choose wide or full width, padding, margin and a background color. A duotone gives logos in different colors one look, and a logo can have a duotone of its own.

The sizing uses [logo-soup](https://github.com/sanity-labs/logo-soup) by Sanity, which is bundled with the plugin under the MIT license and runs in your browser while you edit. The plugin makes no requests to any outside service.

= Source code =

The block's JavaScript and CSS are built with `@wordpress/scripts`. The source, build steps and issue tracker are on [GitHub](https://github.com/thomasguillot/simple-logo-gallery).

== Installation ==

1. In WP Admin, go to Plugins > Add Plugin, search for "Simple Logo Gallery", install it, and activate it.
2. Edit a post or page and add the Simple Logo Gallery block.
3. Upload your logos or choose them from the Media Library.
4. In the sidebar of the block, change Size under Settings and Block spacing under Styles.

== Documentation ==

How to set up the block and use it, step by step and with pictures: https://simple-logo-gallery.space.fast

For AI assistants, a list of all the documentation pages: https://simple-logo-gallery.space.fast/llms.txt

== Frequently Asked Questions ==

= Which image formats work best? =

A PNG with a transparent background. SVG looks sharp too, but WordPress blocks SVG uploads unless you add a plugin that allows them.

= What happens to a logo on a solid background, such as a JPG? =

The block shows the whole picture, background included, and sizes it by the artwork inside. On a page of the same color you only see the logo. On any other color you see a box around it, so use a transparent PNG there. Cut wide margins off the file first: a small logo in a large picture is shown smaller than its neighbors.

= How do I show dark logos on a dark background? =

Select the gallery, choose "Apply duotone filter" in its toolbar and set both Shadows and Highlights to white. It works on single-color logos with a transparent background. The gallery can have a dark background color of its own: pick it under Styles in the sidebar.

= I already have a Gallery of logos. Do I need to start again? =

No. Select the Gallery, or several Image blocks, click the block's icon in the toolbar and choose Simple Logo Gallery. The order, links and alternative text stay. Captions are left out. The same menu turns the logos back into a Gallery.

= Where do I change the alternative text of a logo? =

Select the logo and fill in "Alternative text" in the sidebar. The text belongs to that logo, and the Media Library keeps its own. A logo you added before version 1.6.0 shows the text of the Media Library until you change it in the sidebar.

= Why do my logos wrap onto two rows? =

They don't fit on one row. For more room, set the block to wide or full width, or make Size or Block spacing smaller. You can also choose another layout. "One row" makes the logos shrink, which works best with a few of them. "Marquee" makes them scroll.

= Why does a logo look the wrong size after I replaced its file? =

Open the page in the editor, select the gallery and save. The editor corrects the size of a logo when it is sure that its file changed, for example after you edited the image in the Media Library. If the size stays wrong, select the logo and use Replace in its toolbar.

= What does the block load on my site? =

One small stylesheet, and only on pages that use the block. There is no JavaScript, also not for the marquee.

= How do visitors stop the marquee? =

The logos pause while the pointer is over them, and when someone reaches a linked logo with the Tab key. A pause button stops them until it is used again. In a gallery that you add in the editor, the button shows only when someone reaches it with the Tab key. Turn on "Show pause button" to show it to everybody. Visitors whose device asks for less motion see the logos in rows, standing still, without the button.

= Should I show the pause button? =

Yes, if your site has to meet accessibility rules: WCAG 2.2.2 asks for a way to stop what moves. It also helps on any other site, because some people find it hard to read while something moves. The button is small and sits at the end of the row.

A gallery that you add in the editor starts without it. People who use a keyboard or a screen reader can still reach the button then, but people who use touch cannot stop the logos. A gallery saved without this setting, such as an older one or one written by code, shows the button until you turn it off.

= Can each logo link somewhere? =

Yes. Select a logo and choose Link in its toolbar. To open one link in a new tab, choose Advanced in the link window and turn on "Open in new tab". For all of them, select the gallery and turn on "Open links in new tab".

== Screenshots ==

1. Eight logos at one height, and the same logos with the plugin, where they look equally large.
2. The block in the editor, with the list of its logos in the sidebar.
3. Select a logo to move, link, replace or remove it, or to edit its alternative text.
4. On a phone, the logos wrap onto more rows.

== Changelog ==

= 1.6.1 =

* Keep the size of a pasted logo whose file nobody replaced
* Keep logos that still upload, and other blocks between the logos, when you add from the Media Library
* Take back logos from the Media Library with one Undo
* Keep hidden logos hidden, and names, when logos become a Gallery and back
* Keep a logo without an image when it has a name
* Keep a file that you drop on another block between the logos
* Keep all blocks of a gallery that still has logos from version 1
* Show logos whole and in their size in feeds
* Show the whole logo when its saved crop is broken
* Keep all logos and their order when the Media Library is slow
* Wait with saving until a new logo has its size, for at most five seconds

= 1.6.0 =

* Scroll a marquee in the editor too. While you edit the logos, they stand still in rows, without the fade and the pause button
* Give the gallery a background color. The pause button turns black or white, whichever is easier to see
* Give the pause button of a marquee more room. In a full-width gallery it keeps away from the edge of the screen, and the row of logos is a little shorter
* Give a logo a duotone of its own, in place of the one of the gallery
* Edit the alternative text of a logo in the sidebar. New logos start with the text from the Media Library. Logos you already have follow the Media Library until you change their text
* Upload logos from the Add menu in the toolbar, or pick them in the Media Library, which now opens on "Add to gallery"
* Select the first new logo after you add some, and bring it into view in a marquee
* See logos at once while they upload
* Open the link of a single logo in a new tab
* Add a logo after the selected one with the plus in its toolbar. It needs WordPress 7.2
* List all logos in the sidebar of the gallery. The arrow in the sidebar of a logo leads back to the gallery
* Choose the layout from a list
* See real-looking logos when you point at the block in the inserter
* Move the spacing to Styles, under Dimensions, and call it "Block spacing"
* Use the same link icon as on an image
* Hide Link and Replace while several logos are selected. Before, Replace put one logo in place of all of them
* Drop files from your computer between two logos to add them, or on a logo to replace it
* Keep a dragged logo where you drop it. Before, it jumped to the front of the gallery
* Replace only the logo you chose, also when you select others while the file uploads
* Hide Add in a gallery whose layout is locked
* Show logos in a synced pattern in the editor as large as on the page
* Correct the size of a logo when its file has clearly changed: select the gallery and save the page. Use Replace when a change is not noticed. "Measure logos again" and the panel "Logos" are gone
* Lay out the gallery from right to left on sites in such a language, also in the editor. On some sites, galleries aligned left or right change sides, and a marquee no longer has an empty stretch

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