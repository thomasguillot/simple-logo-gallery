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
import { isMediaOf } from './utils';

/**
 * Get the Media Library item behind an image. The Gallery block has loaded the
 * items of its images; for others this can find nothing.
 *
 * @param {number|undefined} id  Attachment ID.
 * @param {string}           url Saved URL.
 * @return {Object|undefined} The item, as the REST API returns it.
 */
function getMediaItem( id, url ) {
	const item =
		id && select( 'core' )?.getEntityRecord( 'postType', 'attachment', id );
	return isMediaOf( item, url ) ? item : undefined;
}

/**
 * Turn images into a logo gallery. Their links and alt texts stay, and an
 * image that shows a smaller size of its file gets the whole file: a cropped
 * thumbnail would be measured in the wrong shape.
 *
 * @param {Object[]} images Attributes of Image blocks.
 * @param {string}   align  Alignment of the gallery.
 * @return {Object} Logo gallery block.
 */
function createLogoGallery( images, align ) {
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
		},
		images
			.filter( ( { url } ) => url && ! isBlobURL( url ) )
			.map( ( { id, url, alt, href } ) =>
				createBlock( logoMetadata.name, {
					...( id && { id } ),
					url: getMediaItem( id, url )?.source_url || url,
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
			transform: ( { align }, images ) =>
				createLogoGallery(
					images.map( ( { attributes } ) => attributes ),
					align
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
			transform: ( { align, linkTarget }, logos ) =>
				createBlock(
					'core/gallery',
					{ align },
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
