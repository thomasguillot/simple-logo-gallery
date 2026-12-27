# Simple Logo Gallery

A WordPress block that shows a row of logos sized to look balanced next to each other.

Put a wide wordmark next to a square badge and one of them always looks wrong. This block sizes each logo by its shape and how much ink it has, trims the transparent space around the artwork, and lines the logos up on their visual center.

![The same eight logos at one height, and in a Simple Logo Gallery block](.wordpress-org/screenshot-1.png)

## Features

- **No front-end JavaScript.** Logos are measured once, in the editor, with [logo-soup](https://github.com/sanity-labs/logo-soup). Visitors get plain images and a small stylesheet.
- **Responsive.** Logos wrap onto evenly filled rows, or shrink together to stay on one row. A separate size applies on screens up to 600px wide.
- **Marquee.** A third layout scrolls the logos in a seamless loop with CSS only. A pause button below the logos stops it by touch, mouse or keyboard, and becomes a play button. It is a checkbox styled with CSS, and a setting hides it. It also pauses while the pointer is over the logos, and a logo link that gets keyboard focus is brought into view. It falls back to the wrapping row under `prefers-reduced-motion`.
- **Simple controls.** Size, spacing and alignment. Each logo is its own block: move, replace, link or remove it right in the editor, like images in the core Gallery block.
- **Alt text from the Media Library.** It follows changes made there.
- **Transforms.** A core Gallery or several Image blocks become a logo gallery, and a logo gallery becomes a Gallery.
- **Theme-friendly.** Wide and full alignment, margin, padding and duotone filters.

## Install

Download `simple-logo-gallery.zip` from the [latest release](https://github.com/thomasguillot/simple-logo-gallery/releases/latest) and upload it under Plugins > Add Plugin > Upload Plugin.

## Try it in Playground

[Open the block in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/thomasguillot/simple-logo-gallery/main/blueprint.json). It runs in your browser with the demo content, and nothing is saved to a server.

It installs the plugin from the latest GitHub release and takes the demo content from `main`.

`.wordpress-org/blueprints/blueprint.json` is the copy behind the Live Preview button on WordPress.org. It installs the plugin from the WordPress.org directory, so it works once the plugin is listed there. It takes the demo content from the tag of the latest version, which the release writes into the file.

## How it works

When a logo is added, the editor measures it and stores three things on the block: a width and height as multiples of the block's base size, the box that contains the artwork, and a small vertical offset that puts the logo's visual center on the row's center line.

A logo on a solid background is shown whole: its size still comes from the artwork, but there is no box to crop to and no offset, because the edges of the background would show both.

PHP prints each logo as an `<img>` inside a box sized with CSS custom properties (`simple_logo_gallery_render()` in `simple-logo-gallery.php`). Because every size is a multiple of one base size, changing `--slg-size` resizes the whole row, which is all the small-screen media query does.

Each logo stores its attachment ID, its URL and its alt text. PHP prefers the attachment, so a change in the Media Library shows without a new save. The saved alt text counts only when the attachment never had one. The attachment is used only when it matches the saved URL: the same address, or the same file name once the folder, host, format, size (`-300x75`), `-scaled`, `-rotated` and edit marks are left out. Files that were moved, offloaded, resized, converted or replaced under the same name match. Anything else, such as an ID that belongs to an unrelated image after content was copied from another site, falls back to the saved URL and alt text. A file replaced under a new name has to be chosen again in the editor.

Blocks saved with version 1 have no stored measurements. They are sized from the attachment's pixel dimensions until the post is next saved in the editor.

## Development

Needs Node 22.22 or later and Composer.

```bash
npm install
composer install
npm start             # build and watch
npm run build         # production build into build/
npm test              # JavaScript unit tests
composer test         # PHP tests of the rendered block
npm run test:editor   # editor tests in a real WordPress
npm run lint          # JavaScript, CSS and PHP
```

| Path | What it is |
| --- | --- |
| `simple-logo-gallery.php` | Plugin file: registers the block and renders it. |
| `src/` | Block source: editor UI, measurement, shared markup, styles. |
| `tests/` | JavaScript and PHP tests. `fixtures/sizing.json` is read by both, so the editor and the site size logos alike. |
| `bin/` | Release and asset scripts. |
| `.wordpress-org/` | WordPress.org listing images. |
| `site/` | The one-page demo site (Astro). Not shipped with the plugin. |
| `demo/` | Demo content for a WordPress site. Not shipped with the plugin. |

`composer test` needs a WordPress test library. Set `WP_TESTS_DIR` to a `tests/phpunit` folder of [wordpress-develop](https://github.com/WordPress/wordpress-develop) with a `wp-tests-config.php`; the `phpunit` job in `.github/workflows/ci.yml` shows the steps. Build the block first.

`npm run test:editor` runs the built block in the editor of a throwaway WordPress, started with [Playground](https://wordpress.github.io/wordpress-playground/developers/local-development/wp-playground-cli/). It needs Playwright's Chromium (`npx playwright install chromium`). `WP_VERSION=7.0 npm run test:editor` picks a version.

The default and limits of the size, spacing and speed settings are in `src/block.json`, where the editor and the PHP read them. The keys are `min` and `max` because WordPress swaps a value outside `minimum` and `maximum` for the default, and the block uses the nearest limit instead. New galleries start with the spacing of the default variation in the same file. The default of the `gap` attribute is for galleries saved without one, so changing it would move the logos on existing pages. The automatic size on small screens, 80%, is in both `src/utils.js` and `src/style.scss`.

`src/edit.js` and `src/logo/edit.js` (editor preview) and `simple_logo_gallery_render()` (front end) print the same markup. So do `LogoItem.astro` and `LogoRow.astro` in `site/src/components/`, and `gallery()` in `bin/make-wporg-assets.js`, which use the plugin's stylesheet. `site/src/scripts/demo.js` repeats the marquee's timing. Change them together: no test compares them.

## Releasing

Work lands on `main`. Merging `main` into `release` runs the CI checks and, when they pass, publishes a version:

1. [semantic-release](https://semantic-release.gitbook.io/) picks the version from the commit messages since the last tag: `fix:` is a patch, `feat:` a minor, and `feat!:` or a `BREAKING CHANGE:` footer a major. Commits scoped `site` or `demo` do not ship with the plugin, so they release nothing and stay out of the `readme.txt` changelog. Commits follow [Conventional Commits](https://www.conventionalcommits.org/).
2. It writes the version into the plugin file, both `block.json` files, `package.json` and `readme.txt`, updates both changelogs (an entry for that version already in `readme.txt` is kept, so write one first when the commits say too much), tags the commit and attaches the plugin zip to a GitHub release.
3. The release is deployed to WordPress.org and merged back into `main`.

Pushing to `alpha` publishes a pre-release on GitHub only.

If a release fails, re-run the workflow: the deploy and the merge into `main` run after every successful run on `release`. If the tag was pushed but the GitHub release is missing, the re-run does not create it, so create it by hand and attach the zip.

### WordPress.org

The deploy is off until the plugin has been approved on WordPress.org. Then, in the repository settings:

- add the secrets `WP_ORG_USERNAME` and `WP_ORG_PASSWORD`;
- add the variable `WP_ORG_DEPLOY` with the value `true`.

The "Deploy to WordPress.org" workflow can also be run by hand, as a dry run by default, to preview what would be committed or to publish new listing images between releases.

For the first submission, build the zip with `npm run build && npm run release:archive` and upload `release/simple-logo-gallery.zip` at <https://wordpress.org/plugins/developers/add/>.

### Listing images

`node bin/make-wporg-assets.js` redraws the icon, banners and first screenshot. Screenshots 2 and 3 show the Clients page of the [demo site](demo/README.md) in the editor, in a window of 1400 by 900 pixels. `node bin/make-demo-logos.js` redraws the made-up demo logos. Both need Playwright with Chromium.

## Demo site

`site/` is a one-page [Astro](https://astro.build) site that shows the block's own stylesheet at work. It imports `src/style.scss` directly, so the demo rows are always styled by the plugin's current CSS.

```bash
cd site
npm install
npm run dev     # local preview
npm run build   # writes site/dist/
```

`node bin/make-demo-logos.js` (run from the repository root) redraws and re-measures the made-up logos into `site/public/logos/`, `demo/logos/` and `site/src/data/logos.json`. The pages and posts in `demo/content/` carry their own copy of the measurements, to update by hand.

The site is not part of the plugin: `bin/build-archive.js` copies only a fixed list of plugin files into the release, so nothing in `site/` reaches the zip or WordPress.org.

The page's typeface is Bricolage Grotesque, cut down to the characters the page uses and kept in `site/public/fonts/`. It is licensed under the SIL Open Font License 1.1.

## Demo content

`demo/` seeds a WordPress site with pages that use the block in every layout, for checking changes and retaking screenshots. It is not shipped with the plugin. See [demo/README.md](demo/README.md).

## License

GPL-2.0-or-later. See [LICENSE](LICENSE). Bundles [logo-soup](https://github.com/sanity-labs/logo-soup) (MIT) in the editor script.
