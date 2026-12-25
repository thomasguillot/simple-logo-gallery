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
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import icon from './icon';
import {
	DEFAULT_GAP,
	DEFAULT_SIZE,
	MAX_GAP,
	MAX_SIZE,
	MIN_GAP,
	MIN_SIZE,
	SMALL_SCREEN_RATIO,
	clampNumber,
	getWrapperStyle,
	logosFromMedia,
} from './utils';

const LOGO_BLOCK = 'simple-logo-gallery/logo';
const ALLOWED_BLOCKS = [ LOGO_BLOCK ];

const toBlocks = ( logos ) =>
	logos.map( ( logo ) => createBlock( LOGO_BLOCK, logo ) );

export default function Edit( { attributes, setAttributes, clientId } ) {
	const {
		logos: legacyLogos,
		gap: gapAttr,
		baseSize: baseSizeAttr,
		baseSizeMobile,
		justification = 'center',
		singleRow = false,
		linkTarget = '',
	} = attributes;

	const logoBlocks = useSelect(
		( select ) => select( blockEditorStore ).getBlocks( clientId ),
		[ clientId ]
	);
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

	const classes = [ `is-justified-${ justification }` ];
	if ( singleRow ) {
		classes.push( 'is-single-row' );
	}
	const blockProps = useBlockProps( {
		className: classes.join( ' ' ),
		style: getWrapperStyle( attributes ),
	} );
	const innerBlocksProps = useInnerBlocksProps(
		{ className: 'wp-block-simple-logo-gallery__list' },
		{
			allowedBlocks: ALLOWED_BLOCKS,
			orientation: 'horizontal',
			renderAppender: false,
		}
	);

	// The Media Library returns the whole selection, in order. Logos that
	// were already in the block keep their link and measurement.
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
					onSelect={ onSelectMedia }
					accept="image/*"
					allowedTypes={ [ 'image' ] }
					multiple
				/>
			</div>
		);
	}

	return (
		<>
			<BlockControls group="block">
				<JustifyContentControl
					allowedControls={ [ 'left', 'center', 'right' ] }
					value={ justification }
					onChange={ ( value ) =>
						setAttributes( { justification: value || 'center' } )
					}
				/>
			</BlockControls>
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
					<ToggleControl
						label={ __( 'Keep on one row', 'simple-logo-gallery' ) }
						help={
							singleRow
								? __(
										'Logos shrink to fit instead of wrapping.',
										'simple-logo-gallery'
									)
								: __(
										'Logos wrap onto balanced rows when they run out of room.',
										'simple-logo-gallery'
									)
						}
						checked={ singleRow }
						onChange={ ( value ) =>
							setAttributes( { singleRow: value } )
						}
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
