/**
 * WordPress dependencies
 */
import { InnerBlocks } from '@wordpress/block-editor';
import { registerBlockType } from '@wordpress/blocks';
import { siteLogo } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import './style.scss';
import './editor.scss';
import Edit from './edit';
import LogoEdit from './logo/edit';
import example from './example';
import icon from './icon';
import transforms from './transforms';
import { getLogoLabel } from './utils';
import metadata from './block.json';
import logoMetadata from './logo/block.json';

registerBlockType( metadata.name, {
	icon,
	example,
	transforms,
	edit: Edit,
	// The markup is rendered in PHP, see simple_logo_gallery_render(). Only
	// the logos are saved, as inner blocks.
	save: () => <InnerBlocks.Content />,
} );

registerBlockType( logoMetadata.name, {
	icon: siteLogo,
	edit: LogoEdit,
	save: () => null,
	// The only way to name a block after its content, which core's own blocks
	// use as well.
	__experimentalLabel: getLogoLabel,
} );
