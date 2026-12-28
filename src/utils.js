/**
 * Pure helpers shared by the editor and the tests. The PHP renderer in
 * simple-logo-gallery.php mirrors the style functions here; keep them in step.
 */

/**
 * WordPress dependencies
 */
import { isBlobURL } from '@wordpress/blob';

/**
 * Internal dependencies
 */
import metadata from './block.json';
import { round } from './metrics';

/** The `default`, `min` and `max` of each number setting. PHP reads them too. */
export const {
	baseSize: SIZE,
	gap: GAP,
	marqueeSpeed: SPEED,
} = metadata.attributes;

/** Share of the desktop size used on small screens when none is set. */
export const SMALL_SCREEN_RATIO = 0.8;

/**
 * Clamp a number to a setting's limits, or return the fallback when it isn't a
 * number.
 *
 * @param {unknown} value
 * @param {Object}  setting  One of SIZE, GAP and SPEED.
 * @param {number}  fallback
 * @return {number} The clamped value.
 */
export function clampNumber( value, setting, fallback = setting.default ) {
	if ( typeof value !== 'number' || Number.isNaN( value ) ) {
		return fallback;
	}
	return Math.min( setting.max, Math.max( setting.min, value ) );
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
 * Class of a logo's list item.
 *
 * @param {Object} logo
 * @return {string} The class.
 */
export function getItemClass( logo ) {
	return `wp-block-simple-logo-gallery__item${
		isMeasured( logo ) ? '' : ' is-unmeasured'
	}`;
}

/**
 * Whether a stored size was read from the image's pixels. A size from the
 * dimensions alone has no crop or nudge and always covers an area of 1.
 *
 * @param {Object} logo
 * @return {boolean} True when the dimensions alone would not give this size.
 */
export function isFromPixels( logo ) {
	return (
		isMeasured( logo ) &&
		( !! logo.crop || !! logo.dy || Math.abs( logo.w * logo.h - 1 ) > 0.01 )
	);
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
	const size = clampNumber( attributes.baseSize, SIZE );
	const gap = clampNumber( attributes.gap, GAP );
	const style = { '--slg-size': `${ size }px`, '--slg-gap': `${ gap }px` };

	if ( typeof attributes.baseSizeMobile === 'number' ) {
		const small = clampNumber( attributes.baseSizeMobile, SIZE, size );
		style[ '--slg-size-sm' ] = `${ small }px`;
		style[ '--slg-gap-sm' ] = `${ round(
			Math.min( gap, ( gap * small ) / size ),
			1
		) }px`;
	}

	return style;
}

/**
 * Whether a CSS color is more than half transparent. PHP has the same function,
 * simple_logo_gallery_is_see_through().
 *
 * @param {string|undefined} color CSS color.
 * @return {boolean} True when the page shows through more than the color.
 */
function isSeeThrough( color = '' ) {
	const alpha = String.raw`\s*(?:0*\.[0-4]\d*|0+(?:\.0*)?|0*[0-4]?\d(?:\.\d+)?%)\s*`;
	return new RegExp(
		String.raw`^(?:transparent|#(?:[\da-f]{3}[0-7]|[\da-f]{6}[0-7][\da-f])|(?:rgb|hsl)a?\((?:[^,()]+,){3}${ alpha }\)|[a-z]+\([^()/]+/${ alpha }\))$`,
		'i'
	).test( color );
}

/**
 * Get the background color that the pause button has to stand out from. The
 * color of the text still fits one that is more than half transparent, because
 * the page shows through. PHP has the same function,
 * simple_logo_gallery_get_background().
 *
 * @param {Object}           attributes  Block attributes.
 * @param {string|undefined} presetClass Class WordPress gives a color of the theme.
 * @param {string|undefined} presetColor That color.
 * @return {string|undefined} CSS color.
 */
export function getBackground( attributes, presetClass, presetColor ) {
	const preset = presetClass?.match( /^has-(.+)-background-color$/ );
	const custom = attributes.style?.color?.background;
	if ( isSeeThrough( preset ? presetColor : custom ) ) {
		return undefined;
	}
	return preset ? `var(--wp--preset--color--${ preset[ 1 ] })` : custom;
}

/**
 * Work out a marquee's loop. PHP has the same function,
 * simple_logo_gallery_get_marquee_loop().
 *
 * @param {number} listWidth Width of one list in pixels.
 * @param {number} speed     Speed in pixels per second.
 * @return {{repeat: number, duration: number}} Lists in each half, and seconds for one loop.
 */
function getMarqueeLoop( listWidth, speed ) {
	const minWidth = 1200;
	const repeat = Math.min(
		6,
		Math.max( 1, Math.ceil( minWidth / Math.max( 1, listWidth ) ) )
	);
	return {
		repeat,
		duration: Math.max( minWidth, repeat * listWidth ) / speed,
	};
}

/**
 * Whether the site prints a logo.
 *
 * @param {Object} logo
 * @return {boolean} False without an image, and when it is omitted from the site.
 */
export function isPublished( logo ) {
	return !! logo.url && logo.metadata?.blockVisibility !== false;
}

/**
 * Inline style that times a marquee.
 *
 * @param {Object}   attributes Block attributes.
 * @param {Object[]} logos      Attributes of the logos.
 * @return {Object} CSS custom properties.
 */
export function getMarqueeStyle( attributes, logos ) {
	const published = logos.filter( isPublished );
	const widthUnits = published.reduce(
		( total, logo ) =>
			total + ( isMeasured( logo ) ? Math.min( logo.w, 20 ) : 1.5 ),
		0
	);
	const { repeat, duration } = getMarqueeLoop(
		widthUnits * clampNumber( attributes.baseSize, SIZE ) +
			published.length * clampNumber( attributes.gap, GAP ),
		clampNumber( attributes.marqueeSpeed, SPEED )
	);
	return {
		'--slg-marquee-duration': `${ round( duration, 2 ) }s`,
		'--slg-marquee-repeat': repeat,
	};
}

/**
 * Reduce an image's address to the part of its file name that stays the same:
 * without the folder, the format and what WordPress adds to a name. PHP has the
 * same function, simple_logo_gallery_get_file_name().
 *
 * @param {string} url
 * @return {string} The name.
 */
export function getFileName( url = '' ) {
	const name = url
		.split( /[?#]/ )[ 0 ]
		.split( '/' )
		.pop()
		.replace( /\.[^.]*$/, '' );
	let decoded = name;
	try {
		decoded = decodeURIComponent( name );
	} catch {}
	return decoded.replace( /(-(\d+x\d+|scaled|rotated|e\d{13}))+$/, '' );
}

/**
 * Name a logo in List View and for screen readers: by the name the author gave
 * the block, its alt text or its file.
 *
 * @param {Object} attributes      Block attributes.
 * @param {Object} options
 * @param {string} options.context Where WordPress shows the name.
 * @return {string|undefined} The name, or undefined for the block's title.
 */
export function getLogoLabel( attributes, { context } ) {
	const name = attributes.alt || getFileName( attributes.url );
	if ( context === 'list-view' || context === 'breadcrumb' ) {
		return attributes.metadata?.name || name || undefined;
	}
	return context === 'accessibility' ? name : undefined;
}

/**
 * Whether a Media Library item is the one behind an image. On another site, the
 * saved ID can belong to an unrelated item. PHP makes the same comparison in
 * simple_logo_gallery_get_attachment_id().
 *
 * @param {Object|undefined} item Item as the REST API returns it.
 * @param {string}           url  Saved URL.
 * @return {boolean} True when they are the same image.
 */
export function isMediaOf( item, url ) {
	return (
		!! item?.source_url &&
		( item.source_url === url ||
			getFileName( item.source_url ) === getFileName( url ) )
	);
}

/**
 * Get the alternative text of a logo. Logos saved before 1.6.0 follow the Media
 * Library, where a text that was cleared counts as one. PHP does the same in
 * simple_logo_gallery_get_logo_data().
 *
 * @param {Object}           logo Logo attributes.
 * @param {Object|undefined} item Media Library item of its ID, from the REST API.
 * @return {string} The text.
 */
export function getLogoAlt( logo, item ) {
	const { alt = '', hasOwnAlt, url } = logo;
	if ( hasOwnAlt || ! isMediaOf( item, url ) ) {
		return alt;
	}
	return item.alt_text || ( item.simple_logo_gallery_has_alt ? '' : alt );
}

/**
 * Turn a Media Library item into a logo's attributes. A file that is still
 * uploading only has a temporary address, so it gives no logo.
 *
 * @param {Object} item Media item, in the media modal's or the REST API's shape.
 * @return {{id: number, url: string, alt: string, hasOwnAlt: boolean}|null} Attributes, or null.
 */
export function logoFromMedia( item ) {
	if ( ! item ) {
		return null;
	}
	const url = item.url || item.source_url || item.sizes?.full?.url;
	if ( ! url || isBlobURL( url ) ) {
		return null;
	}
	return {
		id: item.id,
		url,
		alt: item.alt || item.alt_text || '',
		hasOwnAlt: true,
	};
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
 * its link and text, and its measurement when the file is the same.
 *
 * @param {Object} previous Attributes of the logo in the block.
 * @param {Object} logo     Attributes from the Media Library.
 * @return {Object} Attributes for the logo.
 */
function updateLogo( previous, logo ) {
	const kept = { ...previous };
	if ( previous.url !== logo.url ) {
		delete kept.w;
		delete kept.h;
		delete kept.crop;
		delete kept.dy;
	}
	return { ...kept, id: logo.id, url: logo.url };
}

/**
 * Build the list of logos from a Media Library selection. Logos already in the
 * block keep their link and text, and their measurement when the file is the
 * same. The Media Library can't return logos without an attachment, so those stay, first.
 *
 * @param {Array|Object}              media      Selected media item or items.
 * @param {Array}                     existing   Attributes of the current logos.
 * @param {function(Object): boolean} isAttached Whether a logo's ID is its attachment here.
 * @return {Array} Attributes for the new logos, in the order selected.
 */
export function logosFromMedia(
	media,
	existing = [],
	isAttached = ( logo ) => !! logo.id
) {
	const items = Array.isArray( media ) ? media : [ media ];
	const selected = items.map( logoFromMedia ).filter( Boolean );
	const current = ( existing || [] ).filter( ( logo ) => logo?.url );
	const isSelected = ( logo, item ) =>
		isAttached( logo ) ? isSameLogo( item, logo ) : item.url === logo.url;
	const unattached = current.filter(
		( logo ) =>
			! isAttached( logo ) &&
			! selected.some( ( item ) => isSelected( logo, item ) )
	);

	return [
		...unattached,
		...selected.flatMap( ( logo ) => {
			const matches = current.filter( ( item ) =>
				isSelected( item, logo )
			);
			return matches.length
				? matches.map( ( item ) => updateLogo( item, logo ) )
				: logo;
		} ),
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
