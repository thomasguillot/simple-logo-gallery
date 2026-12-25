// Drives the demo's controls. The row itself is plain markup styled by
// block.css, the stylesheet the plugin ships.
( function () {
	const form = document.getElementById( 'controls' );
	const gallery = document.querySelector(
		'.wp-block-simple-logo-gallery-logo-gallery'
	);
	if ( ! form || ! gallery ) {
		return;
	}
	const items = gallery.querySelectorAll(
		'.wp-block-simple-logo-gallery__item'
	);

	function update() {
		const data = new FormData( form );
		const size = data.get( 'size' );
		const gap = data.get( 'gap' );
		const sameHeight = data.get( 'mode' ) === 'height';

		gallery.style.setProperty( '--slg-size', size + 'px' );
		gallery.style.setProperty( '--slg-gap', gap + 'px' );
		gallery.classList.toggle( 'is-single-row', data.has( 'row' ) );
		gallery.classList.toggle( 'is-same-height', sameHeight );
		// The plugin's own fallback for a logo with no measurements is to
		// show the whole file at the row's height.
		items.forEach( function ( item ) {
			item.classList.toggle( 'is-unmeasured', sameHeight );
		} );

		document.getElementById( 'size-out' ).textContent = size + 'px';
		document.getElementById( 'gap-out' ).textContent = gap + 'px';
	}

	form.addEventListener( 'input', update );
	update();
} )();
