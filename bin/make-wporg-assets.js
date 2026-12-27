#!/usr/bin/env node
/**
 * Draws the WordPress.org listing images into .wordpress-org/: the icon, both
 * banner sizes, and the first screenshot (the before/after comparison). The
 * other screenshots are captures of a real site and are not generated here.
 *
 * The logo rows use the plugin's own stylesheet, so run `npm run build` first.
 * Needs Playwright with Chromium.
 *
 * Usage: node bin/make-wporg-assets.js
 */

/* eslint-disable no-console -- command-line script. */

const fs = require( 'fs' );
const path = require( 'path' );
// eslint-disable-next-line import/no-extraneous-dependencies -- provided by @wordpress/scripts.
const { chromium } = require( 'playwright' );

const root = path.join( __dirname, '..' );
const out = path.join( root, '.wordpress-org' );
const site = path.join( root, 'site' );

const DARK = '#101010';
const LIGHT = '#fff';

const blockCss = fs.readFileSync(
	path.join( root, 'build', 'style-index.css' ),
	'utf8'
);
const logos = JSON.parse(
	fs.readFileSync( path.join( site, 'src', 'data', 'logos.json' ), 'utf8' )
);

const dataUri = ( file ) =>
	`data:image/svg+xml;base64,${ fs
		.readFileSync( path.join( site, 'public', file ) )
		.toString( 'base64' ) }`;

/**
 * The block's markup for a set of logos, as the plugin prints it.
 *
 * @param {Object[]} items Logos from site/src/data/logos.json.
 * @param {number}   size  Base size in pixels.
 * @param {number}   gap   Gap in pixels.
 * @return {string} HTML.
 */
function gallery( items, size, gap ) {
	const lis = items
		.map( ( logo ) => {
			const [ x, y, w, h ] = logo.crop || [ 0, 0, 1, 1 ];
			const img = `width:${ 100 / w }%;height:${ 100 / h }%;left:${
				( -100 * x ) / w
			}%;top:${ ( -100 * y ) / h }%`;
			return `<li class="wp-block-simple-logo-gallery__item" style="--slg-w:${
				logo.w
			};--slg-h:${ logo.h };--slg-dy:${
				logo.dy || 0
			};--slg-bleed:${ Math.sqrt(
				( logo.w * logo.h ) / ( w * h * 2048 )
			) }"><span class="wp-block-simple-logo-gallery__logo is-cropped"><img class="wp-block-simple-logo-gallery__image" src="${ dataUri(
				logo.src
			) }" style="${ img }" alt=""></span></li>`;
		} )
		.join( '' );
	return `<div class="wp-block-simple-logo-gallery-logo-gallery" style="--slg-size:${ size }px;--slg-gap:${ gap }px"><ul class="wp-block-simple-logo-gallery__list">${ lis }</ul></div>`;
}

/**
 * The same logos the usual way: every image at one height.
 *
 * @param {Object[]} items  Logos from site/src/data/logos.json.
 * @param {number}   height Image height in pixels.
 * @param {number}   gap    Gap in pixels.
 * @return {string} HTML.
 */
function sameHeight( items, height, gap ) {
	return `<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:${ gap }px">${ items
		.map(
			( logo ) =>
				`<img src="${ dataUri(
					logo.src
				) }" style="height:${ height }px;display:block" alt="">`
		)
		.join( '' ) }</div>`;
}

const pick = ( ...names ) =>
	names.map( ( name ) => logos.find( ( logo ) => logo.name === name ) );

const base = `
	*{box-sizing:border-box}
	html,body{margin:0}
	@font-face{font-family:"Bricolage Grotesque";font-weight:200 800;src:url(data:font/woff2;base64,${ fs
		.readFileSync(
			path.join( site, 'public', 'fonts', 'bricolage-grotesque.woff2' )
		)
		.toString( 'base64' ) }) format("woff2")}
	body{font-family:"Bricolage Grotesque",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
	.dark{background:${ DARK };color:${ LIGHT }}
	.dark img{filter:invert(1)}
	${ blockCss }
`;

// The mark: the block's own icon (src/icon.js), enlarged from its 24px grid.
const mark = ( color ) => `
	<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="100%" height="100%">
		<rect width="256" height="256" fill="${ DARK }"/>
		<g transform="translate(20 20) scale(9)" fill="none" stroke="${ color }" stroke-width="1.5" stroke-linejoin="round">
			<circle cx="10" cy="10" r="5.25"/>
			<path d="M4.98 11.56 7.62 10l2.74.97 2.36-1.69s1.58.66 2.5 1.32"/>
			<path fill="${ color }" stroke="none" d="M17.44 9.09A6 6 0 1 1 9.09 17.44A7.5 7.5 0 0 0 11.08 17.42A4.5 4.5 0 0 0 17.42 11.08A7.5 7.5 0 0 0 17.44 9.09Z"/>
		</g>
	</svg>`;

const banner = ( scale ) => `
	<div class="dark" style="width:${ 772 * scale }px;height:${
		250 * scale
	}px;display:flex;align-items:center;gap:${ 40 * scale }px;padding:0 ${
		48 * scale
	}px;overflow:hidden">
		<div style="flex:0 0 ${ 320 * scale }px">
			<div style="font-weight:600;font-size:${ 34 * scale }px;line-height:1.05;letter-spacing:-0.03em">Simple Logo Gallery</div>
			<div style="margin-top:${ 12 * scale }px;font-weight:500;font-size:${
				15 * scale
			}px;line-height:1.35;opacity:.5;text-wrap:balance">Logos that look balanced next to each other.</div>
		</div>
		<div style="flex:1 1 auto;min-width:0">${ gallery(
			pick(
				'pinewave',
				'quillby',
				'tessel',
				'halfmoon',
				'oddfellow',
				'marrow'
			),
			34 * scale,
			22 * scale
		) }</div>
	</div>`;

const comparison = () => {
	const label = ( text ) =>
		`<div style="font-weight:500;font-size:17px;opacity:.6;margin-bottom:36px">${ text }</div>`;
	return `
	<div style="width:1280px;height:480px;padding:0 32px;display:grid;align-content:center;gap:48px;background:#fcfcfc;color:${ DARK }">
		<div>${ label( 'Every logo at the same height' ) }${ sameHeight(
			logos,
			56,
			24
		) }</div>
		<div style="border-top:1px solid #0000001a;padding-top:48px">${ label(
			'Simple Logo Gallery'
		) }${ gallery( logos, 56, 32 ) }</div>
	</div>`;
};

const shots = [
	{ file: 'icon-256x256.png', width: 256, height: 256, html: mark( LIGHT ) },
	{ file: 'icon-128x128.png', width: 128, height: 128, html: mark( LIGHT ) },
	{ file: 'banner-772x250.png', width: 772, height: 250, html: banner( 1 ) },
	{
		file: 'banner-1544x500.png',
		width: 1544,
		height: 500,
		html: banner( 2 ),
	},
	{
		file: 'screenshot-1.png',
		width: 1280,
		height: 480,
		html: comparison(),
	},
];

( async () => {
	fs.mkdirSync( out, { recursive: true } );
	fs.writeFileSync(
		path.join( out, 'icon.svg' ),
		mark( LIGHT )
			.replace( ' width="100%" height="100%"', '' )
			.replace( /\n\t+/g, '\n' )
			.trim() + '\n'
	);

	const browser = await chromium.launch( {
		// Set CHROMIUM_PATH to use a browser Playwright didn't install itself.
		executablePath: process.env.CHROMIUM_PATH || undefined,
	} );

	for ( const shot of shots ) {
		const page = await browser.newPage( {
			viewport: { width: shot.width, height: shot.height },
			deviceScaleFactor: 1,
		} );
		await page.setContent(
			`<style>${ base }</style><body>${ shot.html }</body>`
		);
		await page.evaluate( () =>
			document.fonts.load( '600 34px "Bricolage Grotesque"' )
		);
		await page.screenshot( { path: path.join( out, shot.file ) } );
		await page.close();
	}

	await browser.close();
	console.log( `Wrote ${ shots.length + 1 } files to ${ out }` );
} )();
