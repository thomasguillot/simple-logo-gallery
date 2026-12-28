/**
 * WordPress dependencies
 */
import { getBlobByURL, revokeBlobURL } from '@wordpress/blob';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useSyncExternalStore } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal dependencies
 */
import { measureLogos } from './measure';
import { UNMEASURED, logoFromMedia } from './utils';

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
 * Get the upload of a file.
 *
 * @param {string|undefined} blob Temporary address of the file.
 * @return {{logo?: Object, metrics?: Object, isMeasured?: boolean, hasFailed?: boolean}|undefined} What is known.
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
					'simple-logo-gallery'
				),
				name
			),
		{ type: 'snackbar', explicitDismiss: true }
	);
}

/**
 * Upload the file of a logo, once, however many logos show it.
 *
 * @param {Object} registry Data registry.
 * @param {string} blob     Temporary address of the file.
 */
export function startUpload( registry, blob ) {
	const file = getBlobByURL( blob );
	const { mediaUpload } = registry.select( blockEditorStore ).getSettings();
	if ( uploads.has( blob ) || ! file || ! mediaUpload ) {
		return;
	}
	const upload = {};
	uploads.set( blob, upload );
	const revokeWhenDone = () => {
		if ( upload.isMeasured && ( upload.logo || upload.hasFailed ) ) {
			revokeBlobURL( blob );
		}
	};

	measureLogos( [ blob ] )
		.catch( () => new Map() )
		.then( ( results ) => {
			change( upload, {
				isMeasured: true,
				metrics: results.get( blob ),
			} );
			revokeWhenDone();
		} );

	mediaUpload( {
		allowedTypes: [ 'image' ],
		filesList: [ file ],
		onFileChange: ( [ item ] ) => {
			const logo = logoFromMedia( item );
			// WordPress can report a file more than once.
			if ( logo && ! upload.logo ) {
				change( upload, { logo } );
				revokeWhenDone();
			}
		},
		onError: ( error ) => {
			showUploadError( registry, error, file.name );
			if ( ! upload.logo ) {
				change( upload, { hasFailed: true } );
				revokeWhenDone();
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
