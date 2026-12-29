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
 * Get the part of the metadata that means the same in every block: where it is
 * hidden, its name and its notes. WordPress keeps the same when it can match the
 * blocks on both sides, which it cannot do for the images in a gallery.
 *
 * @param {Object} attributes Attributes of a block.
 * @return {Object} Attributes for the block it becomes.
 */
function getMetadataAttributes( attributes ) {
	const kept = Object.entries( attributes.metadata ?? {} ).filter(
		( [ key ] ) => [ 'blockVisibility', 'name', 'noteId' ].includes( key )
	);
	return kept.length ? { metadata: Object.fromEntries( kept ) } : {};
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
			.map( ( { url, ...image } ) => ( {
				...image,
				...( ! isBlobURL( url ) && { url } ),
				kept: getMetadataAttributes( image ),
			} ) )
			.filter( ( { url, blob, kept } ) => blob || url || kept.metadata )
			.map( ( { id, url, blob, alt, href, linkTarget, style, kept } ) =>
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
					...kept,
				} )
			)
	);
}

/**
 * Tell the images of a gallery from other blocks that somebody put between
 * them. A gallery of the other kind has no place for those, so they follow it.
 *
 * @param {Object[]} blocks Blocks in a gallery.
 * @param {string}   name   Name of the block for an image.
 * @return {Object[][]} Attributes of the images, and the other blocks.
 */
const split = ( blocks, name ) => [
	blocks
		.filter( ( block ) => block.name === name )
		.map( ( { attributes } ) => attributes ),
	blocks.filter( ( block ) => block.name !== name ),
];

export default {
	from: [
		{
			type: 'block',
			blocks: [ 'core/gallery' ],
			// A gallery that WordPress fills on its own has no images to move.
			isMatch: ( { dynamicContent } ) => ! dynamicContent,
			transform: ( gallery, blocks ) => {
				const [ images, others ] = split( blocks, 'core/image' );
				return [
					createLogoGallery( images, gallery.align, {
						...getColorAttributes( gallery ),
						...getMetadataAttributes( gallery ),
					} ),
					...others,
				];
			},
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
			transform: ( gallery, blocks ) => {
				const [ logos, others ] = split( blocks, logoMetadata.name );
				const images = logos
					.map( ( logo ) => {
						const uploaded = getUpload( logo.blob )?.logo;
						return {
							...logo,
							...( uploaded && { ...uploaded, blob: undefined } ),
							kept: getMetadataAttributes( logo ),
						};
					} )
					.filter(
						( { url, blob, kept } ) => url || blob || kept.metadata
					)
					.map( ( logo ) =>
						createBlock( 'core/image', {
							...logo.kept,
							id: logo.id,
							url: logo.url,
							...( logo.blob && { blob: logo.blob } ),
							alt: getLogoAlt( logo, getMediaItem( logo.id ) ),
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
					);
				return [
					createBlock(
						'core/gallery',
						{
							align: gallery.align,
							...getColorAttributes( gallery ),
							...getMetadataAttributes( gallery ),
						},
						images
					),
					...others,
				];
			},
		},
	],
};
