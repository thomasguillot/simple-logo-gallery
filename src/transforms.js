/**
 * WordPress dependencies
 */
import { isBlobURL } from '@wordpress/blob';
import { createBlock } from '@wordpress/blocks';
import { select } from '@wordpress/data';

/**
 * Internal dependencies
 */
import metadata from './block.json';
import logoMetadata from './logo/block.json';
import { getMediaQuery } from './media';
import { isMediaOf } from './utils';

/**
 * Get the Media Library item behind a logo, which the gallery has loaded.
 *
 * @param {number|undefined} id  Attachment ID.
 * @param {string}           url Saved URL.
 * @return {Object|undefined} The item, as the REST API returns it.
 */
function getMediaItem( id, url ) {
	const item =
		id && select( 'core' )?.getEntityRecord( ...getMediaQuery( id ) );
	return isMediaOf( item, url ) ? item : undefined;
}

/**
 * Get the background color of a gallery, which both blocks save alike.
 *
 * @param {Object} gallery Attributes of either block.
 * @return {Object} Attributes for the other block.
 */
function getBackgroundAttributes( gallery ) {
	const { backgroundColor, style } = gallery;
	const background = style?.color?.background;
	return {
		...( backgroundColor && { backgroundColor } ),
		...( background && { style: { color: { background } } } ),
	};
}

/**
 * Turn images into a logo gallery. Their links and alt texts stay.
 *
 * @param {Object[]} images     Attributes of Image blocks.
 * @param {string}   align      Alignment of the gallery.
 * @param {Object}   attributes More attributes of the gallery.
 * @return {Object} Logo gallery block.
 */
function createLogoGallery( images, align, attributes = {} ) {
	const linked = images.filter( ( { href } ) => href );
	const isNewTab =
		linked.length > 0 &&
		linked.every( ( { linkTarget } ) => linkTarget === '_blank' );

	return createBlock(
		metadata.name,
		{
			...metadata.variations[ 0 ].attributes,
			...( metadata.supports.align.includes( align ) && { align } ),
			...( isNewTab && { linkTarget: '_blank' } ),
			...attributes,
		},
		images
			.filter( ( { url } ) => url && ! isBlobURL( url ) )
			.map( ( { id, url, alt, href } ) =>
				createBlock( logoMetadata.name, {
					...( id && { id } ),
					url,
					alt: alt || '',
					...( href && { href } ),
				} )
			)
	);
}

export default {
	from: [
		{
			type: 'block',
			blocks: [ 'core/gallery' ],
			// A gallery that WordPress fills on its own has no images to move.
			isMatch: ( { dynamicContent } ) => ! dynamicContent,
			transform: ( gallery, images ) =>
				createLogoGallery(
					images.map( ( { attributes } ) => attributes ),
					gallery.align,
					getBackgroundAttributes( gallery )
				),
		},
		{
			type: 'block',
			isMultiBlock: true,
			blocks: [ 'core/image' ],
			transform: ( images ) => {
				const { align } = images[ 0 ];
				return createLogoGallery(
					images,
					images.every( ( image ) => image.align === align )
						? align
						: undefined
				);
			},
		},
	],
	to: [
		{
			type: 'block',
			blocks: [ 'core/gallery' ],
			transform: ( { align, linkTarget, ...gallery }, logos ) =>
				createBlock(
					'core/gallery',
					{ align, ...getBackgroundAttributes( gallery ) },
					logos.map( ( { attributes: { id, url, alt, href } } ) =>
						createBlock( 'core/image', {
							id,
							url,
							alt: getMediaItem( id, url )?.alt_text || alt,
							...( href && {
								href,
								linkDestination: 'custom',
								...( linkTarget && {
									linkTarget,
									rel: 'noopener',
								} ),
							} ),
						} )
					)
				),
		},
	],
};
