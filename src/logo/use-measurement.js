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
import { useAutomaticChange } from '../use-automatic-change';
import { isMeasured } from '../utils';

/**
 * Measure a logo that has no stored size yet and save the result.
 *
 * Runs for a newly added or replaced logo and for logos converted from a version
 * 1 block.
 *
 * @param {string} clientId   Block client ID.
 * @param {Object} attributes Block attributes.
 */
export function useMeasurement( clientId, attributes ) {
	const { updateBlockAttributes } = useDispatch( blockEditorStore );
	const changeAutomatically = useAutomaticChange( clientId );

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
			// Not setAttributes(), which writes to every selected block. The
			// undefined values clear what a new measurement doesn't set.
			changeAutomatically( () =>
				updateBlockAttributes( clientId, {
					crop: undefined,
					dy: undefined,
					...metrics,
				} )
			);
		} );

		return () => {
			cancelled = true;
		};
	}, [
		clientId,
		url,
		measured,
		changeAutomatically,
		updateBlockAttributes,
	] );
}
