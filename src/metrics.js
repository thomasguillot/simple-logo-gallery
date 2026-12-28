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
 * How far two measurements of one file can be apart. A browser always finds the
 * same, but another one scales the image down in its own way: up to 21% in size,
 * 0.09 at the edges of the crop, 0.08 in the nudge and 0.2% in the proportions.
 */
const TOLERANCE = { size: 0.25, crop: 0.125, dy: 0.125, proportions: 0.02 };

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

/**
 * Whether two measurements can be of the same picture. The proportions of the
 * whole file, which follow from a size and its crop, show most other files.
 *
 * @param {Object} a `{ w, h, crop?, dy? }`.
 * @param {Object} b The other one.
 * @return {boolean} False when the picture has changed.
 */
export function isSamePicture( a, b ) {
	const isNear = ( x, y, tolerance ) =>
		Math.abs( x - y ) <= tolerance * Math.max( x, y );
	const [ first, second ] = [ a, b ].map( ( { w, h, crop, dy = 0 } ) => {
		const [ x, y, width, height ] = crop ?? [ 0, 0, 1, 1 ];
		return {
			w,
			h,
			dy,
			edges: [ x, y, x + width, y + height ],
			proportions: ( w * height ) / ( h * width ),
		};
	} );
	return (
		isNear(
			first.proportions,
			second.proportions,
			TOLERANCE.proportions
		) &&
		isNear( first.w, second.w, TOLERANCE.size ) &&
		isNear( first.h, second.h, TOLERANCE.size ) &&
		Math.abs( first.dy - second.dy ) <= TOLERANCE.dy &&
		first.edges.every(
			( edge, index ) =>
				Math.abs( edge - second.edges[ index ] ) <= TOLERANCE.crop
		)
	);
}
