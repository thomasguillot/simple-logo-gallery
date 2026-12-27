/**
 * Turns measured images into the numbers the block stores. It imports nothing,
 * so bin/make-demo-logos.js can load it in a page without a build.
 */

/** Base size the logos are measured at. Stored sizes are multiples of it. */
export const REFERENCE_SIZE = 1000;

/**
 * Largest size of a logo shown with its solid background. A file with wide
 * margins around a small logo would push the other logos away.
 */
const MAX_PICTURE = { w: 6, h: 3 };

/**
 * Round to a fixed number of decimals, dropping trailing zeros.
 *
 * @param {number} value
 * @param {number} decimals
 * @return {number} The rounded value.
 */
export function round( value, decimals = 4 ) {
	const factor = 10 ** decimals;
	return Math.round( value * factor ) / factor;
}

/**
 * Size for an image when only its pixel dimensions are known: the same
 * aspect-ratio rule logo-soup uses, without density or cropping.
 *
 * @param {number} width
 * @param {number} height
 * @return {{w: number, h: number}|null} Size multipliers, or null.
 */
export function metricsFromDimensions( width, height ) {
	if ( ! ( width > 0 ) || ! ( height > 0 ) ) {
		return null;
	}
	const ratio = width / height;
	const w = Math.sqrt( ratio );
	return { w: round( w ), h: round( w / ratio ) };
}

/**
 * Whether an image has a solid background: at most a tenth of the pixels along
 * its edges are transparent. logo-soup decides the same way, but doesn't report
 * it.
 *
 * @param {Uint8ClampedArray} data   Pixels as red, green, blue and alpha.
 * @param {number}            width
 * @param {number}            height
 * @return {boolean} True when the background is part of the picture.
 */
export function hasSolidEdges( data, width, height ) {
	let edge = 0;
	let transparent = 0;
	for ( let y = 0; y < height; y++ ) {
		for ( let x = 0; x < width; x++ ) {
			if ( x && y && x < width - 1 && y < height - 1 ) {
				continue;
			}
			edge++;
			if ( data[ ( y * width + x ) * 4 + 3 ] < 128 ) {
				transparent++;
			}
		}
	}
	return edge > 0 && transparent <= edge * 0.1;
}

/**
 * Find the box around everything visible in an image with transparency.
 *
 * @param {Uint8ClampedArray} data   RGBA pixels.
 * @param {number}            width  Canvas width in pixels.
 * @param {number}            height Canvas height in pixels.
 * @return {Object|null} Box as shares of the image: left, top, right, bottom.
 */
export function findInk( data, width, height ) {
	let left = width;
	let top = height;
	let right = 0;
	let bottom = 0;
	for ( let y = 0; y < height; y++ ) {
		for ( let x = 0; x < width; x++ ) {
			// A tenth of full opacity: fainter pixels can't be seen.
			if ( data[ ( y * width + x ) * 4 + 3 ] > 25 ) {
				left = Math.min( left, x );
				top = Math.min( top, y );
				right = Math.max( right, x + 1 );
				bottom = Math.max( bottom, y + 1 );
			}
		}
	}
	return right
		? {
				left: left / width,
				top: top / height,
				right: right / width,
				bottom: bottom / height,
			}
		: null;
}

/**
 * Grow logo-soup's content box to take in all of the artwork. It looks on a
 * small copy of the image, where a browser can lose a dot or a thin line. The
 * artwork keeps the size it was given.
 *
 * @param {Object} normalized A NormalizedLogo from the logo-soup library.
 * @param {Object} ink        Result of findInk().
 * @return {Object} The logo, with a box and a size that hold the artwork.
 */
export function includeInk( normalized, ink ) {
	const { contentBox: box, originalWidth, originalHeight } = normalized;
	if ( ! ink || ! box ) {
		return normalized;
	}
	const x = Math.min( box.x, ink.left * originalWidth );
	const y = Math.min( box.y, ink.top * originalHeight );
	const width = Math.max( box.x + box.width, ink.right * originalWidth ) - x;
	const height =
		Math.max( box.y + box.height, ink.bottom * originalHeight ) - y;
	const { visualCenter } = normalized;

	return {
		...normalized,
		contentBox: { x, y, width, height },
		normalizedWidth: ( normalized.normalizedWidth * width ) / box.width,
		normalizedHeight: ( normalized.normalizedHeight * height ) / box.height,
		visualCenter: visualCenter && {
			...visualCenter,
			offsetY:
				visualCenter.offsetY +
				box.y +
				box.height / 2 -
				( y + height / 2 ),
		},
	};
}

/**
 * Turn a logo-soup result, measured at REFERENCE_SIZE, into the numbers the
 * block stores: size multipliers, an optional crop box and an optional
 * vertical nudge that lines logos up on their visual center.
 *
 * A logo on a solid background is shown whole, because a crop would cut the
 * background off right at the artwork. Its size still comes from the artwork.
 *
 * @param {Object}  normalized A NormalizedLogo from the logo-soup library.
 * @param {boolean} isSolid    Whether the logo has a solid background.
 * @return {Object|null} `{ w, h, crop?, dy? }`, or null when unusable.
 */
export function metricsFromNormalized( normalized, isSolid = false ) {
	if (
		! normalized ||
		! ( normalized.normalizedWidth > 0 ) ||
		! ( normalized.normalizedHeight > 0 )
	) {
		return null;
	}

	const metrics = {
		w: round( normalized.normalizedWidth / REFERENCE_SIZE ),
		h: round( normalized.normalizedHeight / REFERENCE_SIZE ),
	};

	const { contentBox, originalWidth, originalHeight, visualCenter } =
		normalized;

	if ( contentBox && originalWidth > 0 && originalHeight > 0 ) {
		if ( isSolid && contentBox.width > 0 && contentBox.height > 0 ) {
			const w = ( metrics.w * originalWidth ) / contentBox.width;
			const h = ( metrics.h * originalHeight ) / contentBox.height;
			const scale = Math.min(
				1,
				Math.max( MAX_PICTURE.w, metrics.w ) / w,
				Math.max( MAX_PICTURE.h, metrics.h ) / h
			);
			return { w: round( w * scale ), h: round( h * scale ) };
		}

		const crop = [
			contentBox.x / originalWidth,
			contentBox.y / originalHeight,
			contentBox.width / originalWidth,
			contentBox.height / originalHeight,
		].map( ( n ) => round( n ) );

		// Only keep a crop that removes a visible amount of padding.
		if (
			crop[ 2 ] > 0 &&
			crop[ 3 ] > 0 &&
			( crop[ 2 ] < 0.99 || crop[ 3 ] < 0.99 )
		) {
			metrics.crop = crop;
		}

		if ( visualCenter && contentBox.height > 0 ) {
			const dy = round( visualCenter.offsetY / contentBox.height, 3 );
			if ( Math.abs( dy ) >= 0.01 ) {
				metrics.dy = dy;
			}
		}
	}

	return metrics;
}
