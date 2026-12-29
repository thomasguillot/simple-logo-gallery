<?php
/**
 * Tests for the markup visitors get.
 *
 * @package simple-logo-gallery
 */

/**
 * Renders galleries the way WordPress does, from saved block markup.
 */
class Simple_Logo_Gallery_Render_Test extends WP_UnitTestCase {

	/**
	 * Render a gallery.
	 *
	 * @param array[] $logos      Attributes of each logo.
	 * @param array   $attributes Attributes of the gallery.
	 * @return string
	 */
	private function render( array $logos, array $attributes = array() ): string {
		$inner = '';
		foreach ( $logos as $logo ) {
			$inner .= get_comment_delimited_block_content( 'simple-logo-gallery/logo', $logo, '' );
		}
		return do_blocks( get_comment_delimited_block_content( 'simple-logo-gallery/logo-gallery', $attributes, $inner ) );
	}

	/**
	 * Add an image to the Media Library, without a file on disk.
	 *
	 * @param string $file Path in the uploads folder.
	 * @param string $alt  Alt text.
	 * @return int Attachment ID.
	 */
	private function create_image( string $file, string $alt = '' ): int {
		$id = self::factory()->attachment->create_object(
			array(
				'file'           => $file,
				'post_mime_type' => 'image/png',
				'post_title'     => 'Client name',
			)
		);
		wp_update_attachment_metadata(
			$id,
			array(
				'width'  => 400,
				'height' => 100,
				'file'   => $file,
				'sizes'  => array(
					'medium' => array(
						'file'      => str_replace( '.png', '-300x75.png', basename( $file ) ),
						'width'     => 300,
						'height'    => 75,
						'mime-type' => 'image/png',
					),
				),
			)
		);
		update_post_meta( $id, '_wp_attachment_image_alt', $alt );
		return $id;
	}

	/**
	 * Read one attribute of every tag with a class.
	 *
	 * @param string $html       Markup.
	 * @param string $class_name Class to look for.
	 * @param string $attribute  Attribute to read.
	 * @return array
	 */
	private function attributes_of( string $html, string $class_name, string $attribute ): array {
		$values = array();
		$tags   = new WP_HTML_Tag_Processor( $html );
		while ( $tags->next_tag( array( 'class_name' => $class_name ) ) ) {
			$values[] = $tags->get_attribute( $attribute );
		}
		return $values;
	}

	/**
	 * Read the gallery's own style. WordPress decides whether it ends with a
	 * semicolon.
	 *
	 * @param string $html Markup.
	 * @return string
	 */
	private function gallery_style( string $html ): string {
		return rtrim( $this->attributes_of( $html, 'wp-block-simple-logo-gallery-logo-gallery', 'style' )[0], ';' );
	}

	/**
	 * The whole markup of a cropped, linked logo and a plain one.
	 */
	public function test_prints_measured_logos() {
		$html = $this->render(
			array(
				array(
					'url'       => 'https://example.org/a.png',
					'alt'       => 'A & B',
					'href'      => 'https://a.example/',
					'w'         => 2,
					'h'         => 0.5,
					'crop'      => array( 0.1, 0.25, 0.8, 0.4 ),
					'dy'        => 0.05,
					'className' => 'my-logo',
				),
				array(
					'url' => 'https://example.org/b.png',
					'w'   => 1,
					'h'   => 1,
				),
			),
			array( 'linkTarget' => '_blank' )
		);

		$this->assertSame( '--slg-size:48px;--slg-gap:16px;--slg-count:2', $this->gallery_style( $html ) );
		$this->assertStringEndsWith(
			'>' .
				'<ul class="wp-block-simple-logo-gallery__list" role="list">' .
					'<li class="wp-block-simple-logo-gallery__item my-logo" style="--slg-w:2;--slg-h:0.5;--slg-dy:0.05;">' .
						'<a class="wp-block-simple-logo-gallery__link" href="https://a.example/" target="_blank" rel="noopener">' .
							'<span class="wp-block-simple-logo-gallery__logo is-cropped">' .
								'<img class="wp-block-simple-logo-gallery__image" src="https://example.org/a.png" alt="A &amp; B" loading="lazy" decoding="async" style="width:125%;height:250%;left:-12.5%;top:-62.5%;" />' .
							'</span>' .
						'</a>' .
					'</li>' .
					'<li class="wp-block-simple-logo-gallery__item" style="--slg-w:1;--slg-h:1;">' .
						'<span class="wp-block-simple-logo-gallery__logo">' .
							'<img class="wp-block-simple-logo-gallery__image" src="https://example.org/b.png" alt="" loading="lazy" decoding="async" />' .
						'</span>' .
					'</li>' .
				'</ul>' .
			'</div>',
			$html
		);
	}

	/**
	 * The editor and the site size a logo the same way: tests/utils.test.js
	 * reads the same fixtures.
	 */
	public function test_sizes_match_the_editor() {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- A local file.
		$fixtures = json_decode( file_get_contents( dirname( __DIR__ ) . '/fixtures/sizing.json' ), true );
		$url      = array( 'url' => 'https://example.org/a.png' );

		foreach ( $fixtures['logos'] as $case ) {
			$html = $this->render( array( $url + $case['logo'] ) );
			$this->assertSame( $case['item'], (string) $this->attributes_of( $html, 'wp-block-simple-logo-gallery__item', 'style' )[0], $case['name'] );
			$this->assertSame( $case['image'], (string) $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'style' )[0], $case['name'] );
		}

		foreach ( $fixtures['galleries'] as $case ) {
			$style = $this->gallery_style( $this->render( array( $url ), $case['attributes'] ) ) . ';';
			$this->assertSame( $case['style'], str_replace( '--slg-count:1;', '', $style ), $case['name'] );
		}

		foreach ( $fixtures['marquees'] as $case ) {
			$logos = array_map( static fn( $logo ) => $url + $logo, $case['logos'] );
			$style = $this->gallery_style( $this->render( $logos, array( 'layout' => 'marquee' ) + $case['attributes'] ) ) . ';';
			$this->assertStringEndsWith( $case['style'], $style, $case['name'] );
		}
	}

	/**
	 * The editor loads the stylesheets by address, and the page prints them inline.
	 */
	public function test_loads_the_right_to_left_stylesheets() {
		global $wp_locale;
		$direction = $wp_locale->text_direction;
		$handles   = array( 'simple-logo-gallery-logo-gallery-style', 'simple-logo-gallery-logo-gallery-editor-style' );
		$register  = static function ( string $text_direction ) use ( $wp_locale, $handles ) {
			$wp_locale->text_direction = $text_direction;
			unregister_block_type( 'simple-logo-gallery/logo-gallery' );
			unregister_block_type( 'simple-logo-gallery/logo' );
			array_map( 'wp_deregister_style', $handles );
			simple_logo_gallery_register_block();
		};

		$register( 'rtl' );
		$styles                 = new WP_Styles();
		$styles->registered     = wp_styles()->registered;
		$styles->text_direction = 'rtl';
		ob_start();
		$styles->do_items( $handles );
		$html = ob_get_clean();
		$register( $direction );

		$this->assertStringContainsString( '/build/style-index-rtl.css', $html );
		$this->assertStringContainsString( '/build/index-rtl.css', $html );
	}

	/**
	 * WordPress prints the background. The pause button needs its color too.
	 */
	public function test_prints_the_background_color() {
		// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- A local file.
		$fixtures = json_decode( file_get_contents( dirname( __DIR__ ) . '/fixtures/sizing.json' ), true );
		$logos    = array( array( 'url' => 'https://example.org/a.png' ) );

		$palette = array();
		foreach ( array_filter( array_column( $fixtures['backgrounds'], 'preset', 'name' ) ) as $name => $color ) {
			$attributes = array_column( $fixtures['backgrounds'], 'attributes', 'name' )[ $name ];
			$palette[]  = array(
				'slug'  => $attributes['backgroundColor'],
				'name'  => $name,
				'color' => $color,
			);
		}
		add_filter(
			'wp_theme_json_data_theme',
			static fn( $data ) => $data->update_with(
				array(
					'version'  => 3,
					'settings' => array( 'color' => array( 'palette' => $palette ) ),
				)
			)
		);
		wp_clean_theme_json_cache();

		foreach ( $fixtures['backgrounds'] as $case ) {
			$style = $this->gallery_style( $this->render( $logos, $case['attributes'] ) ) . ';';
			preg_match( '/--slg-background:([^;]+);/', $style, $matches );
			$this->assertSame( $case['background'], $matches[1] ?? '', $case['name'] );
		}

		$preset = $this->render( $logos, array( 'backgroundColor' => 'contrast' ) );
		$this->assertCount( 1, $this->attributes_of( $preset, 'has-contrast-background-color', 'class' ) );
		$this->assertCount( 1, $this->attributes_of( $preset, 'has-background', 'class' ) );

		$custom = $this->render( $logos, array( 'style' => array( 'color' => array( 'background' => '#1a2b3c' ) ) ) );
		$this->assertCount( 1, $this->attributes_of( $custom, 'has-background', 'class' ) );
		$this->assertStringContainsString( 'background-color:#1a2b3c', $this->gallery_style( $custom ) );

		$this->assertStringNotContainsString( 'background', $this->render( $logos ) );

		foreach ( array( 'red;"><script>', array( 'red' ) ) as $color ) {
			$html = $this->render( $logos, array( 'style' => array( 'color' => array( 'background' => $color ) ) ) );
			$this->assertStringNotContainsString( '--slg-background', $html );
			$this->assertStringNotContainsString( '<script', $html );
		}
	}

	/**
	 * A version 1 block keeps its logos in an attribute, without sizes.
	 */
	public function test_prints_a_version_1_block() {
		$html = $this->render(
			array(),
			array(
				'logos'     => array(
					array(
						'id'  => $this->create_image( '2026/01/a.png' ),
						'url' => 'https://example.org/wp-content/uploads/2026/01/a.png',
					),
					array(
						'url' => 'https://example.org/b.png',
						'alt' => 'B',
					),
				),
				'singleRow' => true,
			)
		);

		$this->assertCount( 1, $this->attributes_of( $html, 'is-single-row', 'class' ) );
		$this->assertSame(
			array( '--slg-w:2;--slg-h:0.5;', null ),
			$this->attributes_of( $html, 'wp-block-simple-logo-gallery__item', 'style' ),
			'Only an image with known dimensions has a size.'
		);
		$this->assertCount( 1, $this->attributes_of( $html, 'is-unmeasured', 'class' ) );
	}

	/**
	 * A change to the image in the Media Library shows without a new save.
	 */
	public function test_follows_the_attachment() {
		$id   = $this->create_image( '2026/02/a.png', 'New alt text' );
		$html = $this->render(
			array(
				array(
					'id'  => $id,
					'url' => 'https://example.org/wp-content/uploads/2026/01/a.png',
					'alt' => 'Old alt text',
					'w'   => 2,
					'h'   => 0.5,
				),
			)
		);

		$this->assertSame( array( wp_get_attachment_url( $id ) ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'src' ) );
		$this->assertSame( array( 'New alt text' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' ) );
		$this->assertSame( array( '96px' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'sizes' ) );
		$this->assertStringContainsString( 'a-300x75.png 300w', $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'srcset' )[0] );
	}

	/**
	 * A gallery can carry an alt text the Media Library never had. One that was
	 * cleared there stays cleared.
	 */
	public function test_keeps_an_alt_text_the_media_library_never_had() {
		$logo = array(
			'id'  => $this->create_image( '2026/01/a.png' ),
			'url' => 'https://example.org/wp-content/uploads/2026/01/a.png',
			'alt' => 'From the gallery',
		);
		$this->assertSame( array( '' ), $this->attributes_of( $this->render( array( $logo ) ), 'wp-block-simple-logo-gallery__image', 'alt' ) );

		delete_post_meta( $logo['id'], '_wp_attachment_image_alt' );
		$this->assertSame( array( 'From the gallery' ), $this->attributes_of( $this->render( array( $logo ) ), 'wp-block-simple-logo-gallery__image', 'alt' ) );
	}

	/**
	 * A text that belongs to the block wins over the Media Library, also when it
	 * is empty. Only a link then still needs a name.
	 */
	public function test_uses_the_alt_text_of_the_block() {
		$logo = array(
			'id'        => $this->create_image( '2026/01/a.png', 'From the Media Library' ),
			'url'       => 'https://example.org/wp-content/uploads/2026/01/a.png',
			'hasOwnAlt' => true,
		);
		$link = array( 'href' => 'https://a.example/' );
		$html = $this->render(
			array(
				$logo + array( 'alt' => 'Typed' ),
				$logo,
				$logo + array( 'alt' => 'Typed' ) + $link,
				$logo + $link,
				array( 'hasOwnAlt' => 'yes' ) + $logo,
			)
		);

		$this->assertSame(
			array( 'Typed', '', 'Typed', 'Client name', 'From the Media Library' ),
			$this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' )
		);
	}

	/**
	 * The editor needs to know whether an empty text was cleared.
	 */
	public function test_tells_the_editor_whether_an_image_had_an_alt_text() {
		$id  = $this->create_image( '2026/01/a.png' );
		$get = static fn() => rest_do_request( new WP_REST_Request( 'GET', "/wp/v2/media/$id" ) )->get_data()['simple_logo_gallery_has_alt'];

		$this->assertTrue( $get() );
		delete_post_meta( $id, '_wp_attachment_image_alt' );
		$this->assertFalse( $get() );
	}

	/**
	 * A request can ask for the field alone. WordPress reads the ID all the same.
	 */
	public function test_tells_about_the_alt_text_without_the_id() {
		$had   = $this->create_image( '2026/01/a.png' );
		$never = $this->create_image( '2026/01/b.png' );
		delete_post_meta( $never, '_wp_attachment_image_alt' );
		$get = static function ( string $path, array $query = array() ) {
			$request = new WP_REST_Request( 'GET', "/wp/v2/media$path" );
			$request->set_query_params( $query + array( '_fields' => 'simple_logo_gallery_has_alt' ) );
			return rest_do_request( $request )->get_data();
		};

		$this->assertTrue( $get( "/$had" )['simple_logo_gallery_has_alt'] );
		$this->assertFalse( $get( "/$never" )['simple_logo_gallery_has_alt'] );
		$list = $get(
			'',
			array(
				'include' => array( $never, $had ),
				'orderby' => 'include',
			)
		);
		$this->assertSame( array( false, true ), array_column( $list, 'simple_logo_gallery_has_alt' ) );
	}

	/**
	 * Browsers pick a file for the largest size the whole image has, which counts
	 * the part a crop hides and a gallery that is larger on small screens.
	 */
	public function test_image_sizes_cover_the_crop_and_small_screens() {
		$id   = $this->create_image( '2026/01/a.png' );
		$html = $this->render(
			array(
				array(
					'id'   => $id,
					'url'  => 'https://example.org/wp-content/uploads/2026/01/a.png',
					'w'    => 2,
					'h'    => 0.5,
					'crop' => array( 0.1, 0.1, 0.8, 0.8 ),
				),
			),
			array(
				'baseSize'       => 48,
				'baseSizeMobile' => 80,
			)
		);

		$this->assertSame( array( '200px' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'sizes' ) );
	}

	/**
	 * An attachment stands in for the saved image when both files have the same
	 * name, whatever its folder, host, size or format.
	 *
	 * @dataProvider data_same_file
	 *
	 * @param string $saved   Saved URL.
	 * @param string $current File the attachment has now.
	 */
	public function test_uses_an_attachment_with_the_saved_file_name( string $saved, string $current ) {
		$id   = $this->create_image( $current, 'From the Media Library' );
		$html = $this->render(
			array(
				array(
					'id'  => $id,
					'url' => $saved,
				),
			)
		);

		$this->assertSame( array( wp_get_attachment_url( $id ) ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'src' ) );
		$this->assertSame( array( 'From the Media Library' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' ) );
	}

	/**
	 * Saved URLs and files that are the same image.
	 *
	 * @return array[]
	 */
	public function data_same_file(): array {
		return array(
			'another host and folder' => array( 'https://cdn.example/media/a.png?v=2', '2026/01/a.png' ),
			'a smaller size'          => array( 'https://example.org/a-300x75.png', '2026/01/a.png' ),
			'a scaled upload'         => array( 'https://example.org/a.png', '2026/01/a-scaled.png' ),
			'an image edited since'   => array( 'https://example.org/a.png', '2026/01/a-e1767225600123.png' ),
			'a converted image'       => array( 'https://example.org/a.png', '2026/01/a.webp' ),
			'an encoded name'         => array( 'https://example.org/logo%C3%A9.png', '2026/01/logoé.png' ),
		);
	}

	/**
	 * On another site, the saved ID can belong to an unrelated image.
	 */
	public function test_ignores_an_attachment_with_another_file_name() {
		$html = $this->render(
			array(
				array(
					'id'   => $this->create_image( '2026/01/team-photo.png', 'Our team at lunch' ),
					'url'  => 'https://staging.example/wp-content/uploads/client-logo.png',
					'alt'  => 'Client',
					'href' => 'https://client.example/',
				),
			)
		);

		$this->assertSame( array( 'https://staging.example/wp-content/uploads/client-logo.png' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'src' ) );
		$this->assertSame( array( 'Client' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' ) );
		$this->assertSame( array( null ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'srcset' ) );
		$this->assertSame( array( null ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__item', 'style' ), 'The other image\'s proportions do not apply.' );
	}

	/**
	 * Some media services serve files under an address without the file name.
	 */
	public function test_uses_an_attachment_with_the_saved_address() {
		add_filter(
			'wp_get_attachment_url',
			static function () {
				return 'https://cdn.example/abc123/public';
			}
		);
		$html = $this->render(
			array(
				array(
					'id'  => $this->create_image( '2026/01/a.png', 'From the Media Library' ),
					'url' => 'https://cdn.example/abc123/public',
				),
			)
		);

		$this->assertSame( array( 'From the Media Library' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' ) );
	}

	/**
	 * A link needs a name, even when its image has no alt text.
	 */
	public function test_names_a_linked_logo_without_alt_text() {
		$logo = array(
			'id'  => $this->create_image( '2026/01/a.png' ),
			'url' => 'https://example.org/wp-content/uploads/2026/01/a.png',
		);
		$html = $this->render( array( $logo, $logo + array( 'href' => 'https://a.example/' ) ) );

		$this->assertSame( array( '', 'Client name' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' ) );
	}

	/**
	 * Without an attachment, the saved file names the link.
	 */
	public function test_names_a_linked_logo_outside_the_media_library() {
		$logo = array( 'url' => 'https://cdn.example/quillby-300x75.png' );
		$html = $this->render( array( $logo, $logo + array( 'href' => 'https://a.example/' ) ) );

		$this->assertSame( array( '', 'quillby' ), $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' ) );
	}

	/**
	 * Astra does not print its list rules for every site or page, and a site's
	 * own CSS must keep winning where it prints none.
	 */
	public function test_answers_only_the_list_rules_astra_prints() {
		$list = '.entry-content .wp-block-simple-logo-gallery__list{';
		$item = '.entry-content .wp-block-simple-logo-gallery__item{';

		$none = simple_logo_gallery_astra_css( '.entry-content p { margin: 0; }' );
		$this->assertSame( '.entry-content p { margin: 0; }', $none );

		$lists = simple_logo_gallery_astra_css( '.entry-content ul, .entry-content ol { margin: revert; }' );
		$this->assertStringContainsString( $list, $lists );
		$this->assertStringNotContainsString( $item, $lists );

		$items = simple_logo_gallery_astra_css( '.entry-content ul li,.entry-content ol li{margin-bottom:10px}' );
		$this->assertStringContainsString( $item, $items );
		$this->assertStringNotContainsString( $list, $items );

		$this->assertNull( simple_logo_gallery_astra_css( null ) );
	}

	/**
	 * A logo hidden in the editor is neither printed nor counted.
	 */
	public function test_leaves_out_a_hidden_logo() {
		$hidden = array(
			'url'      => 'https://example.org/hidden.png',
			'metadata' => array( 'blockVisibility' => false ),
		);
		$html   = $this->render( array( $hidden, array( 'url' => 'https://example.org/a.png' ) ) );

		$this->assertStringNotContainsString( 'hidden.png', $html );
		$this->assertStringEndsWith( '--slg-count:1', $this->gallery_style( $html ) );
		$this->assertSame( '', $this->render( array( $hidden ) ) );
	}

	/**
	 * A logo hidden on one screen size is printed with the class that hides it,
	 * also in the copies of a marquee.
	 */
	public function test_hides_a_logo_on_one_screen_size() {
		$logo   = array(
			'url' => 'https://example.org/a.png',
			'w'   => 9,
			'h'   => 1,
		);
		$hidden = $logo + array( 'metadata' => array( 'blockVisibility' => array( 'viewport' => array( 'mobile' => false ) ) ) );
		$item   = 'wp-block-simple-logo-gallery__item';
		$pair   = array( "$item wp-block-hidden-mobile", $item );

		foreach ( array( 'wrap', 'marquee' ) as $layout ) {
			$html    = $this->render( array( $hidden, $logo ), array( 'layout' => $layout ) );
			$classes = $this->attributes_of( $html, $item, 'class' );
			$lists   = count( $this->attributes_of( $html, 'wp-block-simple-logo-gallery__list', 'class' ) );

			$this->assertSame( array_merge( ...array_fill( 0, $lists, $pair ) ), $classes );
			$this->assertSame( 'marquee' === $layout, $lists > 1 );
			$this->assertStringContainsString( '--slg-count:2', $this->gallery_style( $html ) );
		}

		$css = wp_style_engine_get_stylesheet_from_context( 'block-supports' );
		$this->assertMatchesRegularExpression( '/@media[^{]+\{\s*\.wp-block-hidden-mobile\s*\{\s*display:\s*none\s*!important/', $css );
	}

	/**
	 * A link follows the setting of the gallery until its logo has its own.
	 */
	public function test_a_link_can_differ_from_the_gallery() {
		$logo  = array(
			'url'  => 'https://example.org/a.png',
			'href' => 'https://a.example/',
		);
		$logos = array(
			$logo,
			$logo + array( 'linkTarget' => '_blank' ),
			$logo + array( 'linkTarget' => '_self' ),
			$logo + array( 'linkTarget' => '"><script>' ),
		);
		$read  = fn( $target ) => array(
			$this->attributes_of( $this->render( $logos, array( 'linkTarget' => $target ) ), 'wp-block-simple-logo-gallery__link', 'target' ),
			$this->attributes_of( $this->render( $logos, array( 'linkTarget' => $target ) ), 'wp-block-simple-logo-gallery__link', 'rel' ),
		);

		$this->assertSame(
			array( array( null, '_blank', null, null ), array( null, 'noopener', null, null ) ),
			$read( '' )
		);
		$this->assertSame(
			array( array( '_blank', '_blank', null, '_blank' ), array( 'noopener', 'noopener', null, 'noopener' ) ),
			$read( '_blank' )
		);
	}

	/**
	 * A logo's own duotone beats the one of the gallery on the image itself, so
	 * it is not added on top. The copies share its filter.
	 */
	public function test_a_logo_can_have_a_duotone_of_its_own() {
		$logo = static fn( $duotone ) => array(
			'url'   => 'https://example.org/a.png',
			'w'     => 9,
			'h'     => 1,
			'style' => array( 'color' => array( 'duotone' => $duotone ) ),
		);
		$html = $this->render(
			array(
				array( 'url' => 'https://example.org/a.png' ),
				$logo( array( '#111111', '#eeeeee' ) ),
				$logo( 'unset' ),
				$logo( array( array( 'not a color' ) ) ),
				$logo( 5 ),
			),
			array( 'layout' => 'marquee' )
		);

		$classes = $this->attributes_of( $html, 'wp-block-simple-logo-gallery__item', 'class' );
		$item    = 'wp-block-simple-logo-gallery__item';
		$this->assertSame( "$item is-unmeasured", $classes[0] );
		$this->assertMatchesRegularExpression( "/^$item wp-duotone-111111-eeeeee-\d+$/", $classes[1] );
		$this->assertMatchesRegularExpression( "/^$item wp-duotone-unset-\d+$/", $classes[2] );
		$this->assertSame( array( $item, $item ), array_slice( $classes, 3, 2 ) );
		$this->assertSame( array_slice( $classes, 0, 5 ), array_slice( $classes, 5, 5 ) );

		WP_Duotone::output_block_styles();
		$css  = wp_style_engine_get_stylesheet_from_context( 'block-supports' );
		$name = explode( ' ', $classes[1] )[1];
		$this->assertStringContainsString( ".$name.$item.$item .wp-block-simple-logo-gallery__image{filter:url(#$name);}", preg_replace( '/([{;:])\s+|\s+(?={)/', '$1', $css ) );
	}

	/**
	 * The copies that fill a marquee are there for the eye only.
	 */
	public function test_marquee_copies_have_no_alt_text_or_tab_stop() {
		$html  = $this->render(
			array(
				array(
					'url'  => 'https://example.org/a.png',
					'alt'  => 'A',
					'href' => 'https://a.example/',
					'w'    => 9,
					'h'    => 0.5,
				),
			),
			array(
				'layout'         => 'marquee',
				'marqueeReverse' => true,
			)
		);
		$alt   = $this->attributes_of( $html, 'wp-block-simple-logo-gallery__image', 'alt' );
		$tab   = $this->attributes_of( $html, 'wp-block-simple-logo-gallery__link', 'tabindex' );
		$lists = $this->attributes_of( $html, 'wp-block-simple-logo-gallery__list', 'aria-hidden' );

		$this->assertSame( array( 'A', '', '', '', '', '' ), $alt );
		$this->assertSame( array( null, '-1', '-1', '-1', '-1', '-1' ), $tab );
		$this->assertSame( array( null, 'true', 'true', 'true', 'true', 'true' ), $lists );
		$this->assertStringContainsString( '--slg-marquee-duration:33.6s;--slg-marquee-repeat:3', $this->gallery_style( $html ) );
		$this->assertCount( 1, $this->attributes_of( $html, 'is-marquee-reverse', 'class' ) );
	}

	/**
	 * Everybody keeps seeing the button of galleries saved before new ones
	 * started without it. Where it is off, the keyboard can still reach it.
	 */
	public function test_marquee_shows_its_pause_button_unless_it_is_turned_off() {
		$logos = array( array( 'url' => 'https://example.org/a.png' ) );
		$old   = $this->render( $logos, array( 'layout' => 'marquee' ) );
		$off   = $this->render(
			$logos,
			array(
				'layout'             => 'marquee',
				'marqueePauseButton' => false,
			)
		);

		$this->assertStringContainsString( '<label class="wp-block-simple-logo-gallery__pause"><input type="checkbox" aria-label="Pause logos" />', $old );
		$this->assertCount( 1, $this->attributes_of( $old, 'wp-block-simple-logo-gallery__pause-icon', 'class' ) );
		$this->assertCount( 1, $this->attributes_of( $old, 'wp-block-simple-logo-gallery__play-icon', 'class' ) );
		$this->assertCount( 1, $this->attributes_of( $off, 'is-layout-marquee', 'class' ) );
		$this->assertStringContainsString( '<label class="wp-block-simple-logo-gallery__pause is-focus-only"><input type="checkbox" aria-label="Pause logos" />', $off );
		$this->assertStringNotContainsString( 'checkbox', $this->render( $logos, array( 'layout' => 'wrap' ) ) );
	}

	/**
	 * A feed reader has no stylesheet, so a marquee there is one plain list.
	 */
	public function test_feed_has_no_marquee() {
		$this->go_to( '/?feed=rss2' );
		$html = $this->render( array( array( 'url' => 'https://example.org/a.png' ) ), array( 'layout' => 'marquee' ) );

		$this->assertSame( 1, substr_count( $html, '<img ' ) );
		$this->assertStringNotContainsString( 'checkbox', $html );
	}

	/**
	 * Without the stylesheet nothing cuts an image, so a feed shows all of it,
	 * in the size it has around its artwork.
	 */
	public function test_feed_shows_whole_images_in_their_size() {
		$logo  = array(
			'url' => 'https://example.org/a.png',
			'w'   => 2,
			'h'   => 0.5,
		);
		$logos = array(
			$logo + array( 'crop' => array( 0.1, 0.25, 0.8, 0.4 ) ),
			$logo + array( 'crop' => array( 0.4, 0.4, 0.1, 0.1 ) ),
			$logo,
			array( 'url' => 'https://example.org/b.png' ),
		);
		$this->go_to( '/?feed=rss2' );
		$html  = $this->render( $logos );
		$image = 'wp-block-simple-logo-gallery__image';

		$this->assertSame( array( null, null, null, null ), $this->attributes_of( $html, $image, 'style' ) );
		$this->assertSame( array(), $this->attributes_of( $html, 'is-cropped', 'class' ) );
		$this->assertSame( array( '120', '600', '96', null ), $this->attributes_of( $html, $image, 'width' ) );
		$this->assertSame( array( '60', '150', '24', '48' ), $this->attributes_of( $html, $image, 'height' ) );

		$this->go_to( '/' );
		$this->assertSame( array( null, null, null, null ), $this->attributes_of( $this->render( $logos ), $image, 'width' ) );
	}

	/**
	 * A crop that is next to nothing would make the image endless.
	 */
	public function test_ignores_a_crop_of_next_to_nothing() {
		$logo  = array(
			'id'  => $this->create_image( '2026/01/a.png' ),
			'url' => 'https://example.org/wp-content/uploads/2026/01/a.png',
			'w'   => 2,
			'h'   => 0.5,
		);
		$logos = array(
			$logo + array( 'crop' => array( 0, 0, 1e-320, 1 ) ),
			$logo + array( 'crop' => array( 0, 0, 1, 0.00001 ) ),
		);
		$image = 'wp-block-simple-logo-gallery__image';

		foreach ( array( '/', '/?feed=rss2' ) as $page ) {
			$this->go_to( $page );
			$html = $this->render( $logos );
			$this->assertSame( array( '96px', '96px' ), $this->attributes_of( $html, $image, 'sizes' ) );
			$this->assertSame( array( null, null ), $this->attributes_of( $html, $image, 'style' ) );
		}
		$this->assertSame( array( '96', '96' ), $this->attributes_of( $html, $image, 'width' ) );
		$this->assertSame( array( '24', '24' ), $this->attributes_of( $html, $image, 'height' ) );
	}

	/**
	 * Attributes come from post content, so none of them can be trusted.
	 */
	public function test_escapes_hostile_values() {
		$attack = '"><script>alert(1)</script>';
		$html   = $this->render(
			array(
				array(
					'url'       => 'https://example.org/a.png' . $attack,
					'alt'       => $attack,
					'href'      => 'javascript:alert(1)',
					'className' => $attack,
					'w'         => '1;color:red',
					'h'         => array( 1 ),
					'crop'      => array( $attack, 0, 1, 1 ),
					'dy'        => $attack,
				),
				array( 'url' => array( 'not a string' ) ),
			),
			array(
				'baseSize'      => $attack,
				'gap'           => $attack,
				'justification' => $attack,
				'layout'        => $attack,
				'linkTarget'    => $attack,
			)
		);

		$this->assertStringNotContainsString( '<script', $html );
		$this->assertStringNotContainsString( 'javascript:', $html );
		$this->assertStringNotContainsString( 'color:red', $html );
		$this->assertSame( 1, substr_count( $html, '<li ' ) );
		$this->assertSame( '--slg-size:48px;--slg-gap:16px;--slg-count:1', $this->gallery_style( $html ) );
	}
}
