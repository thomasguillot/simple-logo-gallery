/**
 * WordPress dependencies
 */
import {
	BlockControls,
	InspectorControls,
	LinkControl,
	MediaReplaceFlow,
	MediaUpload,
	MediaUploadCheck,
	store as blockEditorStore,
	useBlockEditingMode,
	useBlockProps,
} from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import { Popover, ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useContext, useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { link as linkIcon, plus } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import { MediaContext } from '../media';
import { DuotoneContext, ScrollingContext } from '../marquee';
import {
	UNMEASURED,
	getItemClass,
	getItemStyle,
	getLogoAlt,
	logoFromMedia,
} from '../utils';
import { AltTextControl } from './alt-text-control';
import { LogoPicture } from './picture';
import { useMeasurement } from './use-measurement';

/**
 * Add a logo after the selected one. WordPress has such a button for images in
 * a Gallery since 7.2, but only for blocks that its inserter offers, and it adds
 * an empty one.
 *
 * @param {Object} props
 * @param {string} props.clientId Client ID of the selected logo.
 * @param {string} props.name     Name of the logo block.
 * @return {Element|null} The button, or nothing where logos cannot be added.
 */
function AddLogoButton( { clientId, name } ) {
	const isEditingAll = useBlockEditingMode() === 'default';
	const canAdd = useSelect(
		( select ) => {
			const { canInsertBlockType, getBlockRootClientId } =
				select( blockEditorStore );
			return canInsertBlockType( name, getBlockRootClientId( clientId ) );
		},
		[ clientId, name ]
	);
	const { getBlockIndex, getBlockRootClientId } =
		useSelect( blockEditorStore );
	const { insertBlock } = useDispatch( blockEditorStore );

	if ( ! isEditingAll || ! canAdd ) {
		return null;
	}

	return (
		<MediaUploadCheck>
			<BlockControls group="parent">
				<MediaUpload
					title={ __( 'Add logo', 'simple-logo-gallery' ) }
					allowedTypes={ [ 'image' ] }
					onSelect={ ( media ) => {
						const logo = logoFromMedia( media );
						if ( logo ) {
							insertBlock(
								createBlock( name, logo ),
								getBlockIndex( clientId ) + 1,
								getBlockRootClientId( clientId )
							);
						}
					} }
					render={ ( { open } ) => (
						<ToolbarButton
							icon={ plus }
							label={ __( 'Add logo', 'simple-logo-gallery' ) }
							aria-haspopup="dialog"
							onClick={ open }
						/>
					) }
				/>
			</BlockControls>
		</MediaUploadCheck>
	);
}

export default function LogoEdit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
	name,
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

	// WordPress makes the styles of a duotone for this class.
	const [ duotone = '' ] =
		blockProps.className.match( /\bwp-duotone-\S+/ ) ?? [];
	const setDuotone = useContext( DuotoneContext );
	useEffect( () => {
		setDuotone( clientId, duotone );
	}, [ clientId, duotone, setDuotone ] );

	return (
		<>
			{ isSelected && (
				<>
					<AddLogoButton clientId={ clientId } name={ name } />
					<BlockControls group="block">
						<ToolbarGroup>
							<ToolbarButton
								ref={ setLinkAnchor }
								icon={ linkIcon }
								label={
									href
										? __(
												'Edit link',
												'simple-logo-gallery'
											)
										: __( 'Link', 'simple-logo-gallery' )
								}
								isActive={ !! href }
								aria-expanded={ isEditingLink }
								onClick={ () =>
									setIsEditingLink( ( open ) => ! open )
								}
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
										...UNMEASURED,
									} );
								}
							} }
						/>
					</BlockControls>
				</>
			) }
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
