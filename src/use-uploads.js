/**
 * WordPress dependencies
 */
import { createBlobURL } from '@wordpress/blob';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';

/**
 * Internal dependencies
 */
import { showUploadError } from './uploads';

/**
 * Show files as logos of a gallery at once. Each logo then uploads its own.
 *
 * @param {string} clientId Client ID of the gallery.
 * @param {string} logoName Name of the logo block.
 * @return {Object} Function that adds files, and one that shows an error.
 */
export function useUploads( clientId, logoName ) {
	const registry = useRegistry();
	const { getBlocks, getSettings } = useSelect( blockEditorStore );
	const { replaceInnerBlocks, selectBlock, updateBlockAttributes } =
		useDispatch( blockEditorStore );

	const onError = ( error ) => showUploadError( registry, error );

	const upload = ( files, index, replacedId ) => {
		const { mediaUpload } = getSettings();
		if ( ! mediaUpload ) {
			return;
		}
		const blobs = files.flatMap( ( file ) => {
			if ( file.type.startsWith( 'image/' ) ) {
				return createBlobURL( file );
			}
			// WordPress refuses it, and says so in its own words.
			mediaUpload( {
				allowedTypes: [ 'image' ],
				filesList: [ file ],
				onFileChange: () => {},
				onError,
			} );
			return [];
		} );
		if ( ! blobs.length ) {
			return;
		}

		// One file changes the logo, which keeps its link. More need new ones.
		if ( replacedId && blobs.length === 1 ) {
			updateBlockAttributes( replacedId, {
				blob: blobs[ 0 ],
				isAltTyped: undefined,
			} );
			return;
		}
		const added = blobs.map( ( blob ) =>
			createBlock( logoName, { blob } )
		);
		const blocks = getBlocks( clientId );
		replaceInnerBlocks(
			clientId,
			blocks
				.toSpliced( index ?? blocks.length, 0, ...added )
				.filter( ( block ) => block.clientId !== replacedId ),
			false
		);
		selectBlock( added[ 0 ].clientId );
	};

	return { upload, onError };
}
