/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import {
	createContext,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from '@wordpress/element';

/**
 * Internal dependencies
 */
import { LogoPicture } from './logo/picture';
import { getItemClass, getItemStyle, isPublished } from './utils';

/** Whether the gallery around a logo scrolls. */
export const ScrollingContext = createContext( false );

/** How long a second click can still belong to a double-click, in milliseconds. */
const DOUBLE_CLICK = 500;

const stillness = window.matchMedia( '(prefers-reduced-motion: reduce)' );

/**
 * Whether the author asks for less motion.
 *
 * @return {boolean} True when nothing may move.
 */
function useReducedMotion() {
	return useSyncExternalStore(
		( onChange ) => {
			stillness.addEventListener( 'change', onChange );
			return () => stillness.removeEventListener( 'change', onChange );
		},
		() => stillness.matches
	);
}

/**
 * Whether the gallery is in use, but without a change during a click. The
 * gallery changes its height with its selection, and a click has to end on what
 * it started on, also when that is a block below. The logos stop for a click at
 * once, and start again when no second click can follow.
 *
 * @param {boolean}          isInUse
 * @param {HTMLElement|null} element Element of the gallery.
 * @return {boolean} The value, as it was before the button went down.
 */
function useAfterClick( isInUse, element ) {
	const [ settled, setSettled ] = useState( isInUse );
	const isPressed = useRef( false );
	const timer = useRef( 0 );
	const latest = useRef( isInUse );

	useEffect( () => {
		latest.current = isInUse;
		if ( ! isPressed.current && ( isInUse || ! timer.current ) ) {
			setSettled( isInUse );
		}
	}, [ isInUse ] );

	useEffect( () => {
		const view = element?.ownerDocument.defaultView;
		if ( ! view ) {
			return;
		}
		const onMove = ( { buttons } ) => ! buttons && release();
		// No mouse moves arrive during a drag, so one without a button means
		// that a drag or a press ended out of sight.
		function release() {
			isPressed.current = false;
			view.removeEventListener( 'mouseup', release );
			view.removeEventListener( 'dragend', release );
			view.removeEventListener( 'mousemove', onMove );
			if ( latest.current ) {
				setSettled( true );
			}
			timer.current = setTimeout( () => {
				timer.current = 0;
				setSettled( latest.current );
			}, DOUBLE_CLICK );
		}
		const press = ( { button } ) => {
			if ( button !== 0 ) {
				return;
			}
			clearTimeout( timer.current );
			timer.current = 0;
			isPressed.current = true;
			view.addEventListener( 'mouseup', release );
			view.addEventListener( 'dragend', release );
			view.addEventListener( 'mousemove', onMove );
		};
		view.addEventListener( 'mousedown', press, true );
		return () => {
			view.removeEventListener( 'mousedown', press, true );
			release();
			clearTimeout( timer.current );
			timer.current = 0;
		};
	}, [ element ] );

	return settled;
}

/**
 * Ignore the second click of a double-click that started on scrolling logos. The
 * first one has put the logos in rows, so the second would land on another logo,
 * or on the toolbar, which is outside of the canvas.
 *
 * @param {boolean}          isScrolling
 * @param {HTMLElement|null} element     Element of the gallery.
 */
function useSingleClick( isScrolling, element ) {
	const wasScrolling = useRef( isScrolling );
	useEffect( () => {
		wasScrolling.current = isScrolling;
	}, [ isScrolling ] );

	useEffect( () => {
		const view = element?.ownerDocument.defaultView;
		if ( ! view ) {
			return;
		}
		let hasStarted = false;
		const onClick = ( event ) => {
			if ( event.detail > 1 && hasStarted ) {
				event.preventDefault();
				event.stopImmediatePropagation();
			} else if ( event.type === 'mousedown' ) {
				hasStarted =
					wasScrolling.current && element.contains( event.target );
			}
		};
		const views = new Set( [ view, window ] );
		const types = [ 'mousedown', 'click', 'dblclick' ];
		views.forEach( ( target ) =>
			types.forEach( ( type ) =>
				target.addEventListener( type, onClick, true )
			)
		);
		return () =>
			views.forEach( ( target ) =>
				types.forEach( ( type ) =>
					target.removeEventListener( type, onClick, true )
				)
			);
	}, [ element ] );
}

/**
 * Whether a marquee scrolls now. It stands still while it or one of its logos is
 * selected, while a logo is dragged, which could land in it, and for authors who
 * ask for less motion.
 *
 * @param {boolean}          canScroll Whether the gallery is a marquee with logos.
 * @param {string}           clientId  Client ID of the gallery.
 * @param {HTMLElement|null} element   Element of the gallery.
 * @param {string}           logoName  Name of the logo block.
 * @return {boolean} True when it scrolls.
 */
export function useIsScrolling( canScroll, clientId, element, logoName ) {
	const { isInUse, isLogoDragged } = useSelect(
		( select ) => {
			const {
				getBlockName,
				getDraggedBlockClientIds,
				hasSelectedInnerBlock,
				isBlockMultiSelected,
				isBlockSelected,
			} = select( blockEditorStore );
			return {
				isInUse:
					isBlockSelected( clientId ) ||
					isBlockMultiSelected( clientId ) ||
					hasSelectedInnerBlock( clientId, true ),
				isLogoDragged: getDraggedBlockClientIds().some(
					( id ) => getBlockName( id ) === logoName
				),
			};
		},
		[ clientId, logoName ]
	);
	const isStill = useAfterClick( isInUse, element );
	const isReduced = useReducedMotion();
	const isScrolling =
		canScroll && ! isStill && ! isLogoDragged && ! isReduced;
	useSingleClick( isScrolling, element );
	return isScrolling;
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
			const shown = Array.from(
				list.children,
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
 * press on one selects the logo it shows, as a press on the logo does.
 *
 * @param {Object}           props
 * @param {Object[]}         props.logoBlocks
 * @param {HTMLElement|null} props.list       List of the real logos.
 * @param {number}           props.repeat     Lists in each half of the loop.
 * @return {Element[]} Lists.
 */
export function MarqueeCopies( { logoBlocks, list, repeat } ) {
	const { selectBlock } = useDispatch( blockEditorStore );
	const { getBlockEditingMode } = useSelect( blockEditorStore );
	const shownLogos = useShownLogos( logoBlocks, list );

	return Array.from( { length: 2 * repeat - 1 }, ( _, index ) => (
		<ul
			key={ index }
			className="wp-block-simple-logo-gallery__list"
			aria-hidden="true"
		>
			{ shownLogos.map( ( { clientId, attributes } ) => (
				// The logo itself is there for the keyboard.
				// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
				<li
					key={ clientId }
					className={ [
						getItemClass( attributes ),
						attributes.className,
					]
						.filter( Boolean )
						.join( ' ' ) }
					style={ getItemStyle( attributes ) }
					onMouseDown={ ( event ) => {
						if (
							event.button === 0 &&
							! event.shiftKey &&
							getBlockEditingMode( clientId ) !== 'disabled'
						) {
							// Focus would go to the gallery and select that.
							event.preventDefault();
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
