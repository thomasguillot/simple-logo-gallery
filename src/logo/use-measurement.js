/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { resolveSelect, useDispatch, useRegistry } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { measureLogos } from '../measure';
import { getMediaQuery } from '../media';
import { MEASURING_TIME } from '../uploads';
import { useAutomaticChange } from '../use-automatic-change';
import { isMeasured, isMediaOf } from '../utils';

/**
 * Get the address of the whole file. An Image block can show a smaller size,
 * which WordPress may have cropped, while the site prints the whole file.
 *
 * @param {number|undefined} id  Attachment ID.
 * @param {string}           url Saved URL.
 * @return {Promise<string>} The address, or the saved one when there is no other.
 */
async function getFullUrl( id, url ) {
	if ( ! id || ! /-\d+x\d+\.\w+($|\?)/.test( url ) ) {
		return url;
	}
	try {
		const item = await resolveSelect( 'core' ).getEntityRecord(
			...getMediaQuery( id )
		);
		return isMediaOf( item, url ) ? item.source_url : url;
	} catch {
		return url;
	}
}

/**
 * Measure a logo that has no stored size yet and save the result.
 *
 * Runs for a newly added or replaced logo and for logos converted from a version
 * 1 block. Saving waits for it a while: a size that arrives later changes the
 * post again, right after it was saved.
 *
 * @param {string}  clientId   Block client ID.
 * @param {Object}  attributes Block attributes.
 * @param {boolean} canMeasure Whether the logo can be edited.
 */
export function useMeasurement( clientId, attributes, canMeasure = true ) {
	const registry = useRegistry();
	const { updateBlockAttributes } = useDispatch( blockEditorStore );
	const changeAutomatically = useAutomaticChange( clientId );

	const { id, url } = attributes;
	const measured = isMeasured( attributes );

	useEffect( () => {
		if ( ! url || measured || ! canMeasure ) {
			return;
		}

		let cancelled = false;
		const { isPreviewMode } = registry
			.select( blockEditorStore )
			.getSettings();
		const editor = isPreviewMode
			? undefined
			: registry.dispatch( 'core/editor' );
		editor?.lockPostSaving( clientId );
		const unlock = () => editor?.unlockPostSaving( clientId );
		const timer = setTimeout( unlock, MEASURING_TIME );
		const measure = async () => {
			const fullUrl = await getFullUrl( id, url );
			const metrics = ( await measureLogos( [ fullUrl ] ) ).get(
				fullUrl
			);
			if ( cancelled || ! metrics ) {
				return;
			}
			// Not setAttributes(), which writes to every selected block. The
			// undefined values clear what a new measurement doesn't set.
			changeAutomatically( () =>
				updateBlockAttributes( clientId, {
					url: fullUrl,
					crop: undefined,
					dy: undefined,
					...metrics,
				} )
			);
		};
		measure().finally( () => {
			if ( ! cancelled ) {
				unlock();
			}
		} );

		return () => {
			cancelled = true;
			clearTimeout( timer );
			unlock();
		};
	}, [
		registry,
		clientId,
		id,
		url,
		measured,
		canMeasure,
		changeAutomatically,
		updateBlockAttributes,
	] );
}
