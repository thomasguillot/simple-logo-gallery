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
	BaseControl,
	Button,
	Icon,
	PanelBody,
	RangeControl,
	SelectControl,
	Spinner,
	ToggleControl,
	ToolbarButton,
	useBaseControlProps,
	// The panel of core that this goes into has no stable equivalent yet.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToolsPanelItem as ToolsPanelItem,
} from '@wordpress/components';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
import { useCallback, useEffect, useMemo, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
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
	useReducedMotion,
	useStillRow,
} from './marquee';
import { measureLogos } from './measure';
import { MediaContext, getMediaListQuery, loadMedia } from './media';
import { useAutomaticChange } from './use-automatic-change';
import { useLogoDrop } from './use-logo-drop';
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
	isFromPixels,
	isMediaOf,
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
		'Logos wrap onto balanced rows when they run out of room.',
		'simple-logo-gallery'
	),
	row: __(
		'Logos shrink to fit instead of wrapping. Best with a few logos.',
		'simple-logo-gallery'
	),
	marquee: __(
		'Logos scroll in a loop. It stands still while you edit it.',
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
	const hasPauseButton = isMarquee && marqueePauseButton;
	const [ viewport, setViewport ] = useState( null );
	const [ list, setList ] = useState( null );
	// The first one with a color wins, as in the stylesheet of WordPress.
	const palettes = useSettings(
		'color.palette.custom',
		'color.palette.theme',
		'color.palette.default'
	);
	const isPreview = useSelect(
		( select ) => !! select( blockEditorStore ).getSettings().isPreviewMode,
		[]
	);

	const logoBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks( clientId ),
		[ clientId ]
	);
	const isReduced = useReducedMotion();
	const isInLine = isMarquee && logoBlocks.length > 0 && ! isReduced;
	const marqueeStyle = isInLine
		? getMarqueeStyle(
				attributes,
				logoBlocks.map( ( block ) => block.attributes )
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
	const [ hasFiles, setHasFiles ] = useState( false );
	const isStill = useStillRow(
		isInLine ? viewport : null,
		clientId,
		LOGO_BLOCK,
		[ ...Object.values( marqueeStyle ), marqueeReverse ].join(),
		hasFiles
	);
	const isScrolling = isInLine && ! isStill;
	const { upload, onError, isUploading } = useUploads( clientId, LOGO_BLOCK );
	useLogoDrop( {
		clientId,
		area: isInLine ? viewport : list,
		logoName: LOGO_BLOCK,
		upload,
		onFiles: setHasFiles,
	} );
	const { getBlocks } = useSelect( blockEditorStore );
	const { createErrorNotice, createSuccessNotice } =
		useDispatch( noticesStore );
	const { replaceInnerBlocks, selectBlock, updateBlockAttributes } =
		useDispatch( blockEditorStore );
	const registry = useRegistry();
	const changeAutomatically = useAutomaticChange( clientId );
	const measureControl = useBaseControlProps( {
		help: __(
			"Use this after replacing a logo's file in the Media Library.",
			'simple-logo-gallery'
		),
	} );

	// Version 1 kept the logos in an attribute. Turn them into inner blocks
	// the first time such a block is opened.
	const hasLegacyLogos =
		Array.isArray( legacyLogos ) && legacyLogos.length > 0;
	useEffect( () => {
		if ( ! hasLegacyLogos ) {
			return;
		}
		const blocks = toBlocks(
			legacyLogos
				.filter( ( logo ) => logo && logo.url )
				.map( ( { id, url, alt } ) => ( { id, url, alt } ) )
		);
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
	const attachedIds = logoBlocks
		.filter( ( block ) => isAttached( block.attributes ) )
		.map( ( block ) => block.attributes.id );

	const gap = clampNumber( gapAttr, GAP );
	const baseSize = clampNumber( baseSizeAttr, SIZE );
	const autoSmallSize = Math.round( baseSize * SMALL_SCREEN_RATIO );
	const hasLogos = logoBlocks.length > 0 || hasLegacyLogos;
	const hasLinks = logoBlocks.some( ( block ) => block.attributes.href );

	const classes = [ `is-justified-${ justification }` ];
	if ( layout === 'row' ) {
		classes.push( 'is-single-row' );
	}
	if ( isInLine ) {
		classes.push( 'is-layout-marquee' );
		if ( marqueeReverse ) {
			classes.push( 'is-marquee-reverse' );
		}
	}
	// A press that moves a little would drag the block instead of selecting it.
	// What scrolls can be dragged once a click has made it stand still.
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

	const addFromLibrary = ( items ) => {
		const blocks = logosFromMedia(
			items,
			logoBlocks.map( ( block ) => ( {
				...block.attributes,
				clientId: block.clientId,
			} ) ),
			isAttached
		).map( ( { clientId: logoId, ...logo } ) => {
			const existing = logoBlocks.find(
				( block ) => block.clientId === logoId
			);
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

	const measureAgain = async () => {
		// The site prints the file the Media Library has now, which an edit
		// there renames. The store keeps the items as they were loaded, so ask
		// with a query it has not seen.
		const items = mediaIds.length
			? await registry
					.resolveSelect( 'core' )
					.getEntityRecords( 'postType', 'attachment', {
						...getMediaListQuery( mediaIds )[ 2 ],
						requested: Date.now(),
					} )
					.catch( () => [] )
			: [];
		const targets = logoBlocks.map(
			( { clientId: logoId, attributes: logo } ) => {
				const item = items?.find( ( { id } ) => id === logo.id );
				return {
					logoId,
					logo,
					url: isMediaOf( item, logo.url )
						? item.source_url
						: logo.url,
				};
			}
		);
		const results = await measureLogos(
			targets.map( ( { url } ) => url ),
			new Set(
				targets
					.filter(
						( { logo, url } ) =>
							url === logo.url && isFromPixels( logo )
					)
					.map( ( { url } ) => url )
			)
		);
		// Logos can be replaced or removed while they are measured.
		const measured = getBlocks( clientId ).flatMap( ( block ) => {
			const target = targets.find(
				( { logoId, logo } ) =>
					logoId === block.clientId &&
					logo.url === block.attributes.url
			);
			return target && results.has( target.url )
				? [ { logoId: block.clientId, url: target.url } ]
				: [];
		} );

		registry.batch( () => {
			measured.forEach( ( { logoId, url } ) => {
				const metrics = results.get( url );
				if ( metrics ) {
					updateBlockAttributes( logoId, {
						url,
						crop: undefined,
						dy: undefined,
						...metrics,
					} );
				}
			} );
		} );

		const failures = measured.filter(
			( { url } ) => ! results.get( url )
		).length;
		if ( failures ) {
			createErrorNotice(
				sprintf(
					/* translators: %d: number of logos. */
					_n(
						'%d logo could not be measured. Its size has not changed.',
						'%d logos could not be measured. Their sizes have not changed.',
						failures,
						'simple-logo-gallery'
					),
					failures
				),
				{ type: 'snackbar' }
			);
		} else if ( measured.length ) {
			createSuccessNotice(
				__( 'Logos measured.', 'simple-logo-gallery' ),
				{ type: 'snackbar' }
			);
		}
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
				>
					{ isUploading && <Spinner /> }
				</MediaPlaceholder>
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
			{ isSelected && (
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
									'About this many pixels per second.',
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
									'Some visitors cannot read or use a page while something on it keeps moving. Accessibility rules such as WCAG 2.2.2 ask for a way to stop it.',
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
										'Used on screens up to 600px wide.',
										'simple-logo-gallery'
									)
								: sprintf(
										/* translators: %d: size in pixels. */
										__(
											'Used on screens up to 600px wide. Automatic: %dpx.',
											'simple-logo-gallery'
										),
										autoSmallSize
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
								'Open links in a new tab',
								'simple-logo-gallery'
							) }
							checked={ linkTarget === '_blank' }
							onChange={ ( value ) =>
								setAttributes( {
									linkTarget: value ? '_blank' : '',
								} )
							}
							__nextHasNoMarginBottom
						/>
					) }
					<BaseControl
						{ ...measureControl.baseControlProps }
						__nextHasNoMarginBottom
					>
						<Button
							{ ...measureControl.controlProps }
							variant="secondary"
							size="compact"
							onClick={ measureAgain }
						>
							{ __(
								'Measure logos again',
								'simple-logo-gallery'
							) }
						</Button>
					</BaseControl>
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
								style={ {
									animationName: isPreview
										? 'none'
										: undefined,
									animationPlayState: isStill
										? 'paused'
										: undefined,
								} }
							>
								<ScrollingContext.Provider
									value={ isScrolling }
								>
									<ul { ...innerBlocksProps } />
								</ScrollingContext.Provider>
								{ isInLine && (
									<MarqueeCopies
										logoBlocks={ logoBlocks }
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
					{ hasPauseButton && (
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
