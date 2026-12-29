/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { serialize } from '@wordpress/blocks';
import { useRegistry } from '@wordpress/data';
import { useCallback } from '@wordpress/element';

/**
 * Whether a block is part of the post being edited, rather than of its
 * template, a template part, a synced pattern or a preview.
 *
 * @param {Object} registry Data registry.
 * @param {string} clientId Block client ID.
 * @return {boolean} True when saving the post saves the block.
 */
function isInEditedPost( registry, clientId ) {
	const { areInnerBlocksControlled, getBlockName, getBlockParents } =
		registry.select( blockEditorStore );
	const parents = getBlockParents( clientId, true );
	const container = parents.find( ( id ) => areInnerBlocksControlled( id ) );
	if ( container ) {
		return getBlockName( container ) === 'core/post-content';
	}

	const topLevelId = parents.at( -1 ) ?? clientId;
	return !! registry
		.select( 'core/editor' )
		?.getEditedPostAttribute( 'blocks' )
		?.some( ( block ) => block.clientId === topLevelId );
}

/**
 * Make changes that are no undo step of their own and do not turn Save on.
 *
 * WordPress 7.0 does not know `history`. There the change joins the latest undo
 * step, and Redo can lose what was undone before the change.
 *
 * @param {Object}          registry Data registry.
 * @param {...(() => void)} changes  Functions that each make one change.
 */
export function changeQuietly( registry, ...changes ) {
	const { __unstableMarkNextChangeAsNotPersistent: markNotPersistent } =
		registry.dispatch( blockEditorStore );

	registry.batch( () =>
		changes.forEach( ( change ) => {
			markNotPersistent?.( { history: 'ignore' } );
			change();
		} )
	);
}

/**
 * Get a function that makes changes the author didn't ask for, such as storing
 * a measurement. They are no undo steps of their own, but they can be saved.
 *
 * After a change that is not persistent, WordPress leaves the post unedited, with
 * Save turned off. Editing the content
 * without an undo step, as core does when it saves, turns Save on. A gallery in
 * a template part or a synced pattern is left as it is: its change is saved
 * with the next edit there.
 *
 * @param {string} clientId Client ID of the block that changes.
 * @return {(...changes: Array<() => void>) => void} Runs functions that each make one change.
 */
export function useAutomaticChange( clientId ) {
	const registry = useRegistry();

	return useCallback(
		( ...changes ) => {
			changeQuietly( registry, ...changes );

			if ( isInEditedPost( registry, clientId ) ) {
				registry.dispatch( 'core/editor' ).editPost(
					{
						content: ( { blocks = [] } ) => serialize( blocks ),
					},
					{ undoIgnore: true }
				);
			}
		},
		[ registry, clientId ]
	);
}
