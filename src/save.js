/**
 * WordPress dependencies
 */
import { InnerBlocks } from '@wordpress/block-editor';
import { serialize } from '@wordpress/blocks';
import { RawHTML } from '@wordpress/element';

/**
 * Internal dependencies
 */
import logoMetadata from './logo/block.json';

/**
 * Whether there is nothing to keep of a logo: no image, or one that still
 * uploads. A name or a connection to other data in `metadata` is kept.
 *
 * @param {Object} block A block in the gallery.
 * @return {boolean} True for an empty logo.
 */
const isEmpty = ( block ) =>
	block.name === logoMetadata.name &&
	! block.attributes.id &&
	! block.attributes.url &&
	! block.attributes.metadata;

/**
 * Save the logos as inner blocks. PHP renders the markup, see
 * simple_logo_gallery_render(). InnerBlocks.Content would save empty ones too.
 *
 * @param {Object}           props
 * @param {Object[]|Element} props.innerBlocks The logos, or what WordPress puts there to find texts.
 * @return {Element} What the gallery holds.
 */
export default function save( { innerBlocks } ) {
	if ( ! Array.isArray( innerBlocks ) ) {
		return <InnerBlocks.Content />;
	}
	const blocks = innerBlocks.filter( ( block ) => ! isEmpty( block ) );
	return <RawHTML>{ serialize( blocks, { isInnerBlocks: true } ) }</RawHTML>;
}
