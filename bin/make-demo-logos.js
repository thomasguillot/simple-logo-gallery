#!/usr/bin/env node
/**
 * Draws the made-up logos used by the demo site, the WordPress.org
 * screenshots and local testing, as transparent PNGs in site/logos/.
 *
 * They are deliberately awkward as a set: different shapes, weights and
 * amounts of empty space around the artwork. Needs Playwright with Chromium
 * and the Inter, DejaVu Serif and JetBrains Mono fonts.
 *
 * Usage: node bin/make-demo-logos.js
 */

/* eslint-disable no-console -- command-line script. */
const path = require( 'path' );
// eslint-disable-next-line import/no-extraneous-dependencies -- provided by @wordpress/scripts.
const { chromium } = require( 'playwright' );

const out = path.join( __dirname, '..', 'site', 'logos' );

// Each logo: canvas size in CSS pixels, and the markup drawn inside it.
const logos = {
	pinewave: {
		w: 520,
		h: 240,
		html: `<div style="font:900 72px Inter;letter-spacing:-3px">Pinewave</div>`,
	},
	kettle: {
		w: 640,
		h: 120,
		html: `<div style="font:300 40px Inter;letter-spacing:14px;white-space:nowrap">KETTLE &amp; CO.</div>`,
	},
	quillby: {
		w: 220,
		h: 220,
		html: `<div style="width:200px;height:200px;border-radius:50%;background:#000;color:#fff;display:grid;place-items:center;font:700 130px 'DejaVu Serif'">Q</div>`,
	},
	halfmoon: {
		w: 460,
		h: 200,
		html: `<div style="display:flex;align-items:center;gap:18px"><div style="width:64px;height:64px;border-radius:50%;box-shadow:inset -22px 0 0 0 #000"></div><div style="font:italic 400 64px 'DejaVu Serif'">Halfmoon</div></div>`,
	},
	oddfellow: {
		w: 300,
		h: 260,
		html: `<div style="font:900 78px/0.9 Inter;letter-spacing:-2px;text-align:left">ODD<br>FELLOW</div>`,
	},
	nimbus: {
		w: 520,
		h: 300,
		align: 'start',
		html: `<div style="font:200 84px Inter;letter-spacing:2px;margin:24px 0 0 30px">nimbus</div>`,
	},
	tessel: {
		w: 180,
		h: 320,
		html: `<div style="display:grid;justify-items:center;gap:14px"><div style="width:96px;height:190px;background:#000;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)"></div><div style="font:600 26px Inter;letter-spacing:6px;margin-right:-6px">TESSEL</div></div>`,
	},
	marrow: {
		w: 380,
		h: 150,
		html: `<div style="font:500 44px 'JetBrains Mono';border:5px solid #000;padding:14px 26px">marrow_</div>`,
	},
};

( async () => {
	const browser = await chromium.launch( {
		// Set CHROMIUM_PATH to use a browser Playwright didn't install itself.
		executablePath: process.env.CHROMIUM_PATH || undefined,
	} );
	const page = await browser.newPage( { deviceScaleFactor: 2 } );

	for ( const [ name, logo ] of Object.entries( logos ) ) {
		await page.setContent(
			`<body style="margin:0;background:transparent"><div id="logo" style="width:${
				logo.w
			}px;height:${ logo.h }px;display:grid;place-items:${
				logo.align || 'center'
			};color:#000">${ logo.html }</div></body>`
		);
		await page.evaluate( () => document.fonts.ready );
		await page.locator( '#logo' ).screenshot( {
			path: path.join( out, `${ name }.png` ),
			omitBackground: true,
		} );
	}

	await browser.close();
	console.log( `Wrote ${ Object.keys( logos ).length } logos to ${ out }` );
} )();
