# Style with CSS

Change what the settings do not cover.

This page is for developers and for people who build sites with the block. [Markup and CSS](markup-and-css.md) lists the classes and properties.

## Add your CSS

1. In a block theme, go to **Appearance**, **Editor**, **Styles**.
2. Open the **More** menu and choose **Additional CSS**.
3. Type your CSS and save.

You can also use your theme's stylesheet.

## Make one logo bigger

1. Click the logo and open **Advanced** in the sidebar.
2. Type `is-larger` under **Additional CSS class(es)**.
3. Add this to your CSS:

```css
.wp-block-simple-logo-gallery__item.is-larger {
	scale: 1.3;
}
```

The logo grows in place. The others do not move to make room, so keep the number small.

## Remove the fade of a marquee

1. Click the gallery and give it the class `no-fade` under **Advanced**.
2. Add this to your CSS:

```css
.wp-block-simple-logo-gallery-logo-gallery.is-layout-marquee.no-fade {
	--slg-fade: 0px;
}
```

## Change the output in PHP

The plugin has no hooks of its own. WordPress's [`render_block`](https://developer.wordpress.org/reference/hooks/render_block/) filters apply, such as `render_block_simple-logo-gallery/logo-gallery`.
