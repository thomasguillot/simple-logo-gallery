# Common problems

Answers for when a gallery does not look or behave as you expect.

This page is for everyone.

## The logos wrap onto two rows

The row is as wide as the content around it. Choose **Wide width** or **Full width** under **Align block**, lower **Size** or **Spacing**, or choose another [layout](layouts.md).

## The logos are tiny

The layout is **One row** and there are too many logos for the width. Choose **Wrap** or **Marquee**.

## One logo looks too big or too small

See [Why does a logo look too big or too small?](sizing.md#why-does-a-logo-look-too-big-or-too-small)

## A logo has a white box around it

The file has a background. See [Solid backgrounds](logo-files.md#solid-backgrounds).

## My logos cannot be seen on a dark section

Make them [white with Duotone](logo-files.md#one-color-for-every-logo), or upload light versions.

## The marquee does not move

- It never moves in the editor. Look at the page itself.
- Your device may be set to reduce motion. You then see wrapping rows.
- The pointer is over the logos, or the pause button is on.

## The upload is refused

WordPress does not accept SVG files by itself. Use a PNG, or see [Logo files](logo-files.md#the-best-file).

## A logo keeps its empty margins

The margins may not be transparent. See [Solid backgrounds](logo-files.md#solid-backgrounds).

It can also happen when your images come from another address, such as a content delivery network, that does not let the editor read them. The block then sizes the logo by the shape of the whole file. Ask your host to allow cross-origin requests (CORS) for images, then choose **Measure logos again**.

## The text for a logo is wrong

Change it in the [Media Library](alt-text.md#add-alternative-text).

## The galleries are gone from the site

Check under **Plugins** that Simple Logo Gallery is active.

## Still stuck?

[Open an issue](CONTRIBUTING.md#report-a-problem).
