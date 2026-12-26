/**
 * WordPress dependencies
 */
import {
	BlockControls,
	InspectorControls,
	JustifyContentControl,
	MediaPlaceholder,
	MediaUpload,
	MediaUploadCheck,
	store as blockEditorStore,
	useBlockProps,
	useInnerBlocksProps,
} from '@wordpress/block-editor';
import { createBlock } from '@wordpress/blocks';
import {
	Button,
	PanelBody,
	RangeControl,
	Spinner,
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
	// Core's own blocks use these two for a choice between a few layouts;
	// there is no stable equivalent yet.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToggleGroupControl as ToggleGroupControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
} from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal dependencies
 */
import icon from './icon';
import {
	DEFAULT_GAP,
	DEFAULT_MARQUEE_SPEED,
	DEFAULT_SIZE,
	MAX_GAP,
	MAX_MARQUEE_SPEED,
	MAX_SIZE,
	MIN_GAP,
	MIN_MARQUEE_SPEED,
	MIN_SIZE,
	SMALL_SCREEN_RATIO,
	addUploadedLogos,
	clampNumber,
	getLayout,
	getWrapperStyle,
	logosFromMedia,
} from './utils';

const LOGO_BLOCK = 'simple-logo-gallery/logo';
const ALLOWED_BLOCKS = [ LOGO_BLOCK ];

const LAYOUT_HELP = {
	wrap: __(
		'Logos wrap onto balanced rows when they run out of room.',
		'simple-logo-gallery'
	),
	row: __(
		'Logos shrink to fit instead of wrapping.',
		'simple-logo-gallery'
	),
	marquee: __(
		'Logos scroll in a loop on the site. Visitors can pause them with a control below the logos, or by pointing at them. They stay still here so you can edit them, and for visitors who ask for reduced motion.',
		'simple-logo-gallery'
	),
};

const toBlocks = ( logos ) =>
	logos.map( ( logo ) => createBlock( LOGO_BLOCK, logo ) );

export default function Edit( { attributes, setAttributes, clientId } ) {
	const {
		logos: legacyLogos,
		gap: gapAttr,
		baseSize: baseSizeAttr,
		baseSizeMobile,
		justification = 'center',
		marqueeSpeed: marqueeSpeedAttr,
		marqueeReverse = false,
		linkTarget = '',
	} = attributes;
	const layout = getLayout( attributes );

	const logoBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks( clientId ),
		[ clientId ]
	);
	const { getBlocks } = useSelect( blockEditorStore );
	const { createErrorNotice } = useDispatch( noticesStore );
	const [ pendingUploads, setPendingUploads ] = useState( 0 );
	const {
		replaceInnerBlocks,
		updateBlockAttributes,
		__unstableMarkNextChangeAsNotPersistent: markNotPersistent,
	} = useDispatch( blockEditorStore );

	// Version 1 kept the logos in an attribute. Turn them into inner blocks
	// the first time such a block is opened.
	const hasLegacyLogos =
		Array.isArray( legacyLogos ) && legacyLogos.length > 0;
	useEffect( () => {
		if ( ! hasLegacyLogos ) {
			return;
		}
		markNotPersistent?.();
		replaceInnerBlocks(
			clientId,
			toBlocks(
				legacyLogos
					.filter( ( logo ) => logo && logo.url )
					.map( ( { id, url, alt } ) => ( { id, url, alt } ) )
			),
			false
		);
		markNotPersistent?.();
		setAttributes( { logos: [] } );
		// Runs once per legacy block: clearing the attribute ends it.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ hasLegacyLogos ] );

	const gap = clampNumber( gapAttr, MIN_GAP, MAX_GAP, DEFAULT_GAP );
	const baseSize = clampNumber(
		baseSizeAttr,
		MIN_SIZE,
		MAX_SIZE,
		DEFAULT_SIZE
	);
	const autoSmallSize = Math.round( baseSize * SMALL_SCREEN_RATIO );
	const hasLogos = logoBlocks.length > 0 || hasLegacyLogos;
	const hasLinks = logoBlocks.some( ( block ) => block.attributes.href );

	// The marquee only runs on the site. Here its logos stay still, in the
	// wrapping layout, so each one can be selected and edited.
	const classes = [ `is-justified-${ justification }` ];
	if ( layout === 'row' ) {
		classes.push( 'is-single-row' );
	}
	const blockProps = useBlockProps( {
		className: classes.join( ' ' ),
		style: {
			...getWrapperStyle( attributes ),
			'--slg-count': logoBlocks.length,
		},
	} );
	const innerBlocksProps = useInnerBlocksProps(
		{ className: 'wp-block-simple-logo-gallery__list' },
		{
			allowedBlocks: ALLOWED_BLOCKS,
			orientation: 'horizontal',
			renderAppender: false,
		}
	);

	const onSelectMedia = ( media ) => {
		if ( ! media ) {
			return;
		}
		replaceInnerBlocks(
			clientId,
			toBlocks(
				logosFromMedia(
					media,
					logoBlocks.map( ( block ) => block.attributes )
				)
			),
			false
		);
	};

	// Uploads go on after the first logo has replaced the placeholder, so read
	// the current logos on each call.
	const onSelectInPlaceholder = ( media ) => {
		const blocks = getBlocks( clientId );
		const current = blocks.map( ( block ) => block.attributes );
		const next = addUploadedLogos( media, current );
		if ( next === current ) {
			return;
		}
		setPendingUploads( 0 );
		replaceInnerBlocks(
			clientId,
			next.map(
				( logo ) =>
					blocks.find( ( block ) => block.attributes === logo ) ||
					createBlock( LOGO_BLOCK, logo )
			),
			false
		);
	};

	const onUploadError = ( error ) => {
		setPendingUploads( ( count ) => Math.max( 0, count - 1 ) );
		createErrorNotice( error?.message || error, { type: 'snackbar' } );
	};

	const measureAgain = () =>
		updateBlockAttributes(
			logoBlocks.map( ( block ) => block.clientId ),
			{ w: undefined, h: undefined, crop: undefined, dy: undefined }
		);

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
					onSelect={ onSelectInPlaceholder }
					onFilesPreUpload={ ( files ) =>
						setPendingUploads( ( count ) => count + files.length )
					}
					onError={ onUploadError }
					accept="image/*"
					allowedTypes={ [ 'image' ] }
					multiple
				>
					{ pendingUploads > 0 && <Spinner /> }
				</MediaPlaceholder>
			</div>
		);
	}

	return (
		<>
			{ layout !== 'marquee' && (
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
			) }
			<BlockControls group="other">
				<ToolbarGroup>
					<MediaUploadCheck>
						<MediaUpload
							onSelect={ onSelectMedia }
							allowedTypes={ [ 'image' ] }
							multiple
							gallery
							value={ logoBlocks
								.map( ( block ) => block.attributes.id )
								.filter( Boolean ) }
							render={ ( { open } ) => (
								<ToolbarButton onClick={ open }>
									{ __( 'Add logos', 'simple-logo-gallery' ) }
								</ToolbarButton>
							) }
						/>
					</MediaUploadCheck>
				</ToolbarGroup>
			</BlockControls>
			<InspectorControls>
				<PanelBody title={ __( 'Layout', 'simple-logo-gallery' ) }>
					<ToggleGroupControl
						label={ __( 'Layout', 'simple-logo-gallery' ) }
						help={ LAYOUT_HELP[ layout ] }
						value={ layout }
						onChange={ ( value ) =>
							setAttributes( {
								layout: value,
								singleRow: value === 'row',
							} )
						}
						isBlock
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					>
						<ToggleGroupControlOption
							value="wrap"
							label={ __( 'Wrap', 'simple-logo-gallery' ) }
						/>
						<ToggleGroupControlOption
							value="row"
							label={ __( 'One row', 'simple-logo-gallery' ) }
						/>
						<ToggleGroupControlOption
							value="marquee"
							label={ __( 'Marquee', 'simple-logo-gallery' ) }
						/>
					</ToggleGroupControl>
					{ layout === 'marquee' && (
						<>
							<RangeControl
								label={ __( 'Speed', 'simple-logo-gallery' ) }
								help={ __(
									'About this many pixels per second.',
									'simple-logo-gallery'
								) }
								value={ clampNumber(
									marqueeSpeedAttr,
									MIN_MARQUEE_SPEED,
									MAX_MARQUEE_SPEED,
									DEFAULT_MARQUEE_SPEED
								) }
								onChange={ ( value ) =>
									setAttributes( {
										marqueeSpeed: clampNumber(
											value,
											MIN_MARQUEE_SPEED,
											MAX_MARQUEE_SPEED,
											DEFAULT_MARQUEE_SPEED
										),
									} )
								}
								min={ MIN_MARQUEE_SPEED }
								max={ MAX_MARQUEE_SPEED }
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
						</>
					) }
					<RangeControl
						label={ __( 'Size', 'simple-logo-gallery' ) }
						value={ baseSize }
						onChange={ ( value ) =>
							setAttributes( {
								baseSize: clampNumber(
									value,
									MIN_SIZE,
									MAX_SIZE,
									DEFAULT_SIZE
								),
							} )
						}
						min={ MIN_SIZE }
						max={ MAX_SIZE }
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
										MIN_SIZE,
										MAX_SIZE,
										autoSmallSize
									)
								: undefined
						}
						initialPosition={ autoSmallSize }
						onChange={ ( value ) =>
							setAttributes( {
								baseSizeMobile:
									typeof value === 'number'
										? clampNumber(
												value,
												MIN_SIZE,
												MAX_SIZE,
												autoSmallSize
											)
										: undefined,
							} )
						}
						min={ MIN_SIZE }
						max={ MAX_SIZE }
						step={ 1 }
						allowReset
						__next40pxDefaultSize
						__nextHasNoMarginBottom
					/>
					<RangeControl
						label={ __( 'Spacing', 'simple-logo-gallery' ) }
						value={ gap }
						onChange={ ( value ) =>
							setAttributes( {
								gap: clampNumber(
									value,
									MIN_GAP,
									MAX_GAP,
									DEFAULT_GAP
								),
							} )
						}
						min={ MIN_GAP }
						max={ MAX_GAP }
						step={ 1 }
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
				</PanelBody>
				<PanelBody
					title={ __( 'Logos', 'simple-logo-gallery' ) }
					initialOpen={ false }
				>
					<p>
						{ __(
							'Select a logo to move, link, replace or remove it. Alternative text comes from each image in the Media Library.',
							'simple-logo-gallery'
						) }
					</p>
					<Button
						variant="secondary"
						size="compact"
						onClick={ measureAgain }
					>
						{ __( 'Measure logos again', 'simple-logo-gallery' ) }
					</Button>
				</PanelBody>
			</InspectorControls>
			<div { ...blockProps }>
				<ul { ...innerBlocksProps } />
			</div>
		</>
	);
}
