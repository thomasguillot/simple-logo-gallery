# Stored data and compatibility

What the block saves, how PHP turns it into a page, and where it runs.

This page is for developers.

## In the post

A gallery is a block with one inner block for each logo:

```html
<!-- wp:simple-logo-gallery/logo-gallery {"gap":32} -->
<!-- wp:simple-logo-gallery/logo {"id":10,"url":"https://example.com/wp-content/uploads/quillby.png","w":2.208,"h":0.44,"crop":[0.1613,0.32,0.6775,0.36]} /-->
<!-- /wp:simple-logo-gallery/logo-gallery -->
```

Only these comments are saved, so nothing shows without the plugin. The plugin adds no options, tables or post meta.

## Gallery attributes

| Attribute | Value |
| --- | --- |
| `layout` | `wrap`, `row` or `marquee` |
| `baseSize` | 8 to 256, default 48 |
| `baseSizeMobile` | Same limits, absent for automatic |
| `gap` | 0 to 128. New galleries are saved with 32. Without it, 16 |
| `justification` | `left`, `center` (default) or `right` |
| `marqueeSpeed` | 10 to 200 pixels per second, default 40 |
| `marqueeReverse` | Boolean, default `false` |
| `marqueePauseButton` | Whether everybody sees the pause button. New galleries are saved with `false`. Without it, `true` |
| `linkTarget` | `_blank`, or empty |
| `backgroundColor` | Slug of a background color of the theme. WordPress adds this attribute |
| `style` | WordPress's own settings, such as a custom background color in `color.background` |
| `singleRow`, `logos` | Read from galleries saved by older versions |

A number outside its limits is brought to the nearest one.

## Logo attributes

| Attribute | Value |
| --- | --- |
| `id`, `url` | The image. A logo without a `url` is not printed |
| `alt` | Used when the image never had an alternative text in the Media Library |
| `href` | The link |
| `w`, `h` | Size as multiples of `baseSize` |
| `crop` | Box around the artwork: x, y, width and height as shares of the image |
| `dy` | Vertical move that lines up the visual center |

## Measuring

The editor measures a logo with [logo-soup](https://github.com/sanity-labs/logo-soup) when it has no size, and again on **Measure logos again**. An image with a solid background gets no `crop` and no `dy`. If the browser may not read the pixels of an image, only its width and height are used. **Measure logos again** measures the file that the Media Library has now. While the address of a file stays the same, a size that was measured from its pixels is not replaced by one from its width and height.

Galleries saved by version 1 have no measurements. They are sized from the dimensions of the attachment until the post is saved in the editor.

## Finding the image

PHP prefers the attachment to the saved values, so a change in the Media Library shows without a new save. The attachment is used only when it matches the saved `url`: the same address, or the same file name once the folder, format, size (`-300x75`), `-scaled`, `-rotated` and edit marks are left out. Anything else, such as an ID that belongs to an unrelated image after content was copied from another site, falls back to the saved `url` and `alt`.

## Compatibility

- WordPress 7.0 or later, PHP 8.3 or later.
- Works in the block editor, with block themes and classic themes.
- Right-to-left sites get their own stylesheet. A marquee moves the same way there.
- In feeds, a marquee is printed as a wrapping list, so each logo appears once.
- Both blocks declare support for client-side navigation with the Interactivity API.
- The marquee's pause button and its keyboard handling need a browser with `:has()`: Chrome or Edge 105, Safari 15.4, Firefox 121, or later.

The front end loads a small stylesheet, on pages that use the block, and no scripts.
