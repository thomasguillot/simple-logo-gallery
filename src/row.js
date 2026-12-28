/**
 * Moves the row of a marquee in the editor.
 *
 * The CSS animation of the site moves the row, so its time is the place of the
 * row, and the loop has no end in either direction. All lists in the row look the
 * same, so the one with the real logos can take the place of a copy unseen.
 */

const DURATION = 300;
const EDGE = 60;

const frames = new WeakMap();
const places = new WeakMap();

const modulo = ( value, by ) => ( ( value % by ) + by ) % by;

const getList = ( viewport ) =>
	viewport.querySelector( ':scope > * > :not([aria-hidden])' );

/**
 * Measure a row.
 *
 * @param {HTMLElement} viewport Element that cuts the row off at its ends.
 * @return {Object|null} Its parts, or null when it does not scroll.
 */
function getRow( viewport ) {
	const track = viewport.firstElementChild;
	const animation = track
		.getAnimations()
		.find( ( { animationName } ) => animationName === 'slg-marquee' );
	if ( ! animation || track.children.length < 2 ) {
		return null;
	}
	const list = getList( viewport );
	const { getComputedStyle } = viewport.ownerDocument.defaultView;
	const { animationDirection, direction: order } = getComputedStyle( track );
	const { direction, width } = getComputedStyle( viewport );
	const { left, width: length } = track.getBoundingClientRect();
	const count = track.children.length;
	return {
		animation,
		count,
		list,
		half: length / 2,
		// The stylesheet for right-to-left sites turns the direction around.
		isLeftward:
			( animationDirection === 'reverse' ) === ( direction === 'rtl' ),
		isMirrored: order === 'rtl',
		duration: animation.effect.getComputedTiming().duration,
		slot: Math.round(
			( list.getBoundingClientRect().left - left ) / ( length / count )
		),
		start: viewport.getBoundingClientRect().left - left,
		step: length / count,
		width: parseFloat( width ),
	};
}

/**
 * Put the real logos at a place among the copies, which have the odd numbers.
 *
 * @param {Object} row  See getRow().
 * @param {number} slot Number of lists on its left.
 */
function setSlot( row, slot ) {
	const { count, isMirrored, list } = row;
	list.style.order = 2 * ( isMirrored ? count - 1 - slot : slot );
}

/**
 * Put the real logos where a copy is.
 *
 * @param {HTMLElement} list List of the real logos.
 * @param {HTMLElement} copy List of the copies.
 */
export function putListAt( list, copy ) {
	const order = Number( copy.style.order );
	list.style.order =
		order < Number( list.style.order ) ? order - 1 : order + 1;
}

/**
 * Scroll a row.
 *
 * @param {HTMLElement} viewport
 * @param {number}      distance Pixels, more than 0 to see what is on the right.
 */
function scrollRow( viewport, distance ) {
	const row = getRow( viewport );
	if ( ! row ) {
		return;
	}
	const { animation, count, duration, half, isLeftward, slot } = row;
	const sign = isLeftward ? 1 : -1;
	const now = modulo( animation.currentTime, duration );
	const time = now + ( ( sign * distance ) / half ) * duration;
	animation.currentTime = modulo( time, duration );
	// A turn moves the row by half its length, so the real logos move back.
	const turns = Math.floor( time / duration );
	if ( turns ) {
		setSlot( row, modulo( slot - ( sign * turns * count ) / 2, count ) );
	}
}

/**
 * Stop a row that is on its way to a logo.
 *
 * @param {HTMLElement} viewport
 */
export function stopRow( viewport ) {
	viewport.ownerDocument.defaultView.cancelAnimationFrame(
		frames.get( viewport )
	);
}

/**
 * Find the logo in the row that is the nearest to be seen whole.
 *
 * @param {Object}      row  See getRow().
 * @param {HTMLElement} item Element of the real logo.
 * @param {number}      edge Pixels to stay away from the ends.
 * @return {{slot: number, distance: number}} Place of the list, and how far to scroll.
 */
function findNearest( row, item, edge ) {
	const { count, start, step, width } = row;
	const size = item.offsetWidth;
	const margin = Math.max( 0, Math.min( edge, ( width - size ) / 2 ) );
	let nearest = { distance: Infinity };
	for ( let slot = -1; slot <= count; slot++ ) {
		const left = slot * step + item.offsetLeft - start;
		const distance =
			Math.min( 0, left - margin ) ||
			Math.max( 0, left + size + margin - width );
		if ( Math.abs( distance ) < Math.abs( nearest.distance ) ) {
			nearest = { slot: modulo( slot, count ), distance };
		}
	}
	return nearest;
}

const getItem = ( { list }, clientId ) =>
	list.querySelector( `:scope > [data-block="${ clientId }"]` );

const getEdge = ( viewport ) =>
	parseFloat(
		viewport.ownerDocument.defaultView
			.getComputedStyle( viewport.parentNode )
			.getPropertyValue( '--slg-fade' )
	) || 0;

/**
 * Take the fade off while the selected logo is in it.
 *
 * @param {HTMLElement} viewport
 * @param {string|null} clientId Client ID of the selected logo.
 */
export function clearEdges( viewport, clientId ) {
	const row = getRow( viewport );
	const item = row && clientId && getItem( row, clientId );
	const left = item && row.slot * row.step + item.offsetLeft - row.start;
	const edge = getEdge( viewport );
	const isInFade =
		item &&
		left + item.offsetWidth > 0 &&
		left < row.width &&
		( left < edge - 1 || left + item.offsetWidth > row.width - edge + 1 );
	viewport.style.setProperty( '--slg-fade', isInFade ? '0px' : null );
}

/**
 * Scroll a row by hand, and let the selected logo come back at the other end.
 *
 * @param {HTMLElement} viewport
 * @param {number}      distance Pixels, more than 0 to see what is on the right.
 * @param {string|null} clientId Client ID of the selected logo.
 */
export function scrollByHand( viewport, distance, clientId ) {
	stopRow( viewport );
	scrollRow( viewport, distance );
	const row = getRow( viewport );
	const item = row && clientId && getItem( row, clientId );
	if ( item ) {
		const left = row.slot * row.step + item.offsetLeft - row.start;
		if ( left + item.offsetWidth < 0 || left > row.width ) {
			setSlot( row, findNearest( row, item, 0 ).slot );
		}
	}
	clearEdges( viewport, clientId );
}

/**
 * Scroll a row until a logo shows whole.
 *
 * @param {HTMLElement} viewport
 * @param {string|null} clientId Client ID of the logo, or null for none.
 */
export function bringIntoView( viewport, clientId ) {
	stopRow( viewport );
	clearEdges( viewport, null );
	const row = getRow( viewport );
	const item = row && clientId && getItem( row, clientId );
	if ( ! item ) {
		return;
	}
	// WordPress scrolls the page to a block that is out of sight, also when it is
	// only out of the row.
	item.scrollIntoView = ( options ) =>
		viewport.scrollIntoView( { ...options, block: 'nearest' } );

	const { slot, distance } = findNearest( row, item, getEdge( viewport ) );
	setSlot( row, slot );
	if ( ! distance ) {
		return;
	}
	const { performance, requestAnimationFrame } =
		viewport.ownerDocument.defaultView;
	const start = performance.now();
	let done = 0;
	const move = () => {
		const part = Math.min( 1, ( performance.now() - start ) / DURATION );
		const next = distance * ( 1 - ( 1 - part ) ** 3 );
		scrollRow( viewport, next - done );
		done = next;
		if ( part < 1 ) {
			frames.set( viewport, requestAnimationFrame( move ) );
		} else {
			clearEdges( viewport, clientId );
		}
	};
	move();
}

/**
 * Move a row under a logo that is dragged. WordPress keeps that logo at the
 * pointer, so it has to stay where it is.
 *
 * @param {HTMLElement} viewport
 * @param {() => void}  move
 */
function moveUnderDrag( viewport, move ) {
	const list = getList( viewport );
	const { left } = list.getBoundingClientRect();
	move( list );
	const moved = list.getBoundingClientRect().left - left;
	list.style.setProperty(
		'--slg-dragged',
		`${ getDragged( list ) - moved }px`
	);
}

/**
 * Get how far the dragged logo has been moved to stay at the pointer.
 *
 * @param {HTMLElement} list List of the real logos.
 * @return {number} Pixels.
 */
export const getDragged = ( list ) =>
	parseFloat( list.style.getPropertyValue( '--slg-dragged' ) ) || 0;

/**
 * Follow a drag: put the real logos under the pointer, where WordPress shows its
 * line, and scroll while the pointer is at one of the ends.
 *
 * @param {HTMLElement} viewport
 * @param {HTMLElement} item     Element of the logo at the pointer.
 * @param {number}      x        Place of the pointer.
 */
export function followDrag( viewport, item, x ) {
	if ( item.dataset.logo ) {
		moveUnderDrag( viewport, ( list ) =>
			putListAt( list, item.parentNode )
		);
	}
	const { left, right } = viewport.getBoundingClientRect();
	const depth =
		Math.min( 0, x - left - EDGE ) || Math.max( 0, x - right + EDGE );
	stopRow( viewport );
	viewport.style.setProperty( '--slg-fade', '0px' );
	if ( ! depth ) {
		return;
	}
	const { performance, requestAnimationFrame } =
		viewport.ownerDocument.defaultView;
	// The browser reports a drag all the time, also when the pointer rests.
	const end = performance.now() + 500;
	const move = () => {
		moveUnderDrag( viewport, () =>
			scrollRow( viewport, ( depth / EDGE ) * 8 )
		);
		if ( performance.now() < end ) {
			frames.set( viewport, requestAnimationFrame( move ) );
		}
	};
	frames.set( viewport, requestAnimationFrame( move ) );
}

/**
 * End a drag.
 *
 * @param {HTMLElement} viewport
 */
export function endDrag( viewport ) {
	stopRow( viewport );
	clearEdges( viewport, null );
	getList( viewport ).style.removeProperty( '--slg-dragged' );
}

/**
 * Keep the place of a row when the length or the direction of its loop changes.
 *
 * @param {HTMLElement} viewport
 */
export function keepPlace( viewport ) {
	const row = getRow( viewport );
	if ( ! row ) {
		places.delete( viewport );
		return;
	}
	const { animation, count, duration, isLeftward, slot } = row;
	const before = places.get( viewport );
	places.set( viewport, { duration, isLeftward } );
	if ( before ) {
		const part = modulo( animation.currentTime / before.duration, 1 );
		animation.currentTime =
			duration * ( before.isLeftward === isLeftward ? part : 1 - part );
	}
	setSlot( row, Math.min( slot, count - 1 ) );
}
