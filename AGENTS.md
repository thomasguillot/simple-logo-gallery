# Instructions for contributors and their tools

Read this before you change Simple Logo Gallery, also when a coding agent does the work. [Contribute](docs/CONTRIBUTING.md) is the short version for people, and the [README](README.md) has the development and the releases in depth.

## What it is

Simple Logo Gallery is a WordPress plugin with one block: a row of logos that all look equally large.

| Word on the screen | In code | What it is |
| --- | --- | --- |
| Simple Logo Gallery | `simple-logo-gallery/logo-gallery` | The block. Gallery in short, when it is clear |
| Logo | `simple-logo-gallery/logo` | One logo in it, a block of its own |
| Layout: Wrap, One row, Marquee | `layout`: `wrap`, `row`, `marquee` | How the logos are placed |
| Size, Size on small screens, Block spacing | `baseSize`, `baseSizeMobile`, `gap` | The settings of the size |
| Not on the screen | `w`, `h`, `crop`, `dy` | What the editor finds out about a logo, and saves |

- Explain the sizing in words for somebody who has never thought about logos. Numbers and names of values belong in `docs/develop/` only.
- Say marquee, not carousel or slider.
- The WordPress block for pictures is the Gallery block, with that name.

## Where things live

| Path | What it holds |
| --- | --- |
| `simple-logo-gallery.php` | Registers the block and prints it |
| `src/` | The editor, the measuring and the styles |
| `src/block.json`, `src/logo/block.json` | Attributes, defaults and limits. The editor and PHP both read them |
| `src/example.js` | The preview of the block in the inserter: the logos of `demo/logos/`, which `webpack.config.js` puts into the script, with the sizes of `demo/content/pages/home.html` |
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
| `CHANGELOG.md`, and the changelog in `readme.txt` | The [release](README.md#releasing). A pull request leaves them alone |

The zip holds only what `FILES` in `bin/build-archive.js` lists. A new file that the plugin needs goes into that list.

## Install, build and check

Needs Node 22.22 or later (CI has the version in `.nvmrc`), PHP 8.3 or later with Composer, and zip. Keep the checkout in a folder called `simple-logo-gallery`.

```sh
npm ci && composer install
npx playwright install chromium
npm run build
```

The build ends with two warnings about `src/style.scss`, from `postcss-calc`. It cannot read those two values and leaves them as they are, so they are expected.

| Command | What it does |
| --- | --- |
| `npm start` | Builds again whenever you save a file |
| `npm test` | The JavaScript tests |
| `npm run test:editor` | The block in a real editor. Needs no database. It builds nothing, so build first. About 20 minutes for each WordPress version. See [Tests](#tests) |
| `npm run lint` | JavaScript, styles and PHP. `lint:js`, `lint:css` and `lint:php` run one. Warnings are errors in PHP, and not in JavaScript |
| `npm run format` | Corrects the layout of JavaScript. `composer lint:fix` does the same for PHP, and ends with an error when it has corrected something |
| `npm run release:archive` | `release/simple-logo-gallery.zip`. Build first |

A site to look at, with the demo content and your checkout. It needs Node only:

```sh
npx @wp-playground/cli@latest server --port=9486 --blueprint=demo/blueprint-local.json --mount=.:/wordpress/wp-content/plugins/simple-logo-gallery
```

The start says "WordPress latest", but the blueprint picks 7.2.

### Look at a change

Start the demo from [above](#install-build-and-check) and open `/layouts/`, which has every layout, and `/clients/`, which has linked logos. You are signed in as an administrator.

| Look at | How |
| --- | --- |
| A block theme | Ipsum, which the demo starts with |
| A classic theme | Twenty Twenty-One. In WP Admin, go to Appearance, Themes, Add Theme, search for it, install and activate it. It styles links and lists, so it shows more faults than a plain theme. For a change to lists, do the same with Kadence |
| From right to left | In WP Admin, go to Settings, General and set Site Language to العربية. The texts of the demo stay English. Look at the editor too |
| A phone | In the developer tools of Chrome, turn on the device toolbar and set 390 x 844 |
| Another density | In the same toolbar, set the device pixel ratio to 1 and to 2. When it is not there, add it in the menu of the toolbar |

Stop the server and start it again for a fresh site.

### Before a pull request

Before a larger change, [open an issue](docs/CONTRIBUTING.md#change-the-plugin). That page says what counts as larger.

Run `npm run lint`, `npm test`, `npm run build` and the [editor tests](#editor-tests) that cover your change. Run the [PHP tests](#php-tests) too when the HTML that visitors get changes. `npm test` runs the JavaScript tests only.

CI runs everything, the editor and PHP tests on WordPress 7.0 and 7.2, and also builds the zip and `site/`.

## Tests

| File | What belongs there |
| --- | --- |
| `tests/utils.test.js` | Functions of `src/` that need no editor, also against `tests/fixtures/sizing.json` |
| `tests/use-measurement.test.js` | How a new logo is measured |
| `tests/set-version.test.js` | The script that writes the version at a release |
| `tests/php/render-test.php` | The HTML that visitors get |
| `tests/editor/editor.e2e.js` | What needs a real editor or page: blocks, saving, layout in a browser |

A fix starts with a test that fails. Run it before you change the code.

```sh
npm test -- tests/utils.test.js -t 'part of the name of a test'
composer test -- --filter part_of_the_name_of_a_test
```

The second one needs what [PHP tests](#php-tests) sets up.

### Editor tests

```sh
npm run build && npm run test:editor -- -g 'part of the name of a test'
```

To find the tests that cover a change, list those with a word in their name. It starts no server:

```sh
npm run test:editor -- --list -g 'upload|drop'
```

The names say what people see, so take words such as `marquee`, `duotone`, `transform`, `crop`, `library` or `phone`. Then search `editor.e2e.js` for the class, the attribute or the label that you changed. When nothing fits, or when you changed `src/edit.js`, `src/uploads.js` or `src/utils.js`, run all of them.

- `WP_VERSION=7.0` before the command picks a version of WordPress.
- The tests start their own server on port 9417. They stop at once when another WordPress runs on the port, so that they never test another checkout. `SLG_TEST_PORT` picks another port.
- The helpers are at the top of `editor.e2e.js`, such as `upload()`, `openPost()`, `block()`, `getLogos()` and `save()`. Others stand above the tests that use them.
- Times are faked in the answers of the server, with `fakeTimes()`: when a file and its item in the Media Library were changed.

Playground sends no `Last-Modified` header, so there the editor never [notices by its time](docs/develop/data.md) that a file was replaced after the post was saved. Test that with faked times, or on a server such as Apache, with a post saved more than an hour before you replace the file.

### PHP tests

They need Docker, PHP with `mysqli` and the built block. This runs them as CI does, with a database that lives in memory. Set `wp` to the version of WordPress, and `port` to a free one.

```sh
wp=7.2 port=3307 dir=$(mktemp -d)
docker run --rm -d --name slg-test-db --tmpfs /var/lib/mysql -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=wordpress_tests -p "127.0.0.1:${port}:3306" mariadb:11.8
curl -fsSL "https://wordpress.org/wordpress-${wp}.tar.gz" | tar -xz -C "$dir"
git clone --quiet --depth 1 --branch "${wp}.0" --filter=blob:none --sparse https://github.com/WordPress/wordpress-develop.git "$dir/develop"
git -C "$dir/develop" sparse-checkout set tests/phpunit/includes tests/phpunit/data
sed -e "s|dirname( __FILE__ ) . '/src/'|'$dir/wordpress/'|" -e 's/youremptytestdbnamehere/wordpress_tests/' -e 's/yourusernamehere/root/' -e 's/yourpasswordhere/root/' -e "s/localhost/127.0.0.1:${port}/" "$dir/develop/wp-tests-config-sample.php" > "$dir/develop/wp-tests-config.php"
until docker exec slg-test-db healthcheck.sh --connect --innodb_initialized; do sleep 1; done
WP_TESTS_DIR="$dir/develop/tests/phpunit" composer test
```

The last line can be run again after a change and `npm run build`. When you are done, remove the database and the files:

```sh
docker rm -f -v slg-test-db
rm -rf "$dir"
```

## Rules for a change

- **Versions.** WordPress 7.0 and PHP 8.3 are the lowest. CI tests 7.0 and 7.2. The demo needs 7.2, because its theme does.
- **No JavaScript on the page.** Visitors get HTML and one small stylesheet, on pages with the block only. The marquee and its pause button are CSS. JavaScript is for the editor.
- **One markup.** The editor, PHP, `site/` and `bin/make-wporg-assets.js` print the same HTML, and no test compares them. Change all of them. The [README](README.md#development) lists the places.
- **One size.** The editor and PHP size a logo and time a marquee alike. `tests/fixtures/sizing.json` tests both.
- **Familiar.** The block should feel familiar to people who know the Gallery block of WordPress. It differs only where logos need it. Where WordPress has a wording, the block uses it.
- **Pause button.** The pause button of the marquee is off by default in new galleries.
- **Any theme.** [Look at a change](#look-at-a-change) that people can see in Ipsum and in Twenty Twenty-One, on a phone, from right to left, and at a screen scale of 1 and of 2.
- **Accessibility.** WCAG 2.2 AA. The logos are a list. A logo without a text and a link is skipped by screen readers. Copies in a marquee are hidden from them and from the keyboard. Nothing moves for people who ask for less motion.
- **Security.** Escape what PHP prints. Bring a number to its nearest limit. The attributes of a block can hold anything.
- **Text.** Every text can be translated, with the text domain `simple-logo-gallery`.
- **Names.** Functions and hooks start with `simple_logo_gallery_`, classes with `wp-block-simple-logo-gallery`, and properties with `--slg-`.
- **Comments.** Only where a line needs a reason that the code does not show.

These are saved in posts. Add new ones, and never rename or remove an old one:

- the names of both blocks
- the attributes, also `logos`, which only old galleries have, and `singleRow`, which is still saved and counts only without `layout`
- the defaults. A gallery is saved without a value that is the default, so another default moves the logos on pages that exist. New galleries can start with something else through the default variation in `src/block.json`

[What is stored](docs/develop/data.md) lists them all. Classes and properties may change. A renamed one needs a line in the changelog, so its [commit](#commits) has to be `fix:` or `feat:`, because `refactor:` and `style:` release nothing.

## What changes together

In one pull request:

| When you change | Also change |
| --- | --- |
| What people see or do | Its page in `docs/`, and the pictures it makes untrue |
| Something that `llms.txt` says: the lowest versions of WordPress and PHP, the version of WordPress it is tested up to, or the title or first sentence of a page in `docs/` | Say in the pull request that `llms.txt` changes. Its other facts change in a pull request on [the website](https://github.com/thomasguillot/simple-logo-gallery-site): the tagline is in `family.json`, and the license, what else the plugin needs, and the groups and order of the pages are in `site.config.mjs` |
| The markup, a class or a property | [Markup and CSS](docs/develop/markup-and-css.md) |
| An attribute | [What is stored](docs/develop/data.md) |
| The way logos are measured | Run `node bin/make-demo-logos.js`, and copy the new values into the pages in `demo/content/` and `src/example.js` |
| The marquee, the keyboard or screen readers | [Accessibility](docs/accessibility.md). Claim nothing that you did not test |
| A setting, or what the plugin offers | `readme.txt` above its changelog, and [its pictures](#pictures-for-wordpressorg) |
| The steps in `blueprint.json` | The same steps in `demo/blueprint-local.json` and `.wordpress-org/blueprints/blueprint.json` |
| A library | `THIRD-PARTY-LICENSES.txt` |
| A tool or a command | `README.md`, and this file |

- Every fact has one home. Link to it instead of writing it again.
- Docs say how things are now, not what changed.
- Docs are in US English, in short and plain sentences, with labels exactly as they are on the screen. No em dashes and no praise.
- The website is https://simple-logo-gallery.space.fast. It shows `docs/` of the latest release, with pictures of its own. It has [a repository of its own](https://github.com/thomasguillot/simple-logo-gallery-site), with the scripts that take its pictures. It follows after a release, so the docs of your change go live with your change.
- The website also writes every page as Markdown, and [llms.txt](https://simple-logo-gallery.space.fast/llms.txt) to find them, for programs that read the docs. Its build makes them after a release, from the pages, `simple-logo-gallery.php`, `readme.txt` and the settings of the website, so never edit them.
- The website refuses a page in `docs/` that hides something: tag characters, marks that turn the direction of text, or a link without words. They can carry text that nobody sees in a review. Take them out. To check a page, run `npm run docs` in [the folder of the website](#take-a-picture), after `npm run sources`. It names the page and the line.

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
- **Settings:** the defaults of a new gallery, Size 48 and Block spacing 32, unless the page is about them.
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
- The highest number can belong to a picture that is gone. This prints the highest one that a page ever had, here for `alt-text.md`:

  ```sh
  git log -p --format= -- docs | grep -Eo 'alt-text-[0-9]+' | sort -V | tail -1
  ```

- The comment and its alternative text are all that you commit. The file belongs to the website.

### Take a picture

The scripts are in [the repository of the website](https://github.com/thomasguillot/simple-logo-gallery-site). They start a throwaway WordPress with your change, take the picture and stop it. Needs Node 22.23 or later, and no account.

Commit your change first, because the scripts read a commit and not your files. Then, in the folder of this repository:

```sh
git clone https://github.com/thomasguillot/simple-logo-gallery-site.git ../simple-logo-gallery-site
cd ../simple-logo-gallery-site
npm ci
npx playwright-core install chromium
SIMPLE_LOGO_GALLERY_FROM=../simple-logo-gallery SIMPLE_LOGO_GALLERY_REF=my-branch npm run sources
npm run pictures -- first-gallery-1
git restore generated
npm run build
```

- Put the name of your branch in place of `my-branch`. After another commit, run it again from `npm run sources`.
- `npm run pictures` takes the start of one name or several. Without a name it takes all of them.
- The picture is in `images/`, such as `images/first-gallery-1.png`.
- The script says which pictures it could not take, for example because a button has another name now. Correct that in `scripts/pictures.mjs`.
- A new picture gets an entry in `scripts/pictures.mjs`. Copy the one of a picture that is like it.
- When the script still has another size or format than the rules above, change it for your picture.
- `git restore generated` takes back the note of your branch. Without it the build fails.
- The last line of the build has to say 0 problems.
- The package of the website comes from GitHub. npm 12 takes it because of the `.npmrc` there.
- The sites use port 9474. Set `PORT` for another one.

### Check a picture

1. Look at it at full size, and at 700 pixels wide, which is how wide a page shows it. The labels that the step names can be read.
2. Compare every label with the text of the page and with the alternative text.
3. Go through the rules above, from the first to the last.
4. Compare the size: `file images/first-gallery-1.png` says how many pixels it has. The width of the window times the density is the most it can be.
5. Put it beside its neighbors on the same page of the website. Same style, same site, same people.

### Two pull requests

1. **Here:** the code and the docs, with the comment and the alternative text of the picture. Say which pictures change.
2. **On [the website](https://github.com/thomasguillot/simple-logo-gallery-site):** the picture. Link to the first pull request in its text. Commit `images/`, and `scripts/` when you changed it, and nothing in `generated/`.

They go in this order:

1. The first one is merged.
2. A maintainer releases a version with it.
3. The second one is merged, and a maintainer raises the version in `site.config.mjs` there and writes `generated/` again.
4. A maintainer publishes the website. Nobody else does, and merging does not publish it.

Keep the second one a draft until the release. Merged earlier, the website would show something that nobody can install.

### Pictures for WordPress.org

They are in `.wordpress-org/`, and `readme.txt` has a line for each under Screenshots, in the same order. Those lines are their alternative text.

| File | Shows | Taken |
| --- | --- | --- |
| `icon*.png`, `banner-*.png`, `screenshot-1.png` | The icon, the banners, and the eight logos without and with the plugin | `node bin/make-wporg-assets.js` |
| `screenshot-2.png` | The page Clients of the demo in the editor, with the gallery selected | By hand |
| `screenshot-3.png` | The same page, with the logo Quillby selected | By hand |
| `screenshot-4.png` | The page Clients on a phone, signed out, 390 x 844 | By hand |

By hand, on the demo from [above](#install-build-and-check), in Chrome:

1. Under Users, Profile, enter James and Smith as the name, choose James Smith as the display name, and upload a picture of a plain blue circle (`#003da5`) as avatar.
2. Open the page Clients in the editor. Close the welcome guide and every notice, and open the settings.
3. In the developer tools, turn on the device toolbar. Set 1280 x 900 with a pixel ratio of 2, or 390 x 844 for the phone.
4. Select the gallery, or the logo Quillby. For the phone, open `/clients/` in a private window.
5. Move the pointer out of the page, and choose Capture screenshot in the menu of the device toolbar.
6. Check that the file is 2560 x 1800, or 780 x 1688.

These pictures belong to this repository. Commit them here.

- `make-wporg-assets.js` needs `npm run build` first. It writes all its files, and the bytes differ from one computer to the next. Commit only those that look different.
- `make-demo-logos.js` needs the typefaces Inter, DejaVu Serif and JetBrains Mono. Set `FONT_DIR` to their folder when it is not `/usr/share/fonts`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `fix: keep the menu button round in the editor`. The version and the changelog come from them.

| Type | Releases |
| --- | --- |
| `fix:`, `perf:` | A patch |
| `feat:` | A minor version |
| `feat!:` | A major version |
| `docs:`, `test:`, `refactor:`, `style:`, `build:`, `ci:`, `chore:` | Nothing |
| Any type with the scope `demo` or `site` | Nothing |

- A commit has a subject line only, without a body or a footer.
- The subject has at most 72 characters, starts with a small letter and has no period at the end.
- The subject of a `fix` or `feat` is a line in the public changelog. Write it for the people who use the plugin: what they notice, not what you did.
- One change in one commit, with its tests and docs.
- Open the pull request against `main` and fill in [the template](.github/PULL_REQUEST_TEMPLATE.md). A tool that sends its own text skips the template, so keep its headings there. The branch can have any name.
- When people can see the change, attach a picture from before and one from after to the pull request. The one from before is in `images/` on the website, or comes from the same script with `main` as the branch.

[Releasing](README.md#releasing) is for the maintainers.

## Do not

- Raise a version, or write one into a file. The release does it.
- Push to `release` or `alpha`, or create a tag. Each publishes a version.
- Edit a generated file by hand.
- Commit `build/`.
- Name or hint at a real club, league, player, brand, company, band or person, in code, tests, demo, docs or pictures.
- Raise the lowest version of WordPress or PHP. Open an issue instead.
- Commit secrets, addresses of your own sites or folders of your tools.
