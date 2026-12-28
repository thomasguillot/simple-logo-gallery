# Set up a marquee

Let the logos scroll in an endless loop.

This page is for site owners and editors.

## Turn it on

1. Click the gallery, open the settings sidebar and choose **Settings**.
2. Under **Layout**, choose **Marquee**.
3. Set **Speed**, about this many pixels per second, from 10 to 200. It starts at 40.
4. Turn on **Reverse direction** to move the logos to the right instead of the left.
5. Click another block. The logos scroll as on your site, and fade out at both ends.
6. Save the page.

<!-- site: Shot name="marquee-1" alt="The settings of a marquee in the sidebar: Layout set to Marquee, the Speed slider, Reverse direction and Show pause button." -->

Click a scrolling logo to select it. While the gallery or one of its logos is selected, you see all logos in rows, so that you can move, replace and link them. Click another block, and they scroll again. The marquee also opens into rows when you drag a logo or a file over it.

In the editor, the pause button shows only while the logos scroll, and does nothing. In rows there is no fade either. Small previews of patterns and pages show the marquee standing still.

A few logos repeat to fill the loop. In a very wide gallery with only a few logos, the space between them can be larger than **Block spacing**.

## The pause button

A small button at the end of the row stops the logos and starts them again, by touch, mouse or keyboard. On right-to-left sites it is at the left.

The row is a little shorter then, so that no logo runs behind the button. In a gallery with **Full width**, the button keeps the distance to the edge of the screen that your theme keeps, or at least 16 pixels. **Padding** that you set under **Styles** takes the place of that distance.

It has the color of your text. When you pick a [background color](one-color-logos.md#the-dark-section-itself) on the gallery itself, the button is black or white, whichever is easier to see. It keeps the color of the text when that background is more than half transparent, when the color comes from the Styles of your site, and in old browsers. Check then that it can be seen.

A gallery that you add in the editor does not show it. Turn on **Show pause button** to show it to everybody. Some visitors cannot read or use a page while something on it keeps moving, and accessibility rules such as [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) ask for a way to stop it.

<!-- site: Shot name="marquee-2" alt="A running marquee on a public page, with the small pause button at the right end of the row." -->

When the setting is off:

- Someone who uses the Tab key still reaches the button, after the last linked logo. It shows while it has the focus, and stays while the logos are paused. Screen readers find it too. In Safari, reaching links and buttons can take Option and Tab.
- Someone who uses only touch cannot stop the logos, and with a mouse they stop only under the pointer. This does not fully meet WCAG 2.2.2.

A gallery saved without this setting shows the button. That is one from before new galleries started with it off, or one written by hand or by code.

The logos also stop:

- while the pointer of a mouse or trackpad is over them;
- when someone reaches a linked logo with the Tab key. That logo is brought into view, or as much of it as fits.

## Visitors who ask for less motion

Some people set their device to reduce motion. They see the logos in wrapping rows, standing still, with no button. If your own device is set that way, the logos stand still in rows in the editor too. Feed readers get wrapping rows too.
