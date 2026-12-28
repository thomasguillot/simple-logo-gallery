/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { serialize } from '@wordpress/blocks';
import { useRegistry } from '@wordpress/data';
import { useCallback } from '@wordpress/element';

/**
 * Get a function that tells whether a block is part of the post being edited,
 * rather than of its template, a template part, a synced pattern or a preview.
 *
 * @param {Object} registry Data registry.
 * @param {string} clientId Block client ID.
 * @return {() => boolean} Returns true when saving the post saves the block. It
 *                         can be asked after the block is removed.
 */
function findInEditedPost( registry, clientId ) {
	const { areInnerBlocksControlled, getBlockName, getBlockParents } =
		registry.select( blockEditorStore );
	const parents = getBlockParents( clientId, true );
	const container = parents.find( ( id ) => areInnerBlocksControlled( id ) );
	if ( container ) {
		const isInPost = getBlockName( container ) === 'core/post-content';
		return () => isInPost;
	}

	const topLevelId = parents.at( -1 ) ?? clientId;
	return () =>
		!! registry
			.select( 'core/editor' )
			?.getEditedPostAttribute( 'blocks' )
			?.some( ( block ) => block.clientId === topLevelId );
}

/**
 * Get the template part, pattern or template that holds a block which is not
 * part of the post being edited.
 *
 * @param {Object} registry Data registry.
 * @param {string} clientId Block client ID.
 * @return {Array} Post type and ID.
 */
function getHolder( registry, clientId ) {
	const { areInnerBlocksControlled, getBlock, getBlockParents } =
		registry.select( blockEditorStore );
	const holder = getBlockParents( clientId, true ).find( ( id ) =>
		areInnerBlocksControlled( id )
	);
	const { name, attributes } = ( holder && getBlock( holder ) ) || {};
	if ( name === 'core/block' ) {
		return [ 'wp_block', attributes.ref ];
	}
	if ( name === 'core/template-part' ) {
		const theme =
			attributes.theme ||
			registry.select( 'core' ).getCurrentTheme()?.stylesheet;
		return [ 'wp_template_part', `${ theme }//${ attributes.slug }` ];
	}
	return [
		'wp_template',
		registry.select( 'core/editor' )?.getCurrentTemplateId?.(),
	];
}

/**
 * Get a function that makes changes the author didn't ask for, such as storing
 * a measurement. They are not undo steps, but they can be saved.
 *
 * WordPress keeps a change that is not persistent out of the undo history, and
 * then leaves the post unedited too, with Save turned off. Editing the content
 * without an undo step, as core does when it saves, turns Save on. A gallery in
 * a template part or a synced pattern is left as it is: its change is saved
 * with the next edit there.
 *
 * @param {string}  clientId    Client ID of the block that changes.
 * @param {boolean} isRequested Whether the author waits for the change, so that
 *                              it has to be saved in the other places too.
 * @return {(...changes: Array<() => void>) => void} Runs functions that each make one change.
 */
export function useAutomaticChange( clientId, isRequested = false ) {
	const registry = useRegistry();

	return useCallback(
		( ...changes ) => {
			const {
				__unstableMarkNextChangeAsNotPersistent: markNotPersistent,
			} = registry.dispatch( blockEditorStore );

			// The change can remove the block, and WordPress lists the blocks of
			// the post only after the first change.
			const isInEditedPost = findInEditedPost( registry, clientId );
			const [ type, id ] = isRequested
				? getHolder( registry, clientId )
				: [];

			registry.batch( () =>
				changes.forEach( ( change ) => {
					markNotPersistent?.( { history: 'ignore' } );
					change();
				} )
			);

			const edits = {
				content: ( { blocks = [] } ) => serialize( blocks ),
			};
			if ( isInEditedPost() ) {
				registry
					.dispatch( 'core/editor' )
					.editPost( edits, { undoIgnore: true } );
			} else if ( type && id ) {
				registry
					.dispatch( 'core' )
					.editEntityRecord( 'postType', type, id, edits, {
						undoIgnore: true,
					} );
			}
		},
		[ registry, clientId, isRequested ]
	);
}
