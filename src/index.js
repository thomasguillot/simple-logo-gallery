/**
 * WordPress dependencies
 */
import { registerBlockType } from '@wordpress/blocks';

/**
 * Internal dependencies
 */
import './style.scss';
import './editor.scss';
import Edit from './edit';
import icon from './icon';
import metadata from './block.json';

registerBlockType( metadata.name, {
	icon,
	edit: Edit,
	// Rendered in PHP, see simple_logo_gallery_render().
	save: () => null,
} );
