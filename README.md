# Simple Logo Gallery

A WordPress block for a row of logos that all look equally large, whatever their shape.

Logos come in all shapes. At the same height, a long name looks huge next to a round badge. This block looks at the shape of each logo and how bold it is, ignores the transparent space around it, and lines it up with the others.

![Eight logos at one height, and the same logos with the plugin, where they look equally large](.wordpress-org/screenshot-1.png)

## Documentation

[The documentation](docs/README.md) covers [installing](docs/install.md), [your first gallery](docs/first-gallery.md), [layouts](docs/layouts.md), [size and spacing](docs/sizing.md) and [common problems](docs/common-problems.md). Developers will find the [markup and CSS](docs/develop/markup-and-css.md) and the [stored data](docs/develop/data.md).

## Install

Needs WordPress 7.0 and PHP 8.3 or later. Download `simple-logo-gallery.zip` from the [latest release](https://github.com/thomasguillot/simple-logo-gallery/releases/latest) and upload it under Plugins > Add Plugin > Upload Plugin. [More on installing and updating](docs/install.md).

## Try it in Playground

[Open the block in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https://raw.githubusercontent.com/thomasguillot/simple-logo-gallery/main/blueprint.json). It runs in your browser with the demo content, and nothing is saved to a server.

It installs the plugin from the latest GitHub release and takes the demo content from `main`.

`.wordpress-org/blueprints/blueprint.json` is the copy behind the Live Preview button on WordPress.org. It installs the plugin from the WordPress.org directory, so it works once the plugin is listed there. It takes the demo content from the tag of the latest version, which the release writes into the file.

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
| `tests/` | JavaScript and PHP tests. `fixtures/sizing.json` is read by both, so the editor and the site size logos and time a marquee alike. |
| `bin/` | Release and asset scripts. |
| `.wordpress-org/` | WordPress.org listing images. |
| `docs/` | Documentation. Not shipped with the plugin. |
| `site/` | The one-page demo site (Astro). Not shipped with the plugin. |
| `demo/` | Demo content for a WordPress site. Not shipped with the plugin. |

`composer test` needs a WordPress test library. Set `WP_TESTS_DIR` to a `tests/phpunit` folder of [wordpress-develop](https://github.com/WordPress/wordpress-develop) with a `wp-tests-config.php`; the `phpunit` job in `.github/workflows/ci.yml` shows the steps. Build the block first.

`npm run test:editor` runs the built block in the editor of a throwaway WordPress, started with [Playground](https://wordpress.github.io/wordpress-playground/developers/local-development/wp-playground-cli/). It needs Playwright's Chromium (`npx playwright install chromium`). `WP_VERSION=7.0 npm run test:editor` picks a version.

The default and limits of the size, spacing and speed settings are in `src/block.json`, where the editor and the PHP read them. The keys are `min` and `max` because WordPress swaps a value outside `minimum` and `maximum` for the default, and the block uses the nearest limit instead. New galleries start with the spacing of the default variation in the same file. The default of the `gap` attribute is for galleries saved without one, so changing it would move the logos on existing pages. The automatic size on small screens, 80%, is in both `src/utils.js` and `src/style.scss`.

`src/edit.js`, `src/marquee.js` and the files in `src/logo/` (editor preview) and `simple_logo_gallery_render()` (front end) print the same markup. So do `LogoItem.astro` and `LogoRow.astro` in `site/src/components/`, and `gallery()` in `bin/make-wporg-assets.js`, which use the plugin's stylesheet. `src/utils.js`, PHP and `site/src/scripts/demo.js` each have the marquee's timing, and `fixtures/sizing.json` tests the first two. Change them together: no test compares the markup.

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

`node bin/make-wporg-assets.js` redraws the icon, banners and first screenshot. Screenshots 2 and 3 show the Clients page of the [demo site](demo/README.md) in the editor. [AGENTS.md](AGENTS.md#pictures-for-wordpressorg) says how to take them. `node bin/make-demo-logos.js` redraws the made-up demo logos. Both need Playwright with Chromium.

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

The page's typeface is Inter, cut down to Latin characters and kept in `site/public/fonts/`. It is licensed under the SIL Open Font License 1.1.

## Demo content

`demo/` seeds a WordPress site with pages that use the block in every layout, for checking changes and retaking screenshots. It is not shipped with the plugin. See [demo/README.md](demo/README.md).

## License

GPL-2.0-or-later. See [LICENSE](LICENSE). Bundles [logo-soup](https://github.com/sanity-labs/logo-soup) (MIT) in the editor script.
