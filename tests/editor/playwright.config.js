/**
 * Runs the editor tests against a throwaway WordPress in Playground, which
 * needs no database or container. WP_VERSION picks the WordPress version.
 */

/**
 * External dependencies
 */
const path = require( 'path' );
// eslint-disable-next-line import/no-extraneous-dependencies -- provided by @wordpress/scripts.
const { defineConfig } = require( '@playwright/test' );

const root = path.join( __dirname, '..', '..' );
const port = Number( process.env.ELG_TEST_PORT ) || 9417;

module.exports = defineConfig( {
	testDir: __dirname,
	testMatch: '*.e2e.js',
	outputDir: path.join( root, 'artifacts' ),
	workers: 1,
	timeout: 90_000,
	expect: { timeout: 15_000 },
	forbidOnly: !! process.env.CI,
	// The machines of GitHub are slow at times. A bug fails twice.
	retries: process.env.CI ? 2 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://127.0.0.1:${ port }`,
		viewport: { width: 1280, height: 900 },
		trace: 'retain-on-failure',
	},
	webServer: {
		command: [
			'npx --yes @wp-playground/cli@3.1.72 server',
			`--port=${ port }`,
			`--wp=${ process.env.WP_VERSION || 'latest' }`,
			'--login',
			// With fewer, which a small machine gets, they can block each other.
			'--workers=6',
			// Mounts and activates the plugin in the current folder.
			'--auto-mount',
		].join( ' ' ),
		cwd: root,
		url: `http://127.0.0.1:${ port }/readme.html`,
		timeout: 180_000,
		// A server that already runs could show another checkout.
		reuseExistingServer: false,
	},
} );
