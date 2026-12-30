/**
 * WordPress dependencies
 */
import {
	BlockControls,
	InspectorControls,
	JustifyContentControl,
	MediaPlaceholder,
	MediaReplaceFlow,
	getColorClassName,
	store as blockEditorStore,
	useBlockProps,
	useInnerBlocksProps,
	useSettings,
} from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import {
	Icon,
	PanelBody,
	RangeControl,
	SelectControl,
	ToggleControl,
	ToolbarButton,
	// The panel of core that this goes into has no stable equivalent yet.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToolsPanelItem as ToolsPanelItem,
} from '@wordpress/components';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { pause } from '@wordpress/icons';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal dependencies
 */
import metadata from './block.json';
import icon from './icon';
import {
	DuotoneContext,
	MarqueeCopies,
	ScrollingContext,
	useIsScrolling,
} from './marquee';
import { MediaContext, getMediaListQuery, loadMedia } from './media';
import { useAutomaticChange } from './use-automatic-change';
import { useCurrentSizes } from './use-current-sizes';
import { useLibraryWindow } from './use-library-window';
import { useLogoDrop } from './use-logo-drop';
import { getShownLogo, useUploadVersion } from './uploads';
import { useUploads } from './use-uploads';
import {
	GAP,
	SIZE,
	SMALL_SCREEN_RATIO,
	SPEED,
	clampNumber,
	getBackground,
	getLayout,
	getMarqueeStyle,
	getWrapperStyle,
	isMediaOf,
	isPublished,
	logosFromMedia,
} from './utils';

const LOGO_BLOCK = 'simple-logo-gallery/logo';
const ALLOWED_BLOCKS = [ LOGO_BLOCK ];

/** Spacing of a new gallery. The default belongs to those saved without one. */
const NEW_GAP = metadata.variations[ 0 ].attributes.gap;

const LAYOUTS = [
	{ value: 'wrap', label: __( 'Wrap', 'simple-logo-gallery' ) },
	{ value: 'row', label: __( 'One row', 'simple-logo-gallery' ) },
	{ value: 'marquee', label: __( 'Marquee', 'simple-logo-gallery' ) },
];

const LAYOUT_HELP = {
	wrap: __(
		'Logos that do not fit on one row wrap onto more rows of about the same width.',
		'simple-logo-gallery'
	),
	row: __(
		'Logos shrink to fit instead of wrapping. Best with a few logos.',
		'simple-logo-gallery'
	),
	marquee: __(
		'Logos scroll in a loop. While you edit them, they stand still in rows.',
		'simple-logo-gallery'
	),
};

const toBlocks = ( logos ) =>
	logos.map( ( logo ) => createBlock( LOGO_BLOCK, logo ) );

export default function Edit( {
	attributes,
	setAttributes,
	clientId,
	isSelected,
} ) {
	const {
		logos: legacyLogos,
		gap: gapAttr,
		baseSize: baseSizeAttr,
		baseSizeMobile,
		justification = 'center',
		marqueeSpeed: marqueeSpeedAttr,
		marqueeReverse = false,
		marqueePauseButton = true,
		linkTarget = '',
	} = attributes;
	const layout = getLayout( attributes );
	const isMarquee = layout === 'marquee';
	const [ viewport, setViewport ] = useState( null );
	const [ list, setList ] = useState( null );
	// The first one with a color wins, as in the stylesheet of WordPress.
	const palettes = useSettings(
		'color.palette.custom',
		'color.palette.theme',
		'color.palette.default'
	);
	const canAdd = useSelect(
		( select ) =>
			select( blockEditorStore ).canInsertBlockType(
				LOGO_BLOCK,
				clientId
			),
		[ clientId ]
	);
	const isPreview = useSelect(
		( select ) => !! select( blockEditorStore ).getSettings().isPreviewMode,
		[]
	);

	const logoBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks( clientId ),
		[ clientId ]
	);
	const uploadVersion = useUploadVersion();
	const shownBlocks = useMemo(
		() =>
			logoBlocks.map( ( block ) => ( {
				...block,
				attributes: getShownLogo( block.attributes ),
			} ) ),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ logoBlocks, uploadVersion ]
	);
	const [ isDragOver, setIsDragOver ] = useState( false );
	const isScrolling = useIsScrolling( {
		canScroll:
			isMarquee &&
			shownBlocks.some( ( block ) => isPublished( block.attributes ) ),
		clientId,
		element: viewport,
		isDragOver,
	} );
	const marqueeStyle = isScrolling
		? getMarqueeStyle(
				attributes,
				shownBlocks.map( ( block ) => block.attributes )
			)
		: {};
	const [ duotones, setDuotones ] = useState( {} );
	const setDuotone = useCallback(
		( logoId, name ) =>
			setDuotones( ( current ) =>
				( current[ logoId ] ?? '' ) === name
					? current
					: { ...current, [ logoId ]: name }
			),
		[]
	);
	const { createSuccessNotice } = useDispatch( noticesStore );
	const setNewTab = ( isOn ) => {
		registry.batch( () => {
			setAttributes( { linkTarget: isOn ? '_blank' : '' } );
			updateBlockAttributes(
				logoBlocks
					.filter( ( block ) => block.attributes.linkTarget )
					.map( ( block ) => block.clientId ),
				{ linkTarget: undefined }
			);
		} );
		createSuccessNotice(
			isOn
				? __(
						'All gallery links updated to open in new tab',
						'simple-logo-gallery'
					)
				: __(
						'All gallery links updated to not open in new tab',
						'simple-logo-gallery'
					),
			{ id: 'simple-logo-gallery-new-tab', type: 'snackbar' }
		);
	};
	const { upload, onError } = useUploads( clientId, LOGO_BLOCK );
	useLogoDrop( {
		clientId,
		area: isMarquee ? viewport : list,
		logoName: LOGO_BLOCK,
		upload,
		onDragOver: setIsDragOver,
	} );
	const { replaceInnerBlocks, selectBlock, updateBlockAttributes } =
		useDispatch( blockEditorStore );
	const registry = useRegistry();
	const changeAutomatically = useAutomaticChange( clientId );

	// Version 1 kept the logos in an attribute. Turn them into inner blocks
	// the first time such a block is opened.
	const hasLegacyLogos =
		Array.isArray( legacyLogos ) && legacyLogos.length > 0;
	useEffect( () => {
		if ( ! hasLegacyLogos ) {
			return;
		}
		// The page shows those of the attribute only where there are no blocks.
		const blocks = logoBlocks.some( ( { name } ) => name === LOGO_BLOCK )
			? logoBlocks
			: [
					...logoBlocks,
					...toBlocks(
						legacyLogos
							.filter( ( logo ) => logo && logo.url )
							.map( ( { id, url, alt } ) => ( { id, url, alt } ) )
					),
				];
		changeAutomatically(
			() => replaceInnerBlocks( clientId, blocks, false ),
			() => updateBlockAttributes( clientId, { logos: [] } )
		);
		// Runs once per legacy block: clearing the attribute ends it.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ hasLegacyLogos ] );

	const mediaIds = logoBlocks
		.map( ( { attributes: { id } } ) => id )
		.filter( Boolean );
	const mediaKey = JSON.stringify( mediaIds );

	// Logos saved before 1.6.0 have the texts of the Media Library, in their
	// settings and in a Gallery made from them. The media window changes those
	// without telling the editor, and a transform cannot wait for them to load.
	const selectedId = useSelect(
		( select ) => {
			const { getSelectedBlockClientId, hasSelectedInnerBlock } =
				select( blockEditorStore );
			return isSelected || hasSelectedInnerBlock( clientId )
				? getSelectedBlockClientId()
				: null;
		},
		[ clientId, isSelected ]
	);
	useCurrentSizes( {
		clientId,
		isInUse: selectedId !== null,
		element: list,
	} );
	useEffect( () => {
		if (
			logoBlocks.some(
				( { attributes: { id, hasOwnAlt } } ) => id && ! hasOwnAlt
			)
		) {
			loadMedia( registry, mediaIds );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ selectedId, mediaKey ] );

	const { mediaItems, isLoadingMedia } = useSelect(
		( select ) => {
			if ( ! mediaIds.length ) {
				return {};
			}
			const { getEntityRecords, hasFinishedResolution } =
				select( 'core' );
			const query = getMediaListQuery( mediaIds );
			const records = getEntityRecords( ...query );
			return {
				mediaItems: records,
				isLoadingMedia:
					! records &&
					! hasFinishedResolution( 'getEntityRecords', query ),
			};
		},
		// mediaKey changes whenever the IDs do.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[ mediaKey ]
	);
	const media = useMemo(
		() => ( { items: mediaItems, isLoading: isLoadingMedia } ),
		[ mediaItems, isLoadingMedia ]
	);
	// Content copied from another site has IDs that mean nothing here, or
	// belong to other images.
	const isAttached = ( { id, url } ) =>
		!! mediaItems?.some(
			( item ) => item.id === id && isMediaOf( item, url )
		);
	const attachedBlocks = logoBlocks.filter(
		( { name, attributes: logo } ) =>
			name === LOGO_BLOCK && ! logo.blob && isAttached( logo )
	);
	const attachedIds = attachedBlocks.map( ( block ) => block.attributes.id );
	const libraryWindow = useLibraryWindow(
		attachedBlocks.map( ( block ) => ( {
			clientId: block.clientId,
			id: block.attributes.id,
		} ) )
	);

	const gap = clampNumber( gapAttr, GAP );
	const baseSize = clampNumber( baseSizeAttr, SIZE );
	const autoSmallSize = Math.round( baseSize * SMALL_SCREEN_RATIO );
	const hasLogos = logoBlocks.length > 0 || hasLegacyLogos;
	const hasLinks = logoBlocks.some( ( block ) => block.attributes.href );

	const classes = [ `is-justified-${ justification }` ];
	if ( layout === 'row' ) {
		classes.push( 'is-single-row' );
	}
	if ( isScrolling ) {
		classes.push( 'is-layout-marquee' );
		if ( marqueeReverse ) {
			classes.push( 'is-marquee-reverse' );
		}
	}
	// A press that moves a little would drag the block instead of selecting it.
	// What scrolls can be dragged once a click has put it in rows.
	const blockProps = useBlockProps( {
		...( isScrolling && { draggable: false } ),
		className: classes.join( ' ' ),
		style: {
			...getWrapperStyle( attributes ),
			'--slg-count': logoBlocks.length,
			'--slg-background': getBackground(
				attributes,
				getColorClassName(
					'background-color',
					attributes.backgroundColor
				),
				palettes
					.flatMap( ( palette ) => palette || [] )
					.find( ( { slug } ) => slug === attributes.backgroundColor )
					?.color
			),
			...marqueeStyle,
		},
	} );
	const innerBlocksProps = useInnerBlocksProps(
		{ ref: setList, className: 'wp-block-simple-logo-gallery__list' },
		{
			allowedBlocks: ALLOWED_BLOCKS,
			orientation: 'horizontal',
			renderAppender: false,
		}
	);

	// WordPress reports each choice twice, and the second would be an undo step.
	const isHandled = useRef( false );
	const addFromLibrary = ( items ) => {
		if ( isHandled.current ) {
			return;
		}
		isHandled.current = true;
		window.queueMicrotask( () => {
			isHandled.current = false;
		} );

		const current = logoBlocks.map( ( block ) => ( {
			...( block.name === LOGO_BLOCK && block.attributes ),
			clientId: block.clientId,
		} ) );
		const blocks = logosFromMedia(
			items,
			current,
			( logo ) =>
				libraryWindow.isGiven( logo.clientId ) || isAttached( logo ),
			( logo ) => libraryWindow.hasShown( logo.clientId )
		).map( ( entry ) => {
			const { clientId: logoId, ...logo } = entry;
			const existing = logoBlocks.find(
				( block ) => block.clientId === logoId
			);
			if ( current.includes( entry ) ) {
				return existing;
			}
			return existing
				? { ...existing, attributes: logo }
				: createBlock( LOGO_BLOCK, logo );
		} );
		replaceInnerBlocks( clientId, blocks, false );

		const firstNew = blocks.find(
			( { clientId: logoId } ) =>
				! logoBlocks.some( ( block ) => block.clientId === logoId )
		);
		if ( firstNew ) {
			selectBlock( firstNew.clientId );
		}
	};

	const addLogos = ( selection ) => {
		const items = Array.from( selection );
		const isUpload = items.some(
			( item ) =>
				Object.prototype.toString.call( item ) === '[object File]'
		);
		return isUpload ? upload( items ) : addFromLibrary( items );
	};

	if ( ! hasLogos ) {
		return (
			<div { ...blockProps }>
				<MediaPlaceholder
					icon={ icon }
					labels={ {
						title: __(
							'Simple Logo Gallery',
							'simple-logo-gallery'
						),
						instructions: __(
							'Drag and drop logos, upload, or choose from your library.',
							'simple-logo-gallery'
						),
					} }
					onSelect={ addLogos }
					handleUpload={ false }
					onError={ onError }
					accept="image/*"
					allowedTypes={ [ 'image' ] }
					multiple
				/>
			</div>
		);
	}

	return (
		<MediaContext.Provider value={ media }>
			<BlockControls group="block">
				<JustifyContentControl
					allowedControls={ [ 'left', 'center', 'right' ] }
					value={ justification }
					onChange={ ( value ) =>
						setAttributes( {
							justification: value || 'center',
						} )
					}
				/>
			</BlockControls>
			{ isSelected && canAdd && (
				<BlockControls group="other">
					<MediaReplaceFlow
						name={ __( 'Add', 'simple-logo-gallery' ) }
						allowedTypes={ [ 'image' ] }
						accept="image/*"
						multiple
						mediaIds={ attachedIds }
						addToGallery={ attachedIds.length > 0 }
						handleUpload={ false }
						onSelect={ addLogos }
						variant="toolbar"
						renderToggle={ ( props ) => (
							<ToolbarButton
								{ ...props }
								disabled={ isLoadingMedia }
							/>
						) }
					/>
				</BlockControls>
			) }
			<InspectorControls>
				<PanelBody title={ __( 'Settings', 'simple-logo-gallery' ) }>
					<SelectControl
						label={ __( 'Layout', 'simple-logo-gallery' ) }
						help={ LAYOUT_HELP[ layout ] }
						value={ layout }
						options={ LAYOUTS }
						onChange={ ( value ) =>
							setAttributes( {
								layout: value,
								singleRow: value === 'row',
							} )
						}
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
					{ layout === 'marquee' && (
						<>
							<RangeControl
								label={ __( 'Speed', 'simple-logo-gallery' ) }
								help={ __(
									'Select another block to see the speed.',
									'simple-logo-gallery'
								) }
								value={ clampNumber( marqueeSpeedAttr, SPEED ) }
								onChange={ ( value ) =>
									setAttributes( {
										marqueeSpeed: clampNumber(
											value,
											SPEED
										),
									} )
								}
								min={ SPEED.min }
								max={ SPEED.max }
								step={ 5 }
								__next40pxDefaultSize
								__nextHasNoMarginBottom
							/>
							<ToggleControl
								label={ __(
									'Reverse direction',
									'simple-logo-gallery'
								) }
								checked={ marqueeReverse }
								onChange={ ( value ) =>
									setAttributes( { marqueeReverse: value } )
								}
								__nextHasNoMarginBottom
							/>
							<ToggleControl
								label={ __(
									'Show pause button',
									'simple-logo-gallery'
								) }
								help={ __(
									'Some people find it hard to read while something moves. The button lets them stop the logos.',
									'simple-logo-gallery'
								) }
								checked={ marqueePauseButton }
								onChange={ ( value ) =>
									setAttributes( {
										marqueePauseButton: value,
									} )
								}
								__nextHasNoMarginBottom
							/>
						</>
					) }
					<RangeControl
						label={ __( 'Size', 'simple-logo-gallery' ) }
						help={ __(
							'All logos look equally large, so some are taller or wider than others.',
							'simple-logo-gallery'
						) }
						value={ baseSize }
						onChange={ ( value ) =>
							setAttributes( {
								baseSize: clampNumber( value, SIZE ),
							} )
						}
						min={ SIZE.min }
						max={ SIZE.max }
						step={ 1 }
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
					<RangeControl
						label={ __(
							'Size on small screens',
							'simple-logo-gallery'
						) }
						help={
							typeof baseSizeMobile === 'number'
								? __(
										'For phones and other narrow screens.',
										'simple-logo-gallery'
									)
								: __(
										/* translators: Size is the name of the setting above. */
										'For phones and other narrow screens. Follows Size until you change it.',
										'simple-logo-gallery'
									)
						}
						value={
							typeof baseSizeMobile === 'number'
								? clampNumber(
										baseSizeMobile,
										SIZE,
										autoSmallSize
									)
								: undefined
						}
						initialPosition={ autoSmallSize }
						onChange={ ( value ) =>
							setAttributes( {
								baseSizeMobile:
									typeof value === 'number'
										? clampNumber( value, SIZE )
										: undefined,
							} )
						}
						min={ SIZE.min }
						max={ SIZE.max }
						step={ 1 }
						allowReset
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
					{ hasLinks && (
						<ToggleControl
							label={ __(
								'Open links in new tab',
								'simple-logo-gallery'
							) }
							checked={ linkTarget === '_blank' }
							onChange={ setNewTab }
							__nextHasNoMarginBottom
						/>
					) }
				</PanelBody>
			</InspectorControls>
			<InspectorControls
				group="dimensions"
				resetAllFilter={ ( values ) => ( { ...values, gap: NEW_GAP } ) }
			>
				<ToolsPanelItem
					label={ __( 'Block spacing', 'simple-logo-gallery' ) }
					hasValue={ () => gap !== NEW_GAP }
					onDeselect={ () => setAttributes( { gap: NEW_GAP } ) }
					isShownByDefault
					panelId={ clientId }
				>
					<RangeControl
						label={ __( 'Block spacing', 'simple-logo-gallery' ) }
						value={ gap }
						onChange={ ( value ) =>
							setAttributes( { gap: clampNumber( value, GAP ) } )
						}
						min={ GAP.min }
						max={ GAP.max }
						step={ 1 }
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
				</ToolsPanelItem>
			</InspectorControls>
			<DuotoneContext.Provider value={ setDuotone }>
				<div { ...blockProps }>
					{ isMarquee ? (
						<div
							ref={ setViewport }
							className="wp-block-simple-logo-gallery__viewport"
						>
							<div
								className="wp-block-simple-logo-gallery__track"
								// Previews are small and can show many galleries at
								// once, and a mouse cannot pause them.
								style={ isPreview ? { animation: 'none' } : {} }
							>
								<ScrollingContext.Provider
									value={ isScrolling }
								>
									<ul { ...innerBlocksProps } />
								</ScrollingContext.Provider>
								{ isScrolling && (
									<MarqueeCopies
										logoBlocks={ shownBlocks }
										list={ list }
										duotones={ duotones }
										repeat={
											marqueeStyle[
												'--slg-marquee-repeat'
											]
										}
									/>
								) }
							</div>
						</div>
					) : (
						<ul { ...innerBlocksProps } />
					) }
					{ isScrolling && marqueePauseButton && (
						<div
							className="wp-block-simple-logo-gallery__pause"
							aria-hidden="true"
						>
							<Icon icon={ pause } />
						</div>
					) }
				</div>
			</DuotoneContext.Provider>
		</MediaContext.Provider>
	);
}
