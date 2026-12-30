/**
 * WordPress dependencies
 */
import { useEffect, useRef } from '@wordpress/element';

/**
 * Get what the window of the Media Library holds of a gallery. It asks the
 * server for the images that the gallery has, and starts empty.
 *
 * @param {number[]} ids Attachment IDs that the window was given.
 * @return {Object|undefined} Collection of images, unless another window is open.
 */
function getCollection( ids ) {
	const collection = window.wp?.media?.frame?.states
		?.get( 'gallery-edit' )
		?.get( 'library' );
	return String( collection?.props?.get( 'post__in' ) ) === String( ids )
		? collection
		: undefined;
}

/**
 * Follow which logos the window of the Media Library has shown, and put those
 * that arrive late where the gallery has them.
 *
 * On a slow connection somebody can choose new images, or be done, before the
 * window has those of the gallery. WordPress then puts them behind the new ones,
 * or leaves them out. An image is moved here only when it arrives. Any other
 * order was made by somebody, and an image that has never arrived was not taken
 * out by anybody.
 *
 * @param {{clientId: string, id: number}[]} listed Logos that the window is given, in order.
 * @return {{isGiven: function(string): boolean, hasShown: function(string): boolean}} Whether
 *         the window was given a logo when it opened, and whether it has shown it.
 */
export function useLibraryWindow( listed ) {
	const latest = useRef( listed );
	const given = useRef( listed );
	const shown = useRef( null );
	useEffect( () => {
		latest.current = listed;
	} );

	useEffect( () => {
		let stop = () => {};
		const start = () => {
			given.current = latest.current;
			shown.current = null;
			const ids = given.current.map( ( { id } ) => id );
			const collection = getCollection( ids );
			if ( ! collection ) {
				return;
			}
			const seen = new Set(
				ids.filter( ( id ) => collection.get( id ) )
			);
			shown.current = seen;

			const place = () => {
				const late = [ ...new Set( ids ) ].filter(
					( id ) => ! seen.has( id ) && collection.get( id )
				);
				if ( ! late.length ) {
					return;
				}
				const order = collection
					.map( ( { id } ) => id )
					.filter( ( id ) => ! late.includes( id ) );
				for ( const id of late ) {
					seen.add( id );
					const before = ids
						.slice( 0, ids.indexOf( id ) )
						.findLast( ( other ) => order.includes( other ) );
					order.splice( order.indexOf( before ) + 1, 0, id );
				}
				collection.reset( order.map( ( id ) => collection.get( id ) ) );
			};
			collection.on( 'update', place );
			stop = () => collection.off( 'update', place );
		};

		// Both media windows of WordPress set this class while they are open.
		const { body } = document;
		let wasOpen = body.classList.contains( 'modal-open' );
		const observer = new window.MutationObserver( () => {
			const isOpen = body.classList.contains( 'modal-open' );
			if ( isOpen !== wasOpen ) {
				stop();
				if ( isOpen ) {
					start();
				}
			}
			wasOpen = isOpen;
		} );
		observer.observe( body, { attributeFilter: [ 'class' ] } );
		return () => {
			observer.disconnect();
			stop();
		};
	}, [] );

	const find = ( clientId ) =>
		given.current.find( ( logo ) => logo.clientId === clientId );
	return {
		isGiven: ( clientId ) => !! find( clientId ),
		hasShown: ( clientId ) => {
			const logo = find( clientId );
			return !! logo && ( shown.current?.has( logo.id ) ?? true );
		},
	};
}
