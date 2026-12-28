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

## Change a linked logo on hover

Use the link in your selector. The image inside a link does not take the pointer, so `__image:hover` does nothing there. This shows linked logos in gray until someone points at them:

```css
.wp-block-simple-logo-gallery__link .wp-block-simple-logo-gallery__image {
	filter: grayscale(1);
}

.wp-block-simple-logo-gallery__link:hover .wp-block-simple-logo-gallery__image {
	filter: none;
}
```

## Add a shadow or a border

Put it on `__item`, which is as big as the logo. A shadow on `__image` does not show on a logo with transparent space cut away.

## Remove the fade of a marquee

1. Click the gallery and give it the class `no-fade` under **Advanced**.
2. Add this to your CSS:

```css
.wp-block-simple-logo-gallery-logo-gallery.is-layout-marquee.no-fade {
	--slg-fade: 0px;
}
```

The background color of a gallery is not part of the fade: the logos fade out, and the color runs from edge to edge.

## Change the color of the pause button

```css
.wp-block-simple-logo-gallery-logo-gallery.is-layout-marquee .wp-block-simple-logo-gallery__pause {
	color: #ffe08a;
}
```

## Change the output in PHP

The plugin has no hooks of its own. WordPress's [`render_block`](https://developer.wordpress.org/reference/hooks/render_block/) filters apply, such as `render_block_simple-logo-gallery/logo-gallery`.

### Show the pause button on every marquee

To change a setting, change the attribute before the block is printed, with [`render_block_data`](https://developer.wordpress.org/reference/hooks/render_block_data/). Add this to a plugin, or to the `functions.php` of a child theme:

```php
add_filter(
	'render_block_data',
	function ( $block ) {
		if ( 'simple-logo-gallery/logo-gallery' === $block['blockName'] ) {
			$block['attrs']['marqueePauseButton'] = true;
		}
		return $block;
	}
);
```

Every marquee then shows the button to everybody, also one whose author turned **Show pause button** off. The code cannot tell that apart from the setting a new gallery starts with. Nothing saved changes: the editor still shows the setting as it was, and without the code each gallery is as before. Galleries in other layouts have no button.
