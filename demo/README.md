# Demo site

Content for a made-up brand and web agency, Common Thread, in the made-up city of Cedar Quay. Its clients are the eight sample logos. Use it to check the block and retake screenshots after a change.

Nothing here ships: `bin/build-archive.js` copies only a fixed list of plugin files into the release.

## Seed a site

Use a throwaway site. The seed activates Simple Logo Gallery and the Ipsum theme, deactivates every other plugin except Simple Local Avatars, changes the site title, permalinks and front page, drafts other navigation menus and trashes the sample post and page.

The site needs WordPress 7.2 or later (for Ipsum), the plugin in `wp-content/plugins/simple-logo-gallery` with `npm run build` already run, and a domain root install, because logo URLs start at `/wp-content/`.

In a Docker environment, replace `<container>` with the container name:

```bash
docker exec <container> sh -c "cd /var/www/html && wp eval-file wp-content/plugins/simple-logo-gallery/demo/seed.php --allow-root"
```

It is safe to run again: pages, posts and the menu are matched by slug and updated, so edits made in WP Admin are replaced by what is in `demo/`.

## Try it locally in Playground

[`blueprint-local.json`](blueprint-local.json) does what `../blueprint.json` does, but uses your checkout in place of the released plugin and GitHub. It needs Node.js and a built plugin (`npm run build`). From the repository root, run:

```sh
npx @wp-playground/cli@latest server --blueprint=demo/blueprint-local.json --mount=.:/wordpress/wp-content/plugins/simple-logo-gallery
```

Open the address it prints. The mount is writable, so changes made to plugin files inside Playground change your checkout. A change to the steps in `../blueprint.json` needs the same change here.

## Author photos

The authors' photos come from the [Simple Local Avatars](https://wordpress.org/plugins/simple-local-avatars/) plugin. Install it before seeding:

```sh
docker exec <container> sh -c "cd /var/www/html && wp plugin install simple-local-avatars --allow-root"
```

The seed activates it, imports the photos and assigns them. Without the plugin, the seed warns and carries on without photos.

## What it contains

| Page | URL | Shows |
| --- | --- | --- |
| Home | `/` | Hero copy and a full-width "Trusted by" marquee. |
| Work | `/work/` | Three case studies with small left-aligned galleries. |
| Clients | `/clients/` | All eight logos, wide, wrapping and linked. |
| About | `/about/` | The studio and a centered gallery. |
| Journal | `/journal/` | Four posts by two authors, one with a gallery. |
| Layouts | `/layouts/` | Each layout and main option under its own heading. |

The header menu links to every page except Home. The site title goes there.

## Edit the content

- `content/pages/` and `content/posts/` hold the block markup, one file each. Titles, dates and the list of files are in `seed.php`.
- `logos/` holds the SVGs, drawn by `bin/make-demo-logos.js`. The seed copies them to `wp-content/uploads/simple-logo-gallery-demo/`, since WordPress does not accept SVG uploads.
- `media/avatars/` holds the two authors' photos, one file for each login.
- Each logo block stores its own `w`, `h`, `crop` and `dy`. If the artwork or the way the editor measures logos changes, update these values in the content files. They are in `site/src/data/logos.json` after a run of `bin/make-demo-logos.js`. Copy them by hand. The editor does not correct them, because the logos are SVG files without an item in the Media Library.

## Credits

The author photos in `media/avatars/` are from Pexels and are used under the [Pexels License](https://www.pexels.com/license/). They are part of the demo only, not of the shipped plugin. They show real people who have no connection with the fictional ones named here.

| Used for | Photographer | Photo |
| --- | --- | --- |
| Nora Vail | Gustavo Fring | https://www.pexels.com/photo/a-woman-in-white-long-sleeves-smiling-at-the-camera-7446787/ |
| Theo Baptiste | Joseph Eulo | https://www.pexels.com/photo/portrait-of-a-man-in-a-black-blazer-smiling-12311546/ |
