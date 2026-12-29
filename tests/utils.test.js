/**
 * External dependencies
 */
import { describe, expect, it } from 'vitest';

/**
 * Internal dependencies
 */
import {
	clampNumber,
	getBackground,
	getFileName,
	getImageStyle,
	getLayout,
	getItemStyle,
	getLogoAlt,
	getLogoLabel,
	getMarqueeStyle,
	getWrapperStyle,
	hasCrop,
	isMeasured,
	isMediaOf,
	logosFromMedia,
} from '../src/utils';
import {
	hasSolidEdges,
	metricsFromDimensions,
	metricsFromNormalized,
	hasOtherShape,
	isReplacedSince,
} from '../src/metrics';
import sizing from './fixtures/sizing.json';

const toCSS = ( style ) =>
	Object.entries( style )
		.map( ( [ property, value ] ) => `${ property }:${ value };` )
		.join( '' );

describe( 'clampNumber', () => {
	const setting = { default: 48, min: 8, max: 256 };

	it( 'clamps to the range instead of resetting to the default', () => {
		expect( clampNumber( 500, setting ) ).toBe( 256 );
		expect( clampNumber( 2, setting ) ).toBe( 8 );
		expect( clampNumber( 64, setting ) ).toBe( 64 );
	} );

	it( 'uses the default for anything that is not a number', () => {
		expect( clampNumber( undefined, setting ) ).toBe( 48 );
		expect( clampNumber( NaN, setting ) ).toBe( 48 );
		expect( clampNumber( '64', setting ) ).toBe( 48 );
		expect( clampNumber( '64', setting, 30 ) ).toBe( 30 );
	} );
} );

describe( 'metricsFromDimensions', () => {
	it( 'gives a wide and a tall image the same area', () => {
		const wide = metricsFromDimensions( 400, 100 );
		const tall = metricsFromDimensions( 100, 400 );
		expect( wide ).toEqual( { w: 2, h: 0.5 } );
		expect( tall ).toEqual( { w: 0.5, h: 2 } );
	} );

	it( 'returns null without usable dimensions', () => {
		expect( metricsFromDimensions( 0, 100 ) ).toBeNull();
		expect( metricsFromDimensions( undefined, undefined ) ).toBeNull();
	} );
} );

describe( 'metricsFromNormalized', () => {
	const normalized = {
		normalizedWidth: 2000,
		normalizedHeight: 500,
		originalWidth: 800,
		originalHeight: 400,
		contentBox: { x: 80, y: 100, width: 640, height: 160 },
		visualCenter: { x: 400, y: 188, offsetX: 0, offsetY: 8 },
	};

	it( 'stores sizes as multiples of the base size', () => {
		expect( metricsFromNormalized( normalized ) ).toMatchObject( {
			w: 2,
			h: 0.5,
		} );
	} );

	it( 'stores the crop as fractions of the image', () => {
		expect( metricsFromNormalized( normalized ).crop ).toEqual( [
			0.1, 0.25, 0.8, 0.4,
		] );
	} );

	it( 'stores the visual-center nudge as a fraction of the height', () => {
		expect( metricsFromNormalized( normalized ).dy ).toBe( 0.05 );
	} );

	it( 'leaves out a crop that removes nothing and a tiny nudge', () => {
		const metrics = metricsFromNormalized( {
			...normalized,
			contentBox: { x: 0, y: 0, width: 800, height: 400 },
			visualCenter: { x: 400, y: 201, offsetX: 0, offsetY: 1 },
		} );
		expect( metrics ).toEqual( { w: 2, h: 0.5 } );
	} );

	it( 'shows a logo on a solid background whole, sized by its artwork', () => {
		const { w, h, ...rest } = metricsFromNormalized( normalized, true );
		expect( rest ).toEqual( {} );
		expect( w * 0.8 ).toBeCloseTo( 2 );
		expect( h * 0.4 ).toBeCloseTo( 0.5 );
	} );

	it( 'limits a solid background with wide margins, in proportion', () => {
		const { w, h } = metricsFromNormalized(
			{
				...normalized,
				originalWidth: 800,
				originalHeight: 800,
				contentBox: { x: 360, y: 390, width: 80, height: 20 },
			},
			true
		);
		expect( { w, h } ).toEqual( { w: 3, h: 3 } );
	} );

	it( 'returns null for an unusable result', () => {
		expect( metricsFromNormalized( null ) ).toBeNull();
		expect(
			metricsFromNormalized( { normalizedWidth: 0, normalizedHeight: 0 } )
		).toBeNull();
	} );
} );

describe( 'hasSolidEdges', () => {
	const pixels = ( size, isOpaque ) =>
		Uint8ClampedArray.from( { length: size * size * 4 }, ( _, i ) => {
			const pixel = Math.floor( i / 4 );
			return isOpaque( pixel % size, Math.floor( pixel / size ) )
				? 255
				: 0;
		} );

	it( 'tells a background from transparent margins', () => {
		expect(
			hasSolidEdges(
				pixels( 20, () => true ),
				20,
				20
			)
		).toBe( true );
		const artwork = ( x, y ) => x > 2 && x < 17 && y > 2 && y < 17;
		expect( hasSolidEdges( pixels( 20, artwork ), 20, 20 ) ).toBe( false );
	} );

	it( 'accepts rounded corners', () => {
		const corners = ( x, y ) => ( x && x < 19 ) || ( y && y < 19 );
		expect( hasSolidEdges( pixels( 20, corners ), 20, 20 ) ).toBe( true );
	} );
} );

// tests/php/render-test.php reads the same fixtures.
describe( 'styles', () => {
	it.each( sizing.logos )( 'sizes $name', ( { logo, item, image } ) => {
		expect( toCSS( getItemStyle( logo ) ) ).toBe( item );
		expect( toCSS( getImageStyle( logo ) ) ).toBe( image );
		expect( isMeasured( logo ) ).toBe( item !== '' );
		expect( hasCrop( logo ) ).toBe( image !== '' );
	} );

	it.each( sizing.galleries )(
		'sizes a gallery with $name',
		( { attributes, style } ) => {
			expect( toCSS( getWrapperStyle( attributes ) ) ).toBe( style );
		}
	);

	it.each( sizing.marquees )(
		'times a marquee with $name',
		( { logos, attributes, style } ) => {
			const withUrl = logos.map( ( logo ) => ( {
				url: 'a.png',
				...logo,
			} ) );
			expect( toCSS( getMarqueeStyle( attributes, withUrl ) ) ).toBe(
				style
			);
		}
	);
} );

describe( 'getBackground', () => {
	it.each( sizing.backgrounds )(
		'reads $name',
		( { attributes, preset, background } ) => {
			const { backgroundColor } = attributes;
			const presetClass =
				backgroundColor && `has-${ backgroundColor }-background-color`;
			expect(
				getBackground( attributes, presetClass, preset ) ?? ''
			).toBe( background );
		}
	);
} );

describe( 'getFileName', () => {
	it( 'leaves out what WordPress adds to a name', () => {
		const names = [
			'https://cdn.example/media/a.png?v=2',
			'a-300x75.png',
			'a-scaled.jpg',
			'a-150x150-e1767225600123.webp',
		].map( getFileName );
		expect( names ).toEqual( [ 'a', 'a', 'a', 'a' ] );
		expect( getFileName( 'logo%C3%A9.png' ) ).toBe( 'logoé' );
		expect( getFileName( '100%.png' ) ).toBe( '100%' );
		expect( getFileName( undefined ) ).toBe( '' );
	} );
} );

describe( 'getLogoLabel', () => {
	const context = 'list-view';

	it( 'prefers the name of the block, then its alt text, then its file', () => {
		const logo = { url: 'https://example.org/quillby-300x75.png' };
		expect( getLogoLabel( logo, { context } ) ).toBe( 'quillby' );
		expect( getLogoLabel( { ...logo, alt: 'Quillby' }, { context } ) ).toBe(
			'Quillby'
		);
		expect(
			getLogoLabel(
				{ ...logo, alt: 'Quillby', metadata: { name: 'First' } },
				{ context }
			)
		).toBe( 'First' );
	} );

	it( 'leaves the title of the block to an empty logo and other places', () => {
		expect( getLogoLabel( {}, { context } ) ).toBeUndefined();
		expect(
			getLogoLabel( { alt: 'Quillby' }, { context: 'visual' } )
		).toBeUndefined();
	} );
} );

describe( 'isMediaOf', () => {
	const item = { source_url: 'https://example.org/2026/01/a-scaled.png' };

	it( 'accepts another size of the file and refuses another file', () => {
		expect( isMediaOf( item, 'https://example.org/a-150x150.png' ) ).toBe(
			true
		);
		expect( isMediaOf( item, 'https://example.org/b.png' ) ).toBe( false );
		expect( isMediaOf( undefined, 'https://example.org/a.png' ) ).toBe(
			false
		);
	} );
} );

describe( 'getLogoAlt', () => {
	const old = { id: 1, url: 'https://example.org/a.png', alt: 'Saved' };
	const own = { ...old, hasOwnAlt: true };
	const getItem = ( text, hasAlt = true ) => ( {
		source_url: 'https://example.org/2026/01/a.png',
		alt_text: text,
		simple_logo_gallery_has_alt: hasAlt,
	} );

	it( 'follows the Media Library for a logo saved before 1.6.0', () => {
		expect( getLogoAlt( old, getItem( 'Library' ) ) ).toBe( 'Library' );
		expect( getLogoAlt( old, getItem( '' ) ) ).toBe( '' );
		expect( getLogoAlt( old, getItem( '', false ) ) ).toBe( 'Saved' );
		expect( getLogoAlt( old, undefined ) ).toBe( 'Saved' );
		expect(
			getLogoAlt( old, {
				...getItem( 'Another image' ),
				source_url: 'https://example.org/b.png',
			} )
		).toBe( 'Saved' );
		expect( getLogoAlt( { url: old.url } ) ).toBe( '' );
	} );

	it( 'uses the text of the block, also an empty one, for a newer logo', () => {
		expect( getLogoAlt( own, getItem( 'Library' ) ) ).toBe( 'Saved' );
		expect( getLogoAlt( { ...own, alt: '' }, getItem( 'Library' ) ) ).toBe(
			''
		);
	} );
} );

describe( 'logosFromMedia', () => {
	it( 'keeps the link, text and measurement of logos already in the block', () => {
		const existing = [
			{
				id: 1,
				url: 'a.png',
				alt: 'A',
				href: 'https://a.test',
				w: 2,
				h: 0.5,
			},
		];
		const next = logosFromMedia(
			[
				{ id: 2, url: 'b.png', alt: 'B' },
				{ id: 1, url: 'a.png', alt: 'A, renamed' },
			],
			existing
		);
		expect( next ).toEqual( [
			{ id: 2, url: 'b.png', alt: 'B', hasOwnAlt: true },
			{
				id: 1,
				url: 'a.png',
				alt: 'A',
				href: 'https://a.test',
				w: 2,
				h: 0.5,
			},
		] );
	} );

	it( 'keeps a text that was typed or emptied in the block', () => {
		const typed = { id: 1, url: 'a.png', alt: 'Typed', hasOwnAlt: true };
		const emptied = { id: 2, url: 'b.png', alt: '', hasOwnAlt: true };
		expect(
			logosFromMedia(
				[
					{ id: 1, url: 'a.png', alt: 'A' },
					{ id: 2, url: 'b.png', alt: 'B' },
				],
				[ typed, emptied ]
			)
		).toEqual( [ typed, emptied ] );
	} );

	it( 'keeps every logo that uses a selected image', () => {
		const first = { id: 1, url: 'a.png', alt: 'A', href: 'https://a.test' };
		const second = { ...first, href: 'https://b.test' };
		const added = { id: 2, url: 'b.png', alt: 'B' };
		expect(
			logosFromMedia(
				[ { id: 1, url: 'a.png', alt: 'A' }, added ],
				[ first, second ]
			)
		).toEqual( [ first, second, { ...added, hasOwnAlt: true } ] );
	} );

	it( 'keeps the link but not the measurement when the file behind an ID changed', () => {
		const href = 'https://a.test';
		const next = logosFromMedia(
			[ { id: 1, url: 'a-v2.png', alt: 'A' } ],
			[ { id: 1, url: 'a.png', alt: 'A', href, w: 2, h: 0.5 } ]
		);
		expect( next ).toEqual( [
			{ id: 1, url: 'a-v2.png', alt: 'A', href },
		] );
	} );

	it( 'keeps logos the Media Library cannot return, ahead of the selection', () => {
		const next = logosFromMedia(
			[
				{ id: 1, url: 'a.png', alt: 'A' },
				{ id: 2, url: 'b.png', alt: 'B' },
			],
			[
				{ url: 'c.png', alt: 'C', href: 'https://c.test' },
				{ id: 3, url: 'd.png', alt: 'D' },
				{ url: 'b.png', alt: 'B', href: 'https://b.test' },
			]
		);
		expect( next ).toEqual( [
			{ url: 'c.png', alt: 'C', href: 'https://c.test' },
			{ id: 1, url: 'a.png', alt: 'A', hasOwnAlt: true },
			{ id: 2, url: 'b.png', alt: 'B', href: 'https://b.test' },
		] );
	} );

	it( 'keeps a logo whose ID is not its attachment here as it is', () => {
		const copied = {
			id: 1,
			url: 'c.png',
			alt: 'C',
			href: 'https://c.test',
		};
		expect(
			logosFromMedia(
				[ { id: 1, url: 'a.png', alt: 'A' } ],
				[ copied ],
				() => false
			)
		).toEqual( [
			copied,
			{ id: 1, url: 'a.png', alt: 'A', hasOwnAlt: true },
		] );
	} );

	it( 'keeps what the Media Library did not list where it was', () => {
		const a = { id: 1, url: 'a.png', alt: 'A' };
		const b = { id: 2, url: 'b.png', alt: 'B' };
		const text = { clientId: 'text' };
		const uploading = { blob: 'blob:1' };
		const replaced = { id: 3, url: 'c.png', blob: 'blob:2' };
		const named = { metadata: { name: 'Soon' } };
		const existing = [ text, a, uploading, named, b, replaced ];
		const added = { id: 3, url: 'c.png', alt: 'C', hasOwnAlt: true };
		const isListed = ( logo ) => logo === a || logo === b;
		const pick = ( ...media ) =>
			logosFromMedia( media, existing, isListed, isListed );

		expect( pick( a, b, added ) ).toEqual( [ ...existing, added ] );
		expect( pick( b, a ) ).toEqual( [
			text,
			b,
			replaced,
			a,
			uploading,
			named,
		] );
		expect( pick( b ) ).toEqual( [ text, uploading, named, b, replaced ] );
		expect( pick( a, b )[ 0 ] ).toBe( text );
	} );

	it( 'leaves the same logo in both of its places', () => {
		const a = { id: 1, url: 'a.png', alt: 'A' };
		const b = { id: 2, url: 'b.png', alt: 'B' };
		const again = { ...a, href: 'https://a.test' };
		const added = { id: 3, url: 'c.png', alt: 'C', hasOwnAlt: true };
		expect( logosFromMedia( [ a, b, added ], [ a, b, again ] ) ).toEqual( [
			a,
			b,
			again,
			added,
		] );
		expect( logosFromMedia( [ b ], [ a, b, again ] ) ).toEqual( [ b ] );
	} );

	it( 'keeps a logo that got its image after the window opened', () => {
		const a = { id: 1, url: 'a.png', alt: 'A' };
		const late = { id: 2, url: 'b.png', alt: 'B' };
		expect(
			logosFromMedia(
				[ a ],
				[ a, late ],
				() => true,
				( logo ) => logo === a
			)
		).toEqual( [ a, late ] );
	} );

	it( 'skips a file that is still uploading', () => {
		expect(
			logosFromMedia( [
				{ url: 'blob:https://example.test/1' },
				{ id: 2, url: 'b.png', alt: 'B' },
			] )
		).toEqual( [ { id: 2, url: 'b.png', alt: 'B', hasOwnAlt: true } ] );
	} );

	it( 'accepts a single item and REST-shaped media, and skips empties', () => {
		expect(
			logosFromMedia( { id: 3, source_url: 'c.png', alt_text: 'C' } )
		).toEqual( [ { id: 3, url: 'c.png', alt: 'C', hasOwnAlt: true } ] );
		expect( logosFromMedia( [ null, { id: 4 } ] ) ).toEqual( [] );
	} );
} );

describe( 'getLayout', () => {
	it( 'reads the layout setting', () => {
		expect( getLayout( { layout: 'marquee' } ) ).toBe( 'marquee' );
		expect( getLayout( { layout: 'row' } ) ).toBe( 'row' );
		expect( getLayout( { layout: 'wrap', singleRow: true } ) ).toBe(
			'wrap'
		);
	} );

	it( 'falls back to the "Keep on one row" toggle of older blocks', () => {
		expect( getLayout( { singleRow: true } ) ).toBe( 'row' );
		expect( getLayout( { singleRow: false } ) ).toBe( 'wrap' );
		expect( getLayout( {} ) ).toBe( 'wrap' );
		expect( getLayout( { layout: 'spin' } ) ).toBe( 'wrap' );
	} );
} );

describe( 'hasOtherShape', () => {
	// One file of 700 by 200 pixels with thin lines, in Chrome, Safari and Firefox.
	const chrome = {
		w: 3.518,
		h: 0.723,
		crop: [ 0.0229, 0.165, 0.9314, 0.67 ],
	};
	const safari = {
		w: 3.434,
		h: 0.706,
		crop: [ 0.0229, 0.165, 0.9314, 0.67 ],
	};
	const firefox = {
		w: 2.934,
		h: 0.807,
		crop: [ 0.0229, 0.205, 0.6129, 0.59 ],
	};

	it( 'accepts what browsers make of one file', () => {
		for ( const logo of [ chrome, safari, firefox ] ) {
			expect( hasOtherShape( logo, 700, 200 ) ).toBe( false );
		}
	} );

	it( 'notices a file of other proportions', () => {
		expect( hasOtherShape( chrome, 652, 134 ) ).toBe( true );
		expect( hasOtherShape( { w: 1, h: 1 }, 100, 90 ) ).toBe( true );
	} );

	it( 'allows for rounding in very thin artwork and small files', () => {
		const hairline = { w: 9.3, h: 0.0107, crop: [ 0.1, 0.5, 0.8, 0.0008 ] };
		expect( hasOtherShape( hairline, 2400, 2400 ) ).toBe( false );
		expect( hasOtherShape( { w: 10.95, h: 0.0913 }, 1000, 8 ) ).toBe(
			false
		);
	} );

	it( 'claims nothing about a file without a size', () => {
		expect( hasOtherShape( chrome, 0, 0 ) ).toBe( false );
	} );
} );

describe( 'isReplacedSince', () => {
	const minute = 60 * 1000;
	const day = 24 * 60 * minute;
	const post = 100 * day;
	const file = 110 * day;
	const replaced = { post, file, item: file + 1000, reply: 120 * day };

	it( 'notices a file that a plugin replaced after the post was saved', () => {
		expect( isReplacedSince( replaced ) ).toBe( true );
	} );

	it( 'finds no proof in a copied site or a restored backup', () => {
		// Every file is new, also after somebody changed the item.
		expect( isReplacedSince( { ...replaced, item: 90 * day } ) ).toBe(
			false
		);
		expect( isReplacedSince( { ...replaced, item: 105 * day } ) ).toBe(
			false
		);
	} );

	it( 'finds no proof when clocks differ, or a time is missing', () => {
		const near = post + 10 * minute;
		expect(
			isReplacedSince( { ...replaced, file: near, item: near } )
		).toBe( false );
		// A server that sends the present time.
		expect( isReplacedSince( { ...replaced, reply: file } ) ).toBe( false );
		for ( const key of Object.keys( replaced ) ) {
			expect( isReplacedSince( { ...replaced, [ key ]: NaN } ) ).toBe(
				false
			);
		}
	} );
} );
