# Markup and CSS

What the block prints, and the classes and custom properties you can style.

This page is for developers and for people who build sites with the block. Names of classes and properties can change between versions, so look at the [changelog](../../CHANGELOG.md) before you update.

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

A marquee wraps the list in `__viewport` and `__track`, adds copies of the list with `aria-hidden="true"`, and ends with the pause button: a `label` that holds a checkbox and two icons.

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
| `is-cropped` | On `__logo`: transparent space is cut away |
| `is-unmeasured` | On `__item`: no size is known |

The gallery and each logo also take the classes typed under **Advanced**, **Additional CSS class(es)**.

## Custom properties

| Property | Set on | What it is |
| --- | --- | --- |
| `--slg-size`, `--slg-gap` | Gallery, inline | **Size** and **Spacing** |
| `--slg-size-sm`, `--slg-gap-sm` | Gallery, inline | Only when **Size on small screens** is set |
| `--slg-current-size`, `--slg-current-gap` | Gallery, stylesheet | The values in use at this screen width |
| `--slg-count` | Gallery, inline | Number of logos |
| `--slg-w`, `--slg-h` | Logo, inline | Width and height, as multiples of the size |
| `--slg-dy` | Logo, inline | Move up, as a share of the height |
| `--slg-fade` | Marquee | Width of the fade at each end, 1.5 times the size |
| `--slg-marquee-duration`, `--slg-marquee-repeat` | Marquee, inline | Seconds for one loop, and copies in each half |

An inline value beats your stylesheet unless you use `!important`. To change sizes by screen width, set `--slg-current-size` and `--slg-current-gap` in your own media query.

## Where to put your CSS

In a block theme, go to **Appearance**, **Editor**, **Styles**, open the **More** menu and choose **Additional CSS**. You can also use your theme's stylesheet.

## Make one logo bigger

Click the logo, open **Advanced** in the sidebar and type `is-larger` under **Additional CSS class(es)**. Then add:

```css
.wp-block-simple-logo-gallery__item.is-larger {
	scale: 1.3;
}
```

The logo grows in place. The others do not move to make room, so keep the number small.
## Remove the fade of a marquee

Give the gallery the class `no-fade`, then add:

```css
.wp-block-simple-logo-gallery-logo-gallery.is-layout-marquee.no-fade {
	--slg-fade: 0px;
}
```

## Change the output in PHP

The plugin has no hooks of its own. WordPress's [`render_block`](https://developer.wordpress.org/reference/hooks/render_block/) filters apply, such as `render_block_simple-logo-gallery/logo-gallery`.
