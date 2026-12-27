#!/usr/bin/env node
/**
 * Writes a release version into every file that carries one, and adds the
 * release notes to the changelog in readme.txt. Called by semantic-release.
 *
 * The notes come from that version's section of CHANGELOG.md, which the
 * changelog plugin writes just before this runs.
 *
 * Usage: node bin/set-version.js <version>
 */

/* eslint-disable no-console -- command-line script. */
const fs = require( 'fs' );
const path = require( 'path' );

const root = path.join( __dirname, '..' );

/**
 * Turn semantic-release's Markdown notes into readme.txt changelog lines.
 *
 * @param {string} notes Markdown release notes.
 * @return {string[]} One line per change, each starting with `* `.
 */
function notesToReadmeLines( notes ) {
	return (
		( notes || '' )
			.split( '\n' )
			.map( ( line ) => line.trim() )
			.filter( ( line ) => /^[*-]\s+/.test( line ) )
			// The demo site and demo content do not ship with the plugin.
			.filter( ( line ) => ! /^[*-]\s+\*\*(site|demo):\*\*/.test( line ) )
			.map( ( line ) =>
				line
					.replace( /^[*-]\s+/, '' )
					// Commit and compare links: ([abc1234](https://…))
					.replace( /\s*\(\[[0-9a-f]{7,40}\]\([^)]*\)\)/g, '' )
					// Issue references: , closes [#12](https://…) [#13](https://…)
					.replace(
						/,?\s*\b(closes|references)(\s+\[[^\]]*#\d+\]\([^)]*\))+/gi,
						''
					)
					// Other links: keep the text.
					.replace( /\[([^\]]+)\]\([^)]*\)/g, '$1' )
					// Scope: **editor:** message
					.replace( /^\*\*[^*]+:\*\*\s*/, '' )
					.replace( /\*\*/g, '' )
					.trim()
			)
			.filter( Boolean )
			.map(
				( line ) =>
					`* ${ line.charAt( 0 ).toUpperCase() }${ line.slice( 1 ) }`
			)
	);
}

/**
 * Pull one version's section out of CHANGELOG.md.
 *
 * @param {string} changelog Contents of CHANGELOG.md.
 * @param {string} version   Version to look for.
 * @return {string} The section body, or an empty string.
 */
function changelogSection( changelog, version ) {
	const lines = changelog.split( '\n' );
	const isHeading = ( line ) => /^##? /.test( line );
	const start = lines.findIndex(
		( line ) =>
			isHeading( line ) &&
			new RegExp(
				`(^|[^0-9.])${ version.replace( /\./g, '\\.' ) }([^0-9.]|$)`
			).test( line )
	);
	if ( start === -1 ) {
		return '';
	}
	let end = lines.findIndex(
		( line, index ) => index > start && isHeading( line )
	);
	if ( end === -1 ) {
		end = lines.length;
	}
	return lines.slice( start + 1, end ).join( '\n' );
}

/**
 * Replace the first match in a file, failing when there is none.
 *
 * @param {string}                       file        Path relative to the repository root.
 * @param {RegExp}                       pattern     What to replace.
 * @param {string}                       replacement Replacement string.
 * @param {(contents: string) => string} [transform] Optional extra change to the contents.
 */
function update( file, pattern, replacement, transform ) {
	const filePath = path.join( root, file );
	const before = fs.readFileSync( filePath, 'utf8' );
	if ( ! pattern.test( before ) ) {
		throw new Error( `No version found in ${ file }.` );
	}
	let after = before.replace( pattern, replacement );
	if ( transform ) {
		after = transform( after );
	}
	fs.writeFileSync( filePath, after );
}

function main() {
	const version = process.argv[ 2 ];
	if ( ! /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test( version || '' ) ) {
		console.error( 'Usage: node bin/set-version.js <version>' );
		process.exit( 1 );
	}

	update(
		'simple-logo-gallery.php',
		/^( \* Version:\s+).+$/m,
		`$1${ version }`
	);
	update(
		'src/block.json',
		/^(\t"version": ")[^"]+(")/m,
		`$1${ version }$2`
	);
	update(
		'src/logo/block.json',
		/^(\t"version": ")[^"]+(")/m,
		`$1${ version }$2`
	);
	update( 'package.json', /^(\t"version": ")[^"]+(")/m, `$1${ version }$2` );
	update(
		'package-lock.json',
		// The first two "version" keys are the package's own.
		/("name": "simple-logo-gallery",\s+"version": ")[^"]+(")/,
		`$1${ version }$2`,
		( contents ) =>
			contents.replace(
				/("": \{\s+"name": "simple-logo-gallery",\s+"version": ")[^"]+(")/,
				`$1${ version }$2`
			)
	);

	// WordPress.org only serves stable versions, so a pre-release leaves the
	// stable tag, the public changelog and the Live Preview alone.
	if ( version.includes( '-' ) ) {
		return;
	}

	// The Live Preview installs the released plugin, so it takes the demo
	// content of the same version.
	update(
		'.wordpress-org/blueprints/blueprint.json',
		/("ref": ")[^"]+(",\s+"refType": "tag")/,
		`$1${ version }$2`
	);

	const lines = notesToReadmeLines(
		changelogSection(
			fs.readFileSync( path.join( root, 'CHANGELOG.md' ), 'utf8' ),
			version
		)
	);
	const entry = [ `= ${ version } =`, '' ]
		.concat( lines.length ? lines : [ '* Maintenance release.' ] )
		.join( '\n' );

	update(
		'readme.txt',
		/^(Stable tag:\s+).+$/m,
		`$1${ version }`,
		( contents ) => {
			if ( contents.includes( `= ${ version } =` ) ) {
				return contents;
			}
			if ( ! contents.includes( '== Changelog ==\n' ) ) {
				throw new Error( 'No changelog section in readme.txt.' );
			}
			return contents.replace(
				'== Changelog ==\n',
				() => `== Changelog ==\n\n${ entry }\n`
			);
		}
	);
}

if ( require.main === module ) {
	main();
}

module.exports = { changelogSection, notesToReadmeLines };
