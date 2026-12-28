/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { endDrag, followDrag, getDragged } from './row';

/**
 * Drop dragged logos where the pointer is, in this gallery or from another one.
 *
 * WordPress works out no place for a block that is not in its inserter, and
 * then moves it to the front. With the inserter it would offer empty logos.
 *
 * @param {string}           clientId Client ID of the gallery.
 * @param {HTMLElement|null} area     List of the logos, or the row of a marquee.
 * @param {string}           logoName Name of the logo block.
 */
export function useLogoDrop( clientId, area, logoName ) {
	const {
		canInsertBlockType,
		getBlockIndex,
		getBlockName,
		getBlockRootClientId,
		getDraggedBlockClientIds,
	} = useSelect( blockEditorStore );
	const { hideInsertionPoint, moveBlocksToPosition, showInsertionPoint } =
		useDispatch( blockEditorStore );

	useEffect( () => {
		if ( ! area ) {
			return;
		}
		const isRow = ! area.matches( 'ul' );

		const getDraggedLogos = () => {
			const ids = getDraggedBlockClientIds();
			const canDrop =
				ids.length > 0 &&
				ids.every( ( id ) => getBlockName( id ) === logoName ) &&
				( getBlockRootClientId( ids[ 0 ] ) === clientId ||
					canInsertBlockType( logoName, clientId ) );
			return canDrop ? ids : [];
		};

		const getDropPlace = ( { clientX, clientY } ) => {
			let index = 0;
			let item = null;
			let nearest = Infinity;
			const { direction } =
				area.ownerDocument.defaultView.getComputedStyle(
					area.querySelector( '[data-block]' ) ?? area
				);
			// Hidden logos have no element. WordPress moves the dragged ones along
			// with the pointer, and puts an empty copy beside them.
			area.querySelectorAll( '[data-block], [data-logo]' ).forEach(
				( element ) => {
					if ( ! element.getClientRects().length ) {
						return;
					}
					const box = element.getBoundingClientRect();
					const movedX =
						( parseFloat( element.style.left ) || 0 ) +
						( element.classList.contains( 'is-dragging' )
							? getDragged( element.parentNode )
							: 0 );
					const movedY = parseFloat( element.style.top ) || 0;
					const left = box.left - movedX;
					const right = box.right - movedX;
					const distance = Math.hypot(
						Math.max( left - clientX, 0, clientX - right ),
						Math.max(
							box.top - movedY - clientY,
							0,
							clientY - box.bottom + movedY
						)
					);
					if ( distance < nearest ) {
						nearest = distance;
						const isRightHalf = clientX > ( left + right ) / 2;
						const isAfter = isRightHalf === ( direction !== 'rtl' );
						const { block, logo } = element.dataset;
						index =
							getBlockIndex( logo ?? block ) +
							( isAfter ? 1 : 0 );
						item = element;
					}
				}
			);
			return { index, item };
		};

		const onDragOver = ( event ) => {
			if ( getDraggedLogos().length ) {
				const { index, item } = getDropPlace( event );
				if ( isRow && item ) {
					// The copies are outside of the drop zone of WordPress.
					event.preventDefault();
					followDrag( area, item, event.clientX );
				}
				showInsertionPoint( clientId, index, { operation: 'insert' } );
			}
		};

		const onDrop = ( event ) => {
			const ids = getDraggedLogos();
			if ( ! ids.length ) {
				return;
			}
			// Tells the drop zone of WordPress that the drop is handled.
			event.preventDefault();
			hideInsertionPoint();

			const { index } = getDropPlace( event );
			const rootId = getBlockRootClientId( ids[ 0 ] );
			const first = getBlockIndex( ids[ 0 ] );
			const isSameGallery = rootId === clientId;
			if (
				isSameGallery &&
				index >= first &&
				index <= first + ids.length
			) {
				return;
			}
			moveBlocksToPosition(
				ids,
				rootId,
				clientId,
				isSameGallery && index > first ? index - ids.length : index
			);
		};

		const onDragEnd = () => isRow && endDrag( area );

		area.addEventListener( 'dragover', onDragOver );
		area.addEventListener( 'drop', onDrop, true );
		area.addEventListener( 'drop', onDragEnd );
		area.addEventListener( 'dragend', onDragEnd );
		return () => {
			area.removeEventListener( 'dragover', onDragOver );
			area.removeEventListener( 'drop', onDrop, true );
			area.removeEventListener( 'drop', onDragEnd );
			area.removeEventListener( 'dragend', onDragEnd );
		};
	}, [
		area,
		canInsertBlockType,
		clientId,
		getBlockIndex,
		getBlockName,
		getBlockRootClientId,
		getDraggedBlockClientIds,
		hideInsertionPoint,
		logoName,
		moveBlocksToPosition,
		showInsertionPoint,
	] );
}
