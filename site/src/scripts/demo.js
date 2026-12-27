// Drives the page's two demo rows. The rows themselves are plain markup
// styled by src/style.scss, the stylesheet the plugin ships.
( function () {
	const ITEM = '.wp-block-simple-logo-gallery__item';
	const reduce = window.matchMedia(
		'(prefers-reduced-motion: reduce)'
	).matches;

	// Where a logo's artwork is on screen, whichever mode it is in. In
	// "same height" mode the whole file shows, so the artwork is the
	// cropped part of the image.
	function artwork( item ) {
		if ( ! item.classList.contains( 'is-unmeasured' ) ) {
			return item.firstElementChild.getBoundingClientRect();
		}
		const image = item.querySelector( 'img' ).getBoundingClientRect();
		const [ x, y, w, h ] = item.dataset.crop.split( ' ' ).map( Number );
		return {
			left: image.left + x * image.width,
			top: image.top + y * image.height,
			width: w * image.width,
			height: h * image.height,
		};
	}

	// Switches a row between "same height" and balanced, and moves each
	// logo from where it was to where it now is. Only transform animates,
	// and a switch made mid-flight starts from wherever the logo has got to.
	function setBalanced( gallery, balanced ) {
		const items = Array.from( gallery.querySelectorAll( ITEM ) );
		const first = items.map( artwork );
		items.forEach( ( item ) =>
			item.getAnimations().forEach( ( a ) => a.cancel() )
		);
		gallery.classList.toggle( 'is-same-height', ! balanced );
		items.forEach( ( item ) =>
			item.classList.toggle( 'is-unmeasured', ! balanced )
		);
		const last = items.map( artwork );
		items.forEach( ( item, i ) => {
			const a = first[ i ];
			const b = last[ i ];
			const box = item.getBoundingClientRect();
			const dx = a.left + a.width / 2 - ( b.left + b.width / 2 );
			const dy = a.top + a.height / 2 - ( b.top + b.height / 2 );
			item.style.transformOrigin = `${
				b.left + b.width / 2 - box.left
			}px ${ b.top + b.height / 2 - box.top }px`;
			item.animate(
				reduce
					? [ { opacity: 0 }, { opacity: 1 } ]
					: [
							{
								transform: `translate(${ dx }px,${ dy }px) scale(${
									a.height / b.height
								})`,
							},
							{ transform: 'none' },
						],
				{
					duration: reduce ? 200 : 760,
					delay: reduce ? 0 : i * 40,
					easing: 'cubic-bezier(0.77, 0, 0.175, 1)',
					fill: 'backwards',
				}
			);
		} );
	}

	// First screen: the row loads the way it looks without the plugin,
	// then settles. The page's inline script has already set that state.
	const hero = document.getElementById( 'hero-row' );
	const byHeight = document.getElementById( 'mode-height' );
	const byBalance = document.getElementById( 'mode-balanced' );
	if ( hero && byHeight && byBalance ) {
		const set = ( balanced ) => {
			setBalanced( hero, balanced );
			byHeight.setAttribute( 'aria-pressed', String( ! balanced ) );
			byBalance.setAttribute( 'aria-pressed', String( balanced ) );
		};
		byHeight.addEventListener( 'click', () => set( false ) );
		byBalance.addEventListener( 'click', () => set( true ) );
		if ( hero.classList.contains( 'is-same-height' ) ) {
			window.addEventListener( 'load', () =>
				setTimeout( () => {
					if ( byBalance.getAttribute( 'aria-pressed' ) === 'true' ) {
						set( true );
					}
				}, 650 )
			);
		}
	}

	// Each section settles in once, as it arrives. In the measured sheet
	// the lines then draw and the figures count up.
	const sheet = document.getElementById( 'sheet' );
	const draw = () => {
		sheet.classList.add( 'is-drawn' );
		if ( reduce ) {
			return;
		}
		sheet.querySelectorAll( '[data-n]' ).forEach( ( el, i ) => {
			const to = Number( el.dataset.n );
			const start = performance.now() + Math.floor( i / 2 ) * 40;
			const tick = ( now ) => {
				const p = Math.min( 1, Math.max( 0, ( now - start ) / 760 ) );
				el.textContent = ( to * ( 1 - ( 1 - p ) ** 4 ) ).toFixed( 2 );
				if ( p < 1 ) {
					window.requestAnimationFrame( tick );
				}
			};
			tick( performance.now() );
		} );
	};
	const arrive = ( section ) => {
		section.classList.add( 'is-in' );
		if ( sheet && section.contains( sheet ) ) {
			setTimeout( draw, reduce ? 0 : 320 );
		}
	};
	const sections = document.querySelectorAll( 'main > section' );
	if ( 'IntersectionObserver' in window ) {
		const observer = new window.IntersectionObserver(
			( entries ) =>
				entries.forEach( ( entry ) => {
					if ( entry.isIntersecting ) {
						observer.unobserve( entry.target );
						arrive( entry.target );
					}
				} ),
			// A share of the section would never be on screen when the page is
			// zoomed far enough, so measure from the edge of the window.
			{ rootMargin: '0px 0px -10% 0px' }
		);
		sections.forEach( ( section ) => observer.observe( section ) );
	} else {
		sections.forEach( arrive );
	}

	// The chevron glides to the next screen instead of jumping. Snapping is
	// off while it moves, so the browser doesn't fight the animation.
	const more = document.querySelector( '.more' );
	const next = document.getElementById( 'measure' );
	if ( more && next && ! reduce ) {
		more.addEventListener( 'click', ( event ) => {
			event.preventDefault();
			const root = document.documentElement;
			const from = window.scrollY;
			const distance = next.getBoundingClientRect().top;
			const start = performance.now();
			const stop = () => {
				root.style.scrollSnapType = '';
				window.removeEventListener( 'wheel', cancel );
				window.removeEventListener( 'touchstart', cancel );
			};
			let cancelled = false;
			const cancel = () => {
				cancelled = true;
				stop();
			};
			// Ease in and out: the page is moving, not arriving.
			const ease = ( p ) =>
				p < 0.5 ? 4 * p ** 3 : 1 - ( -2 * p + 2 ) ** 3 / 2;
			const step = ( now ) => {
				if ( cancelled ) {
					return;
				}
				const p = Math.min( 1, ( now - start ) / 1100 );
				window.scrollTo( 0, from + distance * ease( p ) );
				if ( p < 1 ) {
					window.requestAnimationFrame( step );
				} else {
					stop();
					next.focus( { preventScroll: true } );
				}
			};
			root.style.scrollSnapType = 'none';
			window.addEventListener( 'wheel', cancel, { passive: true } );
			window.addEventListener( 'touchstart', cancel, { passive: true } );
			window.requestAnimationFrame( step );
		} );
	}

	// The bench: size, spacing and layout controls.
	const form = document.getElementById( 'controls' );
	const bench = document.getElementById( 'try-row' );
	const layouts = document.getElementById( 'layout' );
	if ( form && bench && layouts ) {
		// The plugin works these two out in PHP: the width of one list of
		// logos, and from it the time one loop takes at 40px a second.
		const MARQUEE_SPEED = 40;
		const MARQUEE_REPEAT = 2;
		const widths = Array.from(
			bench.querySelectorAll(
				'.wp-block-simple-logo-gallery__list[role="list"] > li'
			),
			( item ) => parseFloat( item.style.getPropertyValue( '--slg-w' ) )
		);
		const units = widths.reduce( ( sum, w ) => sum + w, 0 );
		let layout = 'wrap';

		const update = () => {
			const data = new FormData( form );
			const size = Number( data.get( 'size' ) );
			const gap = Number( data.get( 'gap' ) );
			const listWidth = units * size + widths.length * gap;
			bench.style.setProperty( '--slg-size', size + 'px' );
			bench.style.setProperty( '--slg-gap', gap + 'px' );
			bench.style.setProperty(
				'--slg-marquee-duration',
				(
					Math.max( 1200, MARQUEE_REPEAT * listWidth ) / MARQUEE_SPEED
				).toFixed( 2 ) + 's'
			);
			bench.classList.toggle( 'is-single-row', layout === 'row' );
			bench.classList.toggle( 'is-layout-marquee', layout === 'marquee' );
			document.getElementById( 'size-out' ).textContent = size + 'px';
			document.getElementById( 'gap-out' ).textContent = gap + 'px';
		};
		layouts.addEventListener( 'click', ( event ) => {
			const button = event.target.closest( 'button' );
			if ( ! button ) {
				return;
			}
			layout = button.value;
			layouts.querySelectorAll( 'button' ).forEach( ( other ) => {
				other.setAttribute(
					'aria-pressed',
					String( other === button )
				);
			} );
			update();
		} );
		form.addEventListener( 'input', update );
		update();
	}
} )();
