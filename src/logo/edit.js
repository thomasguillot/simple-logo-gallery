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
import { Popover, ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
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
import {
	getShownLogo,
	getUpload,
	startUpload,
	useUploadVersion,
} from '../uploads';
import { useUploads } from '../use-uploads';
import {
	UNMEASURED,
	getItemClass,
	getItemStyle,
	getLogoAlt,
	isMeasured,
	isNewTab,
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
 * @param {Object}                  props
 * @param {string}                  props.clientId   Client ID of the logo.
 * @param {boolean}                 props.isSelected Whether the logo is selected.
 * @param {(items: Object) => void} props.onSelect   Called with an item of the Media Library, or with files.
 * @param {(error: string) => void} props.onError    Called with a message.
 * @return {Element} The placeholder.
 */
function LogoPlaceholder( { clientId, isSelected, onSelect, onError } ) {
	const { removeBlock } = useDispatch( blockEditorStore );
	const changeAutomatically = useAutomaticChange( clientId );

	const wasSelected = useRef( false );
	useEffect( () => {
		if ( isSelected ) {
			wasSelected.current = true;
		} else if ( wasSelected.current ) {
			changeAutomatically( () => removeBlock( clientId, false ) );
		}
	}, [ changeAutomatically, clientId, isSelected, removeBlock ] );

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
			onSelect={ onSelect }
		/>
	);
}

/**
 * Upload the file that a logo shows, and put the result into the logo. A logo
 * that was removed or got another image meanwhile has no use for it.
 *
 * @param {Object}                      props
 * @param {string}                      props.clientId   Client ID of the logo.
 * @param {string}                      props.galleryId  Client ID of the gallery.
 * @param {Object}                      props.attributes Block attributes.
 * @param {{current: HTMLElement|null}} props.element    Element of the logo.
 */
function useUpload( { clientId, galleryId, attributes, element } ) {
	const { url, blob, alt, hasOwnAlt } = attributes;
	const registry = useRegistry();
	const { removeBlock, selectBlock, updateBlockAttributes } =
		useDispatch( blockEditorStore );
	const changeAutomatically = useAutomaticChange( clientId, true );
	useUploadVersion();
	const {
		logo,
		metrics,
		isMeasured: isReady,
		hasFailed,
	} = getUpload( blob ) ?? {};
	const before = useRef( {} );

	useEffect( () => {
		before.current = { alt, hasOwnAlt };
		if ( blob ) {
			startUpload( registry, blob );
		}
		// The text as it was when the upload began.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ registry, blob ] );

	useEffect( () => {
		if ( logo && isReady ) {
			const isAltChanged =
				alt !== before.current.alt ||
				hasOwnAlt !== before.current.hasOwnAlt;
			changeAutomatically( () =>
				updateBlockAttributes( clientId, {
					...logo,
					...( isAltChanged && { alt, hasOwnAlt } ),
					...UNMEASURED,
					...metrics,
					blob: undefined,
				} )
			);
		} else if ( hasFailed && url ) {
			changeAutomatically( () =>
				updateBlockAttributes( clientId, { blob: undefined } )
			);
		} else if ( hasFailed ) {
			const { current } = element;
			const hasFocus = current?.contains(
				current.ownerDocument.activeElement
			);
			changeAutomatically( () => removeBlock( clientId, false ) );
			if ( hasFocus ) {
				selectBlock( galleryId );
			}
		}
		// Runs once the upload is done.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ blob, logo, isReady, hasFailed ] );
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
	const mediaItem = items?.find( ( item ) => item.id === id );
	const alt = getLogoAlt( attributes, mediaItem );
	const isAltKnown = hasOwnAlt || ! id || ! isLoading;

	const { getBlockIndex } = useSelect( blockEditorStore );
	const galleryId = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlockRootClientId( clientId ),
		[ clientId ]
	);
	const gallery = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlockAttributes( galleryId ),
		[ galleryId ]
	);
	const setLink = ( link ) => {
		const isGalleryNewTab = isNewTab( {}, gallery );
		const opensInNewTab = link?.opensInNewTab ?? isGalleryNewTab;
		setAttributes( {
			href: link?.url || undefined,
			// Without one of its own, the link follows the gallery.
			linkTarget:
				link?.url && opensInNewTab !== isGalleryNewTab
					? ( opensInNewTab && '_blank' ) || '_self'
					: undefined,
		} );
	};
	const { upload, onError } = useUploads( galleryId, name );
	const onSelectMedia = ( selection ) => {
		const item = selection[ 0 ] ?? selection;
		if ( Object.prototype.toString.call( item ) === '[object File]' ) {
			upload( [ item ], getBlockIndex( clientId ), clientId );
			return;
		}
		const next = logoFromMedia( item );
		if ( next ) {
			// A different file needs measuring again.
			setAttributes( { ...next, ...UNMEASURED, blob: undefined } );
		}
	};
	const element = useRef( null );
	useUpload( { clientId, galleryId, attributes, element } );
	const shown = getShownLogo( attributes );
	const { isUploading } = shown;

	// Where a size could not be saved, such as in a synced pattern, the logo has
	// the one that PHP gives it.
	const canMeasure = useSelect(
		( select ) =>
			select( blockEditorStore ).getBlockEditingMode( clientId ) !==
			'disabled',
		[ clientId ]
	);
	useMeasurement( clientId, attributes, canMeasure && ! isUploading );
	const { width, height } = mediaItem?.media_details ?? {};
	const logo =
		isUploading ||
		canMeasure ||
		isMeasured( attributes ) ||
		! isMediaOf( mediaItem, url )
			? shown
			: { ...attributes, ...metricsFromDimensions( width, height ) };

	useEffect( () => {
		if ( ! isSelected ) {
			setIsEditingLink( false );
		}
	}, [ isSelected ] );

	// A scrolling logo can be dragged once a click has put it in rows.
	const isScrolling = useContext( ScrollingContext );
	const blockProps = useBlockProps( {
		ref: element,
		className: [
			getItemClass( logo ),
			! logo.url && 'is-empty',
			isUploading && 'is-transient',
		]
			.filter( Boolean )
			.join( ' ' ),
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
			{ isSelected && !! logo.url && (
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
							handleUpload={ false }
							onSelect={ onSelectMedia }
						/>
					</BlockControls>
				</>
			) }
			{ isSelected && !! logo.url && isAltKnown && (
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
						value={
							href
								? {
										url: href,
										opensInNewTab: isNewTab(
											attributes,
											gallery
										),
									}
								: undefined
						}
						onChange={ setLink }
						onRemove={ () => {
							setLink();
							setIsEditingLink( false );
						} }
						forceIsEditingLink={ ! href }
					/>
				</Popover>
			) }
			<li { ...blockProps }>
				{ logo.url ? (
					<LogoPicture logo={ logo } alt={ alt } />
				) : (
					<LogoPlaceholder
						clientId={ clientId }
						isSelected={ isSelected }
						onSelect={ onSelectMedia }
						onError={ onError }
					/>
				) }
			</li>
		</>
	);
}
