# Size and spacing

Make the logos bigger or smaller, and see why one looks different from the rest.

This page is for site owners and editors.

## Change the size

Click the gallery. In the sidebar:

- **Size** makes all the logos bigger or smaller together, from 8 to 256. It starts at 48.
- **Spacing** is the space between logos, in pixels, from 0 to 128. It starts at 32.

The space between wrapping rows is the same as between logos.

## Small screens

On screens up to 600px wide, **Size** and **Spacing** drop to 80%. To choose another size, set **Size on small screens**. The spacing then follows that size, and never grows past **Spacing**. **Reset** goes back to 80%.

## How the sizing works

Logos of the same height do not look the same size. A long name looks huge next to a round badge. So the block gives each logo about the same area, then adjusts it:

- **Shape.** A wide logo gets wider and lower. A tall one gets taller and narrower.
- **Ink.** A solid, heavy logo is drawn a little smaller. A thin, airy one is drawn a little bigger.
- **Empty space.** Transparent space around the artwork is ignored.
- **Balance.** A logo with more ink at the top or the bottom moves a little, so that the row looks level.

**Size** is therefore not a height or a width. It is roughly the side of the square that an average logo would fill. At 48, a solid circle shows about 40 pixels across, and a long name can show 106 pixels wide and 21 high.

The editor measures a logo when you add it. Visitors get the result.

## Why does a logo look too big or too small?

| What you see | Likely reason | What to do |
| --- | --- | --- |
| A thin or light logo looks big | It has little ink, so it is drawn bigger | Use a bolder version of the logo, if there is one |
| A tall logo stands above the others | It has the same area as they do, so it is taller | Use the wide version of the logo, if there is one |
| A logo is much smaller than the rest | The file has a faint shadow or stray dots far from the artwork | Trim the file, and [replace it](logo-files.md#replace-a-logos-file) |
| A logo sits in a visible box | The file has a [solid background](logo-files.md#solid-backgrounds) | Use a transparent PNG |
| It was right before you replaced the file | The old measurements are still there | Choose **Measure logos again** |

## Size one logo differently

The block has no size setting for a single logo. Someone who writes CSS can [scale one logo](develop/markup-and-css.md#make-one-logo-bigger). You can also change the file itself: a transparent margin does not count, so only the artwork changes the result.
