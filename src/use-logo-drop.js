/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';

/**
 * Drop files between two logos, or on one, which they replace. WordPress drops
 * dragged logos by itself.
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
	const { hideInsertionPoint, showInsertionPoint } =
		useDispatch( blockEditorStore );

	useEffect( () => {
		if ( ! area ) {
			return;
		}

		const canDropLogos = () => {
			const ids = getDraggedBlockClientIds();
			return (
				ids.length > 0 &&
				ids.every( ( id ) => getBlockName( id ) === logoName ) &&
				( getBlockRootClientId( ids[ 0 ] ) === clientId ||
					canInsertBlockType( logoName, clientId ) )
			);
		};

		const getDropPlace = ( { clientX, clientY } ) => {
			let index = 0;
			let item = null;
			let nearest = Infinity;
			const { direction } =
				area.ownerDocument.defaultView.getComputedStyle(
					area.querySelector( '[data-block]' ) ?? area
				);
			// Hidden logos have no element.
			area.querySelectorAll( '[data-block]' ).forEach( ( element ) => {
				if (
					getBlockRootClientId( element.dataset.block ) !== clientId
				) {
					return;
				}
				const { left, right, top, bottom } =
					element.getBoundingClientRect();
				const distance = Math.hypot(
					Math.max( left - clientX, 0, clientX - right ),
					Math.max( top - clientY, 0, clientY - bottom )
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
				isOnLogo &&
				getBlockName( id ) === logoName &&
				getBlockEditingMode( id ) !== 'disabled';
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
			} else if ( canDropLogos() ) {
				onOver( true );
			}
		};

		const onDrop = ( event ) => {
			if ( isFileDrag( event ) ) {
				onFilesDrop( event );
			}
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
		onOver,
		showInsertionPoint,
	] );
}
