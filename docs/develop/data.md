# Stored data and compatibility

What the block saves, how PHP turns it into a page, and where it runs.

This page is for developers.

## In the post

A gallery is a block with one inner block for each logo:

```html
<!-- wp:simple-logo-gallery/logo-gallery {"gap":32} -->
<!-- wp:simple-logo-gallery/logo {"id":10,"url":"https://example.com/wp-content/uploads/quillby.png","alt":"Quillby","hasOwnAlt":true,"w":2.208,"h":0.44,"crop":[0.1613,0.32,0.6775,0.36]} /-->
<!-- /wp:simple-logo-gallery/logo-gallery -->
```

Only these comments are saved, so nothing shows without the plugin. The plugin adds no options, tables or post meta. It adds one read-only field to images in the REST API, for the editor: `simple_logo_gallery_has_alt` says whether the image has or had an alternative text.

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
| `linkTarget` | `_blank`, or empty. For all links whose logo has none of its own |
| `backgroundColor` | Slug of a background color of the theme. WordPress adds this attribute |
| `style` | WordPress's own settings, such as a custom background color in `color.background` and a duotone in `color.duotone` |
| `singleRow` | Still saved as `true` with One row. `layout` decides, and `singleRow` counts only without it |
| `logos` | Read from galleries saved by older versions |

A number outside its limits is brought to the nearest one.

## Logo attributes

| Attribute | Value |
| --- | --- |
| `id`, `url` | The image. A logo without a `url` is not printed. The editor shows buttons to choose one |
| `blob` | Only in the editor, never saved: the temporary address of a file while it uploads. A logo with neither `id`, `url` nor `metadata` is not saved, and goes away when a post that has one is opened |
| `alt` | The alternative text. Absent when it is empty |
| `hasOwnAlt` | `true` when `alt` belongs to the logo, also when it is empty. Without it, see [Alternative text](#alternative-text) |
| `href` | The link |
| `linkTarget` | `_blank` or `_self`, only when the link differs from the `linkTarget` of the gallery |
| `w`, `h` | Size as multiples of `baseSize` |
| `crop` | Box around the artwork: x, y, width and height as shares of the image |
| `dy` | Vertical move that lines up the visual center |
| `style` | WordPress's own settings: a duotone in `color.duotone`. It replaces the one of the gallery. `unset` shows the colors of the file |
| `metadata` | WordPress's own data, such as the name of the logo in `name` and where it is hidden in `blockVisibility`. A logo that has it stays, also without an image |

## Measuring

The editor measures a logo with [logo-soup](https://github.com/sanity-labs/logo-soup) when it has no size. Saving waits for that, for at most five seconds. An image with a solid background gets no `crop` and no `dy`. If the browser may not read the pixels of an image, only its width and height are used.

When a gallery or one of its logos is selected, the editor asks for the files that the Media Library has now, in the background. It does so the first time, and again after a media window was closed or the browser window was left. It downloads a file only when it has changed. Opening a post changes nothing.

It measures a logo again, and replaces the saved numbers, only with proof that its file changed. Another result is no proof: browsers scale large images down in different ways, and one of them can lose thin lines. Any of these is proof:

- The name of the file has a mark that WordPress adds when somebody edits an image, such as `-e1700000000000`, and the saved `url` does not have it.
- The proportions of the file do not fit `w`, `h` and `crop`, by more than 2% and what rounding explains. This does not count for an SVG, or for a file with another name.
- The file is on the same server and was changed at least an hour after the post was saved, and within two minutes of its item in the Media Library. Plugins that replace a file write both. The time of the file alone is no proof, because copying a site or restoring a backup makes every file new. This only counts for a gallery in the post itself, and for a logo that the saved post has with the same address and numbers.

A change without proof goes unnoticed. The change is no undo step of its own, and it is saved with the post. A file whose pixels cannot be read changes nothing. The same goes for a logo that is locked against editing. Sizes that code writes by hand are replaced too when they do not fit the proportions of the file.

Galleries saved by version 1 have no measurements. They are sized from the dimensions of the attachment until the post is saved in the editor.

## Alternative text

A logo that is added, replaced or made from an Image block is saved with `hasOwnAlt`, and so is one whose text is changed in the sidebar. Its `alt` is what visitors get.

A logo saved before 1.6.0 has no `hasOwnAlt`. The text of its image in the Media Library wins over its `alt`, also when it was cleared there. The `alt` counts when the image never had a text, or when there is [no matching image](#finding-the-image). Opening or saving the post does not add `hasOwnAlt`. The logos in the attribute `logos` of version 1 work the same way.

Without a text, a linked logo is named after the title of the image, its file or the host of the link.

Code that writes logos sets both: `"alt":"Quillby","hasOwnAlt":true`. Versions before 1.6.0 ignore `hasOwnAlt`, follow the Media Library, and drop it when the post is saved in the editor.

## Finding the image

PHP prefers the file of the attachment to the saved `url`, so a new file in the Media Library shows without a new save. The attachment is used only when it matches the saved `url`: the same address, or the same file name once the folder, format, size (`-300x75`), `-scaled`, `-rotated` and edit marks are left out. Anything else, such as an ID that belongs to an unrelated image after content was copied from another site, falls back to the saved `url` and `alt`.

## Compatibility

- WordPress 7.0 or later, PHP 8.3 or later.
- Works in the block editor, with block themes and classic themes.
- Right-to-left sites get their own stylesheet. A marquee moves the same way there.
- In feeds, a marquee is printed as a wrapping list, so each logo appears once. Feeds have no stylesheet, so images are not cropped there. They have a `width` and a `height` instead, in which the artwork has its size. An image that would be larger than 600 pixels is made smaller as a whole. A logo without a size has only a `height`.
- Both blocks declare support for client-side navigation with the Interactivity API.
- The marquee's pause button and its keyboard handling need a browser with `:has()`: Chrome or Edge 105, Safari 15.4, Firefox 121, or later.

The front end loads a small stylesheet, on pages that use the block, and no scripts.
