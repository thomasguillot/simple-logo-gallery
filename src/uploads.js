/**
 * WordPress dependencies
 */
import { getBlobByURL, revokeBlobURL } from '@wordpress/blob';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { serialize } from '@wordpress/blocks';
import { useSyncExternalStore } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal dependencies
 */
import { measureLogos } from './measure';
import { changeQuietly } from './use-automatic-change';
import { UNMEASURED, isEmptyLogo, logoFromMedia } from './utils';

/** How long saving waits for the size of a new logo, in milliseconds. */
export const MEASURING_TIME = 5000;

/**
 * Uploads by the temporary address of their file. They stay for as long as the
 * editor is open: undo and redo bring back a logo as it was during its upload,
 * and it then takes the result from here.
 */
const uploads = new Map();
const listeners = new Set();
let version = 0;

function change( upload, values ) {
	Object.assign( upload, values );
	version++;
	listeners.forEach( ( listener ) => listener() );
}

const subscribe = ( listener ) => {
	listeners.add( listener );
	return () => listeners.delete( listener );
};

/**
 * Render again when an upload gets on.
 *
 * @return {number} Changes each time.
 */
export const useUploadVersion = () =>
	useSyncExternalStore( subscribe, () => version );

/**
 * Get the upload of a file: what the logo becomes, its size, and how it ended.
 *
 * @param {string|undefined} blob Temporary address of the file.
 * @return {{logo?: Object, metrics?: Object, isOver?: boolean, hasFailed?: boolean}|undefined} What is known.
 */
export const getUpload = ( blob ) => uploads.get( blob );

/**
 * Say why a file was not uploaded, until the author closes the message.
 *
 * @param {Object}       registry Data registry.
 * @param {Error|string} error
 * @param {string}       name     Name of the file.
 */
export function showUploadError( registry, error, name = '' ) {
	registry.dispatch( noticesStore ).createErrorNotice(
		( error?.message ?? error ) ||
			sprintf(
				/* translators: %s: name of a file. */
				__(
					'Failed to upload "%s". Please try again.',
					'evenr-logo-gallery'
				),
				name
			),
		{ type: 'snackbar', explicitDismiss: true }
	);
}

/**
 * Get what a logo becomes when its upload is over.
 *
 * @param {Object} attributes Block attributes.
 * @return {Object|null} The attributes that change, or null when it goes away.
 */
function getResult( attributes ) {
	const { blob, alt, id, url, isAltTyped } = attributes;
	const { logo, metrics } = getUpload( blob );
	const over = { blob: undefined, isAltTyped: undefined };
	if ( ! logo ) {
		return isEmptyLogo( attributes ) ? null : over;
	}
	// What somebody typed meanwhile stays, and so does the text of a new logo.
	const isKept = isAltTyped || ( !! alt && ! id && ! url );
	return {
		...logo,
		...( isKept && { alt } ),
		...UNMEASURED,
		...metrics,
		...over,
	};
}

const hasUpload = ( blocks, blob ) =>
	blocks.some(
		( { attributes, innerBlocks } ) =>
			attributes.blob === blob || hasUpload( innerBlocks, blob )
	);

const applyResult = ( blocks, blob ) =>
	blocks.flatMap( ( block ) => {
		const result =
			block.attributes.blob === blob ? getResult( block.attributes ) : {};
		return result
			? {
					...block,
					attributes: { ...block.attributes, ...result },
					innerBlocks: applyResult( block.innerBlocks, blob ),
				}
			: [];
	} );

/**
 * Get what is edited and holds a logo with this upload: posts, templates and
 * patterns, on the screen or not.
 *
 * @param {Object} registry Data registry.
 * @param {string} blob     Temporary address of the file.
 * @return {Array} Kind, name and ID of each.
 */
function findPlaces( registry, blob ) {
	const { __experimentalGetDirtyEntityRecords: getDirty } =
		registry.select( 'core' );
	return getDirty()
		.map( ( { kind, name, key } ) => [ kind, name, key ] )
		.filter( ( place ) =>
			hasUpload( getBlocksOf( registry, place ), blob )
		);
}

const getBlocksOf = ( registry, place ) =>
	registry.select( 'core' ).getEntityRecordEdits( ...place )?.blocks ?? [];

/**
 * Put the result of an upload into every logo that waits for it. The author can
 * have left the pattern or the visual editor meanwhile, so it also goes into
 * blocks that are not on the screen. It is no undo step of its own, and can be saved.
 *
 * @param {Object} registry Data registry.
 * @param {string} blob     Temporary address of the file.
 */
function deliver( registry, blob ) {
	const {
		getBlockAttributes,
		getBlockRootClientId,
		getClientIdsWithDescendants,
	} = registry.select( blockEditorStore );
	const { removeBlock, selectBlock, updateBlockAttributes } =
		registry.dispatch( blockEditorStore );

	// One that was saved during the upload is not edited any more.
	const places = [
		...uploads.get( blob ).places,
		...findPlaces( registry, blob ),
	].filter( ( place ) => hasUpload( getBlocksOf( registry, place ), blob ) );

	const { activeElement } = document;
	const focused =
		activeElement?.contentDocument?.activeElement ?? activeElement;
	for ( const clientId of getClientIdsWithDescendants() ) {
		const attributes = getBlockAttributes( clientId );
		if ( attributes?.blob !== blob ) {
			continue;
		}
		const result = getResult( attributes );
		if ( result ) {
			changeQuietly( registry, () =>
				updateBlockAttributes( clientId, result )
			);
			continue;
		}
		const galleryId = getBlockRootClientId( clientId );
		const hasFocus = !! focused?.closest( `[data-block="${ clientId }"]` );
		changeQuietly( registry, () => removeBlock( clientId, false ) );
		if ( hasFocus ) {
			selectBlock( galleryId );
		}
	}

	for ( const place of places ) {
		const blocks = getBlocksOf( registry, place );
		registry.dispatch( 'core' ).editEntityRecord(
			...place,
			{
				...( hasUpload( blocks, blob ) && {
					blocks: applyResult( blocks, blob ),
				} ),
				content: ( { blocks: current = [] } ) => serialize( current ),
			},
			{ undoIgnore: true }
		);
	}
}

/**
 * Upload the file of a logo, once, however many logos show it. A logo that undo
 * brings back after the upload gets the result at once.
 *
 * @param {Object} registry   Data registry.
 * @param {Object} attributes Block attributes.
 */
export function startUpload( registry, attributes ) {
	const { blob } = attributes;
	if ( uploads.has( blob ) ) {
		if ( uploads.get( blob ).isOver ) {
			deliver( registry, blob );
		}
		return;
	}
	const file = getBlobByURL( blob );
	const { mediaUpload } = registry.select( blockEditorStore ).getSettings();
	if ( ! file || ! mediaUpload ) {
		return;
	}
	const upload = { places: findPlaces( registry, blob ) };
	uploads.set( blob, upload );

	const measuring = measureLogos( [ blob ] )
		.then( ( results ) =>
			change( upload, { metrics: results.get( blob ) } )
		)
		.catch( () => {} );

	const finish = ( values ) => {
		if ( ! upload.isOver ) {
			change( upload, { ...values, isOver: true } );
			deliver( registry, blob );
			revokeBlobURL( blob );
		}
	};

	mediaUpload( {
		allowedTypes: [ 'image' ],
		filesList: [ file ],
		onFileChange: async ( [ item ] ) => {
			const logo = logoFromMedia( item );
			// WordPress can report a file more than once.
			if ( ! logo || upload.isUploaded ) {
				return;
			}
			upload.isUploaded = true;
			// WordPress allows saving again now, and the logo has no size yet.
			const editor = registry.dispatch( 'core/editor' );
			editor?.lockPostSaving( blob );
			try {
				await Promise.race( [
					measuring,
					new Promise( ( resolve ) =>
						setTimeout( resolve, MEASURING_TIME )
					),
				] );
				finish( { logo } );
			} finally {
				editor?.unlockPostSaving( blob );
			}
		},
		onError: ( error ) => {
			showUploadError( registry, error, file.name );
			if ( ! upload.isUploaded ) {
				finish( { hasFailed: true } );
			}
		},
	} );
}

/**
 * Get what the editor shows of a logo: while a file uploads, that file.
 *
 * @param {Object} attributes Block attributes.
 * @return {Object} Attributes, with isUploading while a file uploads.
 */
export function getShownLogo( attributes ) {
	const { blob } = attributes;
	const upload = getUpload( blob );
	const isUploading = upload ? ! upload.hasFailed : !! getBlobByURL( blob );
	return isUploading
		? {
				...attributes,
				...UNMEASURED,
				...upload?.metrics,
				url: blob,
				isUploading,
			}
		: attributes;
}
