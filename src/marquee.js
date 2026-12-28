/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import {
	createContext,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from '@wordpress/element';

/**
 * Internal dependencies
 */
import { LogoPicture } from './logo/picture';
import { getItemClass, getItemStyle, isPublished } from './utils';
import {
	bringIntoView,
	clearEdges,
	keepPlace,
	putListAt,
	scrollByHand,
	stopRow,
} from './row';

/** Tells the copies of a marquee which class has the duotone of a logo. */
export const DuotoneContext = createContext( () => {} );

/** Whether the gallery around a logo scrolls. */
export const ScrollingContext = createContext( false );

const stillness = window.matchMedia( '(prefers-reduced-motion: reduce)' );

/**
 * Whether the author asks for less motion.
 *
 * @return {boolean} True when nothing may move.
 */
export function useReducedMotion() {
	return useSyncExternalStore(
		( onChange ) => {
			stillness.addEventListener( 'change', onChange );
			return () => stillness.removeEventListener( 'change', onChange );
		},
		() => stillness.matches
	);
}

/**
 * Hold a marquee where it is while it or one of its logos is selected, and while
 * a logo or a file is dragged, which could land in it. Meanwhile it can be scrolled by
 * hand, and shows the selected logo.
 *
 * @param {HTMLElement|null} viewport Element that cuts the row off at its ends.
 * @param {string}           clientId Client ID of the gallery.
 * @param {string}           logoName Name of the logo block.
 * @param {string}           timing   Changes with the length and the direction of the loop.
 * @param {boolean}          hasFiles Whether files are dragged over it.
 * @return {boolean} True when it stands still.
 */
export function useStillRow( viewport, clientId, logoName, timing, hasFiles ) {
	const { isInUse, selectedId, position } = useSelect(
		( select ) => {
			const {
				getBlockIndex,
				getBlockName,
				getBlockRootClientId,
				getDraggedBlockClientIds,
				getSelectedBlockClientId,
				hasSelectedInnerBlock,
				isBlockMultiSelected,
				isBlockSelected,
			} = select( blockEditorStore );
			const id = getSelectedBlockClientId();
			const isLogo = id && getBlockRootClientId( id ) === clientId;
			return {
				isInUse:
					isBlockSelected( clientId ) ||
					isBlockMultiSelected( clientId ) ||
					hasSelectedInnerBlock( clientId, true ) ||
					getDraggedBlockClientIds().some(
						( dragged ) => getBlockName( dragged ) === logoName
					),
				selectedId: isLogo ? id : null,
				position: isLogo ? getBlockIndex( id ) : -1,
			};
		},
		[ clientId, logoName ]
	);
	const isStill = isInUse || hasFiles;
	const pressedId = useRef( null );
	const isFirstPress = useRef( false );
	const isHeld = useRef( isStill );
	useEffect( () => {
		isHeld.current = isStill;
	}, [ isStill ] );

	useLayoutEffect( () => {
		if ( viewport ) {
			keepPlace( viewport );
		}
	}, [ viewport, timing ] );

	useEffect( () => {
		if ( ! viewport ) {
			return;
		}
		// What was clicked stays under the pointer.
		if ( selectedId && selectedId === pressedId.current ) {
			clearEdges( viewport, selectedId );
		} else {
			bringIntoView( viewport, selectedId );
		}
		pressedId.current = null;
	}, [ viewport, selectedId, position, timing ] );

	useEffect( () => {
		if ( ! viewport ) {
			return;
		}
		const onPress = ( { target } ) => {
			stopRow( viewport );
			const { block, logo } =
				target.closest( '[data-block], [data-logo]' )?.dataset ?? {};
			pressedId.current = logo ?? block;
			isFirstPress.current = ! isHeld.current;
		};
		// A click that moves a little must not drag what it just stopped.
		const onDragStart = ( event ) => {
			if ( isFirstPress.current ) {
				event.preventDefault();
				event.stopImmediatePropagation();
			}
		};
		const gallery = viewport.parentNode;
		gallery.addEventListener( 'dragstart', onDragStart, true );
		viewport.addEventListener( 'mousedown', onPress, true );
		return () => {
			gallery.removeEventListener( 'dragstart', onDragStart, true );
			viewport.removeEventListener( 'mousedown', onPress, true );
		};
	}, [ viewport ] );

	useEffect( () => {
		if ( ! viewport || ! isStill ) {
			return;
		}
		const scroll = ( distance ) =>
			scrollByHand( viewport, distance, selectedId );
		const onWheel = ( event ) => {
			const { deltaMode, deltaX, deltaY, shiftKey } = event;
			const distance = deltaX || ( shiftKey ? deltaY : 0 );
			if ( Math.abs( distance ) >= Math.abs( shiftKey ? 0 : deltaY ) ) {
				event.preventDefault();
				scroll( distance * ( deltaMode ? 16 : 1 ) );
			}
		};
		let touchX = 0;
		const onTouchStart = ( { touches } ) => {
			touchX = touches[ 0 ].clientX;
		};
		const onTouchMove = ( { touches } ) => {
			scroll( touchX - touches[ 0 ].clientX );
			touchX = touches[ 0 ].clientX;
		};
		viewport.addEventListener( 'wheel', onWheel, { passive: false } );
		viewport.addEventListener( 'touchstart', onTouchStart );
		viewport.addEventListener( 'touchmove', onTouchMove );
		return () => {
			viewport.removeEventListener( 'wheel', onWheel );
			viewport.removeEventListener( 'touchstart', onTouchStart );
			viewport.removeEventListener( 'touchmove', onTouchMove );
		};
	}, [ viewport, isStill, selectedId ] );

	return isStill;
}

/**
 * Get the logos that WordPress shows in the canvas. It leaves out those that are
 * hidden, everywhere or on the screen size that is previewed.
 *
 * @param {Object[]}         logoBlocks
 * @param {HTMLElement|null} list       List of the real logos.
 * @return {Object[]} The blocks that show.
 */
function useShownLogos( logoBlocks, list ) {
	const [ hiddenIds, setHiddenIds ] = useState( '' );

	useEffect( () => {
		if ( ! list ) {
			return;
		}
		const update = () => {
			// A hidden logo has an element while it is selected.
			const shown = Array.from(
				list.querySelectorAll( ':scope > :not(.is-block-hidden)' ),
				( { dataset } ) => dataset.block
			);
			setHiddenIds(
				logoBlocks
					.map( ( { clientId } ) => clientId )
					.filter( ( id ) => ! shown.includes( id ) )
					.join()
			);
		};
		update();
		const observer = new list.ownerDocument.defaultView.MutationObserver(
			update
		);
		observer.observe( list, { childList: true } );
		return () => observer.disconnect();
	}, [ logoBlocks, list ] );

	return logoBlocks.filter(
		( { clientId, attributes } ) =>
			isPublished( attributes ) &&
			! hiddenIds.split( ',' ).includes( clientId )
	);
}

/**
 * The copies that fill the loop of a marquee. They are pictures, not blocks: a
 * press on one puts the real logos in its place, which nobody can see, and
 * selects the logo.
 *
 * @param {Object}           props
 * @param {Object[]}         props.logoBlocks
 * @param {HTMLElement|null} props.list       List of the real logos.
 * @param {number}           props.repeat     Lists in each half of the loop.
 * @param {Object}           props.duotones   Classes for the duotone of logos, by client ID.
 * @return {Element[]} Lists.
 */
export function MarqueeCopies( { logoBlocks, list, repeat, duotones } ) {
	const { selectBlock } = useDispatch( blockEditorStore );
	const { getBlockEditingMode } = useSelect( blockEditorStore );
	const shownLogos = useShownLogos( logoBlocks, list );

	return Array.from( { length: 2 * repeat - 1 }, ( _, index ) => (
		<ul
			key={ index }
			className="wp-block-simple-logo-gallery__list"
			aria-hidden="true"
			// Leaves a place between each two for the list of the real logos.
			style={ { order: 2 * index + 1 } }
		>
			{ shownLogos.map( ( { clientId, attributes } ) => (
				// The logo itself is there for the keyboard.
				// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
				<li
					key={ clientId }
					className={ [
						getItemClass( attributes ),
						attributes.className,
						duotones[ clientId ],
					]
						.filter( Boolean )
						.join( ' ' ) }
					data-logo={ clientId }
					style={ getItemStyle( attributes ) }
					onMouseDown={ ( event ) => {
						if (
							event.button === 0 &&
							! event.shiftKey &&
							getBlockEditingMode( clientId ) !== 'disabled'
						) {
							// Focus would go to the gallery and select that.
							event.preventDefault();
							putListAt( list, event.currentTarget.parentNode );
							selectBlock( clientId );
						}
					} }
				>
					<LogoPicture logo={ attributes } />
				</li>
			) ) }
		</ul>
	) );
}
