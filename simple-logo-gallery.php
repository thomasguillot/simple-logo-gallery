<?php
/**
 * Plugin Name:       Simple Logo Gallery
 * Plugin URI:        https://github.com/thomasguillot/simple-logo-gallery
 * Description:       A block that shows a row of logos sized to look balanced next to each other.
 * Version:           1.0.1
 * Requires at least: 6.6
 * Requires PHP:      7.4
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
function simple_logo_gallery_register_block() {
	register_block_type(
		__DIR__ . '/build',
		array(
			'render_callback' => 'simple_logo_gallery_render',
		)
	);

	// Each logo is an inner block. It prints nothing itself: the gallery
	// renders its logos.
	register_block_type( __DIR__ . '/build/logo' );
}
add_action( 'init', 'simple_logo_gallery_register_block' );

/**
 * Clamp a block attribute to a range.
 *
 * @param mixed $value    Attribute value.
 * @param float $min      Lowest allowed value.
 * @param float $max      Highest allowed value.
 * @param float $fallback Value used when the attribute is not a number.
 * @return float
 */
function simple_logo_gallery_clamp( $value, $min, $max, $fallback ) {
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
function simple_logo_gallery_css_number( $value, $decimals = 4 ) {
	$number = number_format( (float) $value, $decimals, '.', '' );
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
function simple_logo_gallery_get_metrics( $logo, $attachment_id ) {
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
			if ( $crop && ( $crop[2] <= 0 || $crop[3] <= 0 ) ) {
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
 * Collect a gallery's logos.
 *
 * Logos are inner blocks. A block last saved with version 1 has none and
 * keeps its logos in the `logos` attribute instead.
 *
 * @param array    $attributes Block attributes.
 * @param WP_Block $block      Block instance.
 * @return array[] Logo attributes.
 */
function simple_logo_gallery_get_logos( $attributes, $block ) {
	$logos = array();

	if ( $block instanceof WP_Block ) {
		foreach ( $block->inner_blocks as $inner_block ) {
			if ( 'simple-logo-gallery/logo' === $inner_block->name ) {
				$logos[] = $inner_block->parsed_block['attrs'];
			}
		}
	}

	if ( ! $logos && isset( $attributes['logos'] ) && is_array( $attributes['logos'] ) ) {
		$logos = $attributes['logos'];
	}

	return $logos;
}

/**
 * Render the block.
 *
 * Prints plain images sized with CSS custom properties, so the front end needs
 * no JavaScript. The markup mirrors the editor's, in src/edit.js and
 * src/logo/edit.js; keep them in step.
 *
 * @param array    $attributes Block attributes.
 * @param string   $content    Saved content (unused).
 * @param WP_Block $block      Block instance.
 * @return string Block markup, or an empty string when there are no logos.
 */
function simple_logo_gallery_render( $attributes, $content, $block ) {
	$logos = simple_logo_gallery_get_logos( $attributes, $block );
	$items = '';

	$new_tab = isset( $attributes['linkTarget'] ) && '_blank' === $attributes['linkTarget'];

	foreach ( $logos as $logo ) {
		if ( ! is_array( $logo ) || empty( $logo['url'] ) || ! is_string( $logo['url'] ) ) {
			continue;
		}

		$attachment_id = isset( $logo['id'] ) ? absint( $logo['id'] ) : 0;
		if ( $attachment_id && ! wp_attachment_is_image( $attachment_id ) ) {
			$attachment_id = 0;
		}

		// Prefer the attachment's current URL and alt text: both can change
		// after the block is saved.
		$src = $attachment_id ? wp_get_attachment_image_url( $attachment_id, 'full' ) : '';
		if ( ! $src ) {
			$src = $logo['url'];
		}

		$alt = $attachment_id ? trim( (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ) ) : '';
		if ( '' === $alt && isset( $logo['alt'] ) && is_string( $logo['alt'] ) ) {
			$alt = trim( $logo['alt'] );
		}

		$href = isset( $logo['href'] ) && is_string( $logo['href'] ) ? esc_url( trim( $logo['href'] ) ) : '';

		// A linked image with no alt text gives the link no name.
		if ( '' === $alt && $href && $attachment_id ) {
			$alt = get_the_title( $attachment_id );
		}

		$metrics     = simple_logo_gallery_get_metrics( $logo, $attachment_id );
		$item_class  = 'wp-block-simple-logo-gallery__item';
		$logo_class  = 'wp-block-simple-logo-gallery__logo';
		$item_style  = '';
		$image_style = '';

		if ( $metrics ) {
			$item_style = sprintf(
				'--slg-w:%s;--slg-h:%s;',
				simple_logo_gallery_css_number( $metrics['w'] ),
				simple_logo_gallery_css_number( $metrics['h'] )
			);
			if ( 0.0 !== (float) $metrics['dy'] ) {
				$item_style .= sprintf( '--slg-dy:%s;', simple_logo_gallery_css_number( $metrics['dy'], 3 ) );
			}
			if ( $metrics['crop'] ) {
				list( $x, $y, $crop_w, $crop_h ) = $metrics['crop'];

				$logo_class .= ' is-cropped';
				$image_style = sprintf(
					'width:%s%%;height:%s%%;left:%s%%;top:%s%%;',
					simple_logo_gallery_css_number( 100 / $crop_w, 3 ),
					simple_logo_gallery_css_number( 100 / $crop_h, 3 ),
					simple_logo_gallery_css_number( -100 * $x / $crop_w, 3 ),
					simple_logo_gallery_css_number( -100 * $y / $crop_h, 3 )
				);
			}
		} else {
			$item_class .= ' is-unmeasured';
		}

		$image = sprintf(
			'<span class="%1$s"><img class="wp-block-simple-logo-gallery__image" src="%2$s" alt="%3$s" loading="lazy" decoding="async"%4$s /></span>',
			esc_attr( $logo_class ),
			esc_url( $src ),
			esc_attr( $alt ),
			$image_style ? ' style="' . esc_attr( $image_style ) . '"' : ''
		);

		if ( $href ) {
			$image = sprintf(
				'<a class="wp-block-simple-logo-gallery__link" href="%1$s"%2$s>%3$s</a>',
				$href,
				$new_tab ? ' target="_blank" rel="noopener"' : '',
				$image
			);
		}

		// No whitespace between items: they are inline boxes.
		$items .= sprintf(
			'<li class="%1$s"%2$s>%3$s</li>',
			esc_attr( $item_class ),
			$item_style ? ' style="' . esc_attr( $item_style ) . '"' : '',
			$image
		);
	}

	if ( '' === $items ) {
		return '';
	}

	$size  = simple_logo_gallery_clamp( isset( $attributes['baseSize'] ) ? $attributes['baseSize'] : null, 8, 256, 48 );
	$gap   = simple_logo_gallery_clamp( isset( $attributes['gap'] ) ? $attributes['gap'] : null, 0, 128, 16 );
	$style = sprintf(
		'--slg-size:%spx;--slg-gap:%spx;',
		simple_logo_gallery_css_number( $size, 1 ),
		simple_logo_gallery_css_number( $gap, 1 )
	);

	if ( isset( $attributes['baseSizeMobile'] ) && is_numeric( $attributes['baseSizeMobile'] ) ) {
		$small  = simple_logo_gallery_clamp( $attributes['baseSizeMobile'], 8, 256, $size );
		$style .= sprintf(
			'--slg-size-sm:%spx;--slg-gap-sm:%spx;',
			simple_logo_gallery_css_number( $small, 1 ),
			simple_logo_gallery_css_number( min( $gap, $gap * $small / $size ), 1 )
		);
	}

	$justification = isset( $attributes['justification'] ) && in_array( $attributes['justification'], array( 'left', 'right' ), true ) ? $attributes['justification'] : 'center';
	$classes       = array( 'is-justified-' . $justification );
	if ( ! empty( $attributes['singleRow'] ) ) {
		$classes[] = 'is-single-row';
	}

	$wrapper_attributes = get_block_wrapper_attributes(
		array(
			'class' => implode( ' ', $classes ),
			'style' => $style,
		)
	);

	return sprintf(
		'<div %1$s><ul class="wp-block-simple-logo-gallery__list" role="list">%2$s</ul></div>',
		$wrapper_attributes,
		$items
	);
}
