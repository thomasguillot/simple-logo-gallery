/**
 * External dependencies
 */
const fs = require( 'fs' );
const path = require( 'path' );
// eslint-disable-next-line import/no-extraneous-dependencies -- provided by @wordpress/scripts.
const { expect, test } = require( '@playwright/test' );

const GALLERY = 'evenr/logo-gallery';
const LOGO = 'evenr/logo';
const images = path.join( __dirname, '..', '..', '.wordpress-org' );
const wide = 'banner-772x250.png';
const square = 'icon-128x128.png';

/**
 * Upload an image from the listing images.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          file
 * @return {Promise<{id: number, url: string, alt: string}>} Logo attributes.
 */
async function upload( page, file ) {
	const data = fs.readFileSync( path.join( images, file ), 'base64' );
	return page.evaluate(
		async ( [ name, base64 ] ) => {
			const bytes = Uint8Array.from( window.atob( base64 ), ( char ) =>
				char.charCodeAt( 0 )
			);
			const body = new window.FormData();
			body.append(
				'file',
				new window.File( [ bytes ], name, { type: 'image/png' } )
			);
			const media = await window.wp.apiFetch( {
				path: '/wp/v2/media',
				method: 'POST',
				body,
			} );
			return { id: media.id, url: media.source_url, alt: '' };
		},
		[ file, data ]
	);
}

/**
 * Draw a black rectangle on a larger canvas and upload it.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          name
 * @param {string}                          background Fill, or an empty string.
 * @return {Promise<{id: number, url: string, alt: string}>} Logo attributes.
 */
const uploadDrawing = ( page, name, background ) =>
	page.evaluate(
		async ( [ fileName, fill ] ) => {
			const canvas = document.createElement( 'canvas' );
			canvas.width = 400;
			canvas.height = 200;
			const context = canvas.getContext( '2d' );
			if ( fill ) {
				context.fillStyle = fill;
				context.fillRect( 0, 0, 400, 200 );
			}
			context.fillStyle = '#000';
			context.fillRect( 100, 75, 200, 50 );
			const blob = await new Promise( ( resolve ) =>
				canvas.toBlob( resolve )
			);
			const body = new window.FormData();
			body.append( 'file', new window.File( [ blob ], fileName ) );
			const media = await window.wp.apiFetch( {
				path: '/wp/v2/media',
				method: 'POST',
				body,
			} );
			return { id: media.id, url: media.source_url, alt: '' };
		},
		[ name, background ]
	);

/**
 * Publish a post and open it in the editor.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          content Block markup.
 */
async function openPost( page, content ) {
	const id = await page.evaluate(
		( markup ) =>
			window.wp
				.apiFetch( {
					path: '/wp/v2/posts',
					method: 'POST',
					data: {
						title: 'Logos',
						status: 'publish',
						content: markup,
					},
				} )
				.then( ( post ) => post.id ),
		content
	);
	await page.goto( `/wp-admin/post.php?post=${ id }&action=edit` );
	await page.waitForFunction( () =>
		window.wp?.data?.select( 'core/editor' ).getCurrentPostId()
	);
	await page.evaluate( () =>
		window.wp.data
			.dispatch( 'core/preferences' )
			.set( 'core/edit-post', 'welcomeGuide', false )
	);
	// The blocks show before their styles arrive, which takes longest on 7.0.
	await page.waitForFunction( () => {
		const frame = document.querySelector( 'iframe[name="editor-canvas"]' );
		const canvas = frame ? frame.contentDocument : document;
		const galleries = canvas?.querySelectorAll(
			'.wp-block-evenr-logo-gallery'
		);
		return (
			canvas?.readyState === 'complete' &&
			!! canvas.querySelector( '.is-root-container' ) &&
			Array.from( canvas.styleSheets ).length > 0 &&
			Array.from(
				canvas.querySelectorAll( 'link[rel="stylesheet"]' )
			).every( ( { sheet } ) => sheet ) &&
			Array.from( galleries ).every(
				( gallery ) =>
					canvas.defaultView
						.getComputedStyle( gallery )
						.getPropertyValue( '--elg-current-size' ) !== ''
			)
		);
	} );
}

const block = ( name, attributes, inner = '' ) =>
	`<!-- wp:${ name } ${ JSON.stringify( attributes ) } -->${ inner }<!-- /wp:${ name } -->`;

const getLogos = ( page ) =>
	page.evaluate( ( name ) => {
		const { getBlocksByName, getBlockAttributes } =
			window.wp.data.select( 'core/block-editor' );
		return getBlocksByName( name ).map( getBlockAttributes );
	}, LOGO );

const isDirty = ( page ) =>
	page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).isEditedPostDirty()
	);

const hasUndo = ( page ) =>
	page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).hasEditorUndo()
	);

const selectNth = ( page, name, index ) =>
	page.evaluate(
		( [ blockName, position ] ) => {
			const { getBlocksByName } =
				window.wp.data.select( 'core/block-editor' );
			window.wp.data
				.dispatch( 'core/block-editor' )
				.selectBlock( getBlocksByName( blockName )[ position ] );
		},
		[ name, index ]
	);

const selectFirst = ( page, name ) => selectNth( page, name, 0 );

const openBlockSettings = ( page ) =>
	page.evaluate( () =>
		window.wp.data
			.dispatch( 'core/interface' )
			.enableComplementaryArea( 'core', 'edit-post/block' )
	);

/**
 * Show the settings of the selected gallery, which are behind its list of logos.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          name Settings or Styles.
 */
async function openGallerySettings( page, name = 'Settings' ) {
	await openBlockSettings( page );
	await page
		.getByRole( 'region', { name: 'Editor settings' } )
		.getByRole( 'tab', { name, exact: true } )
		.click();
}

const waitForSizes = ( page ) =>
	expect
		.poll( async () => {
			const logos = await getLogos( page );
			return logos.length > 0 && logos.every( ( logo ) => logo.w > 0 );
		} )
		.toBe( true );

/**
 * Save with the button an author uses, and return the stored content.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<string>} Block markup.
 */
async function save( page ) {
	await page
		.getByRole( 'region', { name: 'Editor top bar' } )
		.getByRole( 'button', { name: 'Save', exact: true } )
		.click();
	await expect.poll( () => isDirty( page ) ).toBe( false );
	return page.evaluate( () =>
		window.wp.data
			.select( 'core/editor' )
			.getCurrentPostAttribute( 'content' )
	);
}

/**
 * Change an alternative text in the Media Library, as its window does: without
 * telling the editor.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number}                          id
 * @param {string}                          text
 */
const setAlt = ( page, id, text ) =>
	page.evaluate(
		( [ item, altText ] ) =>
			window.wp.apiFetch( {
				path: `/wp/v2/media/${ item }`,
				method: 'POST',
				data: { alt_text: altText },
			} ),
		[ id, text ]
	);

/**
 * Choose an image in the open window of the Media Library.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number}                          id
 */
async function pickMedia( page, id ) {
	const dialog = page.getByRole( 'dialog' );
	await dialog.getByRole( 'tab', { name: 'Media Library' } ).click();
	await dialog.locator( `[data-id="${ id }"]` ).click();
	await dialog.getByRole( 'button', { name: 'Select', exact: true } ).click();
}

/**
 * Keep uploads waiting, so that a test can look at them and decide how they end.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<Object>} Functions that wait for uploads to start, and that
 *                           finish or refuse one, by its number. Finishing can
 *                           give the file an alternative text, as WordPress does
 *                           for one that carries its own.
 */
async function holdUploads( page ) {
	const held = [];
	await page.route(
		( url ) =>
			/\/wp\/v2\/media(\?|&|$)/.test( decodeURIComponent( url.href ) ),
		( route ) =>
			route.request().method() === 'POST'
				? held.push( route )
				: route.fallback()
	);
	return {
		waitFor: ( count ) =>
			expect.poll( () => held.length ).toBeGreaterThanOrEqual( count ),
		finish: async ( index, alt ) => {
			if ( alt === undefined ) {
				return held[ index ].continue();
			}
			const response = await held[ index ].fetch();
			const item = await response.json();
			await held[ index ].fulfill( {
				response,
				json: { ...item, alt_text: alt },
			} );
		},
		refuse: ( index ) =>
			held[ index ].fulfill( {
				status: 500,
				json: { code: 'broken', message: 'The disk is full.' },
			} ),
	};
}

/**
 * Choose files in a menu of the toolbar.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          menu           Add or Replace.
 * @param {string[]}                        files          Names of listing images.
 * @param {boolean}                         isHeldInMemory Whether a route can
 *                                                         send the files on.
 */
async function uploadFrom( page, menu, files, isHeldInMemory ) {
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: menu, exact: true } )
		.click();
	const chooser = page.waitForEvent( 'filechooser' );
	await page.getByRole( 'menuitem', { name: 'Upload' } ).click();
	await (
		await chooser
	).setFiles(
		files.map( ( name ) =>
			isHeldInMemory
				? {
						name,
						mimeType: 'image/png',
						buffer: fs.readFileSync( path.join( images, name ) ),
					}
				: path.join( images, name )
		)
	);
}

const getEditedContent = ( page ) =>
	page.evaluate( () =>
		window.wp.data.select( 'core/editor' ).getEditedPostContent()
	);

const undo = ( page ) =>
	page.evaluate( () => window.wp.data.dispatch( 'core/editor' ).undo() );

/**
 * Choose images for a gallery in the open window of the Media Library.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number[]}                        ids
 * @param {() => Promise<void>}             whileOpen What happens before the window closes.
 */
async function pickGallery( page, ids, whileOpen = async () => {} ) {
	const dialog = page.getByRole( 'dialog' );
	await dialog.getByRole( 'tab', { name: 'Media Library' } ).click();
	for ( const id of ids ) {
		await dialog
			.locator( `[data-id="${ id }"]` )
			.click( { modifiers: [ 'ControlOrMeta' ] } );
	}
	await whileOpen();
	// The second names are for a gallery without images of the Media Library.
	await dialog
		.getByRole( 'button', {
			name: /^(Add to gallery|Create a new gallery)$/,
		} )
		.click();
	await dialog
		.getByRole( 'button', { name: /^(Update|Insert) gallery$/ } )
		.click();
}

/**
 * Open the window of the Media Library from a menu of the toolbar.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          menu Add or Replace.
 */
async function openLibrary( page, menu ) {
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: menu, exact: true } )
		.click();
	await page.getByRole( 'menuitem', { name: 'Open Media Library' } ).click();
}

/**
 * Add images of the Media Library to the selected gallery.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number[]}                        ids
 * @param {() => Promise<void>}             whileOpen What happens before the window closes.
 */
async function addFromLibrary( page, ids, whileOpen ) {
	await openLibrary( page, 'Add' );
	await pickGallery( page, ids, whileOpen );
}

/**
 * Open the post as a visitor, and get the alternative texts of its logos.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<string[]>} The texts.
 */
async function getPrintedAlts( page ) {
	await page.goto(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getPermalink()
		)
	);
	return page
		.locator( '.wp-block-evenr-logo-gallery__image' )
		.evaluateAll( ( pictures ) => pictures.map( ( { alt } ) => alt ) );
}

/**
 * Whether the editor looks at a file again, to see whether it has changed.
 *
 * @param {import('@playwright/test').Request} request
 * @return {boolean} False when it shows or measures an image.
 */
const isCheck = ( request ) =>
	request.resourceType() === 'fetch' &&
	/\.(png|svg)$/.test( new URL( request.url() ).pathname );

test.beforeEach( async ( { page } ) => {
	// Most tests make up the sizes of their logos, and would lose them.
	await page.route( /\.(png|svg)/, ( route ) =>
		isCheck( route.request() ) ? route.abort() : route.fallback()
	);
	await page.goto( '/wp-admin/post-new.php' );
	await page.waitForFunction( () => window.wp?.apiFetch );
} );

test( 'a size that arrives after a save can be saved, and is not an undo step', async ( {
	page,
} ) => {
	const logo = await upload( page, wide );
	let release;
	const held = new Promise( ( resolve ) => ( release = resolve ) );
	await page.route( `**/${ path.basename( logo.url ) }*`, async ( route ) => {
		await held;
		await route.continue();
	} );

	await openPost( page, '' );
	await page.evaluate(
		( [ gallery, name, attributes ] ) => {
			const { createBlock } = window.wp.blocks;
			window.wp.data
				.dispatch( 'core/block-editor' )
				.insertBlock(
					createBlock( gallery, {}, [
						createBlock( name, attributes ),
					] )
				);
		},
		[ GALLERY, LOGO, logo ]
	);
	expect( await save( page ) ).not.toContain( '"w":' );

	release();
	await waitForSizes( page );
	expect( await save( page ) ).toContain( '"w":' );

	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).undo()
	);
	expect( await getLogos( page ) ).toEqual( [] );
} );

test( 'a solid background is shown whole and transparent margins are cropped', async ( {
	page,
} ) => {
	const logos = [
		await uploadDrawing( page, 'clear.png', '' ),
		await uploadDrawing( page, 'white.png', '#fff' ),
	];
	await openPost(
		page,
		block(
			GALLERY,
			{},
			logos.map( ( logo ) => block( LOGO, logo ) ).join( '' )
		)
	);
	await waitForSizes( page );

	const [ clear, white ] = await getLogos( page );
	expect( clear.crop ).toHaveLength( 4 );
	expect( white.crop ).toBeUndefined();
	expect( white.w / white.h ).toBeCloseTo( 2, 1 );
	// Half of the picture is artwork, so the artwork is about as wide as the
	// cropped logo.
	expect( white.w / 2 / clear.w ).toBeGreaterThan( 0.85 );
	expect( white.w / 2 / clear.w ).toBeLessThan( 1.15 );
} );

test( 'a new gallery is saved without the default spacing and pause button', async ( {
	page,
} ) => {
	const logo = {
		...( await upload( page, wide ) ),
		alt: 'Wide',
		w: 3,
		h: 1,
	};
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const spacing = page
		.getByRole( 'region', { name: 'Editor settings' } )
		.getByRole( 'spinbutton', { name: 'Block spacing' } );
	await selectFirst( page, GALLERY );
	await openGallerySettings( page, 'Styles' );
	await expect( spacing ).toHaveValue( '32' );
	expect( await isDirty( page ) ).toBe( false );

	await spacing.fill( '200' );
	await spacing.press( 'Tab' );
	expect( await save( page ) ).toContain( 'logo-gallery {"gap":128}' );

	await page.getByRole( 'button', { name: 'Block Inserter' } ).click();
	await page.getByRole( 'searchbox', { name: 'Search' } ).fill( 'marquee' );
	await page
		.getByRole( 'option', { name: 'Evenr Logo Gallery', exact: true } )
		.click();
	await expect
		.poll( () =>
			page.evaluate( ( name ) => {
				const { getBlocksByName, getBlockAttributes } =
					window.wp.data.select( 'core/block-editor' );
				return getBlocksByName( name ).map( ( id ) => {
					const { gap, marqueePauseButton } =
						getBlockAttributes( id );
					return [ gap, marqueePauseButton ];
				} );
			}, GALLERY )
		)
		.toEqual( [
			[ 128, false ],
			[ 32, false ],
		] );

	const content = await save( page );
	expect( content ).toContain( '<!-- wp:evenr/logo-gallery /-->' );
} );

test( 'a core Gallery becomes a logo gallery and back', async ( { page } ) => {
	const first = { ...( await upload( page, wide ) ), alt: 'Wide' };
	const second = { ...( await upload( page, square ) ), alt: 'Square' };
	const thumbnail = {
		...first,
		url: first.url.replace( '.png', '-150x150.png' ),
	};
	const href = 'https://a.example/';
	const image = ( { id, url, alt }, link = '' ) => {
		const img = `<img src="${ url }" alt="${ alt }" class="wp-image-${ id }"/>`;
		const attributes = link
			? { id, linkDestination: 'custom' }
			: { id, linkDestination: 'none' };
		return block(
			'image',
			attributes,
			`<figure class="wp-block-image">${
				link
					? `<a href="${ link }" target="_blank" rel="noreferrer noopener">${ img }</a>`
					: img
			}</figure>`
		);
	};
	await openPost(
		page,
		block(
			'gallery',
			{
				linkTo: 'none',
				align: 'wide',
				style: { color: { background: '#1a2b3c' } },
			},
			`<figure class="wp-block-gallery alignwide has-nested-images columns-default is-cropped has-background" style="background-color:#1a2b3c">${ image(
				thumbnail,
				href
			) }${ image( second ) }</figure>`
		) +
			image( second ) +
			image( thumbnail, href )
	);
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	const change = async ( from, to ) => {
		await toolbar.getByRole( 'button', { name: from } ).first().click();
		await page.getByRole( 'menuitem', { name: to, exact: true } ).click();
	};
	const getBlocks = () =>
		page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.map( ( { name, attributes, innerBlocks } ) => ( {
					name,
					align: attributes.align,
					background: attributes.style?.color?.background,
					gap: attributes.gap,
					linkTarget: attributes.linkTarget,
					images: innerBlocks.map( ( inner ) => [
						inner.attributes.id,
						inner.attributes.url,
						inner.attributes.alt,
						inner.attributes.href,
					] ),
				} ) )
		);
	const linked = [ first.id, first.url, first.alt, href ];
	const plain = [ second.id, second.url, second.alt, undefined ];

	await selectFirst( page, 'core/gallery' );
	await change( 'Gallery', 'Evenr Logo Gallery' );
	await waitForSizes( page );
	expect( ( await getBlocks() )[ 0 ] ).toEqual( {
		name: GALLERY,
		align: 'wide',
		background: '#1a2b3c',
		gap: 32,
		linkTarget: '_blank',
		images: [ linked, plain ],
	} );

	await selectFirst( page, GALLERY );
	await change( 'Evenr Logo Gallery', 'Gallery' );
	expect( ( await getBlocks() )[ 0 ] ).toMatchObject( {
		name: 'core/gallery',
		align: 'wide',
		background: '#1a2b3c',
		images: [ linked, plain ],
	} );

	await page.evaluate( () => {
		const { getBlockOrder } = window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.multiSelect( getBlockOrder()[ 1 ], getBlockOrder()[ 2 ] );
	} );
	await change( /Image|Multiple blocks/, 'Evenr Logo Gallery' );
	await waitForSizes( page );
	// A cropped thumbnail is square, and the whole banner is wide.
	const measured = ( await getLogos( page ) )[ 1 ];
	expect( measured.w / measured.h ).toBeGreaterThan( 2 );
	expect( ( await getBlocks() )[ 1 ] ).toMatchObject( {
		name: GALLERY,
		images: [ plain, linked ],
	} );
} );

test( 'a Gallery made from logos has the alt texts of the site', async ( {
	page,
} ) => {
	const size = { w: 1, h: 1 };
	const added = { ...( await upload( page, wide ) ), ...size };
	await setAlt( page, added.id, 'Library' );
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, { ...added, alt: 'Typed' } ) + block( LOGO, added )
		)
	);
	await selectFirst( page, GALLERY );
	const texts = await page.evaluate( ( name ) => {
		const { getBlock, getBlocksByName } =
			window.wp.data.select( 'core/block-editor' );
		return window.wp.blocks
			.switchToBlockType(
				getBlock( getBlocksByName( name )[ 0 ] ),
				'core/gallery'
			)[ 0 ]
			.innerBlocks.map( ( { attributes } ) => attributes.alt );
	}, GALLERY );
	expect( texts ).toEqual( [ 'Typed', '' ] );
	expect( await getPrintedAlts( page ) ).toEqual( texts );
} );

test( 'logos made from images keep the alt texts of the images', async ( {
	page,
} ) => {
	const { id, url } = await upload( page, square );
	await setAlt( page, id, 'Library' );
	await openPost( page, '' );
	await page.evaluate(
		( attributes ) => {
			const { createBlock, switchToBlockType } = window.wp.blocks;
			window.wp.data.dispatch( 'core/block-editor' ).resetBlocks(
				switchToBlockType(
					createBlock( 'core/gallery', {}, [
						createBlock( 'core/image', {
							...attributes,
							alt: 'Typed',
						} ),
						createBlock( 'core/image', attributes ),
					] ),
					'evenr/logo-gallery'
				)
			);
		},
		{ id, url }
	);
	await waitForSizes( page );
	await save( page );
	expect( await getPrintedAlts( page ) ).toEqual( [ 'Typed', '' ] );
} );

test( 'a new logo copies the alt text of the Media Library, and keeps its own', async ( {
	page,
} ) => {
	const first = await upload( page, wide );
	const second = await upload( page, square );
	await setAlt( page, first.id, 'Banner' );
	await setAlt( page, second.id, 'Icon' );
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, {
				...first,
				alt: 'Typed',
				w: 3,
				h: 1,
			} )
		)
	);
	const settings = page.getByRole( 'region', { name: 'Editor settings' } );
	const field = settings.getByRole( 'textbox', { name: 'Alternative text' } );
	const linkNote = settings.getByText(
		'If you leave it empty, screen readers read'
	);
	await openBlockSettings( page );
	await selectFirst( page, LOGO );
	await expect( field ).toHaveValue( 'Typed' );

	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Replace' } )
		.click();
	await page.getByRole( 'menuitem', { name: 'Open Media Library' } ).click();
	await pickMedia( page, second.id );
	await expect( field ).toHaveValue( 'Icon' );
	await expect( linkNote ).toHaveCount( 0 );
	await waitForSizes( page );

	await field.fill( '' );
	await save( page );
	expect( await getPrintedAlts( page ) ).toEqual( [ '' ] );

	await page.goBack();
	await openBlockSettings( page );
	await selectFirst( page, LOGO );
	await expect( field ).toHaveValue( '' );
	await expect(
		settings.getByText( 'Leave empty if decorative.' )
	).toBeVisible();
	await page.evaluate( ( name ) => {
		const { getBlocksByName } =
			window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.updateBlockAttributes( getBlocksByName( name )[ 0 ], {
				href: 'https://a.example/',
			} );
	}, LOGO );
	await expect( linkNote ).toBeVisible();
	await expect(
		settings.getByText( 'Leave empty if decorative.' )
	).toHaveCount( 0 );
	await save( page );
	expect( await getPrintedAlts( page ) ).toEqual( [ 'icon-128×128' ] );
} );

test( 'the toolbar of a logo adds an empty one after it, as that of an image does', async ( {
	page,
} ) => {
	test.skip(
		process.env.WP_VERSION === '7.0',
		'WordPress has this button since 7.2.'
	);
	const first = {
		...( await upload( page, wide ) ),
		alt: 'Wide',
		w: 3,
		h: 1,
	};
	const last = { ...first, alt: 'Last' };
	const gallery = ( attributes ) =>
		block(
			GALLERY,
			attributes,
			block( LOGO, first ) + block( LOGO, last )
		);
	await openPost(
		page,
		gallery( {} ) +
			gallery( { layout: 'marquee' } ) +
			block(
				'group',
				{ templateLock: 'all' },
				`<div class="wp-block-group">${ gallery( {} ) }</div>`
			)
	);
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	const parent = toolbar.locator( '.block-editor-block-parent-selector' );
	const button = parent.getByRole( 'button', { name: 'Add logo' } );
	for ( const index of [ 0, 2 ] ) {
		await selectNth( page, LOGO, index );
		await expect( button ).toHaveCount( 1 );
		await button.click();
		await expect
			.poll( async () =>
				( await getLogos( page ) ).map( ( { url } ) => !! url )
			)
			.toEqual(
				[ 0, 1, 2, 3, 4, 5, 6 ].map( ( place ) => place !== index + 1 )
			);
		await selectNth( page, GALLERY, 0 );
		await expect
			.poll( async () => ( await getLogos( page ) ).length )
			.toBe( 6 );
	}
	// Nothing can be added where the layout is locked.
	await selectNth( page, LOGO, 4 );
	await expect(
		toolbar.getByRole( 'button', { name: 'Replace' } )
	).toBeVisible();
	await expect( button ).toHaveCount( 0 );
} );

test( 'an empty logo takes a file, or goes away', async ( { page } ) => {
	const first = { ...( await upload( page, wide ) ), alt: 'Wide' };
	const icon = await upload( page, square );
	await setAlt( page, icon.id, 'Icon' );
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, first ) + block( LOGO, first ) )
	);
	await waitForSizes( page );
	const [ { w, h } ] = await getLogos( page );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const addEmpty = () =>
		page.evaluate(
			( [ gallery, name, attributes ] ) => {
				const { getBlocksByName } =
					window.wp.data.select( 'core/block-editor' );
				window.wp.data.dispatch( 'core/block-editor' ).insertBlock(
					// WordPress gives it the size of the logo beside it.
					window.wp.blocks.createBlock( name, attributes ),
					1,
					getBlocksByName( gallery )[ 0 ]
				);
			},
			[ GALLERY, LOGO, { w, h } ]
		);
	const placeholder = canvas.locator(
		'.wp-block-evenr-logo-gallery__item.is-empty'
	);
	const getAlts = async () =>
		( await getLogos( page ) ).map( ( { alt } ) => alt );

	await addEmpty();
	await expect( placeholder ).toBeVisible();
	await selectFirst( page, GALLERY );
	await expect.poll( getAlts ).toEqual( [ 'Wide', 'Wide' ] );

	await addEmpty();
	await placeholder.getByRole( 'button', { name: 'Media Library' } ).click();
	await pickMedia( page, icon.id );
	await expect.poll( getAlts ).toEqual( [ 'Wide', 'Icon', 'Wide' ] );
	await waitForSizes( page );
	const [ , added ] = await getLogos( page );
	expect( added.id ).toBe( icon.id );
	expect( added.w / added.h ).toBeLessThan( w / h / 2 );
	await selectFirst( page, GALLERY );
	await expect.poll( getAlts ).toEqual( [ 'Wide', 'Icon', 'Wide' ] );

	await addEmpty();
	await placeholder
		.locator( 'input[type="file"]' )
		.setInputFiles( path.join( images, square ) );
	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { id } ) => !! id )
		)
		.toEqual( [ true, true, true, true ] );
	expect( ( await getLogos( page ) )[ 1 ].url ).toContain( 'icon-128x128' );

	// It is not saved, also while it is there, and goes from a copy too.
	await addEmpty();
	const content = await save( page );
	expect( content.match( /wp:evenr\/logo /g ) ).toHaveLength( 4 );
	await expect( placeholder ).toHaveCount( 1 );
	await page.evaluate( ( name ) => {
		const { getBlocksByName } =
			window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.duplicateBlocks( getBlocksByName( name ) );
	}, GALLERY );
	await expect
		.poll( () =>
			page.evaluate(
				( name ) =>
					window.wp.data
						.select( 'core/block-editor' )
						.getBlocksByName( name ).length,
				GALLERY
			)
		)
		.toBe( 2 );
	await selectNth( page, GALLERY, 0 );
	await expect( placeholder ).toHaveCount( 0 );
	expect( await getLogos( page ) ).toHaveLength( 8 );
} );

test( 'another block that somebody put between the logos by hand is kept', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), alt: 'Wide' };
	const text =
		'<!-- wp:paragraph -->\n<p>Between the logos</p>\n<!-- /wp:paragraph -->';
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, logo ) + text + block( LOGO, logo ) )
	);
	await waitForSizes( page );
	expect( await save( page ) ).toContain( 'Between the logos' );
} );

test( 'an empty logo in saved content goes away when the post is opened', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, logo ) + block( LOGO, { w: 3, h: 1 } )
		)
	);
	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { url } ) => !! url )
		)
		.toEqual( [ true ] );
	await page.waitForTimeout( 500 );
	expect( await isDirty( page ) ).toBe( false );
	expect( await hasUndo( page ) ).toBe( false );
	expect(
		await page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.every( ( { isValid } ) => isValid )
		)
	).toBe( true );
} );

test( 'an empty logo with a name stays, also when its upload fails', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	const metadata = { name: 'Soon' };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, logo ) + block( LOGO, { metadata } ) )
	);
	const placeholder = page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( '.wp-block-evenr-logo-gallery__item.is-empty' );
	await expect( placeholder ).toBeVisible();
	await selectNth( page, LOGO, 1 );
	await selectNth( page, LOGO, 0 );
	await page.waitForTimeout( 500 );
	await expect( placeholder ).toBeVisible();
	expect( await isDirty( page ) ).toBe( false );

	const uploads = await holdUploads( page );
	await placeholder
		.locator( 'input[type="file"]' )
		.setInputFiles( path.join( images, square ) );
	await uploads.waitFor( 1 );
	await expect( placeholder ).toHaveCount( 0 );
	await uploads.refuse( 0 );
	await expect( placeholder ).toBeVisible();
	expect( ( await getLogos( page ) )[ 1 ].metadata ).toEqual( metadata );
} );

test( 'several selected logos cannot be replaced or linked', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, logo ) + block( LOGO, logo ) )
	);
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	const getButtons = () =>
		toolbar.getByRole( 'button', { name: /^(Link|Replace)$/ } ).count();
	await selectFirst( page, LOGO );
	await expect.poll( getButtons ).toBe( 2 );

	await page.evaluate( ( name ) => {
		const ids = window.wp.data
			.select( 'core/block-editor' )
			.getBlocksByName( name );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.multiSelect( ids[ 0 ], ids[ 1 ] );
	}, LOGO );
	await expect(
		toolbar.getByRole( 'button', { name: 'Options' } )
	).toBeVisible();
	await expect.poll( getButtons ).toBe( 0 );
} );

test( 'the layout is chosen from a list', async ( { page } ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block( GALLERY, { layout: 'row' }, block( LOGO, logo ) )
	);
	await selectFirst( page, GALLERY );
	await openGallerySettings( page );
	const layout = page.getByRole( 'combobox', { name: 'Layout' } );
	await expect( layout ).toHaveValue( 'row' );
	await expect( layout.getByRole( 'option' ) ).toHaveText( [
		'Wrap',
		'One row',
		'Marquee',
	] );
	expect( await isDirty( page ) ).toBe( false );

	await layout.selectOption( 'Marquee' );
	await expect( page.getByText( 'Logos scroll in a loop.' ) ).toBeVisible();
	expect( await save( page ) ).toContain(
		'logo-gallery {"layout":"marquee"}'
	);

	await layout.selectOption( 'Wrap' );
	expect( await save( page ) ).not.toContain( '"layout"' );
} );

test( 'the sidebar lists the logos, and leads back from one to its gallery', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, { ...logo, alt: 'Quillby' } ) +
				block( LOGO, { ...logo, alt: 'Halfmoon' } )
		)
	);
	const settings = page.getByRole( 'region', { name: 'Editor settings' } );
	await selectFirst( page, GALLERY );
	await openBlockSettings( page );
	const names = settings.getByRole( 'treegrid' ).getByRole( 'link' );
	await expect( names ).toHaveText( [ 'Quillby', 'Halfmoon' ] );

	await names.nth( 1 ).click();
	await expect.poll( () => getSelected( page ) ).toBe( 'Halfmoon' );

	await selectFirst( page, LOGO );
	await expect(
		settings.getByRole( 'textbox', { name: 'Alternative text' } )
	).toHaveValue( 'Quillby' );
	await settings
		.getByRole( 'button', { name: 'Go to "Evenr Logo Gallery" block' } )
		.click();
	await expect.poll( () => getSelected( page ) ).toBe( GALLERY );
	expect( await isDirty( page ) ).toBe( false );
} );

test( 'List View tells logos apart', async ( { page } ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, { ...logo, alt: 'Quillby' } ) + block( LOGO, logo )
		)
	);
	await selectFirst( page, LOGO );
	await page.getByRole( 'button', { name: 'Document Overview' } ).click();
	const list = page.getByRole( 'treegrid', {
		name: 'Block navigation structure',
	} );
	await expect( list.getByRole( 'link', { name: 'Quillby' } ) ).toBeVisible();
	await expect( list.getByRole( 'link', { name: 'banner' } ) ).toBeVisible();
} );

test( 'Add takes logos from the library and from the computer, and keeps the others', async ( {
	page,
} ) => {
	const size = { w: 3, h: 1 };
	const old = { ...( await upload( page, wide ) ), alt: 'Old', ...size };
	const linked = {
		...( await upload( page, square ) ),
		alt: 'Linked',
		href: 'https://a.example/',
		...size,
	};
	const added = await upload( page, square );
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, old ) + block( LOGO, linked ) )
	);
	const before = await getLogos( page );
	const getClientIds = () =>
		page.evaluate(
			( name ) =>
				window.wp.data
					.select( 'core/block-editor' )
					.getBlocksByName( name ),
			LOGO
		);
	const clientIds = await getClientIds();

	await selectFirst( page, GALLERY );
	await addFromLibrary( page, [ added.id ] );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 2 ]?.id )
		.toBe( added.id );
	expect( ( await getLogos( page ) ).slice( 0, 2 ) ).toEqual( before );
	expect( ( await getClientIds() ).slice( 0, 2 ) ).toEqual( clientIds );

	await selectFirst( page, GALLERY );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Add', exact: true } )
		.click();
	const chooser = page.waitForEvent( 'filechooser' );
	await page.getByRole( 'menuitem', { name: 'Upload' } ).click();
	await ( await chooser ).setFiles( path.join( images, wide ) );
	await expect
		.poll( async () => ( await getLogos( page ) ).length )
		.toBe( 4 );
	await waitForSizes( page );
	expect( ( await getLogos( page ) ).slice( 0, 2 ) ).toEqual( before );
} );

/**
 * Get what the first gallery holds, in order: the file or the name of a logo,
 * and the name of another block.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<string[]>} One text for each block.
 */
const getContents = ( page ) =>
	page.evaluate(
		( [ gallery, logo ] ) => {
			const { getBlocks, getBlocksByName } =
				window.wp.data.select( 'core/block-editor' );
			return getBlocks( getBlocksByName( gallery )[ 0 ] ).map(
				( { name, attributes: { url, blob, metadata } } ) =>
					name === logo
						? ( blob && 'uploading' ) ||
							url?.split( '/' ).pop() ||
							metadata?.name
						: name
			);
		},
		[ GALLERY, LOGO ]
	);

const textBetween = block( 'paragraph', {}, '<p>Between the logos</p>' );

test( 'adding from the library keeps what it does not list, in its place', async ( {
	page,
} ) => {
	const size = { w: 3, h: 1 };
	const first = await upload( page, wide );
	const second = await upload( page, square );
	const added = await upload( page, square );
	const [ one, two, three ] = [ first, second, added ].map( ( { url } ) =>
		url.split( '/' ).pop()
	);
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, { ...first, ...size } ) +
				textBetween +
				block( LOGO, { metadata: { name: 'Soon' } } ) +
				block( LOGO, { ...second, ...size } )
		)
	);
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ wide ] );
	await uploads.waitFor( 1 );
	const before = [ one, 'core/paragraph', 'Soon', two, 'uploading' ];
	await expect.poll( () => getContents( page ) ).toEqual( before );

	await selectFirst( page, GALLERY );
	await addFromLibrary( page, [ added.id ] );
	await expect
		.poll( () => getContents( page ) )
		.toEqual( [ ...before, three ] );
	await undo( page );
	await expect.poll( () => getContents( page ) ).toEqual( before );

	await uploads.finish( 0 );
	const banner = expect.stringMatching( /^banner.*png$/ );
	const after = [ one, 'core/paragraph', 'Soon', two, banner ];
	await expect.poll( () => getContents( page ) ).toEqual( after );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).redo()
	);
	await expect
		.poll( () => getContents( page ) )
		.toEqual( [ ...after, three ] );
	const content = await save( page );
	expect( content ).toContain( 'Between the logos' );
	expect( content ).toContain( 'Soon' );
	expect( content ).not.toContain( 'blob' );
} );

test( 'one Undo takes back a choice from the library, and one Redo repeats it', async ( {
	page,
} ) => {
	const old = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	const icon = await upload( page, square );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const openPlaceholder = () =>
		canvas.getByRole( 'button', { name: 'Media Library' } ).click();
	const addEmpty = () =>
		page.evaluate(
			( [ gallery, name ] ) => {
				const { getBlocksByName } =
					window.wp.data.select( 'core/block-editor' );
				window.wp.data
					.dispatch( 'core/block-editor' )
					.insertBlock(
						window.wp.blocks.createBlock( name ),
						1,
						getBlocksByName( gallery )[ 0 ]
					);
			},
			[ GALLERY, LOGO ]
		);
	const getIds = async () =>
		( await getLogos( page ) ).map( ( { id } ) => id ?? null );
	const cases = [
		{
			start: [ old ],
			choose: async () => {
				await selectFirst( page, GALLERY );
				await addFromLibrary( page, [ icon.id ] );
			},
			before: [ old.id ],
			after: [ old.id, icon.id ],
		},
		{
			start: [],
			choose: async () => {
				await openPlaceholder();
				await pickGallery( page, [ icon.id ] );
			},
			before: [],
			after: [ icon.id ],
		},
		{
			start: [ old ],
			choose: async () => {
				await selectFirst( page, LOGO );
				await openLibrary( page, 'Replace' );
				await pickMedia( page, icon.id );
			},
			before: [ old.id ],
			after: [ icon.id ],
		},
		{
			start: [ old ],
			choose: async () => {
				await addEmpty();
				await openPlaceholder();
				await pickMedia( page, icon.id );
			},
			before: [ old.id, null ],
			after: [ old.id, icon.id ],
		},
	];
	for ( const { start, choose, before, after } of cases ) {
		await page.goto( '/wp-admin/post-new.php' );
		await page.waitForFunction( () => window.wp?.apiFetch );
		await openPost(
			page,
			block(
				GALLERY,
				{},
				start.map( ( logo ) => block( LOGO, logo ) ).join( '' )
			)
		);
		await choose();
		await expect.poll( getIds ).toEqual( after );
		await waitForSizes( page );
		await undo( page );
		expect( await getIds() ).toEqual( before );
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).redo()
		);
		expect( await getIds() ).toEqual( after );
	}
} );

test( 'a logo whose upload ends while the library is open stays', async ( {
	page,
} ) => {
	const first = await upload( page, wide );
	const added = await upload( page, square );
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...first, w: 3, h: 1 } ) )
	);
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 1 );
	await selectFirst( page, GALLERY );
	const getIds = async () =>
		( await getLogos( page ) ).map( ( { id } ) => id );
	let uploaded;
	await addFromLibrary( page, [ added.id ], async () => {
		await uploads.finish( 0 );
		await expect
			.poll( async () => ( uploaded = ( await getIds() )[ 1 ] ) )
			.toBeGreaterThan( 0 );
		// The gallery asks for the item of the logo then.
		await page.waitForTimeout( 1000 );
	} );
	await expect.poll( getIds ).toEqual( [ first.id, uploaded, added.id ] );
} );

/**
 * Keep the window of the Media Library waiting for the logos that a gallery
 * already has, as a slow connection does.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<() => Promise<void>>} Lets them arrive.
 */
async function holdListedLogos( page ) {
	const held = [];
	let isOpen = false;
	await page.route( '**/admin-ajax.php', ( route ) =>
		! isOpen && /post__in/.test( route.request().postData() ?? '' )
			? held.push( route )
			: route.fallback()
	);
	return async () => {
		expect( held.length ).toBeGreaterThan( 0 );
		isOpen = true;
		await Promise.all( held.map( ( route ) => route.continue() ) );
	};
}

test( 'a slow library changes no order and takes no logo away', async ( {
	page,
} ) => {
	const size = { w: 3, h: 1 };
	const files = [];
	for ( const file of [ wide, square, square, wide ] ) {
		files.push( await upload( page, file ) );
	}
	const [ one, two, three, four ] = files.map( ( { id } ) => id );
	const getIds = async () =>
		( await getLogos( page ) ).map( ( { id } ) => id );
	const dialog = page.getByRole( 'dialog' );
	const press = ( name ) => dialog.getByRole( 'button', { name } ).click();
	const getListed = () =>
		dialog
			.locator( '.attachments-browser:visible .attachments > li' )
			.evaluateAll( ( items ) =>
				items.map( ( { dataset } ) => Number( dataset.id ) )
			);
	const getItem = ( id ) =>
		dialog.locator( `.attachments > li[data-id="${ id }"]:visible` );
	const dragToFront = async ( id ) => {
		const from = await getItem( id ).boundingBox();
		const [ first ] = await getListed();
		const to = await getItem( first ).boundingBox();
		await page.mouse.move( from.x + 50, from.y + 50 );
		await page.mouse.down();
		await page.mouse.move( to.x + 30, to.y + 40, { steps: 10 } );
		await page.mouse.up();
	};
	// Once new ones are added, the window of WordPress 7.0 never shows those
	// that arrive later.
	const arriving = process.env.WP_VERSION === '7.0' ? [] : [ one, two ];
	const cases = [
		// Somebody is done before the window has the logos of the gallery.
		{ finish: async () => {}, order: [ one, two, three, four ] },
		// They arrive after the new ones.
		{
			finish: async ( release ) => {
				await release();
				await expect
					.poll( getListed )
					.toEqual( [ ...arriving, three, four ] );
			},
			order: [ one, two, three, four ],
		},
		// Somebody gave the new ones another order before that.
		{
			finish: async ( release ) => {
				await dragToFront( four );
				await expect.poll( getListed ).toEqual( [ four, three ] );
				await release();
				await expect
					.poll( getListed )
					.toEqual( [ ...arriving, four, three ] );
			},
			order: [ one, two, four, three ],
		},
		// Somebody moves one and takes one out after that.
		{
			finish: async ( release ) => {
				await release();
				await expect.poll( getListed ).toHaveLength( 4 );
				await dragToFront( four );
				await getItem( one ).hover();
				await getItem( one )
					.getByRole( 'button', { name: 'Remove' } )
					.click();
			},
			order: [ four, two, three ],
			isOnlyWhereTheyArrive: true,
		},
	].filter(
		( { isOnlyWhereTheyArrive } ) =>
			! isOnlyWhereTheyArrive || arriving.length
	);
	for ( const { finish, order } of cases ) {
		await page.goto( '/wp-admin/post-new.php' );
		await page.waitForFunction( () => window.wp?.apiFetch );
		await openPost(
			page,
			block(
				GALLERY,
				{},
				files
					.slice( 0, 2 )
					.map( ( logo ) => block( LOGO, { ...logo, ...size } ) )
					.join( '' )
			)
		);
		const release = await holdListedLogos( page );
		await selectFirst( page, GALLERY );
		await openLibrary( page, 'Add' );
		await dialog.getByRole( 'tab', { name: 'Media Library' } ).click();
		for ( const id of [ three, four ] ) {
			await dialog
				.locator( `[data-id="${ id }"]` )
				.click( { modifiers: [ 'ControlOrMeta' ] } );
		}
		await press( 'Add to gallery' );
		await finish( release );
		await press( 'Update gallery' );
		await expect.poll( getIds ).toEqual( order );
		await page.unrouteAll( { behavior: 'ignoreErrors' } );
		await page.waitForTimeout( 500 );
		expect( await getIds() ).toEqual( order );
	}
} );

test( 'Save waits until a new logo has its size', async ( { page } ) => {
	const old = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	const icon = await upload( page, square );
	await openPost( page, block( GALLERY, {}, block( LOGO, old ) ) );
	await page.evaluate( () => {
		// The pixels of a file arrive late on a slow connection.
		const { get, set } = Object.getOwnPropertyDescriptor(
			window.HTMLImageElement.prototype,
			'src'
		);
		window.held = [];
		Object.defineProperty( window.HTMLImageElement.prototype, 'src', {
			get,
			set( value ) {
				const load = () => set.call( this, value );
				return window.held && ! this.isConnected
					? window.held.push( load )
					: load();
			},
		} );
	} );
	const isLocked = () =>
		page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).isPostSavingLocked()
		);
	await selectFirst( page, GALLERY );
	await addFromLibrary( page, [ icon.id ] );
	await expect.poll( isLocked ).toBe( true );
	await page.evaluate( () => {
		const { held } = window;
		window.held = null;
		held.forEach( ( load ) => load() );
	} );
	const content = await save( page );
	expect( content.match( /"w":/g ) ).toHaveLength( 2 );
	await page.waitForTimeout( 1000 );
	expect( await isDirty( page ) ).toBe( false );
} );

test( 'a file dropped on another block between the logos goes next to it', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	const spacer = block(
		'spacer',
		{ height: '60px' },
		'<div style="height:60px" aria-hidden="true" class="wp-block-spacer"></div>'
	);
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) + spacer ) );
	const target = page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( '[data-type="core/spacer"]' );
	for ( const [ index, files ] of [
		[ square ],
		[ square, square ],
	].entries() ) {
		const { x, y, width, height } = await target.boundingBox();
		await dragFiles(
			page,
			{ x: x + width / 2 + 5, y: y + height / 2 },
			files
		);
		await expect
			.poll( async () => ( await getLogos( page ) ).length )
			.toBe( [ 2, 4 ][ index ] );
	}
	expect( await getContents( page ) ).toContain( 'core/spacer' );
	await waitForSizes( page );
} );

test( 'the first new logo is selected after adding some to a marquee', async ( {
	page,
} ) => {
	const { logos } = await openMarquee( page );
	const [ first, second ] = [
		await upload( page, square ),
		await upload( page, wide ),
	];
	await setAlt( page, first.id, 'First' );
	await selectFirst( page, GALLERY );
	await addFromLibrary( page, [ first.id, second.id ] );
	await expect( logos ).toHaveCount( 10 );
	await expect.poll( () => getSelected( page ) ).toBe( 'First' );
} );

test( 'uploaded logos keep the order they were selected in', async ( {
	page,
} ) => {
	const { url } = await upload( page, square );
	await openPost( page, block( GALLERY, {} ) );
	// With media processing in the browser, WordPress reports each file on its
	// own, in the order they finish. Finish them last to first.
	await page.evaluate(
		( address ) =>
			window.wp.data.dispatch( 'core/block-editor' ).updateSettings( {
				mediaUpload( { filesList, onFileChange } ) {
					Array.from( filesList ).forEach( ( file ) => {
						const id = Number( file.name[ 0 ] );
						const item = { id, url: `${ address }?${ id }` };
						setTimeout(
							() => onFileChange( [ item ] ),
							( 4 - id ) * 200
						);
					} );
				},
			} ),
		url
	);
	const buffer = fs.readFileSync( path.join( images, square ) );
	await page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( 'input[type="file"]' )
		.first()
		.setInputFiles(
			[ '1.png', '2.png', '3.png' ].map( ( name ) => ( {
				name,
				mimeType: 'image/png',
				buffer,
			} ) )
		);
	await expect
		.poll( async () => ( await getLogos( page ) ).map( ( { id } ) => id ) )
		.toEqual( [ 1, 2, 3 ] );
	expect(
		await page.evaluate(
			() =>
				window.wp.data.select( 'core/block-editor' ).getSelectedBlock()
					.attributes.id
		)
	).toBe( 1 );
} );

test( 'the outline of a selected logo holds its artwork', async ( {
	page,
} ) => {
	const logo = await upload( page, square );
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...logo, w: 1, h: 1, dy: 0.2 } ) )
	);
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const item = canvas.locator( '.wp-block-evenr-logo-gallery__item' );
	// Both stylesheets of the block can arrive after the logo itself.
	await expect( item ).toHaveCSS( 'translate', '0px -20%' );
	await expect(
		item.locator( '.wp-block-evenr-logo-gallery__logo' )
	).toHaveCSS( 'position', 'relative' );
	// Measured in one go, because the page can still move between two calls.
	const { gallery, outline, artwork } = await item.evaluate( ( element ) => {
		const box = ( { top, height } ) => ( { y: top, height } );
		return {
			gallery: box(
				element
					.closest( '.wp-block-evenr-logo-gallery' )
					.getBoundingClientRect()
			),
			outline: box( element.getBoundingClientRect() ),
			artwork: box(
				element.querySelector( 'img' ).getBoundingClientRect()
			),
		};
	} );

	expect( artwork.y ).toBeCloseTo( outline.y, 0 );
	expect( artwork.height ).toBeCloseTo( outline.height, 0 );
	// The nudge itself stays: a fifth of the height.
	expect( gallery.y - artwork.y ).toBeCloseTo( artwork.height / 5, 0 );

	await selectFirst( page, LOGO );
	await expect( item ).toHaveClass( /is-selected/ );
	const line = await changedBy(
		page,
		item.locator( '.wp-block-evenr-logo-gallery__logo' ),
		'.wp-block-evenr-logo-gallery__item::after{display:none!important}'
	);
	expect( line.count ).toBeGreaterThan( 0 );
	expect( line.inside ).toBe( 0 );
} );

test( 'a marquee has a pause button that can be turned off', async ( {
	page,
} ) => {
	const url = '/wp-content/plugins/evenr-logo-gallery/logo.png';
	const logo = block( LOGO, { url, alt: 'A', w: 2, h: 1 } );
	await openPost(
		page,
		block(
			GALLERY,
			{
				layout: 'marquee',
				justification: 'left',
				marqueePauseButton: true,
			},
			logo
		) +
			block( GALLERY, { layout: 'wrap' }, logo ) +
			block( GALLERY, { layout: 'row' }, logo ) +
			block(
				GALLERY,
				{ layout: 'marquee', marqueePauseButton: true },
				logo
			)
	);
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const galleries = canvas.locator( '.wp-block-evenr-logo-gallery' );
	const button = '.wp-block-evenr-logo-gallery__pause';
	await expect( galleries ).toHaveCount( 4 );
	expect(
		await page.evaluate( () =>
			window.wp.data
				.select( 'core/block-editor' )
				.getBlocks()
				.map( ( { isValid } ) => isValid )
		)
	).toEqual( [ true, true, true, true ] );
	await expect( galleries.nth( 0 ).locator( button ) ).toBeVisible();
	await expect( galleries.nth( 1 ).locator( button ) ).toHaveCount( 0 );
	await expect( galleries.nth( 2 ).locator( button ) ).toHaveCount( 0 );
	await expect( galleries.nth( 3 ).locator( button ) ).toBeVisible();

	const setting = page.getByRole( 'checkbox', { name: 'Show pause button' } );
	await selectNth( page, GALLERY, 1 );
	await openGallerySettings( page );
	await expect(
		page.getByLabel( 'Size', { exact: true } ).first()
	).toBeVisible();
	await expect( setting ).toHaveCount( 0 );
	await selectFirst( page, GALLERY );
	await openGallerySettings( page );
	await expect( setting ).toBeChecked();
	await setting.click();
	await expect( galleries.nth( 0 ).locator( button ) ).toHaveCount( 0 );
	await expect(
		page
			.getByRole( 'toolbar', { name: 'Block tools' } )
			.getByRole( 'button', { name: 'Change items justification' } )
	).toBeVisible();
	expect(
		( await save( page ) ).match( /"marqueePauseButton":true/g )
	).toHaveLength( 1 );
} );

test( 'the pause button stops the marquee and turns into a play button', async ( {
	page,
} ) => {
	const url = '/wp-content/plugins/evenr-logo-gallery/logo.png';
	const logo = block( LOGO, {
		url,
		alt: 'A',
		href: 'https://a.example/',
		w: 2,
		h: 1,
	} );
	const marquee = { layout: 'marquee', marqueePauseButton: true };
	await openPost(
		page,
		block( GALLERY, { ...marquee, justification: 'left' }, logo ) +
			block( GALLERY, { ...marquee, marqueePauseButton: false }, logo ) +
			block( GALLERY, { ...marquee, justification: 'right' }, logo )
	);
	await page.goto(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getPermalink()
		)
	);
	const [ first, second, third ] = await page
		.locator( '.wp-block-evenr-logo-gallery' )
		.all();
	const checkbox = first.getByRole( 'checkbox', { name: 'Pause logos' } );
	const label = first.locator( '.wp-block-evenr-logo-gallery__pause' );
	const pauseIcon = first.locator(
		'.wp-block-evenr-logo-gallery__pause-icon'
	);
	const playIcon = first.locator( '.wp-block-evenr-logo-gallery__play-icon' );
	const track = '.wp-block-evenr-logo-gallery__track';
	const expectState = ( gallery, state ) =>
		expect( gallery.locator( track ) ).toHaveCSS(
			'animation-play-state',
			state
		);

	await expect( pauseIcon ).toBeVisible();
	await expect( playIcon ).toBeHidden();
	await expectState( first, 'running' );
	const before = await label.boundingBox();
	expect( before.width ).toBeGreaterThanOrEqual( 24 );
	expect( before.height ).toBeGreaterThanOrEqual( 24 );
	const getEnd = async ( locator ) => {
		const { x, width } = await locator.boundingBox();
		return x + width;
	};
	// At the end of the row, whatever the alignment, and beside the logos.
	for ( const gallery of [ first, third ] ) {
		const button = gallery.locator( '.wp-block-evenr-logo-gallery__pause' );
		expect( await getEnd( button ) ).toBeCloseTo(
			await getEnd( gallery ),
			0
		);
		expect( ( await button.boundingBox() ).x ).toBeGreaterThanOrEqual(
			await getEnd(
				gallery.locator( '.wp-block-evenr-logo-gallery__viewport' )
			)
		);
	}
	const height = ( await second.boundingBox() ).height;
	expect( ( await first.boundingBox() ).height ).toBe( height );

	await checkbox.focus();
	await page.keyboard.press( 'Space' );
	await expect( checkbox ).toBeChecked();
	await expect( label ).toHaveCSS( 'outline-style', 'solid' );
	// Outside the button, the edge of the screen can cut the ring off.
	await expect( label ).toHaveCSS( 'outline-offset', '-2px' );
	await expect( pauseIcon ).toBeHidden();
	await expect( playIcon ).toBeVisible();
	await expectState( first, 'paused' );
	expect( await label.boundingBox() ).toEqual( before );

	await label.click();
	await expect( checkbox ).not.toBeChecked();
	await expectState( first, 'running' );

	// Turned off, only the keyboard finds the button.
	const hidden = second.locator( '.wp-block-evenr-logo-gallery__pause' );
	await expect( hidden ).toHaveCSS( 'opacity', '0' );
	await expect( hidden ).toHaveCSS( 'pointer-events', 'none' );
	await second.getByRole( 'link' ).last().focus();
	await page.keyboard.press( 'Tab' );
	await expect(
		second.getByRole( 'checkbox', { name: 'Pause logos' } )
	).toBeFocused();
	await expect( hidden ).toHaveCSS( 'opacity', '1' );
	expect( ( await second.boundingBox() ).height ).toBe( height );
	await page.keyboard.press( 'Space' );
	await expectState( second, 'paused' );
	await page.keyboard.press( 'Tab' );
	await expectState( second, 'paused' );
	await expect( hidden ).toHaveCSS( 'opacity', '1' );
	await page.keyboard.press( 'Shift+Tab' );
	await page.keyboard.press( 'Space' );
	await page.keyboard.press( 'Tab' );
	await expect( hidden ).toHaveCSS( 'opacity', '0' );
	await expectState( second, 'running' );
	await second.locator( '.wp-block-evenr-logo-gallery__viewport' ).hover();
	await expectState( second, 'paused' );
	await page.mouse.move( 0, 0 );
	await second.getByRole( 'link' ).first().focus();
	await expect( second.locator( track ) ).toHaveCSS(
		'animation-name',
		'none'
	);

	await page.emulateMedia( { media: 'print' } );
	await expect( label ).toBeHidden();
	await page.emulateMedia( { media: 'screen' } );
	await expect( label ).toBeVisible();

	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await expect( label ).toBeHidden();
	const item = '.wp-block-evenr-logo-gallery__item';
	const left = await first.locator( item ).first().boundingBox();
	expect( left.x ).toBeCloseTo( ( await first.boundingBox() ).x, 0 );
	expect( await getEnd( third.locator( item ).first() ) ).toBeCloseTo(
		await getEnd( third ),
		0
	);
} );

/**
 * Open a post with a marquee between two paragraphs.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number}                          count      Number of logos, up to 8.
 * @param {Object}                          attributes More attributes of the gallery.
 * @return {Promise<Object>} Locators in the canvas.
 */
async function openMarquee( page, count = 8, attributes = {} ) {
	const names =
		'pinewave kettle quillby halfmoon oddfellow nimbus tessel marrow'.split(
			' '
		);
	const paragraph = ( text ) => block( 'paragraph', {}, `<p>${ text }</p>` );
	await openPost(
		page,
		paragraph( 'Above' ) +
			block(
				GALLERY,
				{
					layout: 'marquee',
					gap: 32,
					marqueePauseButton: true,
					...attributes,
				},
				names
					.slice( 0, count )
					.map( ( name ) =>
						block( LOGO, {
							url: `/wp-content/plugins/evenr-logo-gallery/demo/logos/${ name }.svg`,
							alt: name,
							w: 2,
							h: 0.6,
						} )
					)
					.join( '' )
			) +
			paragraph( 'Below the logos' )
	);
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const gallery = canvas.locator( '.wp-block-evenr-logo-gallery' );
	await expect( gallery ).toBeVisible();
	return {
		canvas,
		gallery,
		track: gallery.locator( '.wp-block-evenr-logo-gallery__track' ),
		logos: gallery.locator( '[data-block]' ),
		copies: gallery.locator( '[aria-hidden="true"] > li' ),
	};
}

const getSelected = ( page ) =>
	page.evaluate( () => {
		const { getSelectedBlock } =
			window.wp.data.select( 'core/block-editor' );
		const selected = getSelectedBlock();
		return selected && ( selected.attributes.alt || selected.name );
	} );

const countRows = ( logos ) =>
	logos.evaluateAll(
		( items ) =>
			new Set(
				items.map( ( item ) => {
					const { top, height } = item.getBoundingClientRect();
					return Math.round( ( top + height / 2 ) / 10 );
				} )
			).size
	);

const expectScrolling = async ( { track, copies } ) => {
	await expect( track ).toHaveCSS( 'animation-name', 'elg-marquee' );
	await expect( copies.first() ).toBeAttached();
};

const expectRows = async ( { track, logos, copies } ) => {
	await expect( track ).toHaveCSS( 'animation-name', 'none' );
	await expect( copies ).toHaveCount( 0 );
	expect( await countRows( logos ) ).toBeGreaterThan( 1 );
};

const isDragging = ( page ) =>
	page.evaluate( () =>
		window.wp.data.select( 'core/block-editor' ).isDraggingBlocks()
	);

const getOrder = ( page ) =>
	getLogos( page ).then( ( logos ) => logos.map( ( { alt } ) => alt ) );

/**
 * Click a logo that is well inside the marquee, as it is now.
 *
 * @param {import('@playwright/test').Page} page
 * @param {Object}                          marquee Locators from openMarquee().
 * @param {boolean}                         isCopy  Whether to click a copy.
 * @param {boolean}                         isGap   Whether to click beside it.
 * @param {boolean}                         isOff   Whether logos are disabled.
 * @return {Promise<string>} Name of the logo.
 */
async function clickMovingLogo( page, marquee, isCopy, isGap, isOff ) {
	const { gallery, track } = marquee;
	const frame = await page
		.locator( 'iframe[name="editor-canvas"]' )
		.boundingBox();
	const find = () =>
		gallery.evaluate(
			( element, [ wantsCopy, wantsGap ] ) => {
				const area = element.getBoundingClientRect();
				const item = Array.from(
					element.querySelectorAll(
						wantsCopy
							? '[aria-hidden="true"] > li'
							: 'li[data-block]'
					)
				).find( ( candidate ) => {
					const { left, right } = candidate.getBoundingClientRect();
					return left > area.left + 80 && right < area.right - 80;
				} );
				if ( ! item ) {
					return null;
				}
				const { x, y, width, height } = item.getBoundingClientRect();
				return {
					x: wantsGap ? x - 16 : x + width / 2,
					y: y + height / 2,
					name: item
						.querySelector( 'img' )
						.src.match( /(\w+)\.svg/ )[ 1 ],
				};
			},
			[ isCopy, isGap ]
		);
	let target;
	await expect
		.poll( async () => ( target = await find() ), { timeout: 60_000 } )
		.not.toBeNull();
	await page.mouse.move( frame.x + target.x, frame.y + target.y );
	await page.mouse.down();
	// A hand is never quite still, and takes a moment.
	await page.waitForTimeout( 100 );
	await page.mouse.move( frame.x + target.x + 5, frame.y + target.y + 2, {
		steps: 5,
	} );
	await expect( track ).toHaveCSS( 'animation-play-state', 'paused' );
	expect( await isDragging( page ) ).toBe( false );
	await page.mouse.up();
	await expect
		.poll( () => getSelected( page ) )
		.toBe( isGap || isOff ? GALLERY : target.name );
	return target.name;
}

test( 'a marquee scrolls until it or one of its logos is selected', async ( {
	page,
} ) => {
	const marquee = await openMarquee( page );
	const { canvas, gallery, logos, copies } = marquee;
	await expectScrolling( marquee );
	expect( await countRows( logos ) ).toBe( 1 );
	await expect( logos ).toHaveCount( 8 );
	expect(
		await copies.evaluateAll( ( items ) =>
			items.every(
				( item ) =>
					! item.id &&
					! item.closest( 'ul' ).querySelector( '[tabindex], a' ) &&
					item.querySelector( 'img' ).alt === ''
			)
		)
	).toBe( true );
	await logos.evaluateAll( ( items ) =>
		items.forEach( ( item ) => ( item.isSame = true ) )
	);

	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	for ( const isCopy of [ false, true ] ) {
		const name = await clickMovingLogo( page, marquee, isCopy );
		await expectRows( marquee );
		await expect
			.poll( async () => {
				const tools = await toolbar.boundingBox();
				const logo = await logos
					.filter( { has: page.getByAltText( name ) } )
					.boundingBox();
				return Math.round( logo.y - tools.y - tools.height );
			} )
			.toBe( 8 );

		// Nothing waits: the first frame after the click has the new layout.
		const below = canvas.getByText( 'Below' );
		await below.hover();
		await page.mouse.down();
		await expectRows( marquee );
		const frames = await gallery.evaluateHandle( ( element ) => {
			const seen = [];
			const { defaultView } = element.ownerDocument;
			defaultView.addEventListener( 'click', () => {
				const look = () => {
					seen.push(
						element.classList.contains( 'is-layout-marquee' )
					);
					if ( seen.length < 5 ) {
						defaultView.requestAnimationFrame( look );
					}
				};
				defaultView.requestAnimationFrame( look );
			} );
			return seen;
		} );
		await page.mouse.up();
		await expectScrolling( marquee );
		expect( await getSelected( page ) ).toBe( 'core/paragraph' );
		await expect
			.poll( async () => ( await frames.jsonValue() ).slice( 1 ) )
			.toEqual( [ true, true, true, true ] );
		await page.mouse.move( 0, 0 );
	}

	await selectFirst( page, GALLERY );
	await expectRows( marquee );
	await selectFirst( page, 'core/paragraph' );
	await expectScrolling( marquee );
	await page.evaluate( () => {
		const { getBlockOrder } = window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.multiSelect( getBlockOrder()[ 0 ], getBlockOrder()[ 1 ] );
	} );
	await expectRows( marquee );
	await selectFirst( page, 'core/paragraph' );
	await expectScrolling( marquee );

	// A click between the logos is for the gallery. WordPress would show its line
	// for a new block there, which the logos scroll away from.
	await clickMovingLogo( page, marquee, false, true );

	expect(
		await logos.evaluateAll( ( items ) =>
			items.every( ( item ) => item.isSame )
		)
	).toBe( true );
	expect( await isDirty( page ) ).toBe( false );
	expect( await hasUndo( page ) ).toBe( false );
} );

test( 'a marquee looks in the editor as it does on the page', async ( {
	page,
} ) => {
	const { gallery } = await openMarquee( page, 3, {
		marqueeReverse: true,
		marqueeSpeed: 70,
	} );
	const read = ( locator ) =>
		locator.evaluate( ( element ) => {
			const view = element.ownerDocument.defaultView;
			const find = ( name ) =>
				element.querySelector(
					`.wp-block-evenr-logo-gallery__${ name }`
				);
			const { animationName, animationDuration, animationDirection } =
				view.getComputedStyle( find( 'track' ) );
			const items = Array.from(
				element.querySelectorAll( '.wp-block-evenr-logo-gallery__item' )
			);
			const left = items[ 0 ].getBoundingClientRect().left;
			return {
				animationName,
				animationDuration,
				animationDirection,
				mask: view.getComputedStyle( find( 'viewport' ) ).maskImage,
				height: element.offsetHeight,
				places: items
					.slice( 0, 12 )
					.map( ( item ) =>
						Math.round( item.getBoundingClientRect().left - left )
					),
				count: items.length,
			};
		} );
	const width = 600;
	const setWidth = ( element, value ) =>
		element.style.setProperty( 'width', `${ value }px`, 'important' );
	await expect( gallery.locator( '[aria-hidden="true"] > li' ) ).toHaveCount(
		21
	);
	await gallery.evaluate( setWidth, width );
	const inEditor = await read( gallery );

	await page.goto(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getPermalink()
		)
	);
	const onPage = page.locator( '.wp-block-evenr-logo-gallery' );
	await onPage.evaluate( setWidth, width );
	expect( inEditor ).toEqual( await read( onPage ) );
} );

test( 'a gallery has the background color picked for it, in the editor and on the page', async ( {
	page,
} ) => {
	const { gallery } = await openMarquee( page );
	await expect( gallery ).toHaveCSS( 'padding', '0px' );
	const read = ( locator ) =>
		locator.evaluate( ( element ) => {
			const view = element.ownerDocument.defaultView;
			const { backgroundColor, fontSize, padding } =
				view.getComputedStyle( element );
			const pause = element.querySelector(
				'.wp-block-evenr-logo-gallery__pause'
			);
			return {
				backgroundColor,
				// The canvas is narrower than the page, so text that grows with
				// the screen is smaller there.
				padding: padding
					.split( ' ' )
					.map( ( side ) =>
						( parseFloat( side ) / parseFloat( fontSize ) ).toFixed(
							2
						)
					),
				pause: view.getComputedStyle( pause ).color,
			};
		} );
	const readPage = async () => {
		const address = await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getPermalink()
		);
		const front = await page.context().newPage();
		await front.goto( address );
		const result = await read(
			front.locator( '.wp-block-evenr-logo-gallery' )
		);
		await front.close();
		return result;
	};

	await selectFirst( page, GALLERY );
	await openGallerySettings( page );
	const settings = page.getByRole( 'region', { name: 'Editor settings' } );
	await settings.getByRole( 'tab', { name: 'Styles' } ).click();
	// WordPress 7.0 has Background under Color, and later ones the reverse.
	await settings
		.getByRole( 'button', { name: /^(Color|Background)$/ } )
		.click();
	await page
		.getByRole( 'option', { name: /^(Color: )?(Black|Contrast)$/ } )
		.first()
		.click();
	await page.keyboard.press( 'Escape' );
	const content = await save( page );
	expect( content ).toMatch( /"backgroundColor":"(black|contrast)"/ );
	expect( content ).not.toContain( 'elg-background' );
	await selectFirst( page, 'core/paragraph' );
	await expect( gallery ).toHaveClass( /is-layout-marquee/ );
	const dark = await read( gallery );
	expect( dark.pause ).toBe( 'rgb(255, 255, 255)' );
	expect( dark.padding ).toEqual( [ '1.25', '2.38' ] );
	expect( await readPage() ).toEqual( dark );

	await page.evaluate( ( name ) => {
		const { getBlocksByName } =
			window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.updateBlockAttributes( getBlocksByName( name ), {
				backgroundColor: undefined,
				style: {
					color: { background: '#ffe08a' },
					spacing: { padding: { top: '7px', left: '9px' } },
				},
			} );
	}, GALLERY );
	await save( page );
	await selectFirst( page, 'core/paragraph' );
	await expect( gallery ).toHaveClass( /is-layout-marquee/ );
	const light = await read( gallery );
	expect( light.backgroundColor ).toBe( 'rgb(255, 224, 138)' );
	expect( light.pause ).toBe( 'rgb(0, 0, 0)' );
	await expect( gallery ).toHaveCSS( 'padding-top', '7px' );
	await expect( gallery ).toHaveCSS( 'padding-left', '9px' );
	expect( await readPage() ).toMatchObject( {
		backgroundColor: light.backgroundColor,
		pause: light.pause,
	} );
} );

test( 'a marquee stands still in the editor with reduced motion', async ( {
	page,
} ) => {
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	const marquee = await openMarquee( page );
	await expectRows( marquee );
	// What stands still can be dragged at once.
	await expect( marquee.gallery ).toHaveAttribute( 'draggable', 'true' );
	await expect( marquee.logos.first() ).toHaveAttribute(
		'draggable',
		'true'
	);

	await page.emulateMedia( { reducedMotion: 'no-preference' } );
	await expectScrolling( marquee );
	await page.emulateMedia( { reducedMotion: 'reduce' } );
	await expectRows( marquee );
} );

test( 'a double-click on a scrolling logo selects only that logo', async ( {
	page,
} ) => {
	const marquee = await openMarquee( page );
	const { canvas, gallery, logos } = marquee;
	const order = await getOrder( page );
	const pressAgain = async ( clickCount ) => {
		await page.mouse.down( { clickCount } );
		await page.mouse.up( { clickCount } );
	};

	for ( const isCopy of [ false, true, false, true ] ) {
		const name = await clickMovingLogo( page, marquee, isCopy );
		await expectRows( marquee );
		// The toolbar has opened too, and can be under the pointer.
		await expect(
			page.getByRole( 'toolbar', { name: 'Block tools' } )
		).toBeVisible();
		await pressAgain( 2 );
		await pressAgain( 3 );
		await page.waitForTimeout( 300 );
		expect( await getSelected( page ) ).toBe( name );
		expect( await getOrder( page ) ).toEqual( order );
		await selectFirst( page, 'core/paragraph' );
		await expectScrolling( marquee );
		await page.mouse.move( 0, 0 );
	}

	// Two clicks on different logos are two clicks, however fast.
	await clickMovingLogo( page, marquee, false );
	await expectRows( marquee );
	await logos.last().click();
	await expect.poll( () => getSelected( page ) ).toBe( 'marrow' );

	// Once the logos stand still, a double-click is like any other.
	const presses = await gallery.evaluateHandle( ( element ) => {
		const seen = [];
		element.addEventListener( 'mousedown', ( event ) =>
			seen.push( event.detail )
		);
		return seen;
	} );
	// Not at the place of the click before.
	await page.waitForTimeout( 600 );
	await logos.nth( 6 ).dblclick();
	await expect.poll( () => getSelected( page ) ).toBe( 'tessel' );
	expect( await presses.jsonValue() ).toEqual( [ 1, 2 ] );

	// The text below moves up between the clicks. The others go to what the
	// first one hit.
	for ( const [ clicks, text ] of [
		[ 2, 'Below' ],
		[ 3, 'Below the logos' ],
	] ) {
		if ( clicks === 3 && process.env.WP_VERSION === '7.0' ) {
			// It has the selection of the third click, but does not show it.
			continue;
		}
		await selectFirst( page, GALLERY );
		await expectRows( marquee );
		await canvas
			.getByText( 'Below' )
			.hover( { position: { x: 20, y: 10 } } );
		for ( let count = 1; count <= clicks; count++ ) {
			await pressAgain( count );
			// About as fast as people click.
			await page.waitForTimeout( 120 );
		}
		await expect
			.poll( () =>
				canvas
					.locator( 'body' )
					.evaluate( ( body ) =>
						body.ownerDocument.defaultView.getSelection().toString()
					)
			)
			.toBe( text );
		expect( await getSelected( page ) ).toBe( 'core/paragraph' );
		await expectScrolling( marquee );
	}
	expect( await isDirty( page ) ).toBe( false );
} );

test( 'a marquee stands still in previews, and is not dragged while it scrolls', async ( {
	page,
} ) => {
	const marquee = await openMarquee( page );
	const { gallery, logos, track, copies } = marquee;
	await expectScrolling( marquee );
	await expect( gallery ).toHaveAttribute( 'draggable', 'false' );
	await expect( logos.first() ).toHaveAttribute( 'draggable', 'false' );

	// The editor can set its own settings again while it still loads.
	await expect( async () => {
		await page.evaluate( () =>
			window.wp.data
				.dispatch( 'core/block-editor' )
				.updateSettings( { isPreviewMode: true } )
		);
		await expect( track ).toHaveCSS( 'animation-name', 'none', {
			timeout: 1000,
		} );
	} ).toPass();
	await expect( copies.first() ).toBeVisible();
	expect( await countRows( logos ) ).toBe( 1 );
} );

for ( const layout of [ 'wrap', 'marquee' ] ) {
	test( `a logo lands where it is dropped, with the layout ${ layout }`, async ( {
		page,
	} ) => {
		const { logos } = await openMarquee( page, 8, { layout } );
		const start = await getOrder( page );

		for ( const [ from, to, side, order ] of [
			[ 0, 3, 'right', [ 1, 2, 3, 0, 4, 5, 6, 7 ] ],
			[ 0, 7, 'right', [ 1, 2, 3, 4, 5, 6, 7, 0 ] ],
			[ 6, 1, 'left', [ 0, 6, 1, 2, 3, 4, 5, 7 ] ],
			[ 2, 2, 'right', [ 0, 1, 2, 3, 4, 5, 6, 7 ] ],
		] ) {
			await selectNth( page, LOGO, from );
			await expect( logos.nth( from ) ).toBeFocused();
			await expect.poll( () => countRows( logos ) ).toBeGreaterThan( 1 );
			// Waits until the logo has stopped moving after an undo.
			await logos.nth( from ).hover();
			const target = await logos.nth( to ).boundingBox();
			await page.mouse.down();
			await page.mouse.move(
				target.x + target.width * ( side === 'right' ? 0.9 : 0.1 ),
				target.y + target.height / 2,
				{ steps: 25 }
			);
			await expect.poll( () => isDragging( page ) ).toBe( true );
			// WordPress works out the place while the pointer rests.
			await page.waitForTimeout( 500 );
			await page.mouse.up();
			await expect.poll( () => isDragging( page ) ).toBe( false );
			const expected = order.map( ( index ) => start[ index ] );
			await expect.poll( () => getOrder( page ) ).toEqual( expected );
			if ( from !== to ) {
				await undo( page );
			}
			await expect.poll( () => getOrder( page ) ).toEqual( start );
		}
	} );
}

test( 'a marquee opens into rows for a logo that is dragged over it', async ( {
	page,
} ) => {
	const logos = ( names ) =>
		names
			.map( ( name ) =>
				block( LOGO, {
					url: `/wp-content/plugins/evenr-logo-gallery/demo/logos/${ name }.svg`,
					alt: name,
					w: 4,
					h: 0.6,
				} )
			)
			.join( '' );
	const marquee = { layout: 'marquee', gap: 32 };
	await openPost(
		page,
		block( GALLERY, marquee, logos( [ 'pinewave', 'kettle' ] ) ) +
			block(
				GALLERY,
				marquee,
				logos( [ 'quillby', 'halfmoon', 'oddfellow', 'nimbus' ] )
			)
	);
	const galleries = page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( '.wp-block-evenr-logo-gallery' );
	const [ from, to ] = [ galleries.nth( 0 ), galleries.nth( 1 ) ];
	const scrolling = /is-layout-marquee/;
	await expect( to ).toHaveClass( scrolling );
	await selectNth( page, LOGO, 0 );
	await expect( from ).not.toHaveClass( scrolling );
	await from.locator( 'li[data-block]' ).first().hover();
	await page.mouse.down();
	const closed = await to.boundingBox();
	await page.mouse.move(
		closed.x + closed.width / 2,
		closed.y + closed.height / 2,
		{ steps: 15 }
	);
	await expect( to ).not.toHaveClass( scrolling );
	const target = await to.locator( 'li[data-block]' ).nth( 1 ).boundingBox();
	await page.mouse.move( target.x + 5, target.y + target.height / 2, {
		steps: 10,
	} );
	await page.waitForTimeout( 500 );
	await page.mouse.up();
	await expect
		.poll( () => getOrder( page ) )
		.toEqual( [
			'kettle',
			'quillby',
			'pinewave',
			'halfmoon',
			'oddfellow',
			'nimbus',
		] );
	expect( await getSelected( page ) ).toBe( 'pinewave' );
	await expect( from ).toHaveClass( scrolling );
	await expect( to ).not.toHaveClass( scrolling );
} );

/**
 * Drag files over the canvas, and drop them.
 *
 * @param {import('@playwright/test').Page} page
 * @param {{x: number, y: number}}          point  Place in the window.
 * @param {string[]}                        files  Names of listing images.
 * @param {boolean}                         isDrop Whether to let them go.
 */
async function dragFiles( page, { x, y }, files, isDrop = true ) {
	const frame = await page
		.locator( 'iframe[name="editor-canvas"]' )
		.boundingBox();
	await page.frame( { name: 'editor-canvas' } ).evaluate(
		async ( [ clientX, clientY, contents, isDropped ] ) => {
			const dataTransfer = new window.DataTransfer();
			contents.forEach( ( { name, data } ) =>
				dataTransfer.items.add(
					new window.File(
						[
							Uint8Array.from( window.atob( data ), ( char ) =>
								char.charCodeAt( 0 )
							),
						],
						name,
						{ type: 'image/png' }
					)
				)
			);
			const send = ( type ) =>
				document.elementFromPoint( clientX, clientY ).dispatchEvent(
					new window.DragEvent( type, {
						bubbles: true,
						cancelable: true,
						clientX,
						clientY,
						dataTransfer,
					} )
				);
			send( 'dragenter' );
			send( 'dragover' );
			// WordPress works out its own place a little later.
			await new Promise( ( resolve ) => setTimeout( resolve, 400 ) );
			send( 'dragover' );
			if ( isDropped ) {
				send( 'drop' );
			}
		},
		[
			x - frame.x,
			y - frame.y,
			files.map( ( name ) => ( {
				name,
				data: fs.readFileSync( path.join( images, name ), 'base64' ),
			} ) ),
			isDrop,
		]
	);
}

for ( const layout of [ 'wrap', 'row', 'marquee' ] ) {
	test( `files land between two logos or on one, with the layout ${ layout }`, async ( {
		page,
	} ) => {
		const marquee = await openMarquee( page, 4, { layout } );
		const { logos } = marquee;
		const getNames = async () =>
			( await getLogos( page ) ).map( ( { url } ) =>
				path.basename( url ?? '' ).replace( /(-\d+)?\.\w+$/, '' )
			);
		const start = [ 'pinewave', 'kettle', 'quillby', 'halfmoon' ];
		const getMiddle = async ( logo ) => {
			const { x, y, width, height } = await logo.boundingBox();
			return { x: x + width / 2, y: y + height / 2, end: x + width };
		};

		// Between the second and the third. A marquee that
		// scrolls opens into rows first.
		let place;
		if ( layout === 'marquee' ) {
			place = await getMiddle( marquee.gallery );
			await dragFiles( page, place, [ square ], false );
			await expect( marquee.copies ).toHaveCount( 0 );
		}
		place = await getMiddle( logos.nth( 1 ) );
		await dragFiles( page, place, [ square ], false );
		await expect(
			page.getByTestId( 'block-popover-drop-zone' )
		).toBeVisible();
		place = await getMiddle( logos.nth( 1 ) );
		await dragFiles(
			page,
			{ x: place.end + 8, y: place.y },
			[ square, wide ],
			false
		);
		await expect(
			page.getByTestId( 'block-list-insertion-point-indicator' )
		).toBeVisible();
		await dragFiles( page, { x: place.end + 8, y: place.y }, [
			square,
			wide,
		] );
		await expect
			.poll( getNames )
			.toEqual( [
				'pinewave',
				'kettle',
				'icon-128x128',
				'banner-772x250',
				'quillby',
				'halfmoon',
			] );
		await waitForSizes( page );
		await expect
			.poll( () =>
				page.evaluate( () =>
					window.wp.data
						.select( 'core/block-editor' )
						.getBlockIndex(
							window.wp.data
								.select( 'core/block-editor' )
								.getSelectedBlockClientId()
						)
				)
			)
			.toBe( 2 );
		await undo( page );
		await expect.poll( getNames ).toEqual( start );

		// On a logo, which keeps its link, and then on it with two files.
		await page.evaluate( ( name ) => {
			const { getBlocksByName } =
				window.wp.data.select( 'core/block-editor' );
			window.wp.data
				.dispatch( 'core/block-editor' )
				.updateBlockAttributes( getBlocksByName( name )[ 3 ], {
					href: 'https://a.example/',
				} );
		}, LOGO );
		await selectNth( page, LOGO, 3 );
		await page.waitForTimeout( 500 );
		await dragFiles( page, await getMiddle( logos.nth( 3 ) ), [ wide ] );
		await expect
			.poll( getNames )
			.toEqual( [ 'pinewave', 'kettle', 'quillby', 'banner-772x250' ] );
		await waitForSizes( page );
		const [ , , , replaced ] = await getLogos( page );
		expect( replaced.href ).toBe( 'https://a.example/' );
		expect( replaced.w / replaced.h ).toBeGreaterThan( 2 );
		await dragFiles( page, await getMiddle( logos.nth( 3 ) ), [
			square,
			wide,
		] );
		await expect
			.poll( getNames )
			.toEqual( [
				'pinewave',
				'kettle',
				'quillby',
				'icon-128x128',
				'banner-772x250',
			] );

		if ( layout === 'marquee' ) {
			await selectFirst( page, 'core/paragraph' );
			await expectScrolling( marquee );
			await dragFiles(
				page,
				await getMiddle( marquee.gallery ),
				[ wide ],
				false
			);
			await expect( marquee.copies ).toHaveCount( 0 );
			await marquee.track.dispatchEvent( 'dragleave' );
			await expectScrolling( marquee );
		}
	} );
}

test( 'a logo can have a duotone of its own, in the editor and on the page', async ( {
	page,
} ) => {
	const all = [ '#7a00df', '#ffffff' ];
	const own = [ '#cc0000', '#ffff00' ];
	const url = '/wp-content/plugins/evenr-logo-gallery/demo/logos/kettle.svg';
	const logo = ( duotone ) =>
		block( LOGO, {
			url,
			w: 2,
			h: 0.6,
			...( duotone && { style: { color: { duotone } } } ),
		} );
	const logos = logo() + logo( own ) + logo( 'unset' );
	await openPost(
		page,
		[ 'wrap', 'marquee' ]
			.map( ( layout ) =>
				block(
					GALLERY,
					{
						layout,
						marqueePauseButton: true,
						style: { color: { duotone: all } },
					},
					logos
				)
			)
			.join( '' ) + block( GALLERY, {}, logos )
	);

	const check = async ( frame ) => {
		const galleries = frame.locator( '.wp-block-evenr-logo-gallery' );
		await expect( galleries ).toHaveCount( 3 );
		const getFilters = ( index ) =>
			galleries
				.nth( index )
				.locator( '.wp-block-evenr-logo-gallery__image' )
				.evaluateAll( ( pictures ) =>
					pictures.map( ( picture ) => {
						const { filter } = window.getComputedStyle( picture );
						const id = filter.match( /#([\w-]+)/ )?.[ 1 ];
						// The first number is the red of the shadows.
						return id
							? Number(
									document
										.getElementById( id )
										.querySelector( 'feFuncR' )
										.getAttribute( 'tableValues' )
										.split( ' ' )[ 0 ]
								).toFixed( 2 )
							: filter;
					} )
				);
		const purple = ( 0x7a / 255 ).toFixed( 2 );
		const red = '0.80';
		await expect
			.poll( () => getFilters( 0 ) )
			.toEqual( [ purple, red, 'none' ] );
		await expect
			.poll( () => getFilters( 2 ) )
			.toEqual( [ 'none', red, 'none' ] );
		await expect
			.poll( async () => ( await getFilters( 1 ) ).length )
			.toBeGreaterThan( 3 );
		const looped = await getFilters( 1 );
		expect( looped ).toEqual(
			looped.map( ( _, index ) => [ purple, red, 'none' ][ index % 3 ] )
		);
		await expect(
			galleries.nth( 1 ).locator( '.wp-block-evenr-logo-gallery__pause' )
		).toHaveCSS( 'filter', 'none' );
	};
	await check( page.frame( { name: 'editor-canvas' } ) );
	expect( await isDirty( page ) ).toBe( false );

	await selectNth( page, LOGO, 3 );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Apply duotone filter' } )
		.click();
	await expect(
		page.getByText( 'Duotone', { exact: true } ).first()
	).toBeVisible();

	await viewPost( page );
	await check( page );
} );

test( 'the pause button of a full-width marquee keeps away from the edge of the screen', async ( {
	page,
} ) => {
	const logo = block( LOGO, {
		url: '/wp-content/plugins/evenr-logo-gallery/logo.png',
		w: 2,
		h: 0.6,
	} ).repeat( 8 );
	const marquee = { layout: 'marquee', gap: 32, marqueePauseButton: true };
	await openPost(
		page,
		[
			{ align: 'full' },
			{
				align: 'full',
				style: { spacing: { padding: { right: '9px' } } },
			},
			{},
			{ align: 'full', marqueePauseButton: false },
		]
			.map( ( attributes ) =>
				block( GALLERY, { ...marquee, ...attributes }, logo )
			)
			.join( '' )
	);
	const read = ( frame ) =>
		frame
			.locator( '.wp-block-evenr-logo-gallery' )
			.evaluateAll( ( galleries ) =>
				galleries.map( ( gallery ) => {
					const outer = gallery.getBoundingClientRect();
					const find = ( name ) =>
						gallery
							.querySelector(
								`.wp-block-evenr-logo-gallery__${ name }`
							)
							?.getBoundingClientRect();
					const [ button, row ] = [
						find( 'pause' ),
						find( 'viewport' ),
					];
					const isMirrored =
						window.getComputedStyle( gallery ).direction === 'rtl';
					const from = ( inner, side ) =>
						Math.round(
							isMirrored
								? inner[ side === 'right' ? 'left' : 'right' ] -
										outer.left
								: outer.right - inner[ side ]
						);
					return {
						after: button && from( button, 'right' ),
						before:
							button &&
							from( row, 'right' ) - from( button, 'left' ),
						size: button && button.width,
						row: from( row, 'right' ),
					};
				} )
			);
	const getRoot = ( frame ) =>
		frame.locator( 'body' ).evaluate( ( body ) => {
			const probe = document.createElement( 'div' );
			probe.style.width = 'var(--wp--style--root--padding-right)';
			body.append( probe );
			const { width } = probe.getBoundingClientRect();
			probe.remove();
			return Math.round( width );
		} );

	const canvas = page.frame( { name: 'editor-canvas' } );
	await expect
		.poll( async () =>
			( await read( canvas ) ).map( ( { after } ) => after )
		)
		.toEqual( [ await getRoot( canvas ), 9, 0, undefined ] );

	await viewPost( page );
	for ( const direction of [ 'ltr', 'rtl' ] ) {
		await page.evaluate( ( value ) => {
			document.documentElement.dir = value;
		}, direction );
		const root = await getRoot( page );
		expect( root ).toBeGreaterThan( 16 );
		const [ full, own, normal, without ] = await read( page );
		const button = { before: 16, size: 32 };
		expect( full ).toEqual( { ...button, after: root, row: root + 48 } );
		if ( direction === 'ltr' ) {
			expect( own ).toEqual( { ...button, after: 9, row: 57 } );
		}
		expect( normal ).toEqual( { ...button, after: 0, row: 48 } );
		expect( without.row ).toBe( 0 );
	}

	// A theme that keeps nothing, or says so without a unit.
	for ( const value of [ '0', '0px', 'initial' ] ) {
		await page.addStyleTag( {
			content: `body, body * { --wp--style--root--padding-left: ${ value }; --wp--style--root--padding-right: ${ value }; }`,
		} );
		expect( ( await read( page ) )[ 0 ].after ).toBe( 16 );
	}
} );

test( 'the preview in the inserter shows the logos of the demo', async ( {
	page,
} ) => {
	const demo = path.join( __dirname, '../../demo' );
	const names = fs
		.readdirSync( path.join( demo, 'logos' ) )
		.map( ( name ) => path.basename( name, '.svg' ) );
	const measured = fs
		.readFileSync( path.join( demo, 'content/pages/home.html' ), 'utf8' )
		.match( /(?<=evenr\/logo )\{.*\}(?= \/-->)/g )
		.map( ( attributes ) => JSON.parse( attributes ) );

	await openPost( page, '' );
	const logos = await page.evaluate(
		async ( [ name, files ] ) => {
			const load = async ( url ) => {
				const image = new window.Image();
				image.src = url;
				await image.decode();
				return image;
			};
			// The share of the picture that differs from the file of the demo.
			const compare = async ( url, svg ) => {
				const [ one, other ] = await Promise.all( [
					load( url ),
					load( `data:image/svg+xml,${ encodeURIComponent( svg ) }` ),
				] );
				const [ a, b ] = [ one, other ].map( ( image ) => {
					const canvas = document.createElement( 'canvas' );
					canvas.width = other.naturalWidth;
					canvas.height = other.naturalHeight;
					const context = canvas.getContext( '2d' );
					context.drawImage(
						image,
						0,
						0,
						canvas.width,
						canvas.height
					);
					return context.getImageData(
						0,
						0,
						canvas.width,
						canvas.height
					).data;
				} );
				return (
					a.reduce(
						( sum, value, i ) => sum + Math.abs( value - b[ i ] ),
						0
					) /
					( a.length * 255 )
				);
			};
			return Promise.all(
				window.wp.blocks
					.getBlockType( name )
					.example.innerBlocks.map( async ( { attributes } ) => {
						const { url, ...rest } = attributes;
						return {
							rest,
							isInline: url.startsWith( 'data:' ),
							difference: await compare(
								url,
								files[ rest.alt.toLowerCase() ]
							),
						};
					} )
			);
		},
		[
			GALLERY,
			Object.fromEntries(
				names.map( ( name ) => [
					name,
					fs.readFileSync(
						path.join( demo, 'logos', `${ name }.svg` ),
						'utf8'
					),
				] )
			),
		]
	);

	expect(
		logos.map( ( { rest } ) => rest.alt.toLowerCase() ).sort()
	).toEqual( names.sort() );
	for ( const { rest, isInline, difference } of logos ) {
		const { url, ...expected } = measured.find(
			( { alt } ) => alt === rest.alt
		);
		expect( rest ).toEqual( expected );
		expect( isInline ).toBe( true );
		expect( difference ).toBeLessThan( 0.005 );
	}
} );

test( 'one link can open in a new tab, and the gallery sets all of them', async ( {
	page,
} ) => {
	const logo = {
		...( await upload( page, wide ) ),
		href: 'https://a.example/',
		w: 3,
		h: 1,
	};
	const linked = block( LOGO, logo );
	const saved =
		block( GALLERY, {}, linked.repeat( 2 ) ) +
		block( GALLERY, { linkTarget: '_blank' }, linked.repeat( 2 ) );
	await openPost( page, saved );
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	const newTab = page.getByRole( 'checkbox', { name: 'Open in new tab' } );
	const openLink = async ( index ) => {
		await selectNth( page, LOGO, index );
		await toolbar
			.getByRole( 'button', { name: 'Link', exact: true } )
			.click();
		await page
			.locator( '.block-editor-link-control' )
			.getByRole( 'button', { name: 'Edit link' } )
			.click();
		// WordPress remembers whether it is open.
		const advanced = page.getByRole( 'button', {
			name: 'Advanced',
			expanded: false,
		} );
		if ( await advanced.count() ) {
			await advanced.click();
		}
	};
	const apply = () =>
		page.getByRole( 'button', { name: 'Apply', exact: true } ).click();
	const getTargets = async () =>
		( await getLogos( page ) ).map( ( { linkTarget } ) => linkTarget );
	const viewTargets = async () => {
		const view = await page.context().newPage();
		await view.goto(
			await page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).getPermalink()
			)
		);
		const targets = await view
			.locator( '.wp-block-evenr-logo-gallery__link' )
			.evaluateAll( ( links ) =>
				links.map( ( { target, rel } ) => [ target, rel ] )
			);
		await view.close();
		return targets;
	};
	const same = [ '', '' ];
	const fresh = [ '_blank', 'noopener' ];
	expect( await viewTargets() ).toEqual( [ same, same, fresh, fresh ] );

	await openLink( 0 );
	await expect( newTab ).not.toBeChecked();
	await newTab.click();
	await apply();
	await openLink( 2 );
	await expect( newTab ).toBeChecked();
	await newTab.click();
	await apply();
	await expect
		.poll( getTargets )
		.toEqual( [ '_blank', undefined, '_self', undefined ] );
	await save( page );
	expect( await viewTargets() ).toEqual( [ fresh, same, same, fresh ] );

	// Back to what the gallery says needs no value of its own.
	await openLink( 0 );
	await expect( newTab ).toBeChecked();
	await newTab.click();
	await apply();
	await expect
		.poll( getTargets )
		.toEqual( [ undefined, undefined, '_self', undefined ] );

	await selectNth( page, GALLERY, 1 );
	await openGallerySettings( page );
	const all = page.getByRole( 'checkbox', { name: 'Open links in new tab' } );
	await expect( all ).toBeChecked();
	await all.click();
	await expect(
		page
			.getByTestId( 'snackbar' )
			.getByText( 'All gallery links updated to not open in new tab' )
	).toBeVisible();
	await all.click();
	expect( await getTargets() ).toEqual( Array( 4 ).fill( undefined ) );
	await save( page );
	expect( await viewTargets() ).toEqual( [ same, same, fresh, fresh ] );

	// Transforms keep what each link does.
	const links = await page.evaluate(
		( [ gallery, name, attributes ] ) => {
			const { createBlock, switchToBlockType } = window.wp.blocks;
			const read = ( { innerBlocks } ) =>
				innerBlocks.map( ( item ) => item.attributes.linkTarget ?? '' );
			const inGallery = switchToBlockType(
				createBlock( gallery, { linkTarget: '_blank' }, [
					createBlock( name, attributes ),
					createBlock( name, { ...attributes, linkTarget: '_self' } ),
				] ),
				'core/gallery'
			)[ 0 ];
			const logos = switchToBlockType( inGallery, gallery )[ 0 ];
			return [
				read( inGallery ),
				logos.attributes.linkTarget,
				read( logos ),
			];
		},
		[ GALLERY, LOGO, logo ]
	);
	expect( links ).toEqual( [ [ '_blank', '' ], '', [ '_blank', '' ] ] );
} );

test( 'transforms keep the duotone of a gallery and of a logo', async ( {
	page,
} ) => {
	const { id, url } = await upload( page, square );
	await openPost( page, '' );
	const getStyles = ( blocks ) =>
		blocks.map( ( { name, attributes, innerBlocks } ) => [
			name,
			attributes.style?.color?.duotone,
			...innerBlocks.map( ( inner ) => inner.attributes.style ),
		] );
	const results = await page.evaluate(
		( [ image, source ] ) => {
			const read = new Function( `return ${ source }` )();
			const { createBlock, switchToBlockType } = window.wp.blocks;
			const style = ( duotone ) => ( { style: { color: { duotone } } } );
			const gallery = createBlock(
				'core/gallery',
				style( [ '#000000', '#ffffff' ] ),
				[
					createBlock( 'core/image', image ),
					createBlock( 'core/image', {
						...image,
						...style( 'unset' ),
					} ),
				]
			);
			const logos = switchToBlockType( gallery, 'evenr/logo-gallery' );
			return [
				read( logos ),
				read( switchToBlockType( logos[ 0 ], 'core/gallery' ) ),
			];
		},
		[ { id, url }, getStyles.toString() ]
	);
	const kept = [
		[ '#000000', '#ffffff' ],
		undefined,
		{ color: { duotone: 'unset' } },
	];
	expect( results.map( ( [ result ] ) => result.slice( 1 ) ) ).toEqual( [
		kept,
		kept,
	] );
} );

test( 'transforms keep names, what is hidden and other blocks', async ( {
	page,
} ) => {
	const { id, url } = await upload( page, square );
	await openPost( page, '' );
	const hidden = { blockVisibility: false };
	const onPhones = {
		blockVisibility: { viewport: { mobile: false } },
		name: 'Quillby',
	};
	const results = await page.evaluate(
		( [ image, all, some, gallery ] ) => {
			const { createBlock, switchToBlockType } = window.wp.blocks;
			const read = ( blocks ) =>
				blocks.map( ( { name, attributes, innerBlocks } ) => [
					name,
					attributes.metadata,
					...innerBlocks.map( ( inner ) => [
						!! inner.attributes.url,
						inner.attributes.metadata,
					] ),
				] );
			const logos = switchToBlockType(
				createBlock( 'core/gallery', { metadata: some }, [
					createBlock( 'core/image', { ...image, metadata: all } ),
					createBlock( 'core/paragraph', { content: 'Between' } ),
					createBlock( 'core/image', {
						...image,
						metadata: { ...some, bindings: {} },
					} ),
					createBlock( 'core/image', image ),
					createBlock( 'core/image', { metadata: { name: 'Soon' } } ),
					createBlock( 'core/image', {} ),
				] ),
				gallery
			);
			const text = createBlock( 'core/paragraph', {
				content: 'Between',
			} );
			return [
				read( logos ),
				read(
					switchToBlockType(
						{
							...logos[ 0 ],
							innerBlocks: [ text, ...logos[ 0 ].innerBlocks ],
						},
						'core/gallery'
					)
				),
			];
		},
		[ { id, url }, hidden, onPhones, GALLERY ]
	);
	expect( results ).toEqual(
		[ GALLERY, 'core/gallery' ].map( ( name ) => [
			[
				name,
				onPhones,
				[ true, hidden ],
				[ true, onPhones ],
				[ true, undefined ],
				[ false, { name: 'Soon' } ],
			],
			[ 'core/paragraph', undefined ],
		] )
	);
} );

test( 'the arrows in the toolbar end at the first and the last logo', async ( {
	page,
} ) => {
	const marquee = await openMarquee( page, 3 );
	const { logos } = marquee;
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	const left = toolbar.getByRole( 'button', { name: 'Move left' } );
	const right = toolbar.getByRole( 'button', { name: 'Move right' } );
	await selectNth( page, LOGO, 1 );
	await expect( left ).toBeEnabled();
	await left.click();
	await expect
		.poll( () => getOrder( page ) )
		.toEqual( [ 'kettle', 'pinewave', 'quillby' ] );
	await expect( left ).toBeDisabled();
	await expect( right ).toBeEnabled();
	await logos.last().click();
	await expect( right ).toBeDisabled();
	await expect( left ).toBeEnabled();
} );

for ( const background of [ undefined, '#1a2b3c', '#ffe08a' ] ) {
	test( `a marquee in rows has no fade and no pause button, with the background ${ background }`, async ( {
		page,
	} ) => {
		const marquee = await openMarquee( page, 8, {
			...( background && { style: { color: { background } } } ),
		} );
		const { gallery, track } = marquee;
		const read = () =>
			gallery.evaluate( ( element ) => {
				const view = element.ownerDocument.defaultView;
				const viewport = element.querySelector(
					'.wp-block-evenr-logo-gallery__viewport'
				);
				const { paddingLeft, paddingRight } =
					view.getComputedStyle( element );
				return {
					hasFade: [
						element,
						...element.querySelectorAll( '*' ),
					].some(
						( item ) =>
							view.getComputedStyle( item ).maskImage !== 'none'
					),
					hasButton: !! element.querySelector(
						'.wp-block-evenr-logo-gallery__pause'
					),
					hasRoom:
						element.clientWidth -
							parseFloat( paddingLeft ) -
							parseFloat( paddingRight ) -
							viewport.clientWidth >
						1,
				};
			} );
		const rows = { hasFade: false, hasButton: false, hasRoom: false };
		const scrolling = { hasFade: true, hasButton: true, hasRoom: true };
		await expectScrolling( marquee );
		expect( await read() ).toEqual( scrolling );

		await selectFirst( page, GALLERY );
		await expectRows( marquee );
		expect( await read() ).toEqual( rows );
		await selectNth( page, LOGO, 3 );
		expect( await read() ).toEqual( rows );
		await selectFirst( page, 'core/paragraph' );
		await expectScrolling( marquee );
		expect( await read() ).toEqual( scrolling );

		const { x, y, width, height } = await gallery.boundingBox();
		await dragFiles(
			page,
			{ x: x + width / 2, y: y + height / 2 },
			[ square ],
			false
		);
		await expectRows( marquee );
		expect( await read() ).toEqual( rows );
		await track.dispatchEvent( 'dragleave' );
		await expectScrolling( marquee );

		await page.emulateMedia( { reducedMotion: 'reduce' } );
		await expectRows( marquee );
		expect( await read() ).toEqual( rows );
		await viewPost( page );
		await expect(
			page.locator( '.wp-block-evenr-logo-gallery__pause' )
		).toBeHidden();
		await expect(
			page.locator( '.wp-block-evenr-logo-gallery__viewport' )
		).toHaveCSS( 'mask-image', 'none' );
	} );
}

test( 'the copies of a marquee leave out hidden logos and do not select disabled ones', async ( {
	page,
} ) => {
	const marquee = await openMarquee( page );
	const { copies, logos } = marquee;
	await expectScrolling( marquee );
	const count = await copies.count();
	const hide = ( index, blockVisibility ) =>
		page.evaluate(
			( [ name, position, visibility ] ) => {
				const { getBlocksByName } =
					window.wp.data.select( 'core/block-editor' );
				window.wp.data
					.dispatch( 'core/block-editor' )
					.updateBlockAttributes(
						getBlocksByName( name )[ position ],
						{ metadata: { blockVisibility: visibility } }
					);
			},
			[ LOGO, index, blockVisibility ]
		);
	const getCopied = () =>
		copies.evaluateAll( ( items ) => [
			...new Set(
				items.map(
					( item ) =>
						item
							.querySelector( 'img' )
							.src.match( /(\w+)\.svg/ )[ 1 ]
				)
			),
		] );
	await hide( 0, false );
	await expect( logos ).toHaveCount( 7 );
	await expect.poll( getCopied ).not.toContain( 'pinewave' );
	await hide( 0, undefined );
	await expect( copies ).toHaveCount( count );

	await page.evaluate( ( name ) => {
		const { getBlocksByName } =
			window.wp.data.select( 'core/block-editor' );
		const { setBlockEditingMode } =
			window.wp.data.dispatch( 'core/block-editor' );
		getBlocksByName( name ).forEach( ( id ) =>
			setBlockEditingMode( id, 'disabled' )
		);
	}, LOGO );
	await clickMovingLogo( page, marquee, true, false, true );
} );

/**
 * Let the editor look whether files have changed.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<string[]>} The names of the files, as they are asked for.
 */
const allowChecks = async ( page ) => {
	const names = [];
	await page.route( /\.(png|svg)/, ( route ) => {
		if ( isCheck( route.request() ) ) {
			names.push( path.basename( route.request().url() ) );
		}
		return route.continue();
	} );
	return names;
};

/**
 * Leave the browser window and come back.
 *
 * @param {import('@playwright/test').Page} page
 */
const leaveAndReturn = ( page ) =>
	page.evaluate( () => {
		const original = document.hasFocus;
		document.hasFocus = () => false;
		window.dispatchEvent( new window.Event( 'blur' ) );
		document.hasFocus = original;
		window.dispatchEvent( new window.Event( 'focus' ) );
	} );

test( 'a logo whose file changed gets its size when the gallery is selected', async ( {
	page,
} ) => {
	const old = { w: 1.5, h: 1, crop: [ 0.1, 0.1, 0.8, 0.8 ], dy: 0.05 };
	const broken = await upload( page, wide );
	const working = await upload( page, square );
	const address = `**/${ path.basename( broken.url ) }*`;
	const checks = await allowChecks( page );
	const refuse = ( route ) => {
		if ( isCheck( route.request() ) ) {
			checks.push( path.basename( broken.url ) );
		}
		return route.abort();
	};
	await page.route( address, refuse );
	await openPost(
		page,
		block( 'paragraph', {}, '<p>Text</p>' ) +
			block(
				GALLERY,
				{},
				block( LOGO, { ...broken, ...old } ) +
					block( LOGO, { ...working, ...old } )
			)
	);
	await selectFirst( page, 'core/paragraph' );
	await page.waitForTimeout( 500 );
	expect( checks ).toEqual( [] );

	await selectFirst( page, GALLERY );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 1 ].w )
		.not.toBe( old.w );
	// One that cannot be read keeps its size, and nothing is said about it.
	expect( ( await getLogos( page ) )[ 0 ] ).toMatchObject( old );
	await expect( page.getByTestId( 'snackbar' ) ).toHaveCount( 0 );
	expect( await isDirty( page ) ).toBe( true );
	expect( await hasUndo( page ) ).toBe( false );
	expect( checks ).toHaveLength( 2 );

	// Another click does not look again.
	await save( page );
	await page.unroute( address );
	await selectFirst( page, 'core/paragraph' );
	await selectNth( page, LOGO, 1 );
	await page.waitForTimeout( 500 );
	expect( checks ).toHaveLength( 2 );

	await leaveAndReturn( page );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ].w )
		.toBeGreaterThan( 2 );
	expect( checks ).toHaveLength( 4 );
	expect( await save( page ) ).not.toContain( '"w":1.5,' );

	// The media window was open.
	await selectFirst( page, GALLERY );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Add', exact: true } )
		.click();
	await page.getByRole( 'menuitem', { name: 'Open Media Library' } ).click();
	await page.getByRole( 'dialog' ).getByRole( 'tab' ).first().waitFor();
	await page.keyboard.press( 'Escape' );
	await expect.poll( () => checks.length ).toBe( 6 );
	await page.waitForTimeout( 500 );
	expect( await isDirty( page ) ).toBe( false );
} );

for ( const deviceScaleFactor of [ 1, 2 ] ) {
	test.describe( `sizes at a screen scale of ${ deviceScaleFactor }`, () => {
		test.use( { deviceScaleFactor } );

		test( 'logos whose files are the same stay as they are', async ( {
			page,
		} ) => {
			const files = [
				await upload( page, wide ),
				await upload( page, square ),
				await uploadDrawing( page, 'clear.png', '' ),
				await uploadDrawing( page, 'white.png', '#fff' ),
			];
			await openPost(
				page,
				block(
					GALLERY,
					{},
					files.map( ( logo ) => block( LOGO, logo ) ).join( '' )
				)
			);
			await waitForSizes( page );
			const logos = ( await getLogos( page ) ).map(
				( { id, url, w, h, crop, dy } ) => ( {
					id,
					url,
					w,
					h,
					crop,
					dy,
				} )
			);
			// As another browser would have measured them: one that loses
			// thin lines finds less artwork, and makes it larger.
			const others = logos.map( ( logo ) => {
				const [ x, y, width, height ] = logo.crop ?? [ 0, 0, 1, 1 ];
				return {
					...logo,
					w: logo.w * 0.66 * 1.4,
					h: logo.h * 0.9 * 1.4,
					crop: [ x, y, width * 0.66, height * 0.9 ],
				};
			} );
			await page.goto( '/wp-admin/post-new.php' );
			await page.waitForFunction( () => window.wp?.apiFetch );
			await openPost(
				page,
				[ 'wrap', 'marquee' ]
					.map( ( layout ) =>
						block(
							GALLERY,
							{ layout },
							[ ...logos, ...others ]
								.map( ( logo ) => block( LOGO, logo ) )
								.join( '' )
						)
					)
					.join( '' )
			);
			const before = await getLogos( page );
			const checks = await allowChecks( page );
			for ( const [ index, count ] of [ 8, 16 ].entries() ) {
				await selectNth( page, GALLERY, index );
				await expect.poll( () => checks.length ).toBe( count );
			}
			await page.waitForTimeout( 1000 );
			expect( await getLogos( page ) ).toEqual( before );
			expect( await isDirty( page ) ).toBe( false );
		} );
	} );
}

/**
 * Let every file and Media Library item look changed after the post was saved,
 * as when a plugin replaced it.
 *
 * @param {import('@playwright/test').Page} page
 * @param {Object}                          times `file`, `item` and `now`, read
 *                                                at every request.
 * @return {Promise<string[]>} The files that the editor checks, as they come in.
 */
async function fakeTimes( page, times ) {
	const checks = [];
	const reply = ( address, change ) =>
		page.route( address, async ( route ) => {
			if ( route.request().method() !== 'GET' ) {
				return route.fallback();
			}
			const response = await route.fetch();
			return route.fulfill( {
				response,
				...( await change( response, route.request() ) ),
			} );
		} );
	await reply(
		( address ) =>
			/\/wp\/v2\/media(\?|&|$)/.test(
				decodeURIComponent( address.href )
			),
		async ( response ) => ( {
			json: ( await response.json() ).map( ( item ) => ( {
				...item,
				modified_gmt: new Date( times.item )
					.toISOString()
					.slice( 0, 19 ),
			} ) ),
		} )
	);
	await reply( '**/wp-content/uploads/**', ( response, request ) => {
		if ( isCheck( request ) ) {
			checks.push( request.url() );
		}
		return {
			headers: {
				...response.headers(),
				'last-modified': new Date( times.file ).toUTCString(),
				date: new Date( times.now ).toUTCString(),
			},
		};
	} );
	return checks;
}

test( 'a pasted logo that the saved post does not have keeps its size', async ( {
	page,
} ) => {
	const saved = await upload( page, square );
	const pasted = await upload( page, wide );
	// Their shapes are right, so only the times can count as proof.
	const sizes = { w: 0.5, h: 0.5, crop: [ 0.2, 0.2, 0.6, 0.6 ] };
	const banner = { w: 1.5, h: 0.4854, crop: [ 0.2, 0.2, 0.6, 0.6 ] };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...saved, ...sizes } ) )
	);
	const later = Date.now() + 5 * 60 * 60 * 1000;
	const checks = await fakeTimes( page, {
		file: later,
		item: later,
		now: later + 60 * 60 * 1000,
	} );
	// Another file, and the saved file with another size.
	const logos = [
		{ ...pasted, ...banner },
		{ ...saved, ...sizes, w: 0.6, h: 0.6 },
	];
	await page.evaluate(
		( markup ) =>
			window.wp.data
				.dispatch( 'core/block-editor' )
				.insertBlocks( window.wp.blocks.parse( markup ) ),
		block(
			GALLERY,
			{},
			logos.map( ( logo ) => block( LOGO, logo ) ).join( '' )
		)
	);
	await selectNth( page, GALLERY, 1 );

	await expect.poll( () => checks.length ).toBeGreaterThanOrEqual( 2 );
	await page.waitForTimeout( 1000 );
	expect(
		( await getLogos( page ) ).slice( 1 ).map( ( { w } ) => w )
	).toEqual( [ banner.w, 0.6 ] );
} );

test( 'a file replaced after the post was saved gives another size, and a copied one does not', async ( {
	page,
} ) => {
	const { url, id } = await upload( page, square );
	// Its shape is right, as after a file of the same shape took its place.
	const old = { w: 0.5, h: 0.5, crop: [ 0.2, 0.2, 0.6, 0.6 ] };
	const hour = 60 * 60 * 1000;
	const saved = Date.now();
	const times = {};
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { id, url, ...old } ) )
	);
	const checks = await fakeTimes( page, times );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/block-editor' ).clearSelectedBlock()
	);
	const look = async ( values ) => {
		Object.assign( times, values );
		const before = checks.length;
		await selectFirst( page, GALLERY );
		await leaveAndReturn( page );
		await expect.poll( () => checks.length ).toBeGreaterThan( before );
		await page.waitForTimeout( 1000 );
		return ( await getLogos( page ) )[ 0 ].w !== old.w;
	};
	const now = saved + 10 * hour;
	// Copied files are all new, and the item can be newer than the post too.
	expect(
		await look( { now, file: saved + 5 * hour, item: saved - hour } )
	).toBe( false );
	expect(
		await look( { now, file: saved + 5 * hour, item: saved + 3 * hour } )
	).toBe( false );
	expect( await isDirty( page ) ).toBe( false );
	expect(
		await look( { now, file: saved + 5 * hour, item: saved + 5 * hour } )
	).toBe( true );
	expect( await isDirty( page ) ).toBe( true );
} );

test( 'only logos that can be edited get another size', async ( { page } ) => {
	const old = { w: 1, h: 1, crop: [ 0.1, 0.1, 0.8, 0.8 ] };
	const logo = { ...( await upload( page, wide ) ), ...old };
	const gallery = block(
		GALLERY,
		{},
		block( LOGO, { ...logo, lock: { edit: true } } ) + block( LOGO, logo )
	);
	const pattern = await page.evaluate(
		( content ) =>
			window.wp.apiFetch( {
				path: '/wp/v2/blocks',
				method: 'POST',
				data: { title: 'Logos', status: 'publish', content },
			} ),
		gallery
	);
	const checks = await allowChecks( page );
	await openPost(
		page,
		block( 'block', { ref: pattern.id } ) +
			block(
				'group',
				{ templateLock: 'contentOnly' },
				`<div class="wp-block-group">${ gallery }</div>`
			)
	);
	await expect
		.poll( async () => ( await getLogos( page ) ).length )
		.toBe( 4 );
	await selectNth( page, GALLERY, 0 );
	await page.waitForTimeout( 1000 );
	expect( checks ).toEqual( [] );
	await selectNth( page, GALLERY, 1 );
	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { w } ) => w === old.w )
		)
		.toEqual( [ true, true, true, false ] );
} );

test( 'adding logos keeps those whose ID means another image here', async ( {
	page,
} ) => {
	const size = { w: 1, h: 1 };
	const own = await upload( page, wide );
	const other = await upload( page, square );
	const elsewhere = '/wp-content/plugins/evenr-logo-gallery/logo.png';
	const logos = [
		{ id: 999999, url: elsewhere, alt: 'Unknown', ...size },
		{
			id: other.id,
			url: `${ elsewhere }?copied`,
			alt: 'Copied',
			href: 'https://a.example/',
			...size,
		},
		{ ...own, alt: 'Own', ...size },
	];
	await openPost(
		page,
		block(
			GALLERY,
			{},
			logos.map( ( logo ) => block( LOGO, logo ) ).join( '' )
		)
	);
	const added = await upload( page, square );
	await selectFirst( page, GALLERY );
	await addFromLibrary( page, [ added.id ] );

	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { id, url } ) => [ id, url ] )
		)
		.toEqual( [ ...logos, added ].map( ( { id, url } ) => [ id, url ] ) );
} );

test( 'a logo follows a file edited in the Media Library', async ( {
	page,
} ) => {
	const logo = await upload( page, wide );
	const edited = logo.url.replace( '.png', '-e1767225600123.png' );
	await allowChecks( page );
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...logo, w: 2, h: 0.5 } ) )
	);
	// The item now has another file, a square one.
	await page.route( `**/${ path.basename( edited ) }*`, ( route ) =>
		route.fulfill( { path: path.join( images, square ) } )
	);
	await page.route(
		( url ) => decodeURIComponent( url.href ).includes( '/wp/v2/media?' ),
		async ( route ) => {
			const response = await route.fetch();
			await route.fulfill( {
				response,
				json: ( await response.json() ).map( ( item ) => ( {
					...item,
					source_url: edited,
				} ) ),
			} );
		}
	);
	await selectFirst( page, GALLERY );

	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ].url )
		.toBe( edited );
	const [ measured ] = await getLogos( page );
	expect( measured.w / measured.h ).toBeCloseTo( 1, 0 );
} );

test( 'a size read from pixels is not replaced by one from dimensions', async ( {
	page,
} ) => {
	// Another host that sends no CORS headers: the canvas can't read the file.
	const url = 'https://images.example/logo.png';
	let checks = 0;
	await page.route( url, ( route ) => {
		checks += isCheck( route.request() ) ? 1 : 0;
		return route.fulfill( {
			path: path.join( images, wide ),
			headers: { 'Access-Control-Allow-Origin': 'https://other.example' },
		} );
	} );
	const cropped = { w: 2, h: 0.4, crop: [ 0.1, 0.1, 0.8, 0.8 ] };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { url, ...cropped } ) )
	);
	await selectFirst( page, GALLERY );
	await expect.poll( () => checks ).toBe( 1 );
	await page.waitForTimeout( 500 );

	expect( ( await getLogos( page ) )[ 0 ] ).toMatchObject( cropped );
	expect( await isDirty( page ) ).toBe( false );
} );

/**
 * Draw rectangles on a transparent PNG and upload it.
 *
 * @param {import('@playwright/test').Page} page
 * @param {number}                          size  Width and height of the file.
 * @param {number[][]}                      rects x, y, width and height of each.
 * @param {string}                          color
 * @return {Promise<{id: number, url: string, alt: string}>} Logo attributes.
 */
const uploadRectangles = ( page, size, rects, color = '#000' ) =>
	page.evaluate(
		async ( [ side, shapes, fill ] ) => {
			const canvas = document.createElement( 'canvas' );
			canvas.width = side;
			canvas.height = side;
			const context = canvas.getContext( '2d' );
			context.fillStyle = fill;
			shapes.forEach( ( shape ) => context.fillRect( ...shape ) );
			const blob = await new Promise( ( resolve ) =>
				canvas.toBlob( resolve )
			);
			const body = new window.FormData();
			body.append( 'file', new window.File( [ blob ], 'drawing.png' ) );
			const media = await window.wp.apiFetch( {
				path: '/wp/v2/media',
				method: 'POST',
				body,
			} );
			return { id: media.id, url: media.source_url, alt: 'Drawing' };
		},
		[ size, rects, color ]
	);

/**
 * Find the pixels around a logo that some CSS changes.
 *
 * @param {import('@playwright/test').Page}    page
 * @param {import('@playwright/test').Locator} logo
 * @param {string}                             css
 * @return {Promise<Object>} How many change, how many of them are inside the
 *                           logo's box, how far they reach past each side of
 *                           it, and the longest stretch of each side where none
 *                           change, in pixels of the page.
 */
async function changedBy( page, logo, css ) {
	await logo.evaluate( async ( element ) => {
		element.scrollIntoView( { block: 'center' } );
		// An image that appears between the two pictures counts as a change.
		const pictures = element.ownerDocument.querySelectorAll(
			'.wp-block-evenr-logo-gallery__image'
		);
		await Promise.all(
			Array.from( pictures, ( image ) => {
				image.loading = 'eager';
				image.decoding = 'sync';
				return image.decode();
			} )
		);
	} );
	const box = await logo.boundingBox();
	const clip = {
		x: Math.floor( box.x ) - 10,
		y: Math.floor( box.y ) - 10,
		width: Math.ceil( box.width ) + 21,
		height: Math.ceil( box.height ) + 21,
	};
	const before = await page.screenshot( { clip } );
	const style = await logo.evaluateHandle( ( element, content ) => {
		const tag = element.ownerDocument.createElement( 'style' );
		tag.textContent = content;
		element.ownerDocument.head.append( tag );
		return tag;
	}, css );
	const after = await page.screenshot( { clip } );
	await style.evaluate( ( element ) => element.remove() );

	const changed = await page.evaluate(
		async ( [ shots, width, inner ] ) => {
			const [ a, b ] = await Promise.all(
				shots.map( async ( data ) => {
					const img = new window.Image();
					img.src = `data:image/png;base64,${ data }`;
					await img.decode();
					const canvas = document.createElement( 'canvas' );
					canvas.width = img.width;
					canvas.height = img.height;
					const context = canvas.getContext( '2d' );
					context.drawImage( img, 0, 0 );
					return context.getImageData( 0, 0, img.width, img.height );
				} )
			);
			const scale = a.width / width;
			const xs = [];
			const ys = [];
			for ( let i = 0; i < a.data.length; i += 4 ) {
				const isChanged = [ i, i + 1, i + 2 ].some(
					( j ) => Math.abs( a.data[ j ] - b.data[ j ] ) > 25
				);
				if ( isChanged ) {
					xs.push( ( i / 4 ) % a.width );
					ys.push( Math.floor( i / 4 / a.width ) );
				}
			}
			// A side is the edge of the box: from 2px inside it outward.
			const [ left, top, right, bottom ] = [
				inner.left,
				inner.top,
				inner.right,
				inner.bottom,
			].map( ( edge ) => Math.round( edge * scale ) );
			const near = 2 * scale;
			const longestGap = ( along, isOnSide, start, end ) => {
				const seen = new Set(
					along.filter( ( _, index ) => isOnSide( index ) )
				);
				let gap = 0;
				let longest = 0;
				for ( let position = start; position < end; position++ ) {
					gap = seen.has( position ) ? 0 : gap + 1;
					longest = Math.max( longest, gap );
				}
				return longest / scale;
			};
			const gaps = [
				longestGap( ys, ( i ) => xs[ i ] < left + near, top, bottom ),
				longestGap( xs, ( i ) => ys[ i ] < top + near, left, right ),
				longestGap( ys, ( i ) => xs[ i ] >= right - near, top, bottom ),
				longestGap(
					xs,
					( i ) => ys[ i ] >= bottom - near,
					left,
					right
				),
			];
			return {
				count: xs.length,
				gaps,
				inside: xs.filter(
					( x, index ) =>
						x >= inner.left * scale &&
						x < inner.right * scale &&
						ys[ index ] >= inner.top * scale &&
						ys[ index ] < inner.bottom * scale
				).length,
				left: Math.min( ...xs ) / scale,
				top: Math.min( ...ys ) / scale,
				right: ( Math.max( ...xs ) + 1 ) / scale,
				bottom: ( Math.max( ...ys ) + 1 ) / scale,
			};
		},
		[
			[ before, after ].map( ( shot ) => shot.toString( 'base64' ) ),
			clip.width,
			{
				left: Math.floor( box.x - clip.x ),
				top: Math.floor( box.y - clip.y ),
				right: Math.ceil( box.x - clip.x + box.width ),
				bottom: Math.ceil( box.y - clip.y + box.height ),
			},
		]
	);

	return {
		count: changed.count,
		inside: changed.inside,
		gaps: changed.gaps,
		past: [
			box.x - clip.x - changed.left,
			box.y - clip.y - changed.top,
			clip.x + changed.right - box.x - box.width,
			clip.y + changed.bottom - box.y - box.height,
		],
	};
}

const viewPost = async ( page ) => {
	await page.goto(
		await page.evaluate( () =>
			window.wp.data.select( 'core/editor' ).getPermalink()
		)
	);
	await page.waitForLoadState( 'networkidle' );
};

for ( const deviceScaleFactor of [ 1, 2 ] ) {
	test.describe( `crops at a screen scale of ${ deviceScaleFactor }`, () => {
		test.use( { deviceScaleFactor } );

		test( 'a crop takes no artwork away and brings no more than a pixel or two back', async ( {
			page,
		} ) => {
			const { url } = await uploadRectangles( page, 440, [
				[ 20, 20, 400, 400 ],
			] );
			const alt = 'Square';
			const size = { w: 0.819, h: 0.819 };
			const exact = block( LOGO, {
				url,
				alt,
				...size,
				crop: [ 0.0455, 0.0455, 0.9091, 0.9091 ],
			} );
			const tight = block( LOGO, {
				url,
				alt,
				...size,
				crop: [ 0.4, 0.4, 0.2, 0.2 ],
			} );
			await openPost(
				page,
				[ 16, 33, 57, 72, 200 ]
					.map( ( baseSize ) =>
						block( GALLERY, { baseSize, gap: 40 }, exact + tight )
					)
					.join( '' )
			);

			const check = async ( frame ) => {
				const logos = frame.locator(
					'.wp-block-evenr-logo-gallery__logo'
				);
				await expect( logos ).toHaveCount( 10 );
				// The block's stylesheet can arrive after the logos.
				await expect(
					frame
						.locator( '.wp-block-evenr-logo-gallery__image' )
						.first()
				).toHaveCSS( 'position', 'absolute' );

				for ( let index = 0; index < 10; index += 2 ) {
					const { count } = await changedBy(
						page,
						logos.nth( index ),
						'.wp-block-evenr-logo-gallery__logo{overflow:clip!important;overflow-clip-margin:6px!important}'
					);
					expect( count ).toBe( 0 );

					const { count: artwork, past } = await changedBy(
						page,
						logos.nth( index + 1 ),
						'.wp-block-evenr-logo-gallery__image{visibility:hidden}'
					);
					expect( artwork ).toBeGreaterThan( 0 );
					expect( Math.max( ...past ) ).toBeLessThanOrEqual( 2 );
				}
			};
			await check( page.frame( { name: 'editor-canvas' } ) );
			await viewPost( page );
			await check( page );
		} );
	} );
}

test( 'the focus ring of a linked logo is complete and goes around the logo', async ( {
	page,
} ) => {
	// The browser's own ring is blue on a Mac, and black with a white line on
	// Linux. All of them show on orange.
	const orange = '#f90';
	const padded = await uploadRectangles(
		page,
		1000,
		[ [ 400, 440, 200, 120 ] ],
		orange
	);
	const solid = await uploadRectangles(
		page,
		400,
		[ [ 0, 0, 400, 400 ] ],
		orange
	);
	const href = 'https://example.com';
	const logos = [
		{ ...padded, crop: [ 0.4, 0.44, 0.2, 0.12 ], w: 1.3, h: 0.78 },
		{ ...solid, crop: [ 0.3, 0.38, 0.4, 0.24 ], w: 1.3, h: 0.78 },
		{ ...padded, crop: [ 0.4, 0.44, 0.2, 0.12 ], w: 1.3, h: 0.78 },
	].map( ( logo ) => block( LOGO, { ...logo, href, dy: 0.1 } ) );
	await openPost(
		page,
		[ 'wrap', 'marquee' ]
			.map( ( layout ) =>
				block(
					GALLERY,
					{ layout, gap: 0, justification: 'left', baseSize: 60 },
					logos.join( '' )
				)
			)
			.join( '' )
	);
	await viewPost( page );

	const links = page.locator(
		'[role="list"] .wp-block-evenr-logo-gallery__link'
	);
	// The browser's own ring, and a theme's right against the logo.
	for ( const outline of [ 'revert', '3px solid #c00' ] ) {
		await page.addStyleTag( {
			content: `a:focus-visible{outline:${ outline }!important;outline-offset:0!important}`,
		} );
		for ( let index = 0; index < 2 * logos.length; index++ ) {
			const link = links.nth( index );
			await link.focus();
			const { gaps, past } = await changedBy(
				page,
				link.locator( '.wp-block-evenr-logo-gallery__logo' ),
				'a.wp-block-evenr-logo-gallery__link:focus-visible{outline:0!important}'
			);
			expect( Math.min( ...past ) ).toBeGreaterThan( 0 );
			expect( Math.max( ...past ) ).toBeLessThan( 6 );
			expect( Math.max( ...gaps ) ).toBeLessThanOrEqual( 2 );
		}
	}
} );

test( 'the shadow a theme puts on images stays off a cropped logo', async ( {
	page,
} ) => {
	// The file ends right at the artwork, so all around it is the shadow.
	const { url } = await uploadRectangles( page, 400, [ [ 2, 2, 396, 396 ] ] );
	const crop = [ 0.005, 0.005, 0.985, 0.985 ];
	const logo = { url, alt: 'Square', w: 1, h: 1 };
	const href = 'https://example.com';
	await openPost(
		page,
		block(
			GALLERY,
			{ gap: 40 },
			block( LOGO, { ...logo, crop } ) +
				block( LOGO, { ...logo, crop, href } ) +
				block( LOGO, logo )
		)
	);
	await viewPost( page );
	// Astra's selector, with a shadow that is easier to see.
	await page.addStyleTag( {
		content: '.single img:not(figure img){box-shadow:0 0 0 6px red}',
	} );

	const logos = page.locator( '.wp-block-evenr-logo-gallery__logo' );
	const shadows = [];
	for ( let index = 0; index < 3; index++ ) {
		const { count } = await changedBy(
			page,
			logos.nth( index ),
			'.wp-block-evenr-logo-gallery__image{box-shadow:none!important}'
		);
		shadows.push( count > 0 );
	}
	// A logo without a crop keeps it: it can be there on purpose.
	expect( shadows ).toEqual( [ false, false, true ] );
} );

test( 'a narrow marquee keeps its logos off the button and in view', async ( {
	page,
} ) => {
	const { url } = await uploadRectangles( page, 400, [ [ 0, 0, 400, 400 ] ] );
	const logo = { url, alt: 'Square', href: 'https://example.com', h: 0.6 };
	const gallery = ( width, logos ) =>
		block(
			'group',
			{ layout: { type: 'constrained', contentSize: width } },
			`<div class="wp-block-group">${ block(
				GALLERY,
				{ layout: 'marquee', marqueePauseButton: false, gap: 0 },
				logos.map( ( w ) => block( LOGO, { ...logo, w } ) ).join( '' )
			) }</div>`
		);
	await openPost(
		page,
		gallery( '80px', [ 4 ] ) + gallery( '340px', [ 2, 4.5, 2.6, 2.7, 1.9 ] )
	);
	await viewPost( page );

	const [ narrow, roomy ] = await page
		.locator( '.wp-block-evenr-logo-gallery' )
		.all();
	await narrow.getByRole( 'checkbox' ).focus();
	await page.keyboard.press( 'Space' );
	const { inside } = await changedBy(
		page,
		narrow.locator( '.wp-block-evenr-logo-gallery__pause' ),
		'.wp-block-evenr-logo-gallery__image{visibility:hidden}'
	);
	expect( inside ).toBe( 0 );

	await narrow.getByRole( 'checkbox' ).focus();
	for ( let index = 0; index < 5; index++ ) {
		await page.keyboard.press( 'Tab' );
		const link = roomy.getByRole( 'link' ).nth( index );
		await expect( link ).toBeFocused();
		await expect
			.poll( () =>
				link.evaluate( ( element ) => {
					const box = element.getBoundingClientRect();
					const view = element
						.closest( '.wp-block-evenr-logo-gallery__viewport' )
						.getBoundingClientRect();
					return box.left >= view.left && box.right <= view.right;
				} )
			)
			.toBe( true );
	}
} );

test( 'a stray speck does not change the size of a logo', async ( {
	page,
} ) => {
	const artwork = [ 700, 900, 600, 150 ];
	const logos = [
		await uploadRectangles( page, 2000, [ artwork ] ),
		await uploadRectangles( page, 2000, [ artwork, [ 30, 30, 2, 2 ] ] ),
	];
	await openPost(
		page,
		block(
			GALLERY,
			{},
			logos.map( ( logo ) => block( LOGO, logo ) ).join( '' )
		)
	);
	await waitForSizes( page );
	const [ clean, speck ] = ( await getLogos( page ) ).map(
		( { w, h, crop } ) => ( { w, h, crop } )
	);
	expect( clean.crop[ 3 ] ).toBeLessThan( 0.15 );
	expect( speck ).toEqual( clean );
} );

test( 'new logos show at once while they upload, and nothing temporary is saved', async ( {
	page,
} ) => {
	await openPost( page, block( GALLERY, {} ) );
	const uploads = await holdUploads( page );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await canvas
		.locator( 'input[type="file"]' )
		.first()
		.setInputFiles(
			[ wide, square ].map( ( name ) => path.join( images, name ) )
		);
	const items = canvas.locator( '.wp-block-evenr-logo-gallery__item' );
	const waiting = canvas.locator(
		'.wp-block-evenr-logo-gallery__item.is-transient'
	);
	await expect( waiting ).toHaveCount( 2 );
	await expect( waiting.locator( '.components-spinner' ) ).toHaveCount( 2 );
	await expect( waiting.locator( 'img' ).first() ).toHaveCSS(
		'opacity',
		'0.3'
	);
	const getSizes = () =>
		items.evaluateAll( ( elements ) =>
			elements.map( ( { offsetWidth, offsetHeight } ) => [
				offsetWidth,
				offsetHeight,
			] )
		);
	await expect(
		canvas.locator( '.wp-block-evenr-logo-gallery__item.is-unmeasured' )
	).toHaveCount( 0 );
	const sizes = await getSizes();
	const getSelectedIndex = () =>
		page.evaluate( ( name ) => {
			const { getBlocksByName, getSelectedBlockClientId } =
				window.wp.data.select( 'core/block-editor' );
			return getBlocksByName( name ).indexOf(
				getSelectedBlockClientId()
			);
		}, LOGO );
	expect( await getSelectedIndex() ).toBe( 0 );
	expect( await isDirty( page ) ).toBe( true );
	expect( await getEditedContent( page ) ).not.toContain( 'blob' );

	await uploads.waitFor( 2 );
	await expect
		.poll( () =>
			page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).isPostSavingLocked()
			)
		)
		.toBe( true );
	await uploads.finish( 1 );
	await expect( waiting ).toHaveCount( 1 );
	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { id } ) => !! id )
		)
		.toEqual( [ false, true ] );
	await uploads.finish( 0 );
	await expect( waiting ).toHaveCount( 0 );
	expect( await getSizes() ).toEqual( sizes );
	const logos = await getLogos( page );
	expect( logos.map( ( { url } ) => /banner/.test( url ) ) ).toEqual( [
		true,
		false,
	] );
	expect( logos.every( ( { blob, w } ) => ! blob && w > 0 ) ).toBe( true );
	expect( await getSelectedIndex() ).toBe( 0 );

	// All files of one choice are one step, also after the uploads.
	await undo( page );
	expect( await getLogos( page ) ).toEqual( [] );
	expect( await hasUndo( page ) ).toBe( false );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).redo()
	);
	await expect.poll( () => getLogos( page ) ).toEqual( logos );
	const content = await save( page );
	expect( content.match( /"id":\d+,"url":"http/g ) ).toHaveLength( 2 );
	expect( content ).not.toContain( 'blob' );
} );

test( 'an upload that ends leaves the focus where somebody types', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	const settings = page.getByRole( 'region', { name: 'Editor settings' } );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 1 );
	await selectFirst( page, GALLERY );
	await openGallerySettings( page );
	const size = settings.getByRole( 'spinbutton', { name: 'Size' } ).first();
	await size.click();
	await uploads.finish( 0 );
	await expect
		.poll( async () => ( await getLogos( page ) ).at( -1 ).w > 0 )
		.toBe( true );
	await page.waitForTimeout( 500 );
	await expect( size ).toBeFocused();

	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 2 );
	const title = canvas.getByRole( 'textbox', { name: 'Add title' } );
	await title.click();
	await page.keyboard.press( 'End' );
	await page.keyboard.type( ' of our' );
	await uploads.finish( 1 );
	await expect
		.poll( async () => ( await getLogos( page ) ).at( -1 ).w > 0 )
		.toBe( true );
	await page.waitForTimeout( 500 );
	await page.keyboard.type( ' clientsx' );
	await page.keyboard.press( 'Backspace' );
	await expect( title ).toHaveText( 'Logos of our clients' );
	expect( await getLogos( page ) ).toHaveLength( 3 );

	// The text that somebody types for a logo while it uploads. The toolbar is
	// back once the mouse moves.
	await selectFirst( page, GALLERY );
	await page.mouse.move( 300, 300 );
	await page.mouse.move( 340, 340 );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 3 );
	const field = settings.getByRole( 'textbox', { name: 'Alternative text' } );
	await field.click();
	await page.keyboard.type( 'Quill' );
	await uploads.finish( 2 );
	await expect
		.poll( async () => ( await getLogos( page ) ).at( -1 ).w > 0 )
		.toBe( true );
	await page.waitForTimeout( 500 );
	await page.keyboard.type( 'byx' );
	await page.keyboard.press( 'Backspace' );
	await expect( field ).toHaveValue( 'Quillby' );
	expect( ( await getLogos( page ) ).map( ( { alt } ) => alt ) ).toEqual( [
		'',
		'',
		'',
		'Quillby',
	] );
} );

test( 'a slow upload does not win over a later choice, or bring a logo back', async ( {
	page,
} ) => {
	const { logos } = await openMarquee( page, 4, { layout: 'wrap' } );
	const library = await upload( page, wide );
	const uploads = await holdUploads( page );
	const drop = async ( index ) => {
		const { x, y, width, height } = await logos.nth( index ).boundingBox();
		await dragFiles( page, { x: x + width / 2, y: y + height / 2 }, [
			square,
		] );
	};
	await drop( 1 );
	await uploads.waitFor( 1 );
	await selectNth( page, LOGO, 1 );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Replace' } )
		.click();
	await page.getByRole( 'menuitem', { name: 'Open Media Library' } ).click();
	await pickMedia( page, library.id );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 1 ].id )
		.toBe( library.id );

	await drop( 3 );
	await uploads.waitFor( 2 );
	await page.evaluate( ( name ) => {
		const { getBlocksByName } =
			window.wp.data.select( 'core/block-editor' );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.removeBlock( getBlocksByName( name )[ 3 ] );
	}, LOGO );
	await uploads.finish( 0 );
	await uploads.finish( 1 );
	await expect
		.poll( () =>
			page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).isPostSavingLocked()
			)
		)
		.toBe( false );
	await page.waitForTimeout( 1000 );
	const left = await getLogos( page );
	expect( left ).toHaveLength( 3 );
	expect( left[ 1 ].id ).toBe( library.id );

	// Brought back, it has what was uploaded for it.
	await undo( page );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 3 ]?.url ?? '' )
		.toContain( 'icon-128x128' );
	expect( await getEditedContent( page ) ).not.toContain( 'blob' );
} );

test( 'an upload that ends after somebody left the pattern is saved with it', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	const pattern = await page.evaluate(
		( content ) =>
			window.wp.apiFetch( {
				path: '/wp/v2/blocks',
				method: 'POST',
				data: { title: 'Logos', status: 'publish', content },
			} ),
		block( GALLERY, {}, block( LOGO, logo ) )
	);
	await openPost( page, block( 'block', { ref: pattern.id } ) );
	await expect
		.poll( async () => ( await getLogos( page ) ).length )
		.toBe( 1 );
	await selectFirst( page, 'core/block' );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Edit original' } )
		.click();
	await expect
		.poll( () =>
			page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).getCurrentPostType()
			)
		)
		.toBe( 'wp_block' );
	await expect
		.poll( async () => ( await getLogos( page ) ).length )
		.toBe( 1 );
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 1 );
	await page.getByRole( 'button', { name: 'Back', exact: true } ).click();
	await expect
		.poll( () =>
			page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).getCurrentPostType()
			)
		)
		.toBe( 'post' );
	const savePattern = () =>
		page.evaluate( async ( id ) => {
			const { dispatch } = window.wp.data;
			await dispatch( 'core' ).saveEditedEntityRecord(
				'postType',
				'wp_block',
				id
			);
			const { content } = await window.wp.apiFetch( {
				path: `/wp/v2/blocks/${ id }?context=edit&time=${ Date.now() }`,
			} );
			return content.raw.match( /wp:evenr\/logo .*?-->/g );
		}, pattern.id );
	// Saved too early, it has no empty logo, and can be saved again.
	expect( await savePattern() ).toHaveLength( 1 );
	await uploads.finish( 0 );
	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { url } ) => !! url )
		)
		.toEqual( [ true, true ] );
	const saved = await savePattern();
	expect( saved ).toHaveLength( 2 );
	expect( saved[ 1 ] ).toContain( 'icon-128x128' );
	expect( saved[ 1 ] ).toContain( '"w":' );
} );

test( 'an upload that ends in the code editor is saved', async ( { page } ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 1 );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).switchEditorMode( 'text' )
	);
	const code = page.locator( '.editor-post-text-editor' );
	await expect( code ).toHaveValue( /banner/ );
	expect(
		( await code.inputValue() ).match( /wp:evenr\/logo /g )
	).toHaveLength( 1 );
	await uploads.finish( 0 );
	await expect( code ).toHaveValue( /icon-128x128/ );
	await expect
		.poll( () =>
			page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).isPostSavingLocked()
			)
		)
		.toBe( false );
	expect( await save( page ) ).toMatch( /icon-128x128[^>]*"w":/ );
	await page.evaluate( () =>
		window.wp.data.dispatch( 'core/editor' ).switchEditorMode( 'visual' )
	);
} );

test( 'a text typed during an upload stays when the layout changes', async ( {
	page,
} ) => {
	const icon = await upload( page, square );
	const logo = { ...icon, w: 1, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 1 );
	await openBlockSettings( page );
	await page
		.getByRole( 'region', { name: 'Editor settings' } )
		.getByRole( 'textbox', { name: 'Alternative text' } )
		.fill( 'Quillby' );
	for ( const layout of [ 'marquee', 'wrap', 'marquee' ] ) {
		await page.evaluate(
			( [ name, value ] ) => {
				const { getBlocksByName } =
					window.wp.data.select( 'core/block-editor' );
				window.wp.data
					.dispatch( 'core/block-editor' )
					.updateBlockAttributes( getBlocksByName( name ), {
						layout: value,
					} );
			},
			[ GALLERY, layout ]
		);
		await page.waitForTimeout( 300 );
	}
	await uploads.finish( 0 );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 1 ].w > 0 )
		.toBe( true );
	expect( ( await getLogos( page ) )[ 1 ].alt ).toBe( 'Quillby' );
} );

/**
 * Upload a file into a gallery that has one logo, then type an alternative text
 * for it and clear it again.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<Object>} What holdUploads() returns.
 */
async function clearTextDuringUpload( page ) {
	const logo = { ...( await upload( page, square ) ), w: 1, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await openBlockSettings( page );
	await page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( '.wp-block-evenr-logo-gallery' )
		.waitFor();
	await uploadFrom( page, 'Add', [ square ], true );
	await uploads.waitFor( 1 );
	const field = page
		.getByRole( 'region', { name: 'Editor settings' } )
		.getByRole( 'textbox', { name: 'Alternative text' } );
	await field.fill( 'Quillby' );
	await field.fill( '' );
	return uploads;
}

const getAlts = async ( page ) =>
	( await getLogos( page ) ).map( ( { alt } ) => alt ?? '' );

test( 'a text cleared during an upload stays empty, also in a duplicate and after a layout change', async ( {
	page,
} ) => {
	const uploads = await clearTextDuringUpload( page );
	await page.evaluate(
		( [ gallery, name ] ) => {
			const { getBlocksByName } =
				window.wp.data.select( 'core/block-editor' );
			const { duplicateBlocks, updateBlockAttributes } =
				window.wp.data.dispatch( 'core/block-editor' );
			duplicateBlocks( [ getBlocksByName( name )[ 1 ] ] );
			updateBlockAttributes( getBlocksByName( gallery ), {
				layout: 'marquee',
			} );
		},
		[ GALLERY, LOGO ]
	);
	await uploads.finish( 0, 'Of the file' );
	await waitForSizes( page );
	expect( await getAlts( page ) ).toEqual( [ '', '', '' ] );
	expect( await save( page ) ).not.toContain( 'isAltTyped' );
} );

test( 'an undone text gives way to that of the file', async ( { page } ) => {
	const uploads = await clearTextDuringUpload( page );
	await undo( page );
	await expect.poll( () => getAlts( page ) ).toEqual( [ '', '' ] );
	await uploads.finish( 0, 'Of the file' );
	await expect.poll( () => getAlts( page ) ).toEqual( [ '', 'Of the file' ] );
} );

test( 'leaving during an upload gives a warning', async ( { page } ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	await selectFirst( page, LOGO );
	expect( await isDirty( page ) ).toBe( false );
	await uploadFrom( page, 'Replace', [ square ] );
	await uploads.waitFor( 1 );
	let warnings = 0;
	page.on( 'dialog', async ( dialog ) => {
		warnings += dialog.type() === 'beforeunload' ? 1 : 0;
		await dialog.dismiss();
	} );
	await page.reload( { timeout: 3000 } ).catch( () => {} );
	expect( warnings ).toBe( 1 );
	// Until the new file is there, the old one would be saved.
	expect( await getEditedContent( page ) ).toContain( `"id":${ logo.id }` );
	await uploads.finish( 0 );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ].id )
		.not.toBe( logo.id );
} );

test( 'an upload that fails takes its logo away and says why', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	const message = page
		.getByTestId( 'snackbar' )
		.getByText( 'The disk is full.' );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square, wide ] );
	await uploads.waitFor( 2 );
	await uploads.refuse( 0 );
	await expect( message.first() ).toBeVisible();
	await expect
		.poll( async () => ( await getLogos( page ) ).length )
		.toBe( 2 );
	await uploads.finish( 1 );
	await waitForSizes( page );
	expect( ( await getLogos( page ) )[ 1 ].url ).toContain( 'banner' );

	const before = await getLogos( page );
	await selectFirst( page, LOGO );
	await uploadFrom( page, 'Replace', [ square ] );
	await uploads.waitFor( 3 );
	expect( ( await getLogos( page ) )[ 0 ].blob ).toMatch( /^blob:/ );
	await uploads.refuse( 2 );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ].blob )
		.toBeUndefined();
	expect( ( await getLogos( page ) ).map( ( { id } ) => id ) ).toEqual(
		before.map( ( { id } ) => id )
	);
	expect( ( await getLogos( page ) )[ 0 ] ).toMatchObject( logo );
} );

test( 'a file that is no image adds nothing and gives a message', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	await selectFirst( page, GALLERY );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Add', exact: true } )
		.click();
	const chooser = page.waitForEvent( 'filechooser' );
	await page.getByRole( 'menuitem', { name: 'Upload' } ).click();
	await (
		await chooser
	).setFiles( [
		{
			name: 'notes.txt',
			mimeType: 'text/plain',
			buffer: Buffer.from( 'Notes' ),
		},
		{
			name: 'drawing.svg',
			mimeType: 'image/svg+xml',
			buffer: Buffer.from(
				'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><path d="M0 0h40v20H0z"/></svg>'
			),
		},
	] );
	for ( const name of [ 'notes.txt', 'drawing.svg' ] ) {
		await expect(
			page.getByTestId( 'snackbar' ).getByText( name ).first()
		).toBeVisible();
	}
	await expect
		.poll( async () => ( await getLogos( page ) ).length )
		.toBe( 1 );
} );

test( 'a marquee scrolls with a logo that still uploads', async ( {
	page,
} ) => {
	const marquee = await openMarquee( page, 3 );
	const uploads = await holdUploads( page );
	await selectFirst( page, GALLERY );
	await uploadFrom( page, 'Add', [ square ] );
	await uploads.waitFor( 1 );
	await selectFirst( page, 'core/paragraph' );
	await expectScrolling( marquee );
	const waiting = marquee.gallery.locator( '.is-transient' );
	const count = await waiting.count();
	expect( count ).toBeGreaterThan( 1 );
	expect( await marquee.copies.count() ).toBe( ( count - 1 ) * 4 );
	await uploads.finish( 0 );
	await expect( waiting ).toHaveCount( 0 );
	await expectScrolling( marquee );
	expect( await getSelected( page ) ).toBe( 'core/paragraph' );
} );

test( 'a logo that uploads can go to a Gallery and come from an image', async ( {
	page,
} ) => {
	await openPost( page, block( GALLERY, {} ) );
	const uploads = await holdUploads( page );
	await page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( 'input[type="file"]' )
		.first()
		.setInputFiles( path.join( images, square ) );
	await uploads.waitFor( 1 );
	const change = ( to ) =>
		page.evaluate( ( name ) => {
			const { getBlocks } = window.wp.data.select( 'core/block-editor' );
			const [ gallery ] = getBlocks();
			window.wp.data
				.dispatch( 'core/block-editor' )
				.replaceBlocks(
					gallery.clientId,
					window.wp.blocks.switchToBlockType( gallery, name )
				);
		}, to );
	await change( 'core/gallery' );
	await uploads.waitFor( 2 );
	await change( GALLERY );
	await expect.poll( () => getLogos( page ) ).toHaveLength( 1 );
	await uploads.finish( 0 );
	await uploads.finish( 1 );
	await waitForSizes( page );
	expect( ( await getLogos( page ) )[ 0 ].id ).toBeGreaterThan( 0 );
} );

for ( const from of [ 'core/image', 'core/gallery' ] ) {
	test( `the text of an image that still uploads stays as ${ from } becomes logos`, async ( {
		page,
	} ) => {
		await openPost( page, '' );
		const uploads = await holdUploads( page );
		await page.evaluate(
			async ( [ name, gallery ] ) => {
				const { createBlock, switchToBlockType } = window.wp.blocks;
				const canvas = window.document.createElement( 'canvas' );
				const data = await new Promise( ( resolve ) =>
					canvas.toBlob( resolve )
				);
				const image = createBlock( 'core/image', {
					blob: window.wp.blob.createBlobURL(
						new window.File( [ data ], 'uploading.png', {
							type: 'image/png',
						} )
					),
					alt: 'Typed',
				} );
				window.wp.data
					.dispatch( 'core/block-editor' )
					.insertBlocks(
						switchToBlockType(
							name === 'core/gallery'
								? createBlock( name, {}, [ image ] )
								: image,
							gallery
						)
					);
			},
			[ from, GALLERY ]
		);
		await uploads.waitFor( 1 );
		await uploads.finish( 0, 'Of the file' );
		await waitForSizes( page );
		expect( ( await getLogos( page ) )[ 0 ].alt ).toBe( 'Typed' );
	} );
}

test( 'an upload that replaces a logo brings the text of the new image', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...logo, alt: 'Old' } ) )
	);
	const uploads = await holdUploads( page );
	await selectFirst( page, LOGO );
	await uploadFrom( page, 'Replace', [ square ], true );
	await uploads.waitFor( 1 );
	await uploads.finish( 0, 'Of the file' );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ] )
		.toMatchObject( { alt: 'Of the file' } );
} );

const replaceWays = {
	'the toolbar': ( page ) => uploadFrom( page, 'Replace', [ wide ], true ),
	'a drop': async ( page ) => {
		const { x, y, width, height } = await page
			.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( '.wp-block-evenr-logo-gallery__item' )
			.boundingBox();
		await dragFiles( page, { x: x + width / 2, y: y + height / 2 }, [
			wide,
		] );
	},
};

for ( const [ way, replace ] of Object.entries( replaceWays ) ) {
	test( `a file that replaces an uploading logo through ${ way } brings its own text`, async ( {
		page,
	} ) => {
		await openPost( page, block( GALLERY, {} ) );
		const uploads = await holdUploads( page );
		await page
			.frameLocator( 'iframe[name="editor-canvas"]' )
			.locator( 'input[type="file"]' )
			.first()
			.setInputFiles( {
				name: square,
				mimeType: 'image/png',
				buffer: fs.readFileSync( path.join( images, square ) ),
			} );
		await uploads.waitFor( 1 );
		await openBlockSettings( page );
		await selectFirst( page, LOGO );
		await page
			.getByRole( 'region', { name: 'Editor settings' } )
			.getByRole( 'textbox', { name: 'Alternative text' } )
			.fill( 'First logo' );
		await replace( page );
		await uploads.waitFor( 2 );
		await uploads.finish( 0, 'File one' );
		await uploads.finish( 1, 'File two' );
		await waitForSizes( page );
		const logos = await getLogos( page );
		expect( logos ).toHaveLength( 1 );
		expect( logos[ 0 ].url ).toContain( 'banner' );
		expect( logos[ 0 ].alt ).toBe( 'File two' );
	} );
}

test( 'a replacement keeps its own text after a round trip through a Gallery', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...logo, alt: 'Old' } ) )
	);
	const uploads = await holdUploads( page );
	await selectFirst( page, LOGO );
	await uploadFrom( page, 'Replace', [ square ], true );
	await uploads.waitFor( 1 );
	const change = ( to ) =>
		page.evaluate( ( name ) => {
			const { getBlocks } = window.wp.data.select( 'core/block-editor' );
			const [ gallery ] = getBlocks();
			window.wp.data
				.dispatch( 'core/block-editor' )
				.replaceBlocks(
					gallery.clientId,
					window.wp.blocks.switchToBlockType( gallery, name )
				);
		}, to );
	await change( 'core/gallery' );
	await uploads.waitFor( 2 );
	await change( GALLERY );
	await uploads.finish( 0, 'File two' );
	await uploads.finish( 1, 'File two' );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ] )
		.toMatchObject( { alt: 'File two' } );
} );

test( 'a replacement that fails leaves the logo its image and text', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, { ...logo, alt: 'Old' } ) )
	);
	const uploads = await holdUploads( page );
	await selectFirst( page, LOGO );
	await uploadFrom( page, 'Replace', [ square ], true );
	await uploads.waitFor( 1 );
	await uploads.refuse( 0 );
	await expect
		.poll( async () => ( await getLogos( page ) )[ 0 ].blob )
		.toBeUndefined();
	expect( ( await getLogos( page ) )[ 0 ] ).toMatchObject( {
		id: logo.id,
		alt: 'Old',
	} );
} );

test( 'a file that replaces a logo is not lost when the logos become a Gallery', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost( page, block( GALLERY, {}, block( LOGO, logo ) ) );
	const uploads = await holdUploads( page );
	await selectFirst( page, LOGO );
	await uploadFrom( page, 'Replace', [ square ] );
	await uploads.waitFor( 1 );
	await page.evaluate( () => {
		const { getBlocks } = window.wp.data.select( 'core/block-editor' );
		const [ gallery ] = getBlocks();
		window.wp.data
			.dispatch( 'core/block-editor' )
			.replaceBlocks(
				gallery.clientId,
				window.wp.blocks.switchToBlockType( gallery, 'core/gallery' )
			);
	} );
	await uploads.waitFor( 2 );
	await uploads.finish( 0 );
	await uploads.finish( 1 );
	await expect
		.poll( () => getEditedContent( page ) )
		.toMatch( /wp:image .*icon-128x128/s );
	expect( await getEditedContent( page ) ).not.toMatch( /blob:|banner/ );
} );

test( 'an uploaded replacement only goes into the logo it was chosen for', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	await openPost(
		page,
		block( GALLERY, {}, block( LOGO, logo ).repeat( 3 ) )
	);
	let release;
	const held = new Promise( ( resolve ) => ( release = resolve ) );
	await page.route(
		( url ) => /\/wp\/v2\/media/.test( decodeURIComponent( url.href ) ),
		async ( route ) => {
			if ( route.request().method() === 'POST' ) {
				await held;
			}
			await route.continue();
		}
	);
	await selectFirst( page, LOGO );
	await page
		.getByRole( 'toolbar', { name: 'Block tools' } )
		.getByRole( 'button', { name: 'Replace' } )
		.click();
	const chooser = page.waitForEvent( 'filechooser' );
	await page.getByRole( 'menuitem', { name: 'Upload' } ).click();
	await ( await chooser ).setFiles( path.join( images, square ) );
	await page.evaluate( ( name ) => {
		const ids = window.wp.data
			.select( 'core/block-editor' )
			.getBlocksByName( name );
		window.wp.data
			.dispatch( 'core/block-editor' )
			.multiSelect( ids[ 1 ], ids[ 2 ] );
	}, LOGO );
	release();
	await expect
		.poll( async () =>
			( await getLogos( page ) ).map( ( { id } ) => id === logo.id )
		)
		.toEqual( [ false, true, true ] );
} );

test( 'nothing can be added to a gallery with a locked layout', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 1 };
	const locks = [ 'all', 'insert' ];
	await openPost(
		page,
		locks
			.map( ( templateLock ) =>
				block(
					'group',
					{ templateLock },
					`<div class="wp-block-group">${ block(
						GALLERY,
						{},
						block( LOGO, logo ) + block( LOGO, logo )
					) }</div>`
				)
			)
			.join( '' )
	);
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );
	const items = page
		.frameLocator( 'iframe[name="editor-canvas"]' )
		.locator( '.wp-block-evenr-logo-gallery__item' );
	for ( const index of locks.keys() ) {
		await selectNth( page, GALLERY, index );
		await expect(
			toolbar.getByRole( 'button', { name: 'Options' } )
		).toBeVisible();
		await expect(
			toolbar.getByRole( 'button', { name: 'Add', exact: true } )
		).toHaveCount( 0 );
		await selectNth( page, LOGO, index * 2 );
		await expect(
			toolbar.getByRole( 'button', { name: 'Replace' } )
		).toBeVisible();
		await expect(
			toolbar.getByRole( 'button', { name: 'Add logo' } )
		).toHaveCount( 0 );
		const box = await items.nth( index * 2 ).boundingBox();
		await dragFiles(
			page,
			{ x: box.x + box.width + 3, y: box.y + box.height / 2 },
			[ square ]
		);
	}
	await page.waitForTimeout( 1500 );
	expect( await getLogos( page ) ).toHaveLength( 4 );
} );

test( 'a logo without a size looks in a synced pattern as it does on the page', async ( {
	page,
} ) => {
	const logo = await uploadDrawing( page, 'clear.png', '' );
	const pattern = await page.evaluate(
		( content ) =>
			window.wp.apiFetch( {
				path: '/wp/v2/blocks',
				method: 'POST',
				data: { title: 'Logos', status: 'publish', content },
			} ),
		block( GALLERY, {}, block( LOGO, logo ) )
	);
	await openPost( page, block( 'block', { ref: pattern.id } ) );
	const getSize = async ( frame ) => {
		const box = await frame
			.locator( '.wp-block-evenr-logo-gallery__logo' )
			.boundingBox();
		return [ Math.round( box.width ), Math.round( box.height ) ];
	};
	const canvas = page.frameLocator( 'iframe[name="editor-canvas"]' );
	await canvas.locator( '.wp-block-evenr-logo-gallery__logo' ).waitFor();
	await page.waitForTimeout( 1500 );
	const size = await getSize( canvas );
	expect( await isDirty( page ) ).toBe( false );
	await viewPost( page );
	expect( await getSize( page ) ).toEqual( size );
} );

test( 'logos can be added, replaced and linked inside a pattern', async ( {
	page,
} ) => {
	const logo = { ...( await upload( page, wide ) ), w: 3, h: 0.5 };
	await openPost(
		page,
		block(
			'group',
			{ metadata: { patternName: 'test/clients' } },
			`<div class="wp-block-group">${ block(
				GALLERY,
				{},
				block( LOGO, logo )
			) }</div>`
		)
	);
	const toolbar = page.getByRole( 'toolbar', { name: 'Block tools' } );

	await selectFirst( page, LOGO );
	await expect(
		toolbar.getByRole( 'button', { name: 'Replace' } )
	).toBeVisible();
	await expect(
		toolbar.getByRole( 'button', { name: 'Link', exact: true } )
	).toBeVisible();

	await selectFirst( page, GALLERY );
	await expect(
		toolbar.getByRole( 'button', { name: 'Add', exact: true } )
	).toBeVisible();
} );

for ( const [ name, attributes, size, gap ] of [
	[ '80 percent of the size', {}, 38.4, 25.6 ],
	[ 'a size of its own', { baseSizeMobile: 30 }, 30, 20 ],
] ) {
	test( `a phone shows logos at ${ name }, in rows or in one row`, async ( {
		page,
	} ) => {
		const { url } = await upload( page, square );
		const logo = block( LOGO, { url, alt: 'Logo', w: 2, h: 0.5 } );
		const gallery = ( layout, count ) =>
			block(
				GALLERY,
				{ layout, gap: 32, ...attributes },
				logo.repeat( count )
			);
		await openPost(
			page,
			gallery( 'wrap', 8 ) + gallery( 'row', 2 ) + gallery( 'row', 8 )
		);
		await page.setViewportSize( { width: 390, height: 844 } );
		await viewPost( page );
		const [ wrap, short, long ] = await page
			.locator( '.wp-block-evenr-logo-gallery' )
			.evaluateAll( ( galleries ) =>
				galleries.map( ( element ) => {
					const { left, right } = element.getBoundingClientRect();
					return {
						left,
						right,
						logos: Array.from(
							element.querySelectorAll( 'li' ),
							( item ) => {
								const box = item.getBoundingClientRect();
								return {
									left: box.left,
									right: box.right,
									top: Math.round( box.top ),
									width: box.width,
								};
							}
						),
					};
				} )
			);
		for ( const { left, right, logos } of [ wrap, short, long ] ) {
			for ( const box of logos ) {
				expect( box.left ).toBeGreaterThan( left - 1 );
				expect( box.right ).toBeLessThan( right + 1 );
			}
		}
		const countTops = ( { logos } ) =>
			new Set( logos.map( ( { top } ) => top ) ).size;
		const getGap = ( [ first, second ] ) => second.left - first.right;

		expect( countTops( wrap ) ).toBeGreaterThan( 1 );
		expect( wrap.logos[ 0 ].width ).toBeCloseTo( 2 * size, 0 );
		expect( getGap( wrap.logos ) ).toBeCloseTo( gap, 0 );

		expect( countTops( short ) ).toBe( 1 );
		expect( short.logos[ 0 ].width ).toBeCloseTo( 2 * size, 0 );
		expect( getGap( short.logos ) ).toBeCloseTo( gap, 0 );

		expect( countTops( long ) ).toBe( 1 );
		expect( long.logos[ 0 ].width ).toBeLessThan( 2 * size );
		expect( long.logos[ 0 ].width ).toBeGreaterThan( 8 );

		expect(
			await page.evaluate( () => document.documentElement.scrollWidth )
		).toBeLessThanOrEqual( 390 );
	} );
}

/**
 * Give the page the class and some CSS of a theme.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string}                          theme
 * @param {string}                          content CSS.
 */
async function imitateTheme( page, theme, content ) {
	await page.evaluate(
		( name ) => document.body.classList.add( name ),
		`wp-theme-${ theme }`
	);
	await page.addStyleTag( { content } );
}

test( 'the list styles of Kadence stay off a gallery', async ( { page } ) => {
	const { url } = await upload( page, square );
	await openPost(
		page,
		block(
			GALLERY,
			{ gap: 40 },
			block( LOGO, { url, alt: 'Logo', w: 2, h: 1 } )
		)
	);
	await viewPost( page );
	const list = page.locator( '.wp-block-evenr-logo-gallery__list' );
	const css =
		'.single-content ul{margin:0 0 32px;padding-left:2em;font-size:17px}';
	await list.evaluate( ( element ) =>
		element.parentElement.parentElement.classList.add( 'single-content' )
	);
	await page.addStyleTag( { content: css } );
	await expect( list ).toHaveCSS( 'margin', '0px 0px 32px' );
	await imitateTheme( page, 'kadence', css );
	await expect( list ).toHaveCSS( 'margin', '-20px' );
	await expect( list ).toHaveCSS( 'padding-left', '0px' );
} );

test( 'the focus outline of Twenty Twenty-One goes around a cropped logo', async ( {
	page,
} ) => {
	const { url } = await upload( page, square );
	const logo = { url, alt: 'Logo', w: 2, h: 1, href: 'https://a.example/' };
	await openPost(
		page,
		block(
			GALLERY,
			{},
			block( LOGO, { ...logo, crop: [ 0.1, 0.1, 0.8, 0.8 ] } ) +
				block( LOGO, logo )
		)
	);
	await viewPost( page );
	await imitateTheme(
		page,
		'twentytwentyone',
		'body a:focus{outline:2px solid transparent}body a:focus img{outline:2px dotted currentcolor}'
	);
	const read = async ( index ) => {
		const link = page
			.locator( '.wp-block-evenr-logo-gallery__link' )
			.nth( index );
		await link.focus();
		return link.evaluate( ( element ) =>
			[ element, element.querySelector( 'img' ) ].map( ( target ) => {
				const { outlineStyle, outlineColor } =
					window.getComputedStyle( target );
				return outlineColor === 'rgba(0, 0, 0, 0)'
					? 'none'
					: outlineStyle;
			} )
		);
	};
	expect( await read( 0 ) ).toEqual( [ 'dotted', 'none' ] );
	expect( await read( 1 ) ).toEqual( [ 'none', 'dotted' ] );
} );
