# Markup and CSS

What the block prints, and the classes and custom properties you can style.

This page is for developers and for people who build sites with the block. [Style with CSS](style-with-css.md) has examples. Names of classes and properties can change between versions, so look at the [changelog](../../CHANGELOG.md) before you update.

## Markup

PHP prints the gallery. There is no front-end JavaScript. A wrapping gallery with one linked logo looks like this, with addresses and `srcset` shortened:

```html
<div style="--slg-size:48px;--slg-gap:32px;--slg-count:1;" class="is-justified-center wp-block-simple-logo-gallery-logo-gallery">
  <ul class="wp-block-simple-logo-gallery__list" role="list">
    <li class="wp-block-simple-logo-gallery__item" style="--slg-w:2.208;--slg-h:0.44;">
      <a class="wp-block-simple-logo-gallery__link" href="https://example.com">
        <span class="wp-block-simple-logo-gallery__logo is-cropped">
          <img class="wp-block-simple-logo-gallery__image" src="quillby.png" alt="Quillby" loading="lazy" decoding="async" style="width:147.601%;height:277.778%;left:-23.808%;top:-88.889%;" />
        </span>
      </a>
    </li>
  </ul>
</div>
```

The real output has no white space between items, because they are inline boxes.

A marquee wraps the list in `__viewport` and `__track`, adds copies of the list with `aria-hidden="true"`, and ends with the pause button: a `label` that holds a checkbox and two icons. It is always printed, also when only the keyboard shows it.

In the editor, a marquee has `is-layout-marquee` and the copies only while it scrolls. While the gallery or one of its logos is selected, and for authors who ask for less motion, it looks like a wrapping one.

## Classes

All names below start with `wp-block-simple-logo-gallery`.

| Class | On |
| --- | --- |
| `-logo-gallery` | The gallery |
| `__list`, `__item` | The list and each logo |
| `__link` | The link of a linked logo |
| `__logo`, `__image` | The box of a logo and its `img` |
| `__viewport`, `__track`, `__pause` | Marquee only |
| `__pause-icon`, `__play-icon` | The icons in the button |

| State class | Meaning |
| --- | --- |
| `is-justified-left`, `is-justified-center`, `is-justified-right` | On the gallery |
| `is-single-row` | The **One row** layout |
| `is-layout-marquee`, `is-marquee-reverse` | The **Marquee** layout and its direction |
| `is-focus-only` | On `__pause`: hidden until it has the focus or the logos are paused |
| `has-background`, `has-…-background-color` | On the gallery, from WordPress: it has a background color, and which one of the theme |
| `wp-duotone-…` | On the gallery and on `__item`, from WordPress: it has a duotone. The rule of a logo has four classes and that of the gallery three, so the one of the logo wins |
| `is-cropped` | On `__logo`: transparent space is cut away, except for 1.5px on each side. Browsers round the edge of a crop to whole pixels and would cut into the logo |
| `is-unmeasured` | On `__item`: no size is known |

The gallery and each logo also take the classes typed under **Advanced**, **Additional CSS class(es)**.

## Custom properties

| Property | Set on | What it is |
| --- | --- | --- |
| `--slg-size`, `--slg-gap` | Gallery, inline | **Size** and **Block spacing** |
| `--slg-size-sm`, `--slg-gap-sm` | Gallery, inline | Only when **Size on small screens** is set |
| `--slg-current-size`, `--slg-current-gap` | Gallery, stylesheet | The values in use at this screen width |
| `--slg-count` | Gallery, inline | Number of logos |
| `--slg-background` | Gallery, inline | Its background color, for the pause button. Absent without one, and when the color is more than half transparent |
| `--slg-w`, `--slg-h` | Logo, inline | Width and height, as multiples of the size |
| `--slg-dy` | Logo, inline | Move up, as a share of the height |
| `--slg-edge` | Full-width marquee with a visible pause button | What the theme keeps to the edge of the screen: the larger of `--wp--style--root--padding-left` and `--wp--style--root--padding-right` |
| `--slg-fade` | Marquee | Width of the fade at each end, 1.5 times the size |
| `--slg-marquee-duration`, `--slg-marquee-repeat` | Marquee, inline | Seconds for one loop, and copies in each half |

With a background color, the gallery has the padding of WordPress's Group block: `1.25em 2.375em`, or `--wp--style--block-background-padding` where that is set. The rule has no specificity, so the padding of the block and of the theme win.

A full-width marquee with a visible pause button has padding at its end: `--slg-edge`, the safe area of the screen or 16px, whichever is the largest. This rule has no specificity either, so padding of the block, of the theme or for a background color replaces it. In other widths, the button ends where the content ends. Between the logos and the button there are 16px.

The pause button has the color of the text. With `--slg-background` it is black or white instead, in browsers with [`contrast-color()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/contrast-color) or [relative colors](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_colors/Relative_colors). Its hover and its focus ring follow.

A background for all galleries, from `theme.json` or the Styles of the site, prints no class and no `--slg-background`. Set the padding there too, and the color of the pause button with [your CSS](style-with-css.md#change-the-color-of-the-pause-button).

Some themes style the lists in a post with a selector that beats one class. Under Astra and Kadence, the plugin then uses two classes too:

| Where | What | When |
| --- | --- | --- |
| Astra | Margin and padding of `__list` | Only when Astra prints its own list styles. It does for sites that started with Astra 4 or later |
| Astra | Bottom margin of `__item` | Only on pages where Astra prints its comment styles |
| Kadence | Margin and left padding of `__list` | In post content |

Where a row applies, change that property with a selector that has at least two classes. Elsewhere one class is enough.

An inline value beats your stylesheet unless you use `!important`. To change sizes by screen width, set `--slg-current-size` and `--slg-current-gap` in your own media query.
