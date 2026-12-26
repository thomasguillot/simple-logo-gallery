<?php
/**
 * Seeds the Common Thread demo site.
 *
 * Run with "wp eval-file demo/seed.php" on a throwaway site: it activates the
 * plugin and the Ipsum theme and deactivates every other plugin except Simple
 * Local Avatars, which it uses for the author photos when it is installed.
 * Running it again updates the same content instead of adding more.
 *
 * @package simple-logo-gallery
 */

if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	exit;
}

/**
 * Activate the plugin and the theme, and deactivate everything else.
 */
function simple_logo_gallery_demo_prepare_site() {
	require_once ABSPATH . 'wp-admin/includes/plugin.php';

	$plugin  = 'simple-logo-gallery/simple-logo-gallery.php';
	$avatars = 'simple-local-avatars/simple-local-avatars.php';
	$others  = array_diff( (array) get_option( 'active_plugins', array() ), array( $plugin, $avatars ) );
	if ( $others ) {
		deactivate_plugins( $others );
	}
	$activated = activate_plugin( $plugin );
	if ( is_wp_error( $activated ) ) {
		WP_CLI::error( $activated );
	}

	if ( ! file_exists( WP_PLUGIN_DIR . '/' . $avatars ) ) {
		WP_CLI::warning( 'Simple Local Avatars is not installed. Skipping avatars.' );
	} else {
		$activated = activate_plugin( $avatars );
		if ( is_wp_error( $activated ) ) {
			WP_CLI::error( $activated );
		}
	}

	if ( ! wp_get_theme( 'ipsum' )->exists() ) {
		WP_CLI::error( 'The Ipsum theme is missing. Run "wp theme install ipsum" first.' );
	}
	if ( 'ipsum' !== get_stylesheet() ) {
		switch_theme( 'ipsum' );
	}
}

/**
 * Copy the demo logos into the uploads folder the content points at.
 */
function simple_logo_gallery_demo_copy_logos() {
	$target = wp_upload_dir()['basedir'] . '/simple-logo-gallery-demo';
	wp_mkdir_p( $target );

	foreach ( glob( __DIR__ . '/logos/*.svg' ) as $logo ) {
		if ( ! copy( $logo, $target . '/' . basename( $logo ) ) ) {
			WP_CLI::error( 'Could not copy ' . basename( $logo ) );
		}
	}
}

/**
 * Create a post, or update the one with the same slug and type.
 *
 * @param array $data Post data for wp_insert_post(), with post_name and post_type.
 * @return int Post ID.
 */
function simple_logo_gallery_demo_upsert( $data ) {
	$existing = get_posts(
		array(
			'name'        => $data['post_name'],
			'post_type'   => $data['post_type'],
			'post_status' => array( 'publish', 'draft' ),
			'numberposts' => 1,
		)
	);
	if ( $existing ) {
		$data['ID'] = $existing[0]->ID;
	}

	$data['post_status']    = 'publish';
	$data['comment_status'] = 'closed';
	$data['ping_status']    = 'closed';

	$id = wp_insert_post( wp_slash( $data ), true );
	if ( is_wp_error( $id ) ) {
		WP_CLI::error( $id );
	}
	return $id;
}

/**
 * Read a content file.
 *
 * @param string $path Path below demo/content, without the extension.
 * @return string Block markup.
 */
function simple_logo_gallery_demo_content( $path ) {
	$content = file_get_contents( __DIR__ . '/content/' . $path . '.html' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	if ( false === $content ) {
		WP_CLI::error( 'Missing content file: ' . $path );
	}
	return trim( $content );
}

/**
 * Create the pages.
 *
 * @return int[] Page IDs keyed by slug.
 */
function simple_logo_gallery_demo_seed_pages() {
	$pages = array(
		'home'    => 'Home',
		'work'    => 'Work',
		'clients' => 'Clients',
		'about'   => 'About',
		'journal' => 'Journal',
		'layouts' => 'Layouts',
	);
	$ids   = array();

	foreach ( $pages as $slug => $title ) {
		$ids[ $slug ] = simple_logo_gallery_demo_upsert(
			array(
				'post_type'    => 'page',
				'post_name'    => $slug,
				'post_title'   => $title,
				'post_content' => 'journal' === $slug ? '' : simple_logo_gallery_demo_content( 'pages/' . $slug ),
			)
		);
	}

	// The home page has its own heading, so it uses the template without a title.
	update_post_meta( $ids['home'], '_wp_page_template', 'page-no-title' );

	return $ids;
}

/**
 * Add an author photo from demo/media/avatars/ to the library, once.
 *
 * @param string $login Author login, which is also the file name.
 * @param string $name  Author name.
 * @return int Attachment ID.
 */
function simple_logo_gallery_demo_avatar_image( $login, $name ) {
	$source = __DIR__ . '/media/avatars/' . $login . '.jpg';
	if ( ! is_readable( $source ) ) {
		WP_CLI::error( 'Missing image: ' . $source );
	}

	require_once ABSPATH . 'wp-admin/includes/image.php';

	$hash  = md5_file( $source );
	$found = get_posts(
		array(
			'post_type'   => 'attachment',
			'post_status' => 'inherit',
			'meta_key'    => '_simple_logo_gallery_demo_avatar', // phpcs:ignore WordPress.DB.SlowDBQuery
			'meta_value'  => $login, // phpcs:ignore WordPress.DB.SlowDBQuery
			'fields'      => 'ids',
			'numberposts' => 1,
		)
	);
	if ( $found ) {
		$id = (int) $found[0];
		if ( get_post_meta( $id, '_simple_logo_gallery_demo_hash', true ) === $hash && file_exists( get_attached_file( $id ) ) ) {
			return $id;
		}
		wp_delete_attachment( $id, true );
	}

	$upload = wp_upload_bits( $login . '.jpg', null, file_get_contents( $source ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	if ( $upload['error'] ) {
		WP_CLI::error( $upload['error'] );
	}
	$id = wp_insert_attachment(
		array(
			'post_title'     => $name,
			'post_mime_type' => 'image/jpeg',
			'post_status'    => 'inherit',
		),
		$upload['file'],
		0,
		true
	);
	if ( is_wp_error( $id ) ) {
		WP_CLI::error( $id );
	}
	wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
	update_post_meta( $id, '_wp_attachment_image_alt', $name );
	update_post_meta( $id, '_simple_logo_gallery_demo_avatar', $login );
	update_post_meta( $id, '_simple_logo_gallery_demo_hash', $hash );

	return $id;
}

/**
 * Create the journal authors and give them their photos.
 *
 * @return int[] User IDs keyed by login.
 */
function simple_logo_gallery_demo_seed_authors() {
	global $simple_local_avatars;

	$authors = array(
		'nora-vail'     => array( 'Nora Vail', 'Strategy and writing at Common Thread.' ),
		'theo-baptiste' => array( 'Theo Baptiste', 'Design direction at Common Thread.' ),
	);
	$ids     = array();

	foreach ( $authors as $login => list( $name, $bio ) ) {
		$args = array(
			'user_login'   => $login,
			'user_email'   => $login . '@yourgroovydomain.com',
			'display_name' => $name,
			'nickname'     => $name,
			'description'  => $bio,
		);
		$user = get_user_by( 'login', $login );
		if ( $user ) {
			$args['ID'] = $user->ID;
			$id         = wp_update_user( $args );
		} else {
			$args['user_pass'] = wp_generate_password( 32 );
			$args['role']      = 'author';
			$id                = wp_insert_user( $args );
		}
		if ( is_wp_error( $id ) ) {
			WP_CLI::error( $id );
		}
		$ids[ $login ] = $id;

		if ( is_object( $simple_local_avatars ) ) {
			$image  = simple_logo_gallery_demo_avatar_image( $login, $name );
			$avatar = get_user_meta( $id, 'simple_local_avatar', true );
			if ( ! isset( $avatar['media_id'] ) || (int) $avatar['media_id'] !== $image ) {
				$simple_local_avatars->assign_new_user_avatar( $image, $id );
			}
		}
	}

	return $ids;
}

/**
 * Create the journal posts and their category.
 *
 * @param int[] $authors User IDs keyed by login.
 */
function simple_logo_gallery_demo_seed_posts( $authors ) {
	$posts = array(
		'why-we-write-first'      => array( 'Why we write before we draw', '2026-09-08 09:00:00', 'nora-vail' ),
		'sizing-a-row-of-logos'   => array( 'Sizing a row of logos', '2026-10-06 09:00:00', 'theo-baptiste' ),
		'a-new-shelf-for-quillby' => array( 'A new shelf for Quillby', '2026-11-03 09:00:00', 'theo-baptiste' ),
		'office-hours-on-fridays' => array( 'Office hours on Fridays', '2026-12-01 09:00:00', 'nora-vail' ),
	);

	$term = term_exists( 'studio-notes', 'category' );
	if ( ! $term ) {
		$term = wp_insert_term( 'Studio notes', 'category', array( 'slug' => 'studio-notes' ) );
	}
	if ( is_wp_error( $term ) ) {
		WP_CLI::error( $term );
	}

	foreach ( $posts as $slug => $post ) {
		simple_logo_gallery_demo_upsert(
			array(
				'post_type'     => 'post',
				'post_name'     => $slug,
				'post_title'    => $post[0],
				'post_date'     => $post[1],
				'post_author'   => $authors[ $post[2] ],
				'post_content'  => simple_logo_gallery_demo_content( 'posts/' . $slug ),
				'post_category' => array( (int) $term['term_id'] ),
			)
		);
	}
}

/**
 * Create the menu the header shows.
 *
 * The theme's navigation block names no menu, so WordPress picks a published
 * one. Any other menu is set to draft to leave a single choice.
 *
 * @param int[] $pages Page IDs keyed by slug.
 */
function simple_logo_gallery_demo_seed_menu( $pages ) {
	$links = '';
	foreach ( array( 'work', 'clients', 'about', 'journal', 'layouts' ) as $slug ) {
		$links .= '<!-- wp:navigation-link ' . wp_json_encode(
			array(
				'label' => get_the_title( $pages[ $slug ] ),
				'type'  => 'page',
				'kind'  => 'post-type',
				'id'    => $pages[ $slug ],
				'url'   => get_permalink( $pages[ $slug ] ),
			),
			JSON_UNESCAPED_SLASHES
		) . ' /-->';
	}

	$menu = simple_logo_gallery_demo_upsert(
		array(
			'post_type'    => 'wp_navigation',
			'post_name'    => 'common-thread-menu',
			'post_title'   => 'Common Thread menu',
			'post_content' => $links,
		)
	);

	$others = get_posts(
		array(
			'post_type'   => 'wp_navigation',
			'post_status' => 'publish',
			'numberposts' => -1,
			'exclude'     => array( $menu ),
		)
	);
	foreach ( $others as $other ) {
		wp_update_post(
			array(
				'ID'          => $other->ID,
				'post_status' => 'draft',
			)
		);
	}
}

/**
 * Trash the sample post and page that come with a new install.
 */
function simple_logo_gallery_demo_trash_samples() {
	$samples = array(
		'hello-world' => 'post',
		'sample-page' => 'page',
	);

	foreach ( $samples as $slug => $type ) {
		$sample = get_page_by_path( $slug, OBJECT, $type );
		if ( $sample ) {
			wp_trash_post( $sample->ID );
		}
	}
}

/**
 * Build the whole demo site.
 */
function simple_logo_gallery_demo_seed() {
	global $wp_rewrite;

	$admins = get_users(
		array(
			'role'    => 'administrator',
			'number'  => 1,
			'orderby' => 'ID',
		)
	);
	if ( $admins ) {
		// Posts need an author, and an administrator's markup is saved unfiltered.
		wp_set_current_user( $admins[0]->ID );
	}
	remove_action( 'post_updated', 'wp_save_post_revision' );

	simple_logo_gallery_demo_prepare_site();
	simple_logo_gallery_demo_copy_logos();

	update_option( 'blogname', 'Common Thread' );
	update_option( 'blogdescription', 'Brand and web agency in Cedar Quay' );
	$wp_rewrite->set_permalink_structure( '/%postname%/' );

	$pages = simple_logo_gallery_demo_seed_pages();
	simple_logo_gallery_demo_seed_posts( simple_logo_gallery_demo_seed_authors() );
	simple_logo_gallery_demo_trash_samples();

	update_option( 'show_on_front', 'page' );
	update_option( 'page_on_front', $pages['home'] );
	update_option( 'page_for_posts', $pages['journal'] );

	simple_logo_gallery_demo_seed_menu( $pages );
	flush_rewrite_rules();
	wp_cache_flush();

	WP_CLI::success( 'Demo site seeded: ' . home_url( '/' ) );
}

simple_logo_gallery_demo_seed();
