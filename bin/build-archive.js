#!/usr/bin/env node
/**
 * Assembles the distributable plugin in release/simple-logo-gallery/ and zips
 * it to release/simple-logo-gallery.zip. Run `npm run build` first.
 *
 * Only the paths listed in FILES ship. A new runtime file has to be added
 * here, which keeps development files out of the WordPress.org release.
 *
 * Usage: node bin/build-archive.js
 */

/* eslint-disable no-console -- command-line script. */
const fs = require( 'fs' );
const path = require( 'path' );
const { execFileSync } = require( 'child_process' );

const SLUG = 'simple-logo-gallery';
const FILES = [
	`${ SLUG }.php`,
	'readme.txt',
	'LICENSE',
	'THIRD-PARTY-LICENSES.txt',
	'build',
];

const root = path.join( __dirname, '..' );
const releaseDir = path.join( root, 'release' );
const target = path.join( releaseDir, SLUG );
const zip = path.join( releaseDir, `${ SLUG }.zip` );

for ( const file of FILES ) {
	if ( ! fs.existsSync( path.join( root, file ) ) ) {
		console.error( `Missing ${ file }. Run "npm run build" first.` );
		process.exit( 1 );
	}
}

fs.rmSync( target, { recursive: true, force: true } );
fs.rmSync( zip, { force: true } );
fs.mkdirSync( target, { recursive: true } );

for ( const file of FILES ) {
	fs.cpSync( path.join( root, file ), path.join( target, file ), {
		recursive: true,
		// Source maps are for development only.
		filter: ( source ) => ! source.endsWith( '.map' ),
	} );
}

execFileSync( 'zip', [ '-rqX', `${ SLUG }.zip`, SLUG ], {
	cwd: releaseDir,
	stdio: 'inherit',
} );

console.log( `Wrote ${ path.relative( root, zip ) }` );
