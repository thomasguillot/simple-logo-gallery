<?php
/**
 * Plugin Name:       Simple Logo Gallery
 * Plugin URI:        https://github.com/thomasguillot/simple-logo-gallery
 * Description:       A block that shows a row of logos sized to look balanced next to each other.
 * Version:           1.2.0
 * Requires at least: 7.0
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
function simple_logo_gallery_register_block(): void {
	register_block_type(
		__DIR__ . '/build',
		array(
			'render_callback'   => 'simple_logo_gallery_render',
			'skip_inner_blocks' => true,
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

	return $logos;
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
	$logos  = simple_logo_gallery_get_logos( $attributes, $block );
	$items  = '';
	$copies = '';

	$layout = isset( $attributes['layout'] ) && in_array( $attributes['layout'], array( 'wrap', 'row', 'marquee' ), true ) ? $attributes['layout'] : '';
	if ( '' === $layout ) {
		// Blocks saved before the layout setting only have this toggle.
		$layout = ! empty( $attributes['singleRow'] ) ? 'row' : 'wrap';
	}
	$is_marquee = 'marquee' === $layout && ! is_feed();

	$size  = simple_logo_gallery_clamp( isset( $attributes['baseSize'] ) ? $attributes['baseSize'] : null, 8, 256, 48 );
	$gap   = simple_logo_gallery_clamp( isset( $attributes['gap'] ) ? $attributes['gap'] : null, 0, 128, 16 );
	$small = isset( $attributes['baseSizeMobile'] ) && is_numeric( $attributes['baseSizeMobile'] ) ? simple_logo_gallery_clamp( $attributes['baseSizeMobile'], 8, 256, $size ) : null;

	// Total width of the logos, as a multiple of the base size.
	$width_units = 0;
	$count       = 0;

	$new_tab = isset( $attributes['linkTarget'] ) && '_blank' === $attributes['linkTarget'];

	$attachment_ids = array();
	foreach ( $logos as $parsed_logo ) {
		if ( ! empty( $parsed_logo['attrs']['id'] ) ) {
			$attachment_ids[] = absint( $parsed_logo['attrs']['id'] );
		}
	}
	if ( $attachment_ids ) {
		_prime_post_caches( $attachment_ids, false, true );
	}

	foreach ( $logos as $parsed_logo ) {
		$logo = $parsed_logo['attrs'];
		if ( ! is_array( $logo ) || empty( $logo['url'] ) || ! is_string( $logo['url'] ) ) {
			continue;
		}

		if ( isset( $logo['metadata']['blockVisibility'] ) && false === $logo['metadata']['blockVisibility'] ) {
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

		$alt = '';
		if ( $attachment_id ) {
			$alt = trim( (string) get_post_meta( $attachment_id, '_wp_attachment_image_alt', true ) );
		} elseif ( isset( $logo['alt'] ) && is_string( $logo['alt'] ) ) {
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
		$srcset      = '';

		if ( ! empty( $logo['className'] ) && is_string( $logo['className'] ) ) {
			$item_class .= ' ' . $logo['className'];
		}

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
			if ( $attachment_id ) {
				$srcset = (string) wp_get_attachment_image_srcset( $attachment_id, 'full' );
			}
		} else {
			$item_class .= ' is-unmeasured';
		}

		$image_attributes = $image_style ? ' style="' . esc_attr( $image_style ) . '"' : '';
		if ( $srcset ) {
			$image_width       = $metrics['w'] * max( $size, (float) $small ) / ( $metrics['crop'] ? $metrics['crop'][2] : 1 );
			$image_attributes .= sprintf( ' srcset="%s" sizes="%dpx"', esc_attr( $srcset ), ceil( $image_width ) );
		}

		// A marquee's logos start outside the block and slide in, so they are
		// loaded up front instead of when they first come into view.
		$image_format = '<span class="%1$s"><img class="wp-block-simple-logo-gallery__image" src="%2$s" alt="%3$s" loading="' . ( $is_marquee ? 'eager' : 'lazy' ) . '" decoding="async"%4$s /></span>';
		$image        = sprintf(
			$image_format,
			esc_attr( $logo_class ),
			esc_url( $src ),
			esc_attr( $alt ),
			$image_attributes
		);
		$item_format  = '<li class="%1$s"%2$s>%3$s</li>';
		$item_style   = $item_style ? ' style="' . esc_attr( $item_style ) . '"' : '';

		if ( $is_marquee ) {
			// The copies that make the loop seamless: no alt text and no
			// tab stop, because the first list already carries both.
			$copy = sprintf(
				$image_format,
				esc_attr( $logo_class ),
				esc_url( $src ),
				'',
				$image_attributes
			);
			if ( $href ) {
				$copy = sprintf(
					'<a class="wp-block-simple-logo-gallery__link" href="%1$s" tabindex="-1"%2$s>%3$s</a>',
					$href,
					$new_tab ? ' target="_blank" rel="noopener"' : '',
					$copy
				);
			}
			$copy = sprintf( $item_format, esc_attr( $item_class ), $item_style, $copy );
			if ( function_exists( 'wp_render_block_visibility_support' ) ) {
				$copy = wp_render_block_visibility_support( $copy, $parsed_logo );
			}
			$copies .= $copy;

			$width_units += $metrics ? $metrics['w'] : 1.5;
		}

		if ( $href ) {
			$image = sprintf(
				'<a class="wp-block-simple-logo-gallery__link" href="%1$s"%2$s>%3$s</a>',
				$href,
				$new_tab ? ' target="_blank" rel="noopener"' : '',
				$image
			);
		}

		$item = sprintf( $item_format, esc_attr( $item_class ), $item_style, $image );
		if ( function_exists( 'wp_render_block_visibility_support' ) ) {
			$item = wp_render_block_visibility_support( $item, $parsed_logo );
		}

		// No whitespace between items: they are inline boxes.
		$items .= $item;
		++$count;
	}

	if ( '' === $items ) {
		return '';
	}

	$style = sprintf(
		'--slg-size:%spx;--slg-gap:%spx;--slg-count:%d;',
		simple_logo_gallery_css_number( $size, 1 ),
		simple_logo_gallery_css_number( $gap, 1 ),
		$count
	);

	if ( null !== $small ) {
		$style .= sprintf(
			'--slg-size-sm:%spx;--slg-gap-sm:%spx;',
			simple_logo_gallery_css_number( $small, 1 ),
			simple_logo_gallery_css_number( min( $gap, $gap * $small / $size ), 1 )
		);
	}

	$justification = isset( $attributes['justification'] ) && in_array( $attributes['justification'], array( 'left', 'right' ), true ) ? $attributes['justification'] : 'center';
	$classes       = array( 'is-justified-' . $justification );
	if ( 'row' === $layout ) {
		$classes[] = 'is-single-row';
	}

	$lists = sprintf( '<ul class="wp-block-simple-logo-gallery__list" role="list">%s</ul>', $items );

	if ( $is_marquee ) {
		// The track is two identical halves, and the animation moves it left
		// by one half. A half is the list repeated until it is about as wide
		// as a content area, so the speed holds for any number of logos.
		$list_width = $width_units * $size + $count * $gap;
		$min_width  = 1200;
		$repeat     = (int) min( 6, max( 1, ceil( $min_width / max( 1, $list_width ) ) ) );
		$speed      = simple_logo_gallery_clamp( isset( $attributes['marqueeSpeed'] ) ? $attributes['marqueeSpeed'] : null, 10, 200, 40 );

		$classes[] = 'is-layout-marquee';
		if ( ! empty( $attributes['marqueeReverse'] ) ) {
			$classes[] = 'is-marquee-reverse';
		}
		$style .= sprintf(
			'--slg-marquee-duration:%ss;--slg-marquee-repeat:%d;',
			simple_logo_gallery_css_number( max( $min_width, $repeat * $list_width ) / $speed, 2 ),
			$repeat
		);

		$copy  = sprintf( '<ul class="wp-block-simple-logo-gallery__list" aria-hidden="true">%s</ul>', $copies );
		$lists = sprintf(
			'<div class="wp-block-simple-logo-gallery__viewport"><div class="wp-block-simple-logo-gallery__track">%1$s%2$s</div></div><label class="wp-block-simple-logo-gallery__pause"><input type="checkbox" /><span>%3$s</span></label>',
			$lists,
			str_repeat( $copy, 2 * $repeat - 1 ),
			esc_html__( 'Pause logos', 'simple-logo-gallery' )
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
