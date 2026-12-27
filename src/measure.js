/**
 * External dependencies
 */
import { createLogoSoup } from '@sanity-labs/logo-soup';

/**
 * Internal dependencies
 */
import {
	REFERENCE_SIZE,
	findInk,
	hasSolidEdges,
	includeInk,
	metricsFromDimensions,
	metricsFromNormalized,
} from './metrics';

/**
 * Read an image's pixel size without touching its pixels. Works for images
 * the canvas can't read, such as ones on a host that sends no CORS headers.
 *
 * @param {string} url
 * @return {Promise<Object|null>} Size multipliers, or null.
 */
function measureDimensionsOnly( url ) {
	return new Promise( ( resolve ) => {
		const img = new window.Image();
		img.onload = () =>
			resolve(
				metricsFromDimensions( img.naturalWidth, img.naturalHeight )
			);
		img.onerror = () => resolve( null );
		img.src = url;
	} );
}

/**
 * Draw an image on a canvas of at most a number of pixels and read them.
 *
 * @param {HTMLImageElement} img
 * @param {number}           budget
 * @return {Array} Arguments for hasSolidEdges() and findInk().
 */
function readPixels( img, budget ) {
	const { naturalWidth, naturalHeight } = img;
	const scale = Math.min(
		1,
		Math.sqrt( budget / ( naturalWidth * naturalHeight ) )
	);
	const canvas = document.createElement( 'canvas' );
	canvas.width = Math.max( 1, Math.round( naturalWidth * scale ) );
	canvas.height = Math.max( 1, Math.round( naturalHeight * scale ) );
	const { width, height } = canvas;
	const context = canvas.getContext( '2d' );
	context.imageSmoothingQuality = 'high';
	context.drawImage( img, 0, 0, width, height );
	return [ context.getImageData( 0, 0, width, height ).data, width, height ];
}

/**
 * Look for what logo-soup doesn't report: a solid background, and without one
 * the box around all of the artwork. logo-soup has already read the pixels of
 * the image, so the canvas can read them too.
 *
 * @param {string} url
 * @return {Promise<{isSolid: boolean, ink: Object|null}>} What was found.
 */
function inspect( url ) {
	return new Promise( ( resolve ) => {
		const img = new window.Image();
		img.crossOrigin = 'anonymous';
		img.onload = () => {
			const isSolid = hasSolidEdges( ...readPixels( img, 2048 ) );
			resolve( {
				isSolid,
				ink: isSolid ? null : findInk( ...readPixels( img, 1000000 ) ),
			} );
		};
		img.onerror = () => resolve( { isSolid: false, ink: null } );
		img.src = url;
	} );
}

/**
 * Measure logos with logo-soup.
 *
 * @param {string[]}    urls       Image URLs.
 * @param {Set<string>} needPixels URLs that the dimensions alone are not enough
 *                                 for.
 * @return {Promise<Map<string, Object|null>>} Metrics by URL; null for an
 *                                             image that could not be measured.
 */
export function measureLogos( urls, needPixels = new Set() ) {
	const unique = [ ...new Set( urls.filter( Boolean ) ) ];

	if ( unique.length === 0 ) {
		return Promise.resolve( new Map() );
	}

	return new Promise( ( resolve ) => {
		const engine = createLogoSoup();

		engine.subscribe( async () => {
			const state = engine.getSnapshot();
			if ( state.status !== 'ready' && state.status !== 'error' ) {
				return;
			}

			engine.destroy();
			const results = new Map(
				await Promise.all(
					state.normalizedLogos.map( async ( logo ) => {
						const { isSolid, ink } = await inspect( logo.src );
						return [
							logo.src,
							metricsFromNormalized(
								includeInk( logo, ink ),
								isSolid
							),
						];
					} )
				)
			);

			const missing = unique.filter( ( url ) => ! results.get( url ) );
			Promise.all(
				missing.map( ( url ) =>
					needPixels.has( url ) ? null : measureDimensionsOnly( url )
				)
			).then( ( fallbacks ) => {
				missing.forEach( ( url, index ) =>
					results.set( url, fallbacks[ index ] )
				);
				resolve( results );
			} );
		} );

		engine.process( { logos: unique, baseSize: REFERENCE_SIZE } );
	} );
}
