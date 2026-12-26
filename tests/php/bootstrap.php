<?php
/**
 * Loads the WordPress test library and the plugin.
 *
 * @package simple-logo-gallery
 */

$simple_logo_gallery_tests_dir = getenv( 'WP_TESTS_DIR' );
if ( ! $simple_logo_gallery_tests_dir ) {
	$simple_logo_gallery_tests_dir = rtrim( sys_get_temp_dir(), '/' ) . '/wordpress-tests-lib';
}
if ( ! file_exists( $simple_logo_gallery_tests_dir . '/includes/functions.php' ) ) {
	echo 'WordPress test library not found. Set WP_TESTS_DIR.' . PHP_EOL;
	exit( 1 );
}
if ( ! file_exists( dirname( __DIR__, 2 ) . '/build/block.json' ) ) {
	echo 'The tests render the built block. Run "npm run build" first.' . PHP_EOL;
	exit( 1 );
}

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';
require_once $simple_logo_gallery_tests_dir . '/includes/functions.php';

tests_add_filter(
	'muplugins_loaded',
	static function () {
		require dirname( __DIR__, 2 ) . '/simple-logo-gallery.php';
	}
);

require $simple_logo_gallery_tests_dir . '/includes/bootstrap.php';
