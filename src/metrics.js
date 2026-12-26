/**
 * Turns measured images into the numbers the block stores. It imports nothing,
 * so bin/make-demo-logos.js can load it in a page without a build.
 */

/** Base size the logos are measured at. Stored sizes are multiples of it. */
export const REFERENCE_SIZE = 1000;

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
 * Turn a logo-soup result, measured at REFERENCE_SIZE, into the numbers the
 * block stores: size multipliers, an optional crop box and an optional
 * vertical nudge that lines logos up on their visual center.
 *
 * @param {Object} normalized A NormalizedLogo from the logo-soup library.
 * @return {Object|null} `{ w, h, crop?, dy? }`, or null when unusable.
 */
export function metricsFromNormalized( normalized ) {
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
