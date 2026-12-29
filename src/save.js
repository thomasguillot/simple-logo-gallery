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
import { isEmptyLogo } from './utils';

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
	const blocks = innerBlocks.filter(
		( { name, attributes } ) =>
			name !== logoMetadata.name || ! isEmptyLogo( attributes )
	);
	return <RawHTML>{ serialize( blocks, { isInnerBlocks: true } ) }</RawHTML>;
}
