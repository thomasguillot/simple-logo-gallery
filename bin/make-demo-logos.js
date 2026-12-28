#!/usr/bin/env node
/**
 * Draws the made-up logos used by the demo site and the WordPress.org images
 * as SVGs in site/public/logos/ and demo/logos/, then measures them the way the
 * block's editor does and writes the result to site/src/data/logos.json.
 *
 * The logos are deliberately awkward as a set: different shapes, weights and
 * amounts of empty space around the artwork. Text is converted to outlines, so
 * the files look the same everywhere.
 *
 * Needs the Inter, DejaVu Serif and JetBrains Mono fonts installed (set
 * FONT_DIR if they are not under /usr/share/fonts), and Playwright with
 * Chromium for the measuring.
 *
 * Usage: node bin/make-demo-logos.js
 */

/* eslint-disable no-console -- command-line script. */

const fs = require( 'fs' );
const path = require( 'path' );
// eslint-disable-next-line import/no-extraneous-dependencies -- provided by @wordpress/scripts.
const { chromium } = require( 'playwright' );
const opentype = require( 'opentype.js' );

const root = path.join( __dirname, '..' );
const folders = [
	path.join( root, 'site', 'public', 'logos' ),
	path.join( root, 'demo', 'logos' ),
];
const fontDir = process.env.FONT_DIR || '/usr/share/fonts';

const font = ( file ) => {
	const buffer = fs.readFileSync( path.join( fontDir, file ) );
	return opentype.parse(
		buffer.buffer.slice(
			buffer.byteOffset,
			buffer.byteOffset + buffer.byteLength
		)
	);
};

const fonts = {
	black: font( 'opentype/inter/Inter-Black.otf' ),
	semibold: font( 'opentype/inter/Inter-SemiBold.otf' ),
	light: font( 'opentype/inter/Inter-Light.otf' ),
	extralight: font( 'opentype/inter/Inter-ExtraLight.otf' ),
	serif: font( 'truetype/dejavu/DejaVuSerif.ttf' ),
	serifBold: font( 'truetype/dejavu/DejaVuSerif-Bold.ttf' ),
	mono: font( 'truetype/jetbrains-mono/JetBrainsMono-Medium.ttf' ),
};

const n = ( value ) => Math.round( value * 10 ) / 10;

/**
 * Outline a line of text with its top-left ink corner at 0,0.
 *
 * @param {Object} face          An opentype.js font.
 * @param {string} string        The text.
 * @param {number} size          Font size.
 * @param {number} letterSpacing Extra space after each glyph.
 * @return {{d: string, width: number, height: number}} Path data and ink size.
 */
function outline( face, string, size, letterSpacing = 0 ) {
	const scale = size / face.unitsPerEm;
	const glyphs = face.stringToGlyphs( string );
	const paths = [];
	let x = 0;
	glyphs.forEach( ( glyph, index ) => {
		paths.push( glyph.getPath( x, 0, size ) );
		x += glyph.advanceWidth * scale + letterSpacing;
		if ( glyphs[ index + 1 ] ) {
			x += face.getKerningValue( glyph, glyphs[ index + 1 ] ) * scale;
		}
	} );

	const boxes = paths.map( ( p ) => p.getBoundingBox() );
	const x1 = Math.min( ...boxes.map( ( b ) => b.x1 ) );
	const y1 = Math.min( ...boxes.map( ( b ) => b.y1 ) );
	const x2 = Math.max( ...boxes.map( ( b ) => b.x2 ) );
	const y2 = Math.max( ...boxes.map( ( b ) => b.y2 ) );

	const d = paths
		.flatMap( ( p ) => p.commands )
		.map( ( c ) => {
			const px = ( v ) => n( v - x1 );
			const py = ( v ) => n( v - y1 );
			switch ( c.type ) {
				case 'M':
				case 'L':
					return `${ c.type }${ px( c.x ) } ${ py( c.y ) }`;
				case 'C':
					return `C${ px( c.x1 ) } ${ py( c.y1 ) } ${ px(
						c.x2
					) } ${ py( c.y2 ) } ${ px( c.x ) } ${ py( c.y ) }`;
				case 'Q':
					return `Q${ px( c.x1 ) } ${ py( c.y1 ) } ${ px(
						c.x
					) } ${ py( c.y ) }`;
				default:
					return 'Z';
			}
		} )
		.join( '' );

	return { d, width: x2 - x1, height: y2 - y1 };
}

const at = ( x, y, d, extra = '' ) =>
	`<path transform="translate(${ n( x ) } ${ n( y ) })${ extra }" d="${ d }"/>`;

const svg = ( width, height, body ) =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ width } ${ height }" width="${ width }" height="${ height }">${ body }</svg>\n`;

/**
 * A wordmark centered on its canvas.
 *
 * @param {number} width  Canvas width.
 * @param {number} height Canvas height.
 * @param {Object} text   Result of outline().
 * @return {string} SVG markup.
 */
function centered( width, height, text ) {
	return svg(
		width,
		height,
		at( ( width - text.width ) / 2, ( height - text.height ) / 2, text.d )
	);
}

const logos = {
	// Heavy wordmark with a lot of empty canvas around it.
	pinewave() {
		return centered( 520, 240, outline( fonts.black, 'Pinewave', 72, -3 ) );
	},

	// Very wide, very light.
	kettle() {
		return centered(
			640,
			120,
			outline( fonts.light, 'KETTLE & CO.', 40, 14 )
		);
	},

	// Square and solid.
	quillby() {
		const q = outline( fonts.serifBold, 'Q', 130 );
		return svg(
			220,
			220,
			`<circle cx="110" cy="110" r="100"/>` +
				at( 110 - q.width / 2, 114 - q.height / 2, q.d, '' ).replace(
					'<path',
					'<path fill="#fff"'
				)
		);
	},

	// A mark beside a slanted serif wordmark.
	halfmoon() {
		const text = outline( fonts.serif, 'Halfmoon', 64 );
		const total = 64 + 18 + text.width;
		const x = ( 460 - total ) / 2;
		return svg(
			460,
			200,
			`<path transform="translate(${ n(
				x
			) } 68)" d="M32 0a32 32 0 1 1 0 64 44 44 0 0 0 0-64z"/>` +
				`<g transform="translate(${ n( x + 82 + 8 ) } ${ n(
					100 - text.height / 2
				) }) skewX(-12)"><path d="${ text.d }"/></g>`
		);
	},

	// Two stacked lines: nearly square and dense.
	oddfellow() {
		const odd = outline( fonts.black, 'ODD', 78, -2 );
		const fellow = outline( fonts.black, 'FELLOW', 78, -2 );
		const gap = 12;
		const height = odd.height + gap + fellow.height;
		const x = ( 360 - fellow.width ) / 2;
		const y = ( 260 - height ) / 2;
		return svg(
			360,
			260,
			at( x, y, odd.d ) + at( x, y + odd.height + gap, fellow.d )
		);
	},

	// Thin strokes, pushed into a corner of an oversized canvas.
	nimbus() {
		return svg(
			520,
			300,
			at( 30, 44, outline( fonts.extralight, 'nimbus', 84, 2 ).d )
		);
	},

	// Tall: a mark stacked on a small label.
	tessel() {
		const label = outline( fonts.semibold, 'TESSEL', 26, 6 );
		return svg(
			180,
			320,
			`<path d="M90 42l48 95-48 95-48-95z"/>` +
				at( 90 - label.width / 2, 250, label.d )
		);
	},

	// Outlined box around monospaced type.
	marrow() {
		const text = outline( fonts.mono, 'marrow_', 44 );
		const width = text.width + 62;
		const x = ( 380 - width ) / 2;
		return svg(
			380,
			150,
			`<rect x="${ n( x ) }" y="30.5" width="${ n(
				width
			) }" height="89" fill="none" stroke="#000" stroke-width="5"/>` +
				at( x + 31, 75 - text.height / 2 + 2, text.d )
		);
	},
};

/**
 * Measure the logos in a browser with the same code the editor runs.
 *
 * @param {string[]} names Logo names.
 * @return {Promise<Object[]>} One entry per logo for site/src/data/logos.json.
 */
async function measure( names ) {
	const browser = await chromium.launch( {
		// Set CHROMIUM_PATH to use a browser Playwright didn't install itself.
		executablePath: process.env.CHROMIUM_PATH || undefined,
	} );
	const page = await browser.newPage();

	// Serve the repository at a made-up origin, so the page can import the
	// measuring code and load the logos without a web server.
	const types = { '.js': 'text/javascript', '.svg': 'image/svg+xml' };
	await page.route( 'http://slg.test/**', ( route ) => {
		const { pathname } = new URL( route.request().url() );
		if ( pathname === '/' ) {
			return route.fulfill( { contentType: 'text/html', body: '' } );
		}
		const file = path.join( root, pathname );
		if ( ! file.startsWith( root ) || ! fs.existsSync( file ) ) {
			return route.fulfill( { status: 404, body: '' } );
		}
		return route.fulfill( {
			contentType: types[ path.extname( file ) ] || 'text/plain',
			headers: { 'access-control-allow-origin': '*' },
			body: fs.readFileSync( file ),
		} );
	} );
	await page.goto( 'http://slg.test/' );

	const results = await page.evaluate( async ( logoNames ) => {
		const lib = '/node_modules/@sanity-labs/logo-soup/dist/core/index.js';
		const { createLogoSoup } = await import( lib );
		const metrics = '/src/metrics.js';
		const { REFERENCE_SIZE, metricsFromNormalized } = await import(
			metrics
		);

		const urls = logoNames.map(
			( name ) => `/site/public/logos/${ name }.svg`
		);
		const normalized = await new Promise( ( resolve, reject ) => {
			const engine = createLogoSoup();
			engine.subscribe( () => {
				const state = engine.getSnapshot();
				if ( state.status === 'ready' ) {
					resolve( state.normalizedLogos );
				} else if ( state.status === 'error' ) {
					reject( state.error );
				}
			} );
			engine.process( { logos: urls, baseSize: REFERENCE_SIZE } );
		} );

		return logoNames.map( ( name, index ) => ( {
			name,
			src: `logos/${ name }.svg`,
			...metricsFromNormalized(
				normalized.find( ( logo ) => logo.src === urls[ index ] )
			),
		} ) );
	}, names );

	await browser.close();
	return results;
}

( async () => {
	const names = Object.keys( logos );
	for ( const folder of folders ) {
		fs.mkdirSync( folder, { recursive: true } );
		for ( const name of names ) {
			fs.writeFileSync(
				path.join( folder, `${ name }.svg` ),
				logos[ name ]()
			);
		}
	}

	const measured = await measure( names );
	fs.writeFileSync(
		path.join( root, 'site', 'src', 'data', 'logos.json' ),
		JSON.stringify( measured, null, '\t' ) + '\n'
	);

	console.log(
		`Wrote ${ names.length } logos and site/src/data/logos.json. Copy new measurements into the pages and posts in demo/content/ and into src/example.js by hand.`
	);
} )();
