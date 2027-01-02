=== Evenr Logo Gallery ===
Contributors: thomasguillot
Tags: logo, gallery, clients, marquee, block
Requires at least: 7.0
Tested up to: 7.2
Requires PHP: 8.3
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Makes logos of any shape look equally large, with no JavaScript for your visitors. A block that works like the Gallery block.

== Description ==

**No JavaScript for your visitors.** The block works out the sizes in the editor. Your pages get plain images and one small stylesheet.

Logos come in all shapes. At the same height, a long name looks huge next to a round badge. At the same width, the badge looks huge instead.

This block makes them look equally large. Upload your logos or choose them from the Media Library. The block looks at the shape of each logo and how bold it is, ignores the transparent space around it, and lines it up with the others.

* **Fits small screens.** Logos wrap onto more rows, or shrink together to stay on one row. You can set another size for small screens.
* **Marquee.** Logos scroll in a loop, at the speed and in the direction you choose. They pause under the pointer, and you can show a pause button. People who use a keyboard can always reach that button. Visitors who ask for less motion see the logos in rows, standing still.
* **Familiar to edit.** Each logo is a block of its own. Move, replace, link or remove it in the editor, as you do with an image in the Gallery block.
* **Alternative text for each logo.** A new logo starts with the text that its image has in the Media Library. You can change it in the sidebar.
* **Starts from a Gallery, too.** Turn a Gallery block, or several Image blocks, into a logo gallery from the toolbar. You can also turn it back into a Gallery.
* **Your colors and widths.** Choose wide or full width, padding, margin and a background color. A duotone gives logos in different colors one look, and a logo can have a duotone of its own.

The sizing uses [logo-soup](https://github.com/sanity-labs/logo-soup) by Sanity, which is bundled with the plugin under the MIT license and runs in your browser while you edit. The plugin makes no requests to any outside service.

= Source code =

The block's JavaScript and CSS are built with `@wordpress/scripts`. The source, build steps and issue tracker are on [GitHub](https://github.com/thomasguillot/evenr-logo-gallery).

== Installation ==

1. In WP Admin, go to Plugins > Add Plugin, search for "Evenr Logo Gallery", install it, and activate it.
2. Edit a post or page and add the Evenr Logo Gallery block.
3. Upload your logos or choose them from the Media Library.
4. In the sidebar of the block, change Size under Settings and Block spacing under Styles.

== Documentation ==

How to set up the block and use it, step by step and with pictures: https://evenr-logo-gallery.space.fast

For AI assistants, a list of all the documentation pages: https://evenr-logo-gallery.space.fast/llms.txt

== Frequently Asked Questions ==

= Which image formats work best? =

A PNG with a transparent background. SVG looks sharp too, but WordPress blocks SVG uploads unless you add a plugin that allows them.

= What happens to a logo on a solid background, such as a JPG? =

The block shows the whole picture, background included, and sizes it by the artwork inside. On a page of the same color you only see the logo. On any other color you see a box around it, so use a transparent PNG there. Cut wide margins off the file first: a small logo in a large picture is shown smaller than its neighbors.

= How do I show dark logos on a dark background? =

Select the gallery, choose "Apply duotone filter" in its toolbar and set both Shadows and Highlights to white. It works on single-color logos with a transparent background. The gallery can have a dark background color of its own: pick it under Styles in the sidebar.

= I already have a Gallery of logos. Do I need to start again? =

No. Select the Gallery, or several Image blocks, click the block's icon in the toolbar and choose Evenr Logo Gallery. The order, links and alternative text stay. Captions are left out. The same menu turns the logos back into a Gallery.

= Where do I change the alternative text of a logo? =

Select the logo and fill in "Alternative text" in the sidebar. The text belongs to that logo, and the Media Library keeps its own.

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

A gallery that you add in the editor starts without it. People who use a keyboard or a screen reader can still reach the button then, but people who use touch cannot stop the logos. A gallery saved without this setting, such as one written by code, shows the button until you turn it off.

= Can each logo link somewhere? =

Yes. Select a logo and choose Link in its toolbar. To open one link in a new tab, choose Advanced in the link window and turn on "Open in new tab". For all of them, select the gallery and turn on "Open links in new tab".

== Screenshots ==

1. Eight logos at one height, and the same logos with the plugin, where they look equally large.
2. The block in the editor, with the list of its logos in the sidebar.
3. Select a logo to move, link, replace or remove it, or to edit its alternative text.
4. On a phone, the logos wrap onto more rows.

== Changelog ==

= 1.0.0 =

* First release

== Upgrade Notice ==

= 1.0.0 =

First release.
