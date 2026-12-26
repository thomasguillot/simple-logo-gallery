/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { measureLogos } from '../measure';
import { isMeasured } from '../utils';

/**
 * Measure a logo that has no stored size yet and save the result.
 *
 * Runs for a newly added or replaced logo, for logos converted from a version 1
 * block, and when the author clears the sizes to measure again. The change is
 * not an undo step: the author didn't make it.
 *
 * @param {string} clientId   Block client ID.
 * @param {Object} attributes Block attributes.
 */
export function useMeasurement( clientId, attributes ) {
	const {
		updateBlockAttributes,
		__unstableMarkNextChangeAsNotPersistent: markNotPersistent,
	} = useDispatch( blockEditorStore );

	const { url } = attributes;
	const measured = isMeasured( attributes );

	useEffect( () => {
		if ( ! url || measured ) {
			return;
		}

		let cancelled = false;
		measureLogos( [ url ] ).then( ( results ) => {
			const metrics = results.get( url );
			if ( cancelled || ! metrics ) {
				return;
			}
			markNotPersistent?.();
			// Not setAttributes(), which writes to every selected block. The
			// undefined values clear what a new measurement doesn't set.
			updateBlockAttributes( clientId, {
				crop: undefined,
				dy: undefined,
				...metrics,
			} );
		} );

		return () => {
			cancelled = true;
		};
	}, [ clientId, url, measured, markNotPersistent, updateBlockAttributes ] );
}
