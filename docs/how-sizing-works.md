# How the sizing works

Why the logos have different widths and heights, and what to do when one looks wrong.

This page is for site owners and editors.

Logos of the same height do not look the same size. A long name looks huge next to a round badge. So the block gives each logo about the same area, then adjusts it:

- **Shape.** A wide logo gets wider and lower. A tall one gets taller and narrower.
- **Ink.** A solid, heavy logo is drawn a little smaller. A thin, airy one is drawn a little bigger.
- **Empty space.** Transparent space around the artwork is ignored.
- **Balance.** A logo with more ink at the top or the bottom moves a little, so that the row looks level.

<!-- site: Shot name="how-sizing-works-1" alt="The same eight logos twice: without the plugin, all at one height, where some look tiny and one looks huge, and with the plugin, where they look equally large." -->

**Size** is therefore not a height or a width. It is roughly the side of the square that an average logo would fill. At 48, a solid circle shows about 40 pixels across, and a long name can show 106 pixels wide and 21 high.

The editor measures a logo when you add it. Visitors get the result.

## Why does a logo look too big or too small?

| What you see | Likely reason | What to do |
| --- | --- | --- |
| A thin or light logo looks big | It has little ink, so it is drawn bigger | Use a bolder version of the logo, if there is one |
| A tall logo stands above the others | It has the same area as they do, so it is taller | Use the wide version of the logo, if there is one |
| A logo is much smaller than the rest | The file has a faint shadow or stray dots far from the artwork | Trim the file, and [replace it](replace-a-logo.md) |
| A logo sits in a visible box | The file has a [solid background](logo-files.md#solid-backgrounds) | Use a transparent PNG |
| It was right before the file changed | The page still has the old size | [Click the gallery and save the page, or replace the logo](replace-a-logo.md#after-the-file-changed) |

## Size one logo differently

The block has no size setting for a single logo. Someone who writes CSS can [scale one logo](develop/style-with-css.md#make-one-logo-bigger).
