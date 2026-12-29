/**
 * WordPress dependencies
 */
import { isBlobURL } from '@wordpress/blob';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { parse } from '@wordpress/blocks';
import { useRegistry } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal dependencies
 */
import logoMetadata from './logo/block.json';
import { measureLogos } from './measure';
import { getMediaListQuery } from './media';
import { hasOtherShape, isReplacedSince } from './metrics';
import { useAutomaticChange } from './use-automatic-change';
import { isMeasured, isMediaOf } from './utils';

const SIZE = [ 'w', 'h', 'crop', 'dy' ];

/** What WordPress adds to a file name when an image is edited there. */
const EDIT = /-e\d{13}/g;

/** Galleries wait for each other. */
let queue = Promise.resolve();

const waitUntilIdle = () =>
	new Promise( ( resolve ) =>
		( window.requestIdleCallback ?? window.setTimeout )( () => resolve() )
	);

const isSame = ( a, b ) => JSON.stringify( a ) === JSON.stringify( b );

const getTime = ( date ) => new Date( date ?? NaN ).getTime();

/**
 * Get the marks WordPress adds to a file name when an image is edited in the
 * Media Library.
 *
 * @param {string} url
 * @return {string[]} The marks.
 */
const getEdits = ( url ) => url.match( EDIT ) ?? [];

const getFileName = ( url ) =>
	url
		.replace( /[?#].*/, '' )
		.split( '/' )
		.pop()
		.replace( EDIT, '' );

/**
 * Get when the post that holds a gallery was saved.
 *
 * @param {Object} registry Data registry.
 * @param {string} clientId Client ID of the gallery.
 * @return {number} NaN for a gallery in a template or a pattern.
 */
function getPostTime( registry, clientId ) {
	const { areInnerBlocksControlled, getBlockName, getBlockParents } =
		registry.select( blockEditorStore );
	const { getCurrentPostAttribute, getRenderingMode } =
		registry.select( 'core/editor' ) ?? {};
	const container = getBlockParents( clientId, true ).find( ( id ) =>
		areInnerBlocksControlled( id )
	);
	const isInPost = container
		? getBlockName( container ) === 'core/post-content'
		: getRenderingMode?.() === 'post-only';
	const date = isInPost && getCurrentPostAttribute( 'modified_gmt' );
	return date ? getTime( `${ date }Z` ) : NaN;
}

/**
 * Get the logos that the saved version of the post has.
 *
 * @param {Object} registry Data registry.
 * @return {Object[]} Their attributes.
 */
function getSavedLogos( registry ) {
	const { getCurrentPostAttribute } = registry.select( 'core/editor' );
	const getLogos = ( blocks ) =>
		blocks.flatMap( ( { name, attributes, innerBlocks } ) => [
			...( name === logoMetadata.name ? [ attributes ] : [] ),
			...getLogos( innerBlocks ),
		] );
	return getLogos( parse( getCurrentPostAttribute( 'content' ) ?? '' ) );
}

/**
 * Get the shape of an image.
 *
 * @param {string} url
 * @return {Promise<number[]>} Width and height in pixels.
 */
const getShape = ( url ) =>
	new Promise( ( resolve, reject ) => {
		const image = new window.Image();
		image.onload = () =>
			resolve( [ image.naturalWidth, image.naturalHeight ] );
		image.onerror = reject;
		image.src = url;
	} );

/**
 * Measure a logo again when there is proof that its file changed. Another size
 * is no proof: browsers draw a large picture smaller in their own ways, and can
 * lose its thin lines. Without proof, the logo stays as it is.
 *
 * @param {Object}           logo Block attributes.
 * @param {Object|undefined} item Item of the Media Library.
 * @param {number}           post When the post was saved with this logo, or NaN.
 * @return {Promise<Object|null>} The attributes that change, or null.
 */
async function getNewSize( logo, item, post ) {
	// The site prints the file the Media Library has now.
	const url = item?.source_url ?? logo.url;
	try {
		// The browser downloads only a file that is not in its cache.
		const response = await window.fetch( url, { cache: 'no-cache' } );
		if ( ! response.ok ) {
			return null;
		}
		const file = await response.blob();
		const copy = URL.createObjectURL( file );
		try {
			const edits = getEdits( logo.url );
			const isEdited = getEdits( url ).some(
				( edit ) => ! edits.includes( edit )
			);
			// Browsers do not agree on the shape of every SVG, and a file with
			// another name can be another size of the same picture.
			const isOtherShape = async () =>
				! file.type.includes( 'svg' ) &&
				getFileName( url ) === getFileName( logo.url ) &&
				hasOtherShape( logo, ...( await getShape( copy ) ) );
			const isReplaced = () =>
				!! item?.modified_gmt &&
				new URL( response.url ).origin === window.location.origin &&
				isReplacedSince( {
					file: getTime( response.headers.get( 'last-modified' ) ),
					item: getTime( `${ item.modified_gmt }Z` ),
					post,
					reply: getTime( response.headers.get( 'date' ) ),
				} );
			if ( ! isEdited && ! isReplaced() && ! ( await isOtherShape() ) ) {
				return null;
			}
			const metrics = ( await measureLogos( [ copy ], true ) ).get(
				copy
			);
			return (
				metrics && { url, crop: undefined, dy: undefined, ...metrics }
			);
		} finally {
			URL.revokeObjectURL( copy );
		}
	} catch {
		return null;
	}
}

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
			! attributes.blob &&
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

			const time = getPostTime( registry, clientId );
			// A logo can be newer than the post, as when it was pasted.
			const saved = Number.isNaN( time ) ? [] : getSavedLogos( registry );
			const changes = [];
			for ( const { clientId: logoId, attributes: logo } of logos ) {
				const item = items?.find( ( { id } ) => id === logo.id );
				await waitUntilIdle();
				const size = await getNewSize(
					logo,
					isMediaOf( item, logo.url ) ? item : undefined,
					saved.some( ( other ) =>
						[ 'url', ...SIZE ].every( ( key ) =>
							isSame( other[ key ], logo[ key ] )
						)
					)
						? time
						: NaN
				);
				if (
					size &&
					[ 'url', ...SIZE ].some(
						( key ) => ! isSame( size[ key ], logo[ key ] )
					)
				) {
					changes.push( { logoId, logo, size } );
				}
			}

			// Logos can be replaced or removed while they are measured.
			const current = changes.filter( ( { logoId, logo } ) => {
				const attributes = getBlockAttributes( logoId );
				return (
					!! attributes &&
					[ 'url', ...SIZE ].every(
						( key ) => attributes[ key ] === logo[ key ]
					)
				);
			} );
			if ( current.length ) {
				changeAutomatically(
					...current.map(
						( { logoId, size } ) =>
							() =>
								updateBlockAttributes( logoId, size )
					)
				);
			}
		};
		queue = queue.then( correct ).catch( () => {} );
	}, [ changeAutomatically, clientId, isInUse, occasion, registry ] );
}
