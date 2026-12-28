/**
 * WordPress dependencies
 */
import {
	BlockControls,
	InspectorControls,
	LinkControl,
	MediaReplaceFlow,
	useBlockProps,
} from '@wordpress/block-editor';
import { Popover, ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useContext, useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { MediaContext } from '../media';
import { ScrollingContext } from '../marquee';
import {
	getItemClass,
	getItemStyle,
	getLogoAlt,
	logoFromMedia,
} from '../utils';
import { AltTextControl } from './alt-text-control';
import { LogoPicture } from './picture';
import { useMeasurement } from './use-measurement';

export default function LogoEdit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
} ) {
	const { id, url, hasOwnAlt, href } = attributes;
	const [ isEditingLink, setIsEditingLink ] = useState( false );
	const [ linkAnchor, setLinkAnchor ] = useState( null );

	const { items, isLoading } = useContext( MediaContext );
	const alt = getLogoAlt(
		attributes,
		items?.find( ( item ) => item.id === id )
	);
	const isAltKnown = hasOwnAlt || ! id || ! isLoading;

	useMeasurement( clientId, attributes );

	useEffect( () => {
		if ( ! isSelected ) {
			setIsEditingLink( false );
		}
	}, [ isSelected ] );

	// A scrolling logo can be dragged once a click has made it stand still.
	const isScrolling = useContext( ScrollingContext );
	const blockProps = useBlockProps( {
		className: getItemClass( attributes ),
		style: getItemStyle( attributes ),
		...( isScrolling && { draggable: false } ),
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
			{ isSelected && isAltKnown && (
				<InspectorControls group="content">
					<AltTextControl
						value={ alt }
						isLinked={ !! href }
						onChange={ ( value ) =>
							setAttributes( { alt: value, hasOwnAlt: true } )
						}
					/>
				</InspectorControls>
			) }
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
				<LogoPicture logo={ attributes } alt={ alt } />
			</li>
		</>
	);
}
