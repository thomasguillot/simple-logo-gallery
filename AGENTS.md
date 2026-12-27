# Instructions for contributors and their tools

Read this before you change Simple Logo Gallery, also when a coding agent does the work. [Contribute](docs/CONTRIBUTING.md) is the short version for people, and the [README](README.md) has the development and the releases in depth.

## What it is

Simple Logo Gallery is a WordPress plugin with one block: a row of logos, sized to look balanced next to each other.

| Word on the screen | In code | What it is |
| --- | --- | --- |
| Simple Logo Gallery | `simple-logo-gallery/logo-gallery` | The block. Gallery in short, when it is clear |
| Logo | `simple-logo-gallery/logo` | One logo in it, a block of its own |
| Layout: Wrap, One row, Marquee | `layout`: `wrap`, `row`, `marquee` | How the logos are placed |
| Size, Size on small screens, Spacing | `baseSize`, `baseSizeMobile`, `gap` | The settings of the size |
| Measure logos again | `w`, `h`, `crop`, `dy` | What the editor finds out about a logo, and saves |

- Explain the sizing in words for somebody who has never thought about logos. Numbers and names of values belong in `docs/develop/` only.
- Say marquee, not carousel or slider.
- The WordPress block for pictures is the Gallery block, with that name.

## Where things live

| Path | What it holds |
| --- | --- |
| `simple-logo-gallery.php` | Registers the block and prints it |
| `src/` | The editor, the measuring and the styles |
| `src/block.json`, `src/logo/block.json` | Attributes, defaults and limits. The editor and PHP both read them |
| `tests/` | JavaScript, PHP and editor tests |
| `docs/` | The documentation, which the website shows |
| `demo/` | A demo site. See [its README](demo/README.md) |
| `site/` | An older demo page of its own. CI builds it, and the scripts for the logos use its files |
| `.wordpress-org/` | The pictures for WordPress.org |
| `readme.txt` | For WordPress.org. It ships with the plugin |

**Written by a command, never by hand:**

| File | Command |
| --- | --- |
| `build/`, not in Git | `npm run build` |
| `demo/logos/`, `site/public/logos/`, `site/src/data/logos.json` | `node bin/make-demo-logos.js` |
| Icon, banners and `screenshot-1.png` in `.wordpress-org/` | `node bin/make-wporg-assets.js` |

The zip holds only what `FILES` in `bin/build-archive.js` lists. A new file that the plugin needs goes into that list.

## Install, build and check

Needs Node 22.22 or later (CI has the version in `.nvmrc`), PHP 8.3 or later with Composer, and zip. Keep the checkout in a folder called `simple-logo-gallery`.

```sh
npm ci && composer install
npx playwright install chromium
npm run build
```

| Command | What it does |
| --- | --- |
| `npm start` | Builds again whenever you save a file |
| `npm test` | The JavaScript tests |
| `npm run test:editor` | The block in a real editor. Needs no database, builds nothing, takes three minutes, and uses port 9417. `WP_VERSION=7.0 npm run test:editor` picks a version |
| `npm run lint` | JavaScript, styles and PHP. `lint:js`, `lint:css` and `lint:php` run one. Warnings are errors in PHP, and not in JavaScript |
| `npm run format` | Corrects the layout of JavaScript. `composer lint:fix` does the same for PHP, and ends with an error when it has corrected something |
| `npm run release:archive` | `release/simple-logo-gallery.zip`. Build first |

The PHP tests need the WordPress test library and an empty database. The job `phpunit` in [ci.yml](.github/workflows/ci.yml) has every step:

```sh
WP_TESTS_DIR=/path/to/wordpress-develop/tests/phpunit composer test    # tests what is in build/
```

A site to look at, with the demo content and your checkout. It needs Node only:

```sh
npx @wp-playground/cli@latest server --port=9486 --blueprint=demo/blueprint-local.json --mount=.:/wordpress/wp-content/plugins/simple-logo-gallery
```

The start says "WordPress latest", but the blueprint picks 7.2.

## Rules for a change

- **Versions.** WordPress 7.0 and PHP 8.3 are the lowest. CI tests 7.0 and 7.2. The demo needs 7.2, because its theme does.
- **No JavaScript on the page.** Visitors get HTML and one small stylesheet, on pages with the block only. The marquee and its pause button are CSS. JavaScript is for the editor.
- **One markup.** The editor, PHP, `site/` and `bin/make-wporg-assets.js` print the same HTML, and no test compares them. Change all of them. The [README](README.md#development) lists the places.
- **One size.** The editor and PHP size a logo alike. `tests/fixtures/sizing.json` tests both.
- **Any theme.** Look at a change in Ipsum and in a classic theme, on a phone, from right to left, and at a screen scale of 1 and of 2.
- **Accessibility.** WCAG 2.2 AA. The logos are a list. A logo without a text and a link is skipped by screen readers. Copies in a marquee are hidden from them and from the keyboard. Nothing moves for people who ask for less motion.
- **Security.** Escape what PHP prints. Bring a number to its nearest limit. The attributes of a block can hold anything.
- **Text.** Every text can be translated, with the text domain `simple-logo-gallery`.
- **Names.** Functions and hooks start with `simple_logo_gallery_`, classes with `wp-block-simple-logo-gallery`, and properties with `--slg-`.
- **Comments.** Only where a line needs a reason that the code does not show.

These are saved in posts. Add new ones, and never rename or remove an old one:

- the names of both blocks
- the attributes, also `singleRow` and `logos`, which only old galleries have
- the defaults. A gallery is saved without a value that is the default, so another default moves the logos on pages that exist. New galleries can start with something else through the default variation in `src/block.json`

[What is stored](docs/develop/data.md) lists them all. Classes and properties may change, with a line in the changelog.

## What changes together

In one pull request:

| When you change | Also change |
| --- | --- |
| What people see or do | Its page in `docs/`, and the pictures it makes untrue |
| The markup, a class or a property | [Markup and CSS](docs/develop/markup-and-css.md) |
| An attribute | [What is stored](docs/develop/data.md) |
| The way logos are measured | Run `node bin/make-demo-logos.js`, and copy the new values into the pages in `demo/content/` |
| The marquee, the keyboard or screen readers | [Accessibility](docs/accessibility.md). Claim nothing that you did not test |
| A setting, or what the plugin offers | `readme.txt` above its changelog, and [its pictures](#pictures-for-wordpressorg) |
| The steps in `blueprint.json` | The same steps in `demo/blueprint-local.json` and `.wordpress-org/blueprints/blueprint.json` |
| A library | `THIRD-PARTY-LICENSES.txt` |
| A tool or a command | `README.md`, and this file |

- Every fact has one home. Link to it instead of writing it again.
- Docs say how things are now, not what changed.
- Docs are in US English, in short and plain sentences, with labels exactly as they are on the screen. No em dashes and no praise.
- The website is https://simple-logo-gallery.space.fast. It shows `docs/` of the latest release, with pictures of its own. It is a repository of its own, which the maintainers keep, together with the scripts that take its pictures. It follows after a release, so the docs of your change go live with your change.

## Pictures

### Rules for every picture

These are the same for Gunnr, Gaffr and its extensions, Base Layr, Plastc and Simple Logo Gallery.

- Show the product as it is on your branch, in WordPress 7.2, in US English.
- Use light mode and the default style, unless the page is about another one.
- One size for all: a window of 1280 x 900, and 390 x 844 for a phone, both at density 2. When something is higher than the window, make the window higher, never wider. When something is small, crop closer.
- PNG for the editor and WP Admin. JPEG, quality 86, for public pages with photos or drawings, and PNG for the others.
- Many pictures are older than these two rules. When you retake one, use the size and format above, whatever it had.
- Take public pages signed out. Take the editor and WP Admin signed in, without the admin bar.
- When the admin bar has to show, the user is James Smith, with a plain blue dot (`#003da5`) as avatar. Only the listing on WordPress.org shows it, because those pictures are of a whole window.
- When an author shows, it is one of the demo. Never your own name or face.
- Show no address of a local site. Use `https://example.com` for a link that somebody types, and a name under `yourgroovydomain.com` for the address of the site.
- Use only names from the demo. A new one is made up, and you have searched the web for it first.
- Crop to what the step is about. Leave 24 pixels around a block with its toolbar and menus. Take a window, a panel or a part of a public page to its own edges. Pixels are those of the page, before the density.
- Cut no word, button or field at an edge. A page may run on at the bottom.
- Point something out with WordPress itself: select the block, open the menu or hover over the choice. Draw no arrow, circle, number or highlight, and blur nothing.
- Leave out the browser window, the cursor, notices, welcome guides, plugin offers and the messages at the bottom of the editor. A message shows only when the page is about it.
- Add no border, shadow, background or rounded corner. The website adds its own frame.
- Do not scale a picture after you took it.
- Wait for typefaces and images, and ask for reduced motion.
- Retake only the pictures that your change makes untrue.
- The page has to make sense without the picture. A picture shows no fact that the text leaves out.

Alternative text:

- Say in one sentence what the picture shows, with labels as they are on the screen.
- Do not start with "Screenshot of" or "Image of". The name of a pattern or block alone is not enough: say what is in it.
- When you retake a picture, read its alternative text again.
- US English, no double quotes inside it.

### Pictures of Simple Logo Gallery

- **Logos:** the eight in `demo/logos/`, in this order: Pinewave, Kettle, Quillby, Halfmoon, Oddfellow, Nimbus, Tessel, Marrow. Show all eight, unless fewer make the point clearer.
- **A logo with a white background** is Thistlebank, a JPG. Only the page about logo files shows it.
- **White logos on a dark section** leave out Quillby. One color turns it into a blank disc.
- **Site:** the demo, a made-up agency called Common Thread in Cedar Quay. A new post in the editor is called Our clients.
- **Address:** `https://commonthread.yourgroovydomain.com`, where one shows.
- **People:** Nora Vail, an author of the demo, has uploaded the files.
- **Theme:** Ipsum, which the demo has.
- **Media Library:** WordPress refuses SVG files, so upload PNG copies of the logos there.
- **Settings:** the defaults of a new gallery, Size 48 and Spacing 32, unless the page is about them.
- **A marquee** is taken with its motion on, after three seconds, with the pointer away.
- **Format:** PNG, because logos are flat.

| Shows | Window | Crop |
| --- | --- | --- |
| A gallery in the editor | 1280 x 900 | The gallery with its toolbar and menus, 24 pixels around |
| Settings in the sidebar | 1280 x 900, higher when they do not fit | The panel or the settings, to the edges of the sidebar |
| A window, such as the Media Library | 1280 x 900 | The window, or the window over the dimmed gallery |
| A public page | 1280 x 900 | The galleries with their headings, 32 pixels around, without header and footer |
| A phone | 390 x 844 | All of the width, 32 pixels above and below, without header and footer |

The docs name a picture in a comment that GitHub hides, on a line of its own, below the step it belongs to and indented like that step:

```html
<!-- site: Shot name="first-gallery-1" alt="The empty Simple Logo Gallery block, with the text Drag and drop logos, upload, or choose from your library, and the buttons Upload and Media Library." -->
```

- The name is the file name of the page and a number: the first picture of `first-gallery.md` is `first-gallery-1`.
- A new picture takes the next number. Never give an old number to another picture, because the website finds the file by its name.
- The comment and its alternative text are all that you commit. The file belongs to the website.

### Take one picture

Start the demo, and leave it running:

```sh
npx playwright install chromium    # once
npx @wp-playground/cli@latest server --port=9486 --blueprint=demo/blueprint-local.json --mount=.:/wordpress/wp-content/plugins/simple-logo-gallery
```

Then run this in a second terminal, in the root of the repository. The values at the top are for `first-gallery-1`. Change them for yours. When it fails on a site that has just started, run it again:

```sh
node --input-type=module - <<'JS'
import { chromium } from 'playwright';

const site = 'http://127.0.0.1:9486';
const path = '/wp-admin/post-new.php';
const file = 'release/first-gallery-1.png';
const [ width, height, scale ] = [ 1280, 900, 2 ];
const show = [ '.wp-block-simple-logo-gallery-logo-gallery' ]; // What to crop to. Empty for the whole window.
const [ edge, least ] = [ 16, 0 ]; // Room around it, and the least width of the crop.
const insert = '<!-- wp:simple-logo-gallery/logo-gallery {"gap":32} /-->'; // Editor: blocks to add.
const select = ''; // Editor: the block to select: its name, and after a space a word it holds.
const click = []; // Editor: buttons to press, in order.
const sidebar = false; // Editor: whether the settings are open.
const css = '.block-editor-block-popover{visibility:hidden!important}'; // What must not show.
const bar = false; // Editor: whether the admin bar shows, for WordPress.org.

const admin = path.startsWith( '/wp-admin/' );
const browser = await chromium.launch();
const context = await browser.newContext( { viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' } );
if ( ! admin ) {
	await context.addCookies( [ { name: 'playground_auto_login_already_happened', value: '1', url: site } ] );
}
const page = await context.newPage();
await page.goto( site + path );
await page.waitForLoadState( 'networkidle' );
if ( bar ) {
	await page.evaluate( () => window.wp.apiFetch( { path: '/wp/v2/users/me', method: 'POST', data: { name: 'James Smith' } } ) );
	await page.reload();
	await page.evaluate( () => {
		const dot = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><circle cx="1" cy="1" r="1" fill="#003da5"/></svg>';
		document.querySelectorAll( '#wpadminbar .avatar' ).forEach( ( image ) => Object.assign( image, { srcset: '', src: 'data:image/svg+xml,' + encodeURIComponent( dot ) } ) );
	} );
} else {
	await page.addStyleTag( { content: '#wpadminbar{display:none!important}html,html.wp-toolbar{margin-top:0!important;padding-top:0!important}.interface-interface-skeleton,.edit-site-layout{top:0!important}' } );
}
await page.addStyleTag( { content: '.notice,.components-snackbar-list{display:none!important}' + css } );
if ( await page.evaluate( () => !! window.wp?.data?.select( 'core/block-editor' ) ) ) {
	await page.waitForTimeout( 3000 );
	await page.evaluate( ( [ text, name, isOpen ] ) => {
		const { dispatch, select: read } = window.wp.data;
		for ( const guide of [ 'welcomeGuide', 'welcomeGuideStyles', 'welcomeGuidePage', 'welcomeGuideTemplate' ] ) {
			dispatch( 'core/preferences' ).set( 'core/edit-post', guide, false );
			dispatch( 'core/preferences' ).set( 'core/edit-site', guide, false );
		}
		dispatch( 'core/interface' )[ isOpen ? 'enableComplementaryArea' : 'disableComplementaryArea' ]( 'core', 'edit-post/block' );
		if ( text ) {
			dispatch( 'core/block-editor' ).insertBlocks( window.wp.blocks.parse( text ) );
		}
		const blocks = read( 'core/block-editor' );
		const [ type, word = '' ] = name.split( ' ' );
		const id = type && blocks.getClientIdsWithDescendants().find( ( item ) => blocks.getBlockName( item ) === type && JSON.stringify( blocks.getBlockAttributes( item ) ).includes( word ) );
		dispatch( 'core/block-editor' )[ id ? 'selectBlock' : 'clearSelectedBlock' ]( id );
	}, [ insert, select, sidebar ] );
	await page.waitForTimeout( 3000 );
	await page.mouse.move( 100, 300 );
	await page.mouse.move( width / 2, height - 2 );
	for ( const name of click ) {
		await page.getByRole( 'button', { name, exact: true } ).or( page.getByRole( 'menuitem', { name, exact: true } ) ).first().click();
		await page.waitForTimeout( 1000 );
	}
}
await page.evaluate( async () => {
	for ( let y = 0; y < document.body.scrollHeight; y += 500 ) {
		window.scrollTo( 0, y );
		await new Promise( ( done ) => setTimeout( done, 100 ) );
	}
	window.scrollTo( 0, 0 );
	await document.fonts.ready;
	await Promise.all( [ ...document.images ].map( ( image ) => {
		image.loading = 'eager';
		return image.decode().catch( () => {} );
	} ) );
} );
const canvas = page.frame( 'editor-canvas' ) ?? page.mainFrame();
await canvas.addStyleTag( { content: '.editor-visual-editor__post-title-wrapper{visibility:' + ( show.length ? 'hidden' : 'visible' ) + '}' + css } );
await page.waitForTimeout( 1000 );
const boxes = [];
for ( const selector of show ) {
	const part = canvas.locator( selector ).first();
	boxes.push( await ( ( await part.count() ) ? part : page.locator( selector ).first() ).boundingBox() );
}
let clip;
if ( boxes.length ) {
	const y = Math.max( 0, Math.min( ...boxes.map( ( box ) => box.y ) ) - edge );
	let left = Math.min( ...boxes.map( ( box ) => box.x ) ) - edge;
	let right = Math.max( ...boxes.map( ( box ) => box.x + box.width ) ) + edge;
	const more = Math.max( 0, least - right + left ) / 2;
	[ left, right ] = [ Math.max( 0, left - more ), Math.min( width, right + more ) ];
	clip = { x: left, y, width: right - left, height: Math.max( ...boxes.map( ( box ) => box.y + box.height ) ) + edge - y };
}
await page.screenshot( { path: file, ...( file.endsWith( '.jpg' ) && { type: 'jpeg', quality: 86 } ), ...( clip && { clip, fullPage: ! admin } ) } );
await browser.close();
JS
```

Run `npm run build` first, because the site shows what is in `build/`. Attach the picture to the pull request. `release/` is not in Git. A maintainer takes it again for the website after the release.

### Check a picture

1. Look at it at full size, and at 700 pixels wide, which is how wide a page shows it. The labels that the step names can be read.
2. Compare every label with the text of the page and with the alternative text.
3. Go through the rules above, from the first to the last.
4. Compare the size: `file release/first-gallery-1.png` says how many pixels it has. The width of the window times the density is the most it can be.
5. Put it beside its neighbors on the same page of the website. Same style, same site, same people.

### For maintainers

The scripts for the pictures are in the repository of the website. After the release, raise the version there first. For a branch that is not released, fetch it from a checkout. Then name one picture or several, by the start of their names:

```sh
SIMPLE_LOGO_GALLERY_FROM=/path/to/simple-logo-gallery SIMPLE_LOGO_GALLERY_REF=my-branch npm run sources -- simple-logo-gallery
npm run pictures -- first-gallery-1
npm run build    # fails on a picture that is missing
```

The script says which pictures it could not take. It does not see an ugly crop, so check each one as above.

### Pictures for WordPress.org

They are in `.wordpress-org/`, and `readme.txt` has a line for each under Screenshots, in the same order. Those lines are their alternative text.

| File | Shows | Taken |
| --- | --- | --- |
| `icon*.png`, `banner-*.png`, `screenshot-1.png` | The icon, the banners, and the eight logos without and with the plugin | `node bin/make-wporg-assets.js` |
| `screenshot-2.png` | The page Clients of the demo in the editor, with the gallery selected | With the script above |
| `screenshot-3.png` | The same page, with the logo Quillby selected | With the script above |
| `screenshot-4.png` | The page Clients on a phone, signed out, 390 x 844 | With the script above |

For 2 and 3, the whole window shows, with the admin bar and James Smith. Find the number of the page with `curl -s -b playground_auto_login_already_happened=1 'http://127.0.0.1:9486/?rest_route=/wp/v2/pages&slug=clients&_fields=id'`, and use these values:

```js
const path = '/wp-admin/post.php?post=<number>&action=edit';
const file = '.wordpress-org/screenshot-2.png';
const [ width, height, scale ] = [ 1280, 900, 2 ];
const show = [];
const insert = '';
const select = 'simple-logo-gallery/logo-gallery'; // For 3: 'simple-logo-gallery/logo Quillby'.
const sidebar = true;
const css = '';
const bar = true;
```

- `make-wporg-assets.js` needs `npm run build` first. It writes all its files, and the bytes differ from one computer to the next. Commit only those that look different.
- `make-demo-logos.js` needs the typefaces Inter, DejaVu Serif and JetBrains Mono. Set `FONT_DIR` to their folder when it is not `/usr/share/fonts`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `fix: keep the menu button round in the editor`. The version and the changelog come from them.

| Type | Releases |
| --- | --- |
| `fix:`, `perf:` | A patch |
| `feat:` | A minor version |
| `feat!:`, or `BREAKING CHANGE:` in the footer | A major version |
| `docs:`, `test:`, `refactor:`, `style:`, `build:`, `ci:`, `chore:` | Nothing |
| Any type with the scope `demo` or `site` | Nothing |

- The subject has at most 72 characters, starts with a small letter and has no period at the end.
- The subject of a `fix` or `feat` is a line in the public changelog. Write it for the people who use the plugin: what they notice, not what you did.
- One change in one commit, with its tests and docs.
- Open the pull request against `main`. Say what changes for people, and list what you did not test. The branch can have any name.
- When people can see the change, attach a picture from before and one from after to the pull request. Take the first on `main` with the same values. These are for the review, so do not commit them.

[Releasing](README.md#releasing) is for the maintainers.

## Do not

- Raise a version, or write one into a file. The release does it.
- Edit `CHANGELOG.md`, or the changelog in `readme.txt`. The release writes both.
- Push to `release` or `alpha`, or create a tag. Each publishes a version.
- Edit a generated file by hand.
- Commit `build/`.
- Name or hint at a real club, league, player, brand, company, band or person, in code, tests, demo, docs or pictures.
- Raise the lowest version of WordPress or PHP. Open an issue instead.
- Commit secrets, addresses of your own sites or folders of your tools.
