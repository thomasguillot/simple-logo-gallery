/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';

/**
 * Drop dragged logos where the pointer is, in this gallery or from another one,
 * and files between two logos or on one, which they replace.
 *
 * WordPress works out no place for a block that is not in its inserter, and
 * then moves it to the front. With the inserter it would offer empty logos.
 *
 * @param {Object}                                                      props
 * @param {string}                                                      props.clientId   Client ID of the gallery.
 * @param {HTMLElement|null}                                            props.area       List of the logos, or the row of a marquee.
 * @param {string}                                                      props.logoName   Name of the logo block.
 * @param {(files: File[], index: number, replacedId?: string) => void} props.upload     See useUploads().
 * @param {(isOver: boolean) => void}                                   props.onDragOver Called with whether logos or files are over the gallery.
 */
export function useLogoDrop( {
	clientId,
	area,
	logoName,
	upload,
	onDragOver: onOver,
} ) {
	const latestUpload = useRef( upload );
	useEffect( () => {
		latestUpload.current = upload;
	} );
	const {
		canInsertBlockType,
		getBlockEditingMode,
		getBlockIndex,
		getBlockName,
		getBlockRootClientId,
		getDraggedBlockClientIds,
		getSettings,
	} = useSelect( blockEditorStore );
	const { hideInsertionPoint, moveBlocksToPosition, showInsertionPoint } =
		useDispatch( blockEditorStore );

	useEffect( () => {
		if ( ! area ) {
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
			area.querySelectorAll( '[data-block]' ).forEach( ( element ) => {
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
					item = element;
				}
			} );
			return { index, item, isOnLogo: nearest === 0 };
		};

		const isFileDrag = ( { dataTransfer } ) =>
			!! getSettings().mediaUpload &&
			dataTransfer.types.includes( 'Files' ) &&
			! getDraggedBlockClientIds().length;

		const getFilePlace = ( event ) => {
			const { index, item, isOnLogo } = getDropPlace( event );
			const id = item?.dataset.block;
			const isReplacing =
				isOnLogo && getBlockEditingMode( id ) !== 'disabled';
			return {
				index: isReplacing ? getBlockIndex( id ) : index,
				replacedId: isReplacing ? id : undefined,
				isAllowed:
					isReplacing || canInsertBlockType( logoName, clientId ),
			};
		};

		const onFilesOver = ( event ) => {
			// Keeps the drop zone of WordPress from pointing at another place.
			event.preventDefault();
			onOver( true );
			const { index, replacedId, isAllowed } = getFilePlace( event );
			if ( isAllowed ) {
				showInsertionPoint( clientId, index, {
					operation: replacedId ? 'replace' : 'insert',
				} );
			} else {
				hideInsertionPoint();
			}
		};

		const onFilesDrop = ( event ) => {
			event.preventDefault();
			hideInsertionPoint();
			const { index, replacedId, isAllowed } = getFilePlace( event );
			const files = Array.from( event.dataTransfer.files );
			if ( isAllowed && files.length ) {
				latestUpload.current(
					canInsertBlockType( logoName, clientId )
						? files
						: files.slice( 0, 1 ),
					index,
					replacedId
				);
			}
		};

		const onDragOver = ( event ) => {
			if ( isFileDrag( event ) ) {
				onFilesOver( event );
				return;
			}
			if ( getDraggedLogos().length ) {
				onOver( true );
				const { index } = getDropPlace( event );
				showInsertionPoint( clientId, index, { operation: 'insert' } );
			}
		};

		const onDrop = ( event ) => {
			if ( isFileDrag( event ) ) {
				onFilesDrop( event );
				return;
			}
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

		const onDragEnd = () => onOver( false );
		// No event says that a drag has ended somewhere else.
		const onDragLeave = ( event ) => {
			if ( ! area.contains( event.relatedTarget ) ) {
				hideInsertionPoint();
				onDragEnd();
			}
		};

		area.addEventListener( 'dragover', onDragOver, true );
		area.addEventListener( 'dragleave', onDragLeave );
		area.addEventListener( 'drop', onDrop, true );
		area.addEventListener( 'drop', onDragEnd );
		area.addEventListener( 'dragend', onDragEnd );
		return () => {
			area.removeEventListener( 'dragover', onDragOver, true );
			area.removeEventListener( 'dragleave', onDragLeave );
			area.removeEventListener( 'drop', onDrop, true );
			area.removeEventListener( 'drop', onDragEnd );
			area.removeEventListener( 'dragend', onDragEnd );
		};
	}, [
		area,
		canInsertBlockType,
		clientId,
		getBlockEditingMode,
		getBlockIndex,
		getBlockName,
		getBlockRootClientId,
		getDraggedBlockClientIds,
		getSettings,
		hideInsertionPoint,
		logoName,
		moveBlocksToPosition,
		onOver,
		showInsertionPoint,
	] );
}
