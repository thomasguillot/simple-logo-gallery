#!/usr/bin/env node
/**
 * Builds the demo site in site/: copies the block's stylesheet from build/
 * and prints the demo row into site/template.html, with the same markup the
 * plugin's PHP produces.
 *
 * Run `npm run build` first, and `node bin/make-demo-logos.js` if the logos
 * changed.
 *
 * Usage: node bin/build-site.js
 */

/* eslint-disable no-console -- command-line script. */

const fs = require( 'fs' );
const path = require( 'path' );

const root = path.join( __dirname, '..' );
const site = path.join( root, 'site' );
const logos = require( path.join( site, 'logos.json' ) );

const BLOCK = 'wp-block-simple-logo-gallery';
const pct = ( value ) => `${ Math.round( value * 1000 ) / 1000 }%`;
const title = ( name ) => name[ 0 ].toUpperCase() + name.slice( 1 );

const items = logos
	.map( ( logo ) => {
		const [ x, y, w, h ] = logo.crop;
		const item =
			`--slg-w:${ logo.w };--slg-h:${ logo.h }` +
			( logo.dy ? `;--slg-dy:${ logo.dy }` : '' );
		const image = `width:${ pct( 100 / w ) };height:${ pct(
			100 / h
		) };left:${ pct( ( -100 * x ) / w ) };top:${ pct( ( -100 * y ) / h ) }`;
		return (
			`<li class="${ BLOCK }__item" style="${ item }">` +
			`<span class="${ BLOCK }__logo is-cropped">` +
			`<img class="${ BLOCK }__image" src="${ logo.src }" alt="${ title(
				logo.name
			) }" style="${ image }">` +
			`</span></li>`
		);
	} )
	.join( '' );

const gallery =
	`<div class="${ BLOCK }-logo-gallery is-justified-center" style="--slg-size:40px;--slg-gap:28px">` +
	`<ul class="${ BLOCK }__list" role="list">${ items }</ul></div>`;

// In "same height" mode the demo shows each whole file, so undo the crop.
const extra =
	`\n.is-same-height .${ BLOCK }__logo{overflow:visible}` +
	`.is-same-height .${ BLOCK }__image{left:auto!important;top:auto!important;width:auto!important;height:var(--slg-current-size)!important}\n`;

fs.writeFileSync(
	path.join( site, 'block.css' ),
	fs.readFileSync( path.join( root, 'build', 'style-index.css' ), 'utf8' ) +
		extra
);
fs.writeFileSync(
	path.join( site, 'index.html' ),
	fs
		.readFileSync( path.join( site, 'template.html' ), 'utf8' )
		.replace( '<!-- gallery -->', gallery )
);

console.log( 'Wrote site/index.html and site/block.css' );
