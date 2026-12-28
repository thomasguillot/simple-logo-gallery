/**
 * WordPress dependencies
 */
import { isBlobURL } from '@wordpress/blob';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useRegistry } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { measureLogos } from './measure';
import { getMediaListQuery } from './media';
import { isSamePicture } from './metrics';
import { useAutomaticChange } from './use-automatic-change';
import { isMeasured, isMediaOf } from './utils';

/** What was measured of each file since the editor opened, by its address. */
const files = new Map();

/** Galleries wait for each other. */
let queue = Promise.resolve();

const waitUntilIdle = () =>
	new Promise( ( resolve ) =>
		( window.requestIdleCallback ?? window.setTimeout )( () => resolve() )
	);

/**
 * Measure the file that is at an address now. The browser asks whether its copy
 * is still current, and downloads and measures only a file that is not.
 *
 * @param {string} url
 * @return {Promise<Object|null>} Metrics, or null when the pixels cannot be read.
 */
async function measureCurrentFile( url ) {
	try {
		const response = await window.fetch( url, { cache: 'no-cache' } );
		if ( ! response.ok ) {
			return null;
		}
		const blob = await response.blob();
		const version = [
			response.headers.get( 'etag' ),
			response.headers.get( 'last-modified' ),
			blob.size,
		].join();
		if ( files.get( url )?.version !== version ) {
			const copy = URL.createObjectURL( blob );
			const results = await measureLogos( [ copy ], true );
			URL.revokeObjectURL( copy );
			files.set( url, { version, metrics: results.get( copy ) } );
		}
		return files.get( url ).metrics;
	} catch {
		return null;
	}
}

/**
 * Get the marks WordPress adds to a file name when an image is edited in the
 * Media Library.
 *
 * @param {string} url
 * @return {string} The marks.
 */
const getEdits = ( url ) => ( url.match( /-e\d{13}/g ) ?? [] ).join();

/**
 * Correct the sizes of logos whose file has changed since they were measured.
 *
 * Looks when the gallery or one of its logos is selected: the first time, and
 * again after the author was in the media window or in another window, where
 * files change.
 *
 * @param {Object}       options
 * @param {string}       options.clientId Client ID of the gallery.
 * @param {boolean}      options.isInUse  Whether it or one of its logos is selected.
 * @param {Element|null} options.element  An element of the gallery.
 */
export function useCurrentSizes( { clientId, isInUse, element } ) {
	const registry = useRegistry();
	const changeAutomatically = useAutomaticChange( clientId );
	const [ occasion, setOccasion ] = useState( 0 );
	const checked = useRef( null );

	useEffect( () => {
		const view = element?.ownerDocument.defaultView;
		if ( ! view ) {
			return;
		}
		const renew = () => setOccasion( ( count ) => count + 1 );
		let hasLeft = false;
		// The focus also moves between the canvas and the rest of the editor.
		const onBlur = () => {
			hasLeft = document.hidden || ! document.hasFocus();
		};
		const onFocus = () => {
			if ( hasLeft ) {
				hasLeft = false;
				renew();
			}
		};
		const onVisibility = () => ( document.hidden ? onBlur() : onFocus() );
		document.addEventListener( 'visibilitychange', onVisibility );
		const views = new Set( [ view, window ] );
		views.forEach( ( target ) => {
			target.addEventListener( 'blur', onBlur );
			target.addEventListener( 'focus', onFocus );
		} );

		// Both media windows of WordPress set this class while they are open.
		const { body } = document;
		let wasOpen = body.classList.contains( 'modal-open' );
		const observer = new window.MutationObserver( () => {
			const isOpen = body.classList.contains( 'modal-open' );
			if ( wasOpen && ! isOpen ) {
				renew();
			}
			wasOpen = isOpen;
		} );
		observer.observe( body, { attributeFilter: [ 'class' ] } );

		return () => {
			observer.disconnect();
			document.removeEventListener( 'visibilitychange', onVisibility );
			views.forEach( ( target ) => {
				target.removeEventListener( 'blur', onBlur );
				target.removeEventListener( 'focus', onFocus );
			} );
		};
	}, [ element ] );

	useEffect( () => {
		if ( ! isInUse || checked.current === occasion ) {
			return;
		}
		checked.current = occasion;

		const {
			canEditBlock,
			getBlockAttributes,
			getBlockEditingMode,
			getBlocks,
		} = registry.select( blockEditorStore );
		const { updateBlockAttributes } = registry.dispatch( blockEditorStore );
		const canCorrect = ( { clientId: id, attributes } ) =>
			!! attributes.url &&
			! isBlobURL( attributes.url ) &&
			isMeasured( attributes ) &&
			getBlockEditingMode( id ) !== 'disabled' &&
			canEditBlock( id );

		const correct = async () => {
			const logos = getBlocks( clientId ).filter( canCorrect );
			const ids = logos.flatMap( ( { attributes: { id } } ) => id || [] );
			// The store keeps the items as they were loaded, so ask with a
			// query it has not seen.
			const items = ids.length
				? await registry
						.resolveSelect( 'core' )
						.getEntityRecords( 'postType', 'attachment', {
							...getMediaListQuery( ids )[ 2 ],
							requested: Date.now(),
						} )
						.catch( () => [] )
				: [];

			const changes = [];
			for ( const { clientId: logoId, attributes: logo } of logos ) {
				// The site prints the file the Media Library has now.
				const item = items?.find( ( { id } ) => id === logo.id );
				const url = isMediaOf( item, logo.url )
					? item.source_url
					: logo.url;
				await waitUntilIdle();
				const metrics = await measureCurrentFile( url );
				if (
					metrics &&
					( getEdits( url ) !== getEdits( logo.url ) ||
						! isSamePicture( logo, metrics ) )
				) {
					changes.push( { logoId, logo, url, metrics } );
				}
			}

			// Logos can be replaced or removed while they are measured.
			const current = changes.filter( ( { logoId, logo } ) => {
				const attributes = getBlockAttributes( logoId );
				return (
					!! attributes &&
					[ 'url', 'w', 'h', 'crop', 'dy' ].every(
						( key ) => attributes[ key ] === logo[ key ]
					)
				);
			} );
			if ( current.length ) {
				changeAutomatically(
					...current.map(
						( { logoId, url, metrics } ) =>
							() =>
								updateBlockAttributes( logoId, {
									url,
									crop: undefined,
									dy: undefined,
									...metrics,
								} )
					)
				);
			}
		};
		queue = queue.then( correct ).catch( () => {} );
	}, [ changeAutomatically, clientId, isInUse, occasion, registry ] );
}
