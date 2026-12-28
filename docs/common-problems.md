# Common problems

Answers for when a gallery does not look or behave as you expect.

This page is for everyone.

## The logos wrap onto two rows

The row is as wide as the content around it. [Make the gallery wider](layouts.md#make-the-gallery-wider), [lower the size or spacing](sizing.md), or choose another [layout](layouts.md).

## The logos are tiny

The layout is **One row** and there are too many logos for the width. Choose **Wrap** or **Marquee**.

## One logo looks too big or too small

See [Why does a logo look too big or too small?](how-sizing-works.md#why-does-a-logo-look-too-big-or-too-small)

## A logo has a white box around it

The file has a background. See [Solid backgrounds](logo-files.md#solid-backgrounds).

## My logos cannot be seen on a dark section

[Make them white](one-color-logos.md#white-logos-on-a-dark-section), or upload light versions.

## The marquee does not move

- In the editor, it stands still while the gallery or one of its logos is selected. Click another block.
- Your device may be set to reduce motion. You then see wrapping rows.
- The pointer is over the logos, or they were paused with the button.

## The upload is refused

WordPress does not accept SVG files by itself. Use a PNG, or see [SVG files](logo-files.md#svg-files).

## A logo keeps its empty margins

The margins may not be transparent. See [Solid backgrounds](logo-files.md#solid-backgrounds).

It can also happen when your images come from another address, such as a content delivery network, that does not let the editor read them. The block then sizes the logo by the shape of the whole file. Ask your host to allow cross-origin requests (CORS) for images. Then [click the gallery and save the page](replace-a-logo.md#after-the-file-changed).

## The text for a logo is wrong

Click the logo and change its [alternative text](alt-text.md) in the settings sidebar.

## The galleries are gone from the site

Check under **Plugins** that Simple Logo Gallery is active.

## Still stuck?

[Open an issue](CONTRIBUTING.md#report-a-problem).
