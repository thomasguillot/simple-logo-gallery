/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import { useDispatch, useSelect } from '@wordpress/data';
import { useState } from '@wordpress/element';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal dependencies
 */
import { UNMEASURED, logoFromMedia } from './utils';

/**
 * Upload files as logos of a gallery.
 *
 * Files finish in any order, and WordPress can report one more than once.
 * Uploading each on its own tells which one a report is about, so the logos keep
 * the order of the files.
 *
 * @param {string} clientId Client ID of the gallery.
 * @param {string} logoName Name of the logo block.
 * @return {Object} Function that uploads files, one that shows an error, and
 *                  whether to wait for the first logo.
 */
export function useUploads( clientId, logoName ) {
	const [ pending, setPending ] = useState( 0 );
	const {
		getBlockAttributes,
		getBlockRootClientId,
		getBlocks,
		getSelectedBlockClientId,
		getSettings,
	} = useSelect( blockEditorStore );
	const { replaceInnerBlocks, selectBlock, updateBlockAttributes } =
		useDispatch( blockEditorStore );
	const { createErrorNotice } = useDispatch( noticesStore );

	const onError = ( error ) => {
		setPending( ( count ) => Math.max( 0, count - 1 ) );
		createErrorNotice( error?.message || error, { type: 'snackbar' } );
	};

	const upload = ( files, index, replacedId ) => {
		const nextId = getBlocks( clientId )[ index ]?.clientId;
		const ids = files.map( () => null );
		// One file changes the logo, which keeps its link. More need new logos.
		const isChange = files.length === 1;
		const isHere = ( id ) =>
			!! id && getBlockRootClientId( id ) === clientId;
		let selectedId = getSelectedBlockClientId();

		const add = ( position, logo ) => {
			const id = ids[ position ];
			if ( id ) {
				// Leave out a logo that was removed or replaced since its upload.
				const current = isHere( id ) && getBlockAttributes( id );
				if ( current?.id === logo.id && current.url !== logo.url ) {
					updateBlockAttributes( id, {
						url: logo.url,
						...UNMEASURED,
					} );
				}
				return;
			}

			if ( isChange && isHere( replacedId ) ) {
				ids[ position ] = replacedId;
				updateBlockAttributes( replacedId, { ...logo, ...UNMEASURED } );
				return;
			}

			const block = createBlock( logoName, logo );
			const blocks = getBlocks( clientId );
			const getIndex = ( other ) =>
				blocks.findIndex( ( item ) => item.clientId === other );
			const previousId = ids.slice( 0, position ).findLast( isHere );
			const place = previousId
				? getIndex( previousId ) + 1
				: getIndex(
						ids.slice( position + 1 ).find( isHere ) ?? nextId
					);
			ids[ position ] = block.clientId;

			const isSelectionKept = getSelectedBlockClientId() === selectedId;
			replaceInnerBlocks(
				clientId,
				blocks
					.toSpliced( place === -1 ? blocks.length : place, 0, block )
					.filter( ( item ) => item.clientId !== replacedId ),
				false
			);
			if ( isSelectionKept ) {
				selectedId = ids.find( isHere );
				selectBlock( selectedId );
			}
		};

		setPending( files.length );
		files.forEach( ( file, position ) =>
			getSettings().mediaUpload?.( {
				allowedTypes: [ 'image' ],
				filesList: [ file ],
				onFileChange: ( [ item ] ) => {
					const logo = logoFromMedia( item );
					if ( logo ) {
						setPending( 0 );
						add( position, logo );
					}
				},
				onError,
			} )
		);
	};

	return { upload, onError, isUploading: pending > 0 };
}
