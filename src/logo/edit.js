/**
 * WordPress dependencies
 */
import {
	BlockControls,
	InspectorControls,
	LinkControl,
	MediaReplaceFlow,
	MediaPlaceholder,
	store as blockEditorStore,
	useBlockProps,
} from '@wordpress/block-editor';
import {
	Popover,
	Spinner,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useContext, useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { link as linkIcon, siteLogo } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import { MediaContext } from '../media';
import { DuotoneContext, ScrollingContext } from '../marquee';
import { metricsFromDimensions } from '../metrics';
import { useAutomaticChange } from '../use-automatic-change';
import { useUploads } from '../use-uploads';
import {
	UNMEASURED,
	getItemClass,
	getItemStyle,
	getLogoAlt,
	isMeasured,
	isMediaOf,
	logoFromMedia,
} from '../utils';
import { AltTextControl } from './alt-text-control';
import { LogoPicture } from './picture';
import { useMeasurement } from './use-measurement';

/**
 * What a logo without an image shows, as an empty Image block does: buttons to
 * choose one. It goes away when somebody leaves it empty.
 *
 * @param {Object}  props
 * @param {string}  props.clientId   Client ID of the logo.
 * @param {string}  props.name       Name of the logo block.
 * @param {boolean} props.isSelected Whether the logo is selected.
 * @param {Object}  props.onSelect   Called with the item of the Media Library.
 * @return {Element} The placeholder.
 */
function LogoPlaceholder( { clientId, name, isSelected, onSelect } ) {
	const { getBlockIndex } = useSelect( blockEditorStore );
	const galleryId = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlockRootClientId( clientId ),
		[ clientId ]
	);
	const { removeBlock } = useDispatch( blockEditorStore );
	const changeAutomatically = useAutomaticChange( clientId );
	const { upload, onError, isUploading } = useUploads( galleryId, name );

	const wasSelected = useRef( false );
	useEffect( () => {
		if ( isSelected ) {
			wasSelected.current = true;
		} else if ( wasSelected.current && ! isUploading ) {
			changeAutomatically( () => removeBlock( clientId, false ) );
		}
	}, [
		changeAutomatically,
		clientId,
		isSelected,
		isUploading,
		removeBlock,
	] );

	return (
		<MediaPlaceholder
			icon={ siteLogo }
			labels={ {
				title: __( 'Logo', 'simple-logo-gallery' ),
				instructions: '',
			} }
			accept="image/*"
			allowedTypes={ [ 'image' ] }
			disableDropZone
			handleUpload={ false }
			onError={ onError }
			onSelect={ ( selection ) => {
				const file = selection[ 0 ] ?? selection;
				if (
					Object.prototype.toString.call( file ) === '[object File]'
				) {
					upload( [ file ], getBlockIndex( clientId ), clientId );
				} else {
					onSelect( file );
				}
			} }
		>
			{ isUploading && <Spinner /> }
		</MediaPlaceholder>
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

	const { updateBlockAttributes } = useDispatch( blockEditorStore );

	const { items, isLoading } = useContext( MediaContext );
	const mediaItem = items?.find( ( item ) => item.id === id );
	const alt = getLogoAlt( attributes, mediaItem );
	const isAltKnown = hasOwnAlt || ! id || ! isLoading;

	const onSelectMedia = ( media ) => {
		const next = logoFromMedia( media );
		if ( next ) {
			// A different file needs measuring again.
			// setAttributes() writes to all selected blocks, and others can be
			// selected when an upload is done.
			updateBlockAttributes( clientId, { ...next, ...UNMEASURED } );
		}
	};

	// Where a size could not be saved, such as in a synced pattern, the logo has
	// the one that PHP gives it.
	const canMeasure = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlockEditingMode( clientId ) !==
			'disabled',
		[ clientId ]
	);
	useMeasurement( clientId, attributes, canMeasure );
	const { width, height } = mediaItem?.media_details ?? {};
	const logo =
		canMeasure || isMeasured( attributes ) || ! isMediaOf( mediaItem, url )
			? attributes
			: { ...attributes, ...metricsFromDimensions( width, height ) };

	useEffect( () => {
		if ( ! isSelected ) {
			setIsEditingLink( false );
		}
	}, [ isSelected ] );

	// A scrolling logo can be dragged once a click has put it in rows.
	const isScrolling = useContext( ScrollingContext );
	const blockProps = useBlockProps( {
		className: `${ getItemClass( logo ) }${ url ? '' : ' is-empty' }`,
		style: getItemStyle( logo ),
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
			{ isSelected && !! url && (
				<>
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
							onSelect={ onSelectMedia }
						/>
					</BlockControls>
				</>
			) }
			{ isSelected && !! url && isAltKnown && (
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
				{ url ? (
					<LogoPicture logo={ logo } alt={ alt } />
				) : (
					<LogoPlaceholder
						clientId={ clientId }
						name={ name }
						isSelected={ isSelected }
						onSelect={ onSelectMedia }
					/>
				) }
			</li>
		</>
	);
}
