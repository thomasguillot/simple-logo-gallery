<?php
/**
 * Plugin Name:       Simple Logo Gallery
 * Plugin URI:        https://github.com/thomasguillot/simple-logo-gallery
 * Description:       Adds a block for a row of logos that all look equally large, whatever their shape.
 * Version:           1.6.1
 * Requires at least: 7.0
 * Requires PHP:      8.3
 * Author:            Thomas Guillot
 * Author URI:        https://thomasguillot.com/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       simple-logo-gallery
 *
 * @package simple-logo-gallery
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Register the block.
 */
function simple_logo_gallery_register_block(): void {
	$gallery = register_block_type(
		__DIR__ . '/build',
		array(
			'render_callback'   => 'simple_logo_gallery_render',
			'skip_inner_blocks' => true,
		)
	);

	// WordPress looks for ".min.css" in the addresses to find the right-to-left
	// files, so the editor would load the left-to-right ones.
	if ( $gallery ) {
		foreach ( array_merge( $gallery->style_handles, $gallery->editor_style_handles ) as $handle ) {
			wp_style_add_data( $handle, 'suffix', '' );
		}
	}

	// Each logo is an inner block. It prints nothing itself: the gallery
	// renders its logos.
	register_block_type( __DIR__ . '/build/logo' );
}
add_action( 'init', 'simple_logo_gallery_register_block' );

/**
 * Tell the editor whether an image ever had an alt text in the Media Library.
 *
 * The REST API gives an empty one for an image that never had any and for one
 * where it was cleared. Logos saved before 1.6.0 are printed differently then,
 * see simple_logo_gallery_get_logo_data().
 */
function simple_logo_gallery_register_rest_field(): void {
	register_rest_field(
		'attachment',
		'simple_logo_gallery_has_alt',
		array(
			'get_callback' => static function ( array $item ): bool {
				return metadata_exists( 'post', $item['id'], '_wp_attachment_image_alt' );
			},
			'schema'       => array(
				'description' => __( 'Whether the image has or had an alternative text.', 'simple-logo-gallery' ),
				'type'        => 'boolean',
				'context'     => array( 'view', 'edit' ),
				'readonly'    => true,
			),
		)
	);
}
add_action( 'rest_api_init', 'simple_logo_gallery_register_rest_field' );

/**
 * Keep Astra's list styles off the gallery.
 *
 * Astra prints them only for some setups and pages. The stronger selectors
 * that beat them would also beat a site's own CSS, so each is added only
 * next to the rule it answers.
 *
 * @param mixed $css Astra's inline CSS. Another plugin's filter can make it something else.
 * @return mixed
 */
function simple_logo_gallery_astra_css( $css ) {
	if ( ! is_string( $css ) ) {
		return $css;
	}
	if ( preg_match( '/\.entry-content ul\s*,\s*\.entry-content ol\s*\{/', $css ) ) {
		$css .= '.entry-content .wp-block-simple-logo-gallery__list{margin:calc(var(--slg-current-gap) / -2);padding:0;}';
	}
	if ( preg_match( '/\.entry-content ul li\s*,\s*\.entry-content ol li\s*\{/', $css ) ) {
		$css .= '.entry-content .wp-block-simple-logo-gallery__item{margin-bottom:calc(var(--slg-current-gap) / 2);}';
	}
	return $css;
}
// After Astra's own callbacks, so that its rules are there to see.
add_filter( 'astra_dynamic_theme_css', 'simple_logo_gallery_astra_css', 100 );

/**
 * Clamp a block attribute to a range.
 *
 * @param mixed $value    Attribute value.
 * @param float $min      Lowest allowed value.
 * @param float $max      Highest allowed value.
 * @param float $fallback Value used when the attribute is not a number.
 * @return float
 */
function simple_logo_gallery_clamp( $value, float $min, float $max, float $fallback ): float {
	if ( ! is_numeric( $value ) ) {
		return $fallback;
	}
	return min( $max, max( $min, (float) $value ) );
}

/**
 * Format a number for use in CSS: a dot as decimal separator in every locale,
 * and no trailing zeros.
 *
 * @param float $value    Number.
 * @param int   $decimals Decimals to keep.
 * @return string
 */
function simple_logo_gallery_css_number( float $value, int $decimals = 4 ): string {
	$number = number_format( $value, $decimals, '.', '' );
	if ( false !== strpos( $number, '.' ) ) {
		$number = rtrim( rtrim( $number, '0' ), '.' );
	}
	return ( '' === $number || '-0' === $number ) ? '0' : $number;
}

/**
 * Work out how a logo is sized.
 *
 * The editor measures each logo and stores the result. A logo without one,
 * such as a block last saved with version 1, is sized from the attachment's
 * pixel dimensions; without those it falls back to a fixed height.
 *
 * @param array $logo          Logo from the block's `logos` attribute.
 * @param int   $attachment_id Attachment ID, or 0.
 * @return array|null {
 *     Size data, or null when nothing is known about the image.
 *
 *     @type float      $w    Width as a multiple of the base size.
 *     @type float      $h    Height as a multiple of the base size.
 *     @type float[]|null $crop Crop box as fractions of the image: x, y, width, height.
 *     @type float      $dy   Vertical nudge as a fraction of the height.
 * }
 */
function simple_logo_gallery_get_metrics( array $logo, int $attachment_id ): ?array {
	$w = isset( $logo['w'] ) && is_numeric( $logo['w'] ) ? (float) $logo['w'] : 0;
	$h = isset( $logo['h'] ) && is_numeric( $logo['h'] ) ? (float) $logo['h'] : 0;

	if ( $w > 0 && $h > 0 ) {
		$crop = null;
		if ( isset( $logo['crop'] ) && is_array( $logo['crop'] ) && 4 === count( $logo['crop'] ) ) {
			$crop = array();
			foreach ( array_values( $logo['crop'] ) as $part ) {
				if ( ! is_numeric( $part ) || $part < 0 || $part > 1 ) {
					$crop = null;
					break;
				}
				$crop[] = (float) $part;
			}
			// The editor saves four decimals. Less is broken, and gives an endless image.
			if ( $crop && min( $crop[2], $crop[3] ) < 0.0001 ) {
				$crop = null;
			}
		}

		return array(
			'w'    => min( $w, 20 ),
			'h'    => min( $h, 20 ),
			'crop' => $crop,
			'dy'   => isset( $logo['dy'] ) && is_numeric( $logo['dy'] ) ? simple_logo_gallery_clamp( $logo['dy'], -0.5, 0.5, 0 ) : 0,
		);
	}

	if ( $attachment_id ) {
		$meta = wp_get_attachment_metadata( $attachment_id );
		if ( is_array( $meta ) && ! empty( $meta['width'] ) && ! empty( $meta['height'] ) ) {
			$ratio = (float) $meta['width'] / (float) $meta['height'];
			$w     = sqrt( $ratio );
			return array(
				'w'    => $w,
				'h'    => $w / $ratio,
				'crop' => null,
				'dy'   => 0,
			);
		}
	}

	return null;
}

/**
 * Collect the logos a gallery prints.
 *
 * Logos are inner blocks. A block last saved with version 1 has none and
 * keeps its logos in the `logos` attribute instead.
 *
 * @param array         $attributes Block attributes.
 * @param WP_Block|null $block      Block instance.
 * @return array[] Parsed logo blocks.
 */
function simple_logo_gallery_get_logos( array $attributes, ?WP_Block $block ): array {
	$logos = array();

	if ( $block instanceof WP_Block ) {
		foreach ( $block->inner_blocks as $inner_block ) {
			if ( 'simple-logo-gallery/logo' === $inner_block->name ) {
				$logos[] = $inner_block->parsed_block;
			}
		}
	}

	if ( ! $logos && isset( $attributes['logos'] ) && is_array( $attributes['logos'] ) ) {
		foreach ( $attributes['logos'] as $logo ) {
			$logos[] = array(
				'blockName' => 'simple-logo-gallery/logo',
				'attrs'     => $logo,
			);
		}
	}

	return array_filter(
		$logos,
		static function ( array $parsed_logo ): bool {
			$logo      = $parsed_logo['attrs'];
			$is_hidden = isset( $logo['metadata']['blockVisibility'] ) && false === $logo['metadata']['blockVisibility'];

			return is_array( $logo ) && ! empty( $logo['url'] ) && is_string( $logo['url'] ) && ! $is_hidden;
		}
	);
}

/**
 * Read the gallery's settings from its attributes.
 *
 * @param array $attributes Block attributes.
 * @return array {
 *     Checked settings.
 *
 *     @type string     $layout        Layout: wrap, row or marquee.
 *     @type string     $justification Alignment: left, center or right.
 *     @type float      $size          Base size in pixels.
 *     @type float|null $small_size    Base size on small screens, or null when it is automatic.
 *     @type float      $gap           Space between logos in pixels.
 *     @type float      $speed         Marquee speed in pixels per second.
 *     @type bool       $is_reverse    Whether the marquee runs the other way.
 *     @type bool       $has_pause     Whether everybody sees the marquee's pause button.
 *     @type bool       $new_tab       Whether links open in a new tab, unless a logo says otherwise.
 * }
 */
function simple_logo_gallery_get_settings( array $attributes ): array {
	$layout = $attributes['layout'] ?? '';
	if ( ! in_array( $layout, array( 'wrap', 'row', 'marquee' ), true ) ) {
		// Blocks saved before the layout setting only have this toggle.
		$layout = ! empty( $attributes['singleRow'] ) ? 'row' : 'wrap';
	}
	// A feed has no stylesheet to run the marquee.
	if ( 'marquee' === $layout && is_feed() ) {
		$layout = 'wrap';
	}

	// src/block.json holds the limits and defaults, for the editor as well.
	$limits = WP_Block_Type_Registry::get_instance()->get_registered( 'simple-logo-gallery/logo-gallery' )->attributes;
	$clamp  = static function ( string $name, string $limits_of ) use ( $attributes, $limits ): float {
		$limit = $limits[ $limits_of ];
		return simple_logo_gallery_clamp( $attributes[ $name ] ?? null, $limit['min'], $limit['max'], $limit['default'] );
	};

	$justification = $attributes['justification'] ?? '';
	$size          = $clamp( 'baseSize', 'baseSize' );

	return array(
		'layout'        => $layout,
		'justification' => in_array( $justification, array( 'left', 'right' ), true ) ? $justification : 'center',
		'size'          => $size,
		'small_size'    => is_numeric( $attributes['baseSizeMobile'] ?? null ) ? $clamp( 'baseSizeMobile', 'baseSize' ) : null,
		'gap'           => $clamp( 'gap', 'gap' ),
		'speed'         => $clamp( 'marqueeSpeed', 'marqueeSpeed' ),
		'is_reverse'    => ! empty( $attributes['marqueeReverse'] ),
		'has_pause'     => (bool) ( $attributes['marqueePauseButton'] ?? true ),
		'new_tab'       => '_blank' === ( $attributes['linkTarget'] ?? '' ),
	);
}

/**
 * Whether a CSS color is more than half transparent.
 *
 * @param string $color CSS color.
 * @return bool
 */
function simple_logo_gallery_is_see_through( string $color ): bool {
	$alpha = '\s*(?:0*\.[0-4]\d*|0+(?:\.0*)?|0*[0-4]?\d(?:\.\d+)?%)\s*';
	return 1 === preg_match( "~^(?:transparent|#(?:[\da-f]{3}[0-7]|[\da-f]{6}[0-7][\da-f])|(?:rgb|hsl)a?\((?:[^,()]+,){3}$alpha\)|[a-z]+\([^()/]+/$alpha\))$~i", $color );
}

/**
 * Get the background color that the pause button has to stand out from.
 *
 * The color of the text still fits one that is more than half transparent,
 * because the page shows through.
 *
 * @param array $attributes Block attributes.
 * @return string CSS color, or an empty string.
 */
function simple_logo_gallery_get_background( array $attributes ): string {
	$preset = $attributes['backgroundColor'] ?? '';
	$color  = $attributes['style']['color']['background'] ?? '';
	$value  = $color;
	if ( is_string( $preset ) && '' !== $preset ) {
		$palettes = wp_get_global_settings( array( 'color', 'palette' ) );
		$colors   = array_merge( $palettes['default'] ?? array(), $palettes['theme'] ?? array(), $palettes['custom'] ?? array() );
		$value    = array_column( $colors, 'color', 'slug' )[ $preset ] ?? '';
		$color    = "var:preset|color|$preset";
	}
	if ( ! is_string( $color ) || simple_logo_gallery_is_see_through( $value ) ) {
		return '';
	}

	// The same check that WordPress makes before it prints the background.
	$styles = wp_style_engine_get_styles( array( 'color' => array( 'background' => $color ) ) );
	return preg_match( '/^background-color:([^;]+);?$/', $styles['css'] ?? '', $matches ) ? $matches[1] : '';
}

/**
 * Reduce an image's address to the part of its file name that stays the same.
 *
 * Drops the folder, the format and what WordPress adds to a name: the size,
 * "-scaled", "-rotated" and the mark of an edited image.
 *
 * @param string $url URL or path.
 * @return string
 */
function simple_logo_gallery_get_file_name( string $url ): string {
	$path = rawurldecode( (string) strtok( $url, '?#' ) );
	return (string) preg_replace( '/(-(\d+x\d+|scaled|rotated|e\d{13}))+$/', '', pathinfo( wp_basename( $path ), PATHINFO_FILENAME ) );
}

/**
 * Find the attachment behind a logo.
 *
 * An ID only means something on the site it was saved on. In content copied
 * from another site it can belong to an unrelated image, so the attachment has
 * to match the saved URL: the same address, or the same file name. A file that
 * moved to another folder or host, was replaced under its own name, or was
 * resized, edited or converted still matches. One that now has another name
 * does not, and the logo shows its saved URL, as it does in the editor, until
 * it is chosen again there.
 *
 * @param array $logo Logo attributes.
 * @return int Attachment ID, or 0.
 */
function simple_logo_gallery_get_attachment_id( array $logo ): int {
	$id = isset( $logo['id'] ) ? absint( $logo['id'] ) : 0;
	if ( ! $id || ! wp_attachment_is_image( $id ) ) {
		return 0;
	}

	$is_match = wp_get_attachment_url( $id ) === $logo['url']
		|| simple_logo_gallery_get_file_name( (string) get_attached_file( $id, true ) ) === simple_logo_gallery_get_file_name( $logo['url'] );

	return $is_match ? $id : 0;
}

/**
 * Work out what a logo shows: its image, alt text, link and size.
 *
 * @param array $logo Logo attributes.
 * @return array {
 *     Values that still need escaping, except the link.
 *
 *     @type string     $src     Image URL.
 *     @type string     $srcset  Image candidates, or an empty string.
 *     @type string     $alt     Alt text.
 *     @type string     $href    Escaped link URL, or an empty string.
 *     @type array|null $metrics Size data, see simple_logo_gallery_get_metrics().
 * }
 */
function simple_logo_gallery_get_logo_data( array $logo ): array {
	$attachment_id = simple_logo_gallery_get_attachment_id( $logo );
	$metrics       = simple_logo_gallery_get_metrics( $logo, $attachment_id );
	$href          = isset( $logo['href'] ) && is_string( $logo['href'] ) ? esc_url( trim( $logo['href'] ) ) : '';
	$src           = $logo['url'];
	$srcset        = '';
	$alt           = isset( $logo['alt'] ) && is_string( $logo['alt'] ) ? trim( $logo['alt'] ) : '';

	// Prefer the attachment's current URL, which can change after the block is
	// saved.
	if ( $attachment_id ) {
		$url    = wp_get_attachment_image_url( $attachment_id, 'full' );
		$src    = $url ? $url : $src;
		$srcset = $metrics ? (string) wp_get_attachment_image_srcset( $attachment_id, 'full' ) : '';

		// Logos saved before 1.6.0 follow the Media Library. An image that never
		// had an alt text there, unlike one where it was cleared, can have one in
		// a gallery that became this block.
		if ( true !== ( $logo['hasOwnAlt'] ?? false ) && metadata_exists( 'post', $attachment_id, '_wp_attachment_image_alt' ) ) {
			$alt = trim( (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ) );
		}

		// A linked image with no alt text gives the link no name.
		if ( '' === $alt && $href ) {
			$alt = get_the_title( $attachment_id );
		}
	}

	if ( '' === $alt && $href ) {
		$name = simple_logo_gallery_get_file_name( $src );
		$alt  = '' !== $name ? $name : (string) wp_parse_url( $href, PHP_URL_HOST );
	}

	return compact( 'src', 'srcset', 'alt', 'href', 'metrics' );
}

/**
 * Size an image for a feed, where no stylesheet does.
 *
 * It shows the whole image, so large that the artwork in it has its size.
 *
 * @param array|null $metrics Size data, see simple_logo_gallery_get_metrics().
 * @param float      $size    Base size in pixels.
 * @return string Attributes.
 */
function simple_logo_gallery_get_feed_size( ?array $metrics, float $size ): string {
	if ( ! $metrics ) {
		return sprintf( ' height="%d"', $size );
	}
	$width  = $metrics['w'] * $size / ( $metrics['crop'][2] ?? 1 );
	$height = $metrics['h'] * $size / ( $metrics['crop'][3] ?? 1 );
	// Newsletters are about this wide, and a crop can be a small part of an image.
	$scale = min( 1, 600 / max( $width, $height ) );
	return sprintf( ' width="%d" height="%d"', max( 1, round( $width * $scale ) ), max( 1, round( $height * $scale ) ) );
}

/**
 * Print a logo's image.
 *
 * @param array $data     Logo data, see simple_logo_gallery_get_logo_data().
 * @param array $settings Gallery settings, see simple_logo_gallery_get_settings().
 * @return string
 */
function simple_logo_gallery_render_image( array $data, array $settings ): string {
	$crop       = $data['metrics']['crop'] ?? null;
	$logo_class = 'wp-block-simple-logo-gallery__logo';
	$attributes = '';

	if ( is_feed() ) {
		$attributes .= simple_logo_gallery_get_feed_size( $data['metrics'], $settings['size'] );
	} elseif ( $crop ) {
		list( $x, $y, $width, $height ) = $crop;

		$logo_class .= ' is-cropped';
		$attributes .= sprintf(
			' style="width:%s%%;height:%s%%;left:%s%%;top:%s%%;"',
			simple_logo_gallery_css_number( 100 / $width, 3 ),
			simple_logo_gallery_css_number( 100 / $height, 3 ),
			simple_logo_gallery_css_number( -100 * $x / $width, 3 ),
			simple_logo_gallery_css_number( -100 * $y / $height, 3 )
		);
	}

	if ( $data['srcset'] ) {
		$largest_size = max( $settings['size'], (float) $settings['small_size'] );
		$attributes  .= sprintf(
			' srcset="%s" sizes="%dpx"',
			esc_attr( $data['srcset'] ),
			ceil( $data['metrics']['w'] * $largest_size / ( $crop ? $crop[2] : 1 ) )
		);
	}

	return sprintf(
		'<span class="%1$s"><img class="wp-block-simple-logo-gallery__image" src="%2$s" alt="%3$s" loading="%4$s" decoding="async"%5$s /></span>',
		$logo_class,
		esc_url( $data['src'] ),
		esc_attr( $data['alt'] ),
		// A marquee's logos start outside the block and slide in, so they are
		// loaded up front instead of when they first come into view.
		'marquee' === $settings['layout'] ? 'eager' : 'lazy',
		$attributes
	);
}

/**
 * Register the duotone of a logo, and get the class that has it.
 *
 * WordPress does this when it renders a block, but the gallery prints its logos.
 * Copies in a marquee use the same class, so that the page has each filter once.
 *
 * @param array $parsed_logo Parsed logo block.
 * @return string Class, or an empty string.
 */
function simple_logo_gallery_get_duotone_class( array $parsed_logo ): string {
	$duotone = $parsed_logo['attrs']['style']['color']['duotone'] ?? null;
	if ( null !== $duotone && ! is_string( $duotone ) && ( ! is_array( $duotone ) || array_filter( $duotone, 'is_string' ) !== $duotone ) ) {
		return '';
	}

	$item = new WP_HTML_Tag_Processor( WP_Duotone::render_duotone_support( '<li></li>', $parsed_logo, new WP_Block( $parsed_logo ) ) );
	return $item->next_tag() ? (string) $item->get_attribute( 'class' ) : '';
}

/**
 * Print a logo's list item.
 *
 * @param array  $parsed_logo Parsed logo block.
 * @param array  $data        Logo data, see simple_logo_gallery_get_logo_data().
 * @param array  $settings    Gallery settings, see simple_logo_gallery_get_settings().
 * @param string $duotone     Class that has the duotone of the logo, or an empty string.
 * @param bool   $is_copy     Whether this is a copy that fills a marquee. It has no alt text and
 *                            no tab stop, because the first list already carries both.
 * @return string
 */
function simple_logo_gallery_render_logo( array $parsed_logo, array $data, array $settings, string $duotone, bool $is_copy = false ): string {
	$class = 'wp-block-simple-logo-gallery__item';
	$style = '';

	if ( ! empty( $parsed_logo['attrs']['className'] ) && is_string( $parsed_logo['attrs']['className'] ) ) {
		$class .= ' ' . $parsed_logo['attrs']['className'];
	}

	if ( '' !== $duotone ) {
		$class .= ' ' . $duotone;
	}

	if ( $data['metrics'] ) {
		$style = sprintf(
			'--slg-w:%s;--slg-h:%s;',
			simple_logo_gallery_css_number( $data['metrics']['w'] ),
			simple_logo_gallery_css_number( $data['metrics']['h'] )
		);
		if ( 0.0 !== (float) $data['metrics']['dy'] ) {
			$style .= sprintf( '--slg-dy:%s;', simple_logo_gallery_css_number( $data['metrics']['dy'], 3 ) );
		}
		$style = ' style="' . $style . '"';
	} else {
		$class .= ' is-unmeasured';
	}

	if ( $is_copy ) {
		$data['alt'] = '';
	}
	$content = simple_logo_gallery_render_image( $data, $settings );

	if ( $data['href'] ) {
		$target     = $parsed_logo['attrs']['linkTarget'] ?? '';
		$is_new_tab = '_blank' === $target || ( '_self' !== $target && $settings['new_tab'] );
		$content    = sprintf(
			'<a class="wp-block-simple-logo-gallery__link" href="%1$s"%2$s%3$s>%4$s</a>',
			$data['href'],
			$is_copy ? ' tabindex="-1"' : '',
			$is_new_tab ? ' target="_blank" rel="noopener"' : '',
			$content
		);
	}

	return wp_render_block_visibility_support(
		sprintf( '<li class="%1$s"%2$s>%3$s</li>', esc_attr( $class ), $style, $content ),
		$parsed_logo
	);
}

/**
 * Work out a marquee's loop.
 *
 * The track is two identical halves, and the animation moves it left by one
 * half. A half is the list repeated until it is about as wide as a content
 * area, so the speed holds for any number of logos.
 *
 * @param float $list_width Width of one list in pixels.
 * @param float $speed      Speed in pixels per second.
 * @return array{repeat: int, duration: float} Lists in each half, and seconds for one loop.
 */
function simple_logo_gallery_get_marquee_loop( float $list_width, float $speed ): array {
	$min_width = 1200;
	$repeat    = (int) min( 6, max( 1, ceil( $min_width / max( 1, $list_width ) ) ) );

	return array(
		'repeat'   => $repeat,
		'duration' => max( $min_width, $repeat * $list_width ) / $speed,
	);
}

/**
 * Print the marquee's pause button.
 *
 * It is a checkbox that looks like a button, so it works without JavaScript.
 * Checked means paused, and the stylesheet then shows the play icon. The name
 * stays the same, because the checkbox itself says whether it is on. The icons
 * are `pause` and `play` from @wordpress/icons.
 *
 * @param bool $is_visible Whether everybody sees it. If not, it shows when the
 *                         keyboard reaches it and while the logos are paused.
 * @return string
 */
function simple_logo_gallery_render_pause_button( bool $is_visible ): string {
	$icon = '<svg class="wp-block-simple-logo-gallery__%1$s-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" focusable="false">%2$s</svg>';

	return sprintf(
		'<label class="wp-block-simple-logo-gallery__pause%1$s"><input type="checkbox" aria-label="%2$s" />%3$s%4$s</label>',
		$is_visible ? '' : ' is-focus-only',
		esc_attr__( 'Pause logos', 'simple-logo-gallery' ),
		sprintf( $icon, 'pause', '<path d="M7.75 7.25V16.75H9.25V7.25H7.75Z" /><path d="M14.75 7.25V16.75H16.25V7.25H14.75Z" />' ),
		sprintf( $icon, 'play', '<path d="M8.25 16.75L15.25 12L8.25 7.25L8.25 16.75Z" fill="currentColor" />' )
	);
}

/**
 * Render the block.
 *
 * Prints plain images sized with CSS custom properties, so the front end needs
 * no JavaScript. The markup mirrors the editor's, in src/edit.js and
 * src/logo/edit.js; keep them in step.
 *
 * @param array         $attributes Block attributes.
 * @param string        $content    Saved content (unused).
 * @param WP_Block|null $block      Block instance.
 * @return string Block markup, or an empty string when there are no logos.
 */
function simple_logo_gallery_render( array $attributes, string $content = '', ?WP_Block $block = null ): string {
	$logos = simple_logo_gallery_get_logos( $attributes, $block );
	if ( ! $logos ) {
		return '';
	}

	_prime_post_caches( array_filter( array_map( 'absint', array_column( array_column( $logos, 'attrs' ), 'id' ) ) ), false, true );

	$settings    = simple_logo_gallery_get_settings( $attributes );
	$is_marquee  = 'marquee' === $settings['layout'];
	$items       = '';
	$copies      = '';
	$width_units = 0;

	// No whitespace between items: they are inline boxes.
	foreach ( $logos as $parsed_logo ) {
		$data    = simple_logo_gallery_get_logo_data( $parsed_logo['attrs'] );
		$duotone = simple_logo_gallery_get_duotone_class( $parsed_logo );
		$items  .= simple_logo_gallery_render_logo( $parsed_logo, $data, $settings, $duotone );
		if ( $is_marquee ) {
			$copies      .= simple_logo_gallery_render_logo( $parsed_logo, $data, $settings, $duotone, true );
			$width_units += $data['metrics']['w'] ?? 1.5;
		}
	}

	$classes = array( 'is-justified-' . $settings['justification'] );
	$lists   = sprintf( '<ul class="wp-block-simple-logo-gallery__list" role="list">%s</ul>', $items );
	$style   = sprintf(
		'--slg-size:%spx;--slg-gap:%spx;--slg-count:%d;',
		simple_logo_gallery_css_number( $settings['size'], 1 ),
		simple_logo_gallery_css_number( $settings['gap'], 1 ),
		count( $logos )
	);

	if ( null !== $settings['small_size'] ) {
		$style .= sprintf(
			'--slg-size-sm:%spx;--slg-gap-sm:%spx;',
			simple_logo_gallery_css_number( $settings['small_size'], 1 ),
			simple_logo_gallery_css_number( min( $settings['gap'], $settings['gap'] * $settings['small_size'] / $settings['size'] ), 1 )
		);
	}

	$background = simple_logo_gallery_get_background( $attributes );
	if ( '' !== $background ) {
		$style .= "--slg-background:$background;";
	}

	if ( 'row' === $settings['layout'] ) {
		$classes[] = 'is-single-row';
	}

	if ( $is_marquee ) {
		$loop   = simple_logo_gallery_get_marquee_loop( $width_units * $settings['size'] + count( $logos ) * $settings['gap'], $settings['speed'] );
		$style .= sprintf(
			'--slg-marquee-duration:%ss;--slg-marquee-repeat:%d;',
			simple_logo_gallery_css_number( $loop['duration'], 2 ),
			$loop['repeat']
		);

		$classes[] = 'is-layout-marquee';
		if ( $settings['is_reverse'] ) {
			$classes[] = 'is-marquee-reverse';
		}

		$copy  = sprintf( '<ul class="wp-block-simple-logo-gallery__list" aria-hidden="true">%s</ul>', $copies );
		$lists = sprintf(
			'<div class="wp-block-simple-logo-gallery__viewport"><div class="wp-block-simple-logo-gallery__track">%1$s%2$s</div></div>%3$s',
			$lists,
			str_repeat( $copy, 2 * $loop['repeat'] - 1 ),
			simple_logo_gallery_render_pause_button( $settings['has_pause'] )
		);
	}

	$wrapper_attributes = get_block_wrapper_attributes(
		array(
			'class' => implode( ' ', $classes ),
			'style' => $style,
		)
	);

	return sprintf( '<div %1$s>%2$s</div>', $wrapper_attributes, $lists );
}
