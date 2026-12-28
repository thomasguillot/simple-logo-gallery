/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useDispatch, useSelect } from '@wordpress/data';
import {
	createContext,
	useEffect,
	useLayoutEffect,
	useReducer,
	useRef,
	useState,
	useSyncExternalStore,
} from '@wordpress/element';

/**
 * Internal dependencies
 */
import { LogoPicture } from './logo/picture';
import { getItemClass, getItemStyle, isPublished } from './utils';

/** Tells the copies of a marquee which class has the duotone of a logo. */
export const DuotoneContext = createContext( () => {} );

/** Whether the gallery around a logo scrolls. */
export const ScrollingContext = createContext( false );

/** How long a second click can still belong to a double-click, in milliseconds. */
const DOUBLE_CLICK = 500;

const END_OF_PRESS = [ 'mouseup', 'dragend', 'drop' ];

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
 * Get the outermost element around a target that does not hold the gallery.
 *
 * @param {HTMLElement} target
 * @param {HTMLElement} gallery Element in the gallery.
 * @return {HTMLElement} The element.
 */
function getSibling( target, gallery ) {
	let element = target;
	while (
		element.parentElement &&
		! element.parentElement.contains( gallery )
	) {
		element = element.parentElement;
	}
	return element;
}

/**
 * Get what a second or third click at a place in a text selects.
 *
 * @param {string} text
 * @param {number} offset
 * @param {number} clicks
 * @return {number[]} Start and end.
 */
function getClickedText( text, offset, clicks ) {
	if ( clicks > 2 ) {
		return [ 0, text.length ];
	}
	const { index = 0, segment = '' } =
		new Intl.Segmenter( undefined, { granularity: 'word' } )
			.segment( text )
			.containing( Math.min( offset, text.length - 1 ) ) ?? {};
	return [ index, index + segment.length ];
}

/**
 * Whether the gallery is in use, but without a change while a mouse button is
 * down. The gallery changes its height with its selection, so what is under the
 * pointer moves away, and the second click of a double-click would land on
 * something else. It goes to what the first one hit.
 *
 * @param {boolean}          isInUse
 * @param {boolean}          canScroll Whether the logos scroll while it is not in use.
 * @param {HTMLElement|null} element   Element in the gallery.
 * @return {boolean} The value, as it was before the button went down.
 */
function useAfterPress( isInUse, canScroll, element ) {
	const { getBlockAttributes, getSelectionStart } =
		useSelect( blockEditorStore );
	const { selectionChange } = useDispatch( blockEditorStore );
	const [ , render ] = useReducer( ( count ) => count + 1, 0 );
	const held = useRef( null );
	const latest = useRef( isInUse );
	const pressed = useRef( null );
	const wasScrolling = useRef( false );
	const settled = held.current ?? isInUse;

	useLayoutEffect( () => {
		latest.current = isInUse;
		wasScrolling.current = canScroll && ! settled;
	} );

	useLayoutEffect( () => {
		// Keeps what was clicked in its place, as far as the page can be scrolled.
		const { block, time, top } = pressed.current ?? {};
		if ( canScroll && Date.now() - time < DOUBLE_CLICK ) {
			block.ownerDocument.defaultView.scrollBy( {
				top: block.getBoundingClientRect().top - top,
				behavior: 'instant',
			} );
		}
	}, [ canScroll, settled ] );

	useEffect( () => {
		const view = element?.ownerDocument.defaultView;
		if ( ! view ) {
			return;
		}
		const onMove = ( { buttons } ) => ! buttons && release();
		// No mouse moves arrive during a drag, so one without a button means
		// that a drag or a press ended out of sight.
		function release() {
			if ( pressed.current ) {
				const { top } = pressed.current.block.getBoundingClientRect();
				Object.assign( pressed.current, { time: Date.now(), top } );
			}
			held.current = null;
			render();
			END_OF_PRESS.forEach( ( type ) =>
				view.removeEventListener( type, release, true )
			);
			view.removeEventListener( 'mousemove', onMove );
		}
		const onClick = ( event ) => {
			const { button, clientX, clientY, detail, target, type } = event;
			const { block, isLogo, time, top, x, y } = pressed.current ?? {};
			const isAgain =
				detail > 1 ||
				// It has no number, and WordPress adds a paragraph on it.
				( type === 'pointerdown' &&
					Date.now() - time < DOUBLE_CLICK &&
					Math.hypot( clientX - x, clientY - y ) < 5 );
			if ( isAgain && block ) {
				const hasMoved =
					block.isConnected &&
					Math.abs( block.getBoundingClientRect().top - top ) > 1;
				if ( isLogo || hasMoved ) {
					if ( type !== 'pointerdown' ) {
						event.preventDefault();
					}
					event.stopImmediatePropagation();
					if ( type === 'mousedown' && ! isLogo ) {
						const { clientId, attributeKey, offset } =
							getSelectionStart();
						const text =
							getBlockAttributes( clientId )?.[ attributeKey ];
						if ( offset !== undefined && text?.toPlainText ) {
							selectionChange(
								clientId,
								attributeKey,
								...getClickedText(
									text.toPlainText(),
									offset,
									detail
								)
							);
						}
					}
				}
				return;
			}
			if ( type !== 'mousedown' ) {
				return;
			}
			pressed.current = null;
			if ( button === 0 && view.document.contains( target ) ) {
				pressed.current = {
					block: element.contains( target )
						? element.parentNode
						: getSibling( target, element ),
					isLogo: wasScrolling.current && element.contains( target ),
					x: clientX,
					y: clientY,
				};
				held.current = latest.current;
				END_OF_PRESS.forEach( ( name ) =>
					view.addEventListener( name, release, true )
				);
				view.addEventListener( 'mousemove', onMove );
			}
		};
		// The toolbar of the logo can open under the pointer, outside of the canvas.
		const views = new Set( [ view, window ] );
		const types = [
			'pointerdown',
			'mousedown',
			'mouseup',
			'click',
			'dblclick',
		];
		views.forEach( ( target ) =>
			types.forEach( ( type ) =>
				target.addEventListener( type, onClick, true )
			)
		);
		return () => {
			release();
			views.forEach( ( target ) =>
				types.forEach( ( type ) =>
					target.removeEventListener( type, onClick, true )
				)
			);
		};
	}, [ element, getBlockAttributes, getSelectionStart, selectionChange ] );

	return settled;
}

/**
 * Whether a marquee scrolls now. While it or one of its logos is selected, and
 * while a logo or a file is dragged over it, it shows all logos in rows. It does
 * so always for authors who ask for less motion.
 *
 * @param {Object}           props
 * @param {boolean}          props.canScroll  Whether the gallery is a marquee with logos.
 * @param {string}           props.clientId   Client ID of the gallery.
 * @param {HTMLElement|null} props.element    Element in the gallery.
 * @param {boolean}          props.isDragOver Whether something is dragged over it.
 * @return {boolean} True when it scrolls.
 */
export function useIsScrolling( { canScroll, clientId, element, isDragOver } ) {
	const isInUse = useSelect(
		( select ) => {
			const {
				hasSelectedInnerBlock,
				isBlockMultiSelected,
				isBlockSelected,
			} = select( blockEditorStore );
			return (
				isBlockSelected( clientId ) ||
				isBlockMultiSelected( clientId ) ||
				hasSelectedInnerBlock( clientId, true )
			);
		},
		[ clientId ]
	);
	const canMove = ! useReducedMotion() && canScroll;
	const isSettled = useAfterPress( isInUse, canMove, element );
	return canMove && ! isSettled && ! isDragOver;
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
		>
			{ shownLogos.map( ( { clientId, attributes } ) => (
				// The logo itself is there for the keyboard.
				// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
				<li
					key={ clientId }
					className={ [
						getItemClass( attributes ),
						attributes.isUploading && 'is-transient',
						attributes.className,
						duotones[ clientId ],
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
							// Until the logos are in rows, WordPress would scroll
							// the page to the real one, which can be out of sight.
							event.view.addEventListener(
								'mouseup',
								() => {
									// The browser would keep the text with the focus
									// in place, and not the gallery.
									list.ownerDocument.activeElement?.blur();
									selectBlock( clientId );
								},
								{ once: true }
							);
						}
					} }
				>
					<LogoPicture logo={ attributes } />
				</li>
			) ) }
		</ul>
	) );
}
