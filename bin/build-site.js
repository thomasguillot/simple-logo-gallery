#!/usr/bin/env node
/**
 * Builds the demo site in site/: copies the block's stylesheet from build/
 * and prints the demo rows into site/template.html, with the same markup the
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

const round = ( value ) => Math.round( value * 1000 ) / 1000;

const item = ( logo ) => {
	const [ x, y, w, h ] = logo.crop;
	const style =
		`--slg-w:${ logo.w };--slg-h:${ logo.h }` +
		( logo.dy ? `;--slg-dy:${ logo.dy }` : '' );
	const image = `width:${ pct( 100 / w ) };height:${ pct(
		100 / h
	) };left:${ pct( ( -100 * x ) / w ) };top:${ pct( ( -100 * y ) / h ) }`;
	// data-crop is for the demo's animation only; the plugin doesn't print it.
	return (
		`<li class="${ BLOCK }__item" data-crop="${ [ x, y, w, h ]
			.map( round )
			.join( ' ' ) }" style="${ style }">` +
		`<span class="${ BLOCK }__logo is-cropped">` +
		`<img class="${ BLOCK }__image" src="${ logo.src }" alt="${ title(
			logo.name
		) }" style="${ image }">` +
		`</span></li>`
	);
};

const gallery = ( id, style, list ) =>
	`<div id="${ id }" class="${ BLOCK }-logo-gallery is-justified-center"${
		style ? ` style="${ style }"` : ''
	}><ul class="${ BLOCK }__list" role="list">${ list
		.map( item )
		.join( '' ) }</ul></div>`;

// One ruled cell per logo, with its measured width and height.
const sheet = logos
	.map(
		( logo, i ) =>
			`<li class="cell"><div class="plate">` +
			`<div class="${ BLOCK }-logo-gallery is-justified-center">` +
			`<div class="${ BLOCK }__list">${ item( logo ).replace(
				/^<li|li>$/g,
				( tag ) => tag.replace( 'li', 'div' )
			) }</div></div>` +
			`<i class="dim" style="--i:${ i };--w:${ logo.w }"></i></div>` +
			`<p class="data"><span>${ title( logo.name ) }</span>` +
			`<span>w <b data-n="${ logo.w }">${ logo.w.toFixed( 2 ) }</b>` +
			` · h <b data-n="${ logo.h }">${ logo.h.toFixed( 2 ) }</b></span></p></li>`
	)
	.join( '\n' );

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
		.replace(
			'<!-- gallery:hero -->',
			gallery(
				'hero-row',
				'--slg-size:clamp(22px,4.5vw,70px);--slg-gap:calc(var(--slg-size)*.55);--slg-size-sm:30px;--slg-gap-sm:18px',
				logos
			)
		)
		.replace( '<!-- sheet -->', sheet )
		.replace(
			'<!-- gallery:try -->',
			gallery( 'try-row', '--slg-size:40px;--slg-gap:28px', logos )
		)
);

console.log( 'Wrote site/index.html and site/block.css' );
