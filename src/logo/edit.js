/**
 * WordPress dependencies
 */
import {
	BlockControls,
	LinkControl as StableLinkControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalLinkControl as ExperimentalLinkControl,
	MediaReplaceFlow,
	useBlockProps,
} from '@wordpress/block-editor';
import { Popover, ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import {
	getImageStyle,
	getItemStyle,
	hasCrop,
	isMeasured,
	logoFromMedia,
} from '../utils';
import { useMeasurement } from './use-measurement';

const BLOCK = 'wp-block-simple-logo-gallery';

// The stable export is newer than the oldest WordPress version this plugin
// supports.
const LinkControl = StableLinkControl || ExperimentalLinkControl;

export default function LogoEdit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
} ) {
	const { id, url, alt, href } = attributes;
	const [ isEditingLink, setIsEditingLink ] = useState( false );
	const [ linkAnchor, setLinkAnchor ] = useState( null );

	useMeasurement( clientId, attributes );

	useEffect( () => {
		if ( ! isSelected ) {
			setIsEditingLink( false );
		}
	}, [ isSelected ] );

	const measured = isMeasured( attributes );
	const blockProps = useBlockProps( {
		className: `${ BLOCK }__item${ measured ? '' : ' is-unmeasured' }`,
		style: getItemStyle( attributes ),
	} );

	return (
		<>
			<BlockControls group="block">
				<ToolbarGroup>
					<ToolbarButton
						ref={ setLinkAnchor }
						icon="admin-links"
						label={
							href
								? __( 'Edit link', 'simple-logo-gallery' )
								: __( 'Link', 'simple-logo-gallery' )
						}
						isActive={ !! href }
						aria-expanded={ isEditingLink }
						onClick={ () => setIsEditingLink( ( open ) => ! open ) }
					/>
				</ToolbarGroup>
			</BlockControls>
			<BlockControls group="other">
				<MediaReplaceFlow
					mediaId={ id }
					mediaURL={ url }
					allowedTypes={ [ 'image' ] }
					accept="image/*"
					onSelect={ ( media ) => {
						const next = logoFromMedia( media );
						if ( next ) {
							// A different file needs measuring again.
							setAttributes( {
								...next,
								w: undefined,
								h: undefined,
								crop: undefined,
								dy: undefined,
							} );
						}
					} }
				/>
			</BlockControls>
			{ isSelected && isEditingLink && (
				<Popover
					anchor={ linkAnchor }
					placement="bottom"
					onClose={ () => setIsEditingLink( false ) }
					focusOnMount="firstElement"
				>
					<LinkControl
						value={ href ? { url: href } : undefined }
						settings={ [] }
						onChange={ ( link ) =>
							setAttributes( { href: link?.url || undefined } )
						}
						onRemove={ () => {
							setAttributes( { href: undefined } );
							setIsEditingLink( false );
						} }
						forceIsEditingLink={ ! href }
					/>
				</Popover>
			) }
			<li { ...blockProps }>
				<span
					className={ `${ BLOCK }__logo${
						hasCrop( attributes ) ? ' is-cropped' : ''
					}` }
				>
					<img
						className={ `${ BLOCK }__image` }
						src={ url }
						alt={ alt || '' }
						style={ getImageStyle( attributes ) }
						draggable={ false }
					/>
				</span>
			</li>
		</>
	);
}
