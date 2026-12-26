/**
 * Pure helpers shared by the editor and the tests. The PHP renderer in
 * simple-logo-gallery.php mirrors the style functions here; keep them in step.
 */

/**
 * WordPress dependencies
 */
import { isBlobURL } from '@wordpress/blob';

export const DEFAULT_GAP = 16;
export const DEFAULT_SIZE = 48;
export const MIN_SIZE = 8;
export const MAX_SIZE = 256;
export const MIN_GAP = 0;
export const MAX_GAP = 128;

export const DEFAULT_MARQUEE_SPEED = 40;
export const MIN_MARQUEE_SPEED = 10;
export const MAX_MARQUEE_SPEED = 200;

/** Share of the desktop size used on small screens when none is set. */
export const SMALL_SCREEN_RATIO = 0.8;

/** Base size the logos are measured at. Stored sizes are multiples of it. */
export const REFERENCE_SIZE = 1000;

/**
 * Clamp a number to a range, or return the fallback when it isn't a number.
 *
 * @param {unknown} value
 * @param {number}  min
 * @param {number}  max
 * @param {number}  fallback
 * @return {number} The clamped value.
 */
export function clampNumber( value, min, max, fallback ) {
	if ( typeof value !== 'number' || Number.isNaN( value ) ) {
		return fallback;
	}
	return Math.min( max, Math.max( min, value ) );
}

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
 * Whether a logo carries a usable measurement.
 *
 * @param {Object} logo
 * @return {boolean} True when the logo has a width and height multiplier.
 */
export function isMeasured( logo ) {
	return (
		!! logo &&
		typeof logo.w === 'number' &&
		typeof logo.h === 'number' &&
		logo.w > 0 &&
		logo.h > 0
	);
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

/**
 * The block's layout. Blocks saved before the layout setting existed only
 * have the "Keep on one row" toggle.
 *
 * @param {Object} attributes Block attributes.
 * @return {'wrap'|'row'|'marquee'} The layout.
 */
export function getLayout( attributes ) {
	const { layout, singleRow } = attributes || {};
	if ( layout === 'wrap' || layout === 'row' || layout === 'marquee' ) {
		return layout;
	}
	return singleRow ? 'row' : 'wrap';
}

/**
 * Inline style for a logo's list item.
 *
 * @param {Object} logo
 * @return {Object} CSS custom properties.
 */
export function getItemStyle( logo ) {
	if ( ! isMeasured( logo ) ) {
		return {};
	}
	const style = { '--slg-w': logo.w, '--slg-h': logo.h };
	if ( typeof logo.dy === 'number' && logo.dy !== 0 ) {
		style[ '--slg-dy' ] = logo.dy;
	}
	return style;
}

/**
 * Whether a logo has a valid crop box.
 *
 * @param {Object} logo
 * @return {boolean} True when the crop can be applied.
 */
export function hasCrop( logo ) {
	return (
		isMeasured( logo ) &&
		Array.isArray( logo.crop ) &&
		logo.crop.length === 4 &&
		logo.crop.every( ( n ) => typeof n === 'number' && n >= 0 && n <= 1 ) &&
		logo.crop[ 2 ] > 0 &&
		logo.crop[ 3 ] > 0
	);
}

/**
 * Inline style that positions an image so only its crop box shows.
 *
 * @param {Object} logo
 * @return {Object} CSS declarations, empty when there is no crop.
 */
export function getImageStyle( logo ) {
	if ( ! hasCrop( logo ) ) {
		return {};
	}
	const [ x, y, w, h ] = logo.crop;
	return {
		width: `${ round( 100 / w, 3 ) }%`,
		height: `${ round( 100 / h, 3 ) }%`,
		left: `${ round( ( -100 * x ) / w, 3 ) }%`,
		top: `${ round( ( -100 * y ) / h, 3 ) }%`,
	};
}

/**
 * Inline style for the block wrapper.
 *
 * @param {Object} attributes Block attributes.
 * @return {Object} CSS custom properties.
 */
export function getWrapperStyle( attributes ) {
	const size = clampNumber(
		attributes.baseSize,
		MIN_SIZE,
		MAX_SIZE,
		DEFAULT_SIZE
	);
	const gap = clampNumber( attributes.gap, MIN_GAP, MAX_GAP, DEFAULT_GAP );
	const style = { '--slg-size': `${ size }px`, '--slg-gap': `${ gap }px` };

	if ( typeof attributes.baseSizeMobile === 'number' ) {
		const small = clampNumber(
			attributes.baseSizeMobile,
			MIN_SIZE,
			MAX_SIZE,
			size
		);
		style[ '--slg-size-sm' ] = `${ small }px`;
		style[ '--slg-gap-sm' ] = `${ round(
			Math.min( gap, ( gap * small ) / size ),
			1
		) }px`;
	}

	return style;
}

/**
 * Turn a Media Library item into a logo's attributes. A file that is still
 * uploading only has a temporary address, so it gives no logo.
 *
 * @param {Object} item Media item, in the media modal's or the REST API's shape.
 * @return {{id: number, url: string, alt: string}|null} Attributes, or null.
 */
export function logoFromMedia( item ) {
	if ( ! item ) {
		return null;
	}
	const url = item.url || item.source_url || item.sizes?.full?.url;
	if ( ! url || isBlobURL( url ) ) {
		return null;
	}
	return { id: item.id, url, alt: item.alt || item.alt_text || '' };
}

/**
 * Whether two sets of attributes stand for the same logo. The file behind an
 * attachment can change, so its URL only counts when an ID is missing.
 *
 * @param {Object} a
 * @param {Object} b
 * @return {boolean} True when they are the same logo.
 */
function isSameLogo( a, b ) {
	return a.id && b.id ? a.id === b.id : a.url === b.url;
}

/**
 * Bring a logo in the block up to date with its Media Library item. It keeps
 * its link, and its measurement when the file is the same.
 *
 * @param {Object|undefined} previous Attributes of the logo in the block.
 * @param {Object}           logo     Attributes from the Media Library.
 * @return {Object} Attributes for the logo.
 */
function updateLogo( previous, logo ) {
	const kept = { ...previous };
	if ( previous && previous.url !== logo.url ) {
		delete kept.w;
		delete kept.h;
		delete kept.crop;
		delete kept.dy;
	}
	return { ...kept, ...logo, alt: logo.alt || kept.alt || '' };
}

/**
 * Build the list of logos from a Media Library selection. Logos already in the
 * block keep their link, and their measurement when the file is the same. The
 * Media Library can't return logos without an attachment, so those stay, first.
 *
 * @param {Array|Object} media    Selected media item or items.
 * @param {Array}        existing Attributes of the current logos.
 * @return {Array} Attributes for the new logos, in the order selected.
 */
export function logosFromMedia( media, existing = [] ) {
	const items = Array.isArray( media ) ? media : [ media ];
	const selected = items.map( logoFromMedia ).filter( Boolean );
	const current = ( existing || [] ).filter( ( logo ) => logo?.url );
	const unattached = current.filter(
		( logo ) =>
			! logo.id && ! selected.some( ( item ) => isSameLogo( item, logo ) )
	);

	return [
		...unattached,
		...selected.map( ( logo ) =>
			updateLogo(
				current.find( ( item ) => isSameLogo( item, logo ) ),
				logo
			)
		),
	];
}

/**
 * Add uploaded files to the logos already in the block. WordPress reports an
 * upload several times, either one file per report or as a list that fills up
 * in any order, so new logos go where the list has them and a logo that is
 * already there only changes with its file.
 *
 * @param {Array|Object} media    Uploaded media item or items.
 * @param {Array}        existing Attributes of the current logos.
 * @return {Array} Attributes for the logos. Unchanged logos are the same objects.
 */
export function addUploadedLogos( media, existing ) {
	const uploaded = logosFromMedia( media );

	return uploaded.reduce( ( logos, logo, index ) => {
		const previous = logos.find( ( item ) => isSameLogo( item, logo ) );
		if ( previous ) {
			return previous.url === logo.url
				? logos
				: logos.map( ( item ) =>
						item === previous ? updateLogo( item, logo ) : item
					);
		}
		const next = logos.findIndex( ( item ) =>
			uploaded
				.slice( index + 1 )
				.some( ( later ) => isSameLogo( item, later ) )
		);
		return next === -1
			? [ ...logos, logo ]
			: [ ...logos.slice( 0, next ), logo, ...logos.slice( next ) ];
	}, existing );
}
