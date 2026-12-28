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
 * Whether a size was measured on a file of another shape. Browsers find
 * different edges in one picture, but a size and its crop always give the
 * proportions of the whole file, apart from what rounding takes away.
 *
 * @param {Object} logo   `{ w, h, crop? }`.
 * @param {number} width  Width of the file now, in pixels.
 * @param {number} height Its height.
 * @return {boolean} True when it was another file.
 */
export function hasOtherShape( logo, width, height ) {
	const { w, h, crop } = logo;
	if ( ! ( width > 0 ) || ! ( height > 0 ) ) {
		return false;
	}
	const [ , , cropWidth, cropHeight ] = crop ?? [ 0, 0, 1, 1 ];
	const before = ( w * cropHeight ) / ( h * cropWidth );
	const rounding =
		0.0005 * ( 1 / w + 1 / h ) +
		0.0001 * ( 1 / cropWidth + 1 / cropHeight ) +
		1 / width +
		1 / height;
	return (
		Math.abs( Math.log( ( before * height ) / width ) ) > 0.02 + rounding
	);
}

const MINUTE = 60 * 1000;

/**
 * Whether a file was put in the place of another one after the post was saved.
 * All times are in milliseconds.
 *
 * The time of a file alone proves nothing: copying a site or restoring a backup
 * makes every file new. A plugin that replaces a file writes the file and the
 * item of the Media Library together. Clocks can differ, so it has to be clearly
 * later than the post. Some servers send the present time for every file.
 *
 * @param {Object} times
 * @param {number} times.file  When the file was changed.
 * @param {number} times.item  When its item in the Media Library was changed.
 * @param {number} times.post  When the post was saved.
 * @param {number} times.reply When the server sent the file.
 * @return {boolean} False too when a time is not known.
 */
export function isReplacedSince( { file, item, post, reply } ) {
	return (
		file - post >= 60 * MINUTE &&
		Math.abs( file - item ) <= 2 * MINUTE &&
		reply - file >= MINUTE
	);
}
