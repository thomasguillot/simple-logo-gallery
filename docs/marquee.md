# Set up a marquee

Let the logos scroll in an endless loop.

This page is for site owners and editors.

## Turn it on

1. Click the gallery and open the settings sidebar.
2. Under **Layout**, choose **Marquee**. In the editor the logos stay still, so that you can click them.
3. Set **Speed**, about this many pixels per second, from 10 to 200. It starts at 40.
4. Turn on **Reverse direction** to move the logos to the right instead of the left.
5. Save, and open the page. The logos scroll, and fade out at both ends.

<!-- site: Shot name="marquee-1" alt="The settings of a marquee in the sidebar: Layout set to Marquee, the Speed slider, Reverse direction and Show pause button." -->

A few logos repeat to fill the loop. In a very wide gallery with only a few logos, the space between them can be larger than **Spacing**.

## The pause button

A small button at the end of the row stops the logos and starts them again, by touch, mouse or keyboard. On right-to-left sites it is at the left.

A new gallery does not show it. Turn on **Show pause button** to show it to everybody. Some visitors cannot read or use a page while something on it keeps moving, and accessibility rules such as [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) ask for a way to stop it.

<!-- site: Shot name="marquee-2" alt="A running marquee on a public page, with the small pause button at the right end of the row." -->

When the setting is off:

- Someone who uses the Tab key still reaches the button, after the last linked logo. It shows while it has the focus, and stays while the logos are paused. Screen readers find it too.
- Someone who uses only touch cannot stop the logos, and with a mouse they stop only under the pointer. This does not fully meet WCAG 2.2.2.

A gallery made before version 1.5.1 keeps showing the button, unless you turned it off.

The logos also stop:

- while the pointer of a mouse or trackpad is over them;
- when someone reaches a linked logo with the Tab key. That logo is brought into view.

## Visitors who ask for less motion

Some people set their device to reduce motion. They see the logos in wrapping rows, standing still, with no button. Feed readers get wrapping rows too.
