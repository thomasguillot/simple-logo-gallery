/**
 * External dependencies
 */
import { createLogoSoup } from '@sanity-labs/logo-soup';

/**
 * Internal dependencies
 */
import {
	REFERENCE_SIZE,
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
 * Measure logos with logo-soup.
 *
 * @param {string[]} urls Image URLs.
 * @return {Promise<Map<string, Object|null>>} Metrics by URL; null for an
 *                                             image that could not be loaded.
 */
export function measureLogos( urls ) {
	const unique = [ ...new Set( urls.filter( Boolean ) ) ];

	if ( unique.length === 0 ) {
		return Promise.resolve( new Map() );
	}

	return new Promise( ( resolve ) => {
		const engine = createLogoSoup();

		engine.subscribe( () => {
			const state = engine.getSnapshot();
			if ( state.status !== 'ready' && state.status !== 'error' ) {
				return;
			}

			const results = new Map();
			state.normalizedLogos.forEach( ( logo ) => {
				results.set( logo.src, metricsFromNormalized( logo ) );
			} );
			engine.destroy();

			const missing = unique.filter( ( url ) => ! results.get( url ) );
			Promise.all( missing.map( measureDimensionsOnly ) ).then(
				( fallbacks ) => {
					missing.forEach( ( url, index ) =>
						results.set( url, fallbacks[ index ] )
					);
					resolve( results );
				}
			);
		} );

		engine.process( { logos: unique, baseSize: REFERENCE_SIZE } );
	} );
}
