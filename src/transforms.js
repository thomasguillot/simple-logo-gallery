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
import { getUpload } from './uploads';
import { getLogoAlt, isNewTab } from './utils';

/**
 * Get the Media Library item behind a logo, which the gallery has loaded.
 *
 * @param {number|undefined} id Attachment ID.
 * @return {Object|undefined} The item, as the REST API returns it.
 */
const getMediaItem = ( id ) =>
	id
		? select( 'core' )?.getEntityRecord( ...getMediaQuery( id ) )
		: undefined;

/**
 * Get the background color and the duotone of a gallery, which both blocks save
 * alike.
 *
 * @param {Object} gallery Attributes of either block.
 * @return {Object} Attributes for the other block.
 */
function getColorAttributes( gallery ) {
	const { backgroundColor, style } = gallery;
	const { background, duotone } = style?.color ?? {};
	return {
		...( backgroundColor && { backgroundColor } ),
		...( ( background || duotone ) && {
			style: {
				color: {
					...( background && { background } ),
					...( duotone && { duotone } ),
				},
			},
		} ),
	};
}

/**
 * Get the duotone of a logo or an image, which both blocks save alike.
 *
 * @param {Object} image Attributes of either block.
 * @return {Object} Attributes for the other block.
 */
function getDuotoneAttributes( image ) {
	const duotone = image.style?.color?.duotone;
	return duotone ? { style: { color: { duotone } } } : {};
}

/**
 * Turn images into a logo gallery. Their links, alt texts and duotones stay.
 *
 * @param {Object[]} images     Attributes of Image blocks.
 * @param {string}   align      Alignment of the gallery.
 * @param {Object}   attributes More attributes of the gallery.
 * @return {Object} Logo gallery block.
 */
function createLogoGallery( images, align, attributes = {} ) {
	const linked = images.filter( ( { href } ) => href );
	const isAllNewTab =
		linked.length > 0 &&
		linked.every( ( { linkTarget } ) => linkTarget === '_blank' );

	return createBlock(
		metadata.name,
		{
			...metadata.variations[ 0 ].attributes,
			...( metadata.supports.align.includes( align ) && { align } ),
			...( isAllNewTab && { linkTarget: '_blank' } ),
			...attributes,
		},
		images
			.filter(
				( { url, blob } ) => blob || ( url && ! isBlobURL( url ) )
			)
			.map( ( { id, url, blob, alt, href, linkTarget, style } ) =>
				createBlock( logoMetadata.name, {
					...( id && { id } ),
					...( url && { url } ),
					...( blob && { blob } ),
					alt: alt || '',
					hasOwnAlt: true,
					...( href && { href } ),
					...( href &&
						linkTarget === '_blank' &&
						! isAllNewTab && { linkTarget } ),
					...getDuotoneAttributes( { style } ),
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
					getColorAttributes( gallery )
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
			transform: ( gallery, logos ) =>
				createBlock(
					'core/gallery',
					{ align: gallery.align, ...getColorAttributes( gallery ) },
					logos
						.map( ( { attributes } ) => ( {
							...attributes,
							...getUpload( attributes.blob )?.logo,
						} ) )
						.filter( ( { url, blob } ) => url || blob )
						.map( ( logo ) =>
							createBlock( 'core/image', {
								id: logo.id,
								url: logo.url,
								...( ! logo.url && { blob: logo.blob } ),
								alt: getLogoAlt(
									logo,
									getMediaItem( logo.id )
								),
								...getDuotoneAttributes( logo ),
								...( logo.href && {
									href: logo.href,
									linkDestination: 'custom',
									...( isNewTab( logo, gallery ) && {
										linkTarget: '_blank',
										rel: 'noopener',
									} ),
								} ),
							} )
						)
				),
		},
	],
};
