/**
 * WordPress dependencies
 */
import { useEffect, useRef } from '@wordpress/element';

/**
 * Remember a value as it was when the window of the Media Library opened. The
 * window keeps showing what it was given then, and uploads can end meanwhile.
 *
 * @template T
 * @param {T} value
 * @return {{current: T}} The value at that time.
 */
export function useWhenLibraryOpened( value ) {
	const latest = useRef( value );
	const opened = useRef( value );
	useEffect( () => {
		latest.current = value;
	} );
	useEffect( () => {
		// Both media windows of WordPress set this class while they are open.
		const { body } = document;
		let wasOpen = body.classList.contains( 'modal-open' );
		const observer = new window.MutationObserver( () => {
			const isOpen = body.classList.contains( 'modal-open' );
			if ( isOpen && ! wasOpen ) {
				opened.current = latest.current;
			}
			wasOpen = isOpen;
		} );
		observer.observe( body, { attributeFilter: [ 'class' ] } );
		return () => observer.disconnect();
	}, [] );
	return opened;
}
