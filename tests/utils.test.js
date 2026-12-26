/**
 * External dependencies
 */
import { describe, expect, it } from 'vitest';

/**
 * Internal dependencies
 */
import {
	addUploadedLogos,
	clampNumber,
	getImageStyle,
	getLayout,
	getItemStyle,
	getWrapperStyle,
	hasCrop,
	isMeasured,
	logosFromMedia,
	metricsFromDimensions,
	metricsFromNormalized,
} from '../src/utils';

describe( 'clampNumber', () => {
	it( 'clamps to the range instead of resetting to the fallback', () => {
		expect( clampNumber( 500, 8, 256, 48 ) ).toBe( 256 );
		expect( clampNumber( 2, 8, 256, 48 ) ).toBe( 8 );
		expect( clampNumber( 64, 8, 256, 48 ) ).toBe( 64 );
	} );

	it( 'uses the fallback for anything that is not a number', () => {
		expect( clampNumber( undefined, 8, 256, 48 ) ).toBe( 48 );
		expect( clampNumber( NaN, 8, 256, 48 ) ).toBe( 48 );
		expect( clampNumber( '64', 8, 256, 48 ) ).toBe( 48 );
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

	it( 'returns null for an unusable result', () => {
		expect( metricsFromNormalized( null ) ).toBeNull();
		expect(
			metricsFromNormalized( { normalizedWidth: 0, normalizedHeight: 0 } )
		).toBeNull();
	} );
} );

describe( 'styles', () => {
	it( 'has no item style for an unmeasured logo', () => {
		expect( isMeasured( { url: 'a.png' } ) ).toBe( false );
		expect( getItemStyle( { url: 'a.png' } ) ).toEqual( {} );
	} );

	it( 'sets the size multipliers and nudge on the item', () => {
		expect( getItemStyle( { w: 2, h: 0.5, dy: 0.05 } ) ).toEqual( {
			'--slg-w': 2,
			'--slg-h': 0.5,
			'--slg-dy': 0.05,
		} );
	} );

	it( 'scales and offsets the image so only the crop box shows', () => {
		const logo = { w: 2, h: 0.5, crop: [ 0.1, 0.25, 0.8, 0.4 ] };
		expect( hasCrop( logo ) ).toBe( true );
		expect( getImageStyle( logo ) ).toEqual( {
			width: '125%',
			height: '250%',
			left: '-12.5%',
			top: '-62.5%',
		} );
	} );

	it( 'ignores a malformed crop', () => {
		expect( hasCrop( { w: 1, h: 1, crop: [ 0, 0, 0, 1 ] } ) ).toBe( false );
		expect( hasCrop( { w: 1, h: 1, crop: [ 0, 0, 2, 1 ] } ) ).toBe( false );
		expect( hasCrop( { w: 1, h: 1, crop: 'nope' } ) ).toBe( false );
		expect( getImageStyle( { w: 1, h: 1, crop: 'nope' } ) ).toEqual( {} );
	} );

	it( 'leaves the small-screen size to the stylesheet unless set', () => {
		expect( getWrapperStyle( { baseSize: 60, gap: 20 } ) ).toEqual( {
			'--slg-size': '60px',
			'--slg-gap': '20px',
		} );
	} );

	it( 'scales the gap with an explicit small-screen size', () => {
		expect(
			getWrapperStyle( { baseSize: 60, gap: 20, baseSizeMobile: 30 } )
		).toEqual( {
			'--slg-size': '60px',
			'--slg-gap': '20px',
			'--slg-size-sm': '30px',
			'--slg-gap-sm': '10px',
		} );
	} );

	it( 'never widens the gap on small screens', () => {
		expect(
			getWrapperStyle( { baseSize: 40, gap: 20, baseSizeMobile: 80 } )[
				'--slg-gap-sm'
			]
		).toBe( '20px' );
	} );
} );

describe( 'logosFromMedia', () => {
	it( 'keeps the link and measurement of logos already in the block', () => {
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
			{ id: 2, url: 'b.png', alt: 'B' },
			{
				id: 1,
				url: 'a.png',
				alt: 'A, renamed',
				href: 'https://a.test',
				w: 2,
				h: 0.5,
			},
		] );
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
			{ id: 1, url: 'a.png', alt: 'A' },
			{ id: 2, url: 'b.png', alt: 'B', href: 'https://b.test' },
		] );
	} );

	it( 'skips a file that is still uploading', () => {
		expect(
			logosFromMedia( [
				{ url: 'blob:https://example.test/1' },
				{ id: 2, url: 'b.png', alt: 'B' },
			] )
		).toEqual( [ { id: 2, url: 'b.png', alt: 'B' } ] );
	} );

	it( 'accepts a single item and REST-shaped media, and skips empties', () => {
		expect(
			logosFromMedia( { id: 3, source_url: 'c.png', alt_text: 'C' } )
		).toEqual( [ { id: 3, url: 'c.png', alt: 'C' } ] );
		expect( logosFromMedia( [ null, { id: 4 } ] ) ).toEqual( [] );
	} );
} );

describe( 'addUploadedLogos', () => {
	const a = { id: 1, url: 'a.png', alt: 'A' };
	const b = { id: 2, url: 'b.png', alt: 'B' };
	const pending = { url: 'blob:https://example.test/1' };

	it( 'collects files that are reported one at a time, each only once', () => {
		const logos = [ [ pending ], [ b ], [ a ], [ b ] ].reduce(
			( current, media ) => addUploadedLogos( media, current ),
			[]
		);
		expect( logos ).toEqual( [ b, a ] );
	} );

	it( 'keeps the order of a list that fills up out of order', () => {
		const logos = [
			[ pending, b ],
			[ a, b ],
		].reduce(
			( current, media ) => addUploadedLogos( media, current ),
			[]
		);
		expect( logos ).toEqual( [ a, b ] );
	} );

	it( 'follows a file whose address changes after the upload', () => {
		const href = 'https://a.test';
		expect(
			addUploadedLogos(
				[ { ...a, url: 'a-scaled.png' } ],
				[ { ...a, href, w: 2, h: 0.5 }, b ]
			)
		).toEqual( [ { ...a, url: 'a-scaled.png', href }, b ] );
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
