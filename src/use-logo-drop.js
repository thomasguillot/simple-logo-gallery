/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

/**
 * Drop dragged logos where the pointer is, in this gallery or from another one.
 *
 * WordPress works out no place for a block that is not in its inserter, and
 * then moves it to the front. With the inserter it would offer empty logos.
 *
 * @param {string}           clientId Client ID of the gallery.
 * @param {HTMLElement|null} list     List of the logos.
 * @param {string}           logoName Name of the logo block.
 */
export function useLogoDrop( clientId, list, logoName ) {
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
		if ( ! list ) {
			return;
		}

		const getDraggedLogos = () => {
			const ids = getDraggedBlockClientIds();
			const canDrop =
				ids.length > 0 &&
				ids.every( ( id ) => getBlockName( id ) === logoName ) &&
				( getBlockRootClientId( ids[ 0 ] ) === clientId ||
					canInsertBlockType( logoName, clientId ) );
			return canDrop ? ids : [];
		};

		const getDropIndex = ( { clientX, clientY } ) => {
			let index = 0;
			let nearest = Infinity;
			const { direction } =
				list.ownerDocument.defaultView.getComputedStyle( list );
			// Hidden logos have no element. WordPress moves the dragged ones along
			// with the pointer, and puts an empty copy beside them.
			list.querySelectorAll( ':scope > [data-block]' ).forEach(
				( element ) => {
					if ( ! element.getClientRects().length ) {
						return;
					}
					const box = element.getBoundingClientRect();
					const movedX = parseFloat( element.style.left ) || 0;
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
						index =
							getBlockIndex( element.dataset.block ) +
							( isAfter ? 1 : 0 );
					}
				}
			);
			return index;
		};

		const onDragOver = ( event ) => {
			if ( getDraggedLogos().length ) {
				showInsertionPoint( clientId, getDropIndex( event ), {
					operation: 'insert',
				} );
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

			const index = getDropIndex( event );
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

		list.addEventListener( 'dragover', onDragOver );
		list.addEventListener( 'drop', onDrop, true );
		return () => {
			list.removeEventListener( 'dragover', onDragOver );
			list.removeEventListener( 'drop', onDrop, true );
		};
	}, [
		canInsertBlockType,
		clientId,
		getBlockIndex,
		getBlockName,
		getBlockRootClientId,
		getDraggedBlockClientIds,
		hideInsertionPoint,
		list,
		logoName,
		moveBlocksToPosition,
		showInsertionPoint,
	] );
}
