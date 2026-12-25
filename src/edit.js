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
} from '@wordpress/block-editor';
import {
	Button,
	PanelBody,
	RangeControl,
	TextControl,
	ToggleControl,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import Gallery from './gallery';
import icon from './icon';
import { measureLogos } from './measure';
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
	isMeasured,
	logosFromMedia,
	moveItem,
} from './utils';

/**
 * Measure logos that have no stored size yet and save the result.
 *
 * Runs for newly added logos and for blocks made with version 1, which
 * measured on the front end and stored nothing. The change is not an undo
 * step: the author didn't make it.
 *
 * @param {Array}                        logos         Logos attribute.
 * @param {(attributes: Object) => void} setAttributes Block attribute setter.
 */
function useLogoMeasurements( logos, setAttributes ) {
	const { __unstableMarkNextChangeAsNotPersistent: markNotPersistent } =
		useDispatch( blockEditorStore );
	const latest = useRef( logos );
	latest.current = logos;

	// URLs already tried, so a logo that can't be loaded isn't retried forever.
	const attempted = useRef( new Set() );

	const pending = logos
		.filter(
			( logo ) =>
				logo?.url &&
				! isMeasured( logo ) &&
				! attempted.current.has( logo.url )
		)
		.map( ( logo ) => logo.url );
	const pendingKey = pending.join( '\n' );

	useEffect( () => {
		if ( ! pendingKey ) {
			return;
		}
		const urls = pendingKey.split( '\n' );
		urls.forEach( ( url ) => attempted.current.add( url ) );

		let cancelled = false;
		measureLogos( urls ).then( ( results ) => {
			if ( cancelled ) {
				urls.forEach( ( url ) => attempted.current.delete( url ) );
				return;
			}
			let changed = false;
			const next = latest.current.map( ( logo ) => {
				const metrics = logo?.url && results.get( logo.url );
				if ( ! metrics || isMeasured( logo ) ) {
					return logo;
				}
				changed = true;
				return { ...logo, ...metrics };
			} );
			if ( changed ) {
				markNotPersistent?.();
				setAttributes( { logos: next } );
			}
		} );

		return () => {
			cancelled = true;
		};
	}, [ pendingKey, markNotPersistent, setAttributes ] );
}

/**
 * Drop the stored measurements so the logos are measured again.
 *
 * @param {Array} logos Logos attribute.
 * @return {Array} Logos without measurements.
 */
function withoutMeasurements( logos ) {
	return logos.map( ( { w, h, crop, dy, ...rest } ) => rest );
}

export default function Edit( { attributes, setAttributes } ) {
	const {
		logos: logosAttr,
		gap: gapAttr,
		baseSize: baseSizeAttr,
		baseSizeMobile,
		justification = 'center',
		singleRow = false,
		linkTarget = '',
	} = attributes;

	const logos = ( Array.isArray( logosAttr ) ? logosAttr : [] ).filter(
		( logo ) => logo && logo.url
	);
	const gap = clampNumber( gapAttr, MIN_GAP, MAX_GAP, DEFAULT_GAP );
	const baseSize = clampNumber(
		baseSizeAttr,
		MIN_SIZE,
		MAX_SIZE,
		DEFAULT_SIZE
	);
	const autoSmallSize = Math.round( baseSize * SMALL_SCREEN_RATIO );
	const hasLinks = logos.some( ( logo ) => logo.href );

	useLogoMeasurements( logos, setAttributes );

	const classes = [ `is-justified-${ justification }` ];
	if ( singleRow ) {
		classes.push( 'is-single-row' );
	}
	const blockProps = useBlockProps( {
		className: classes.join( ' ' ),
		style: getWrapperStyle( attributes ),
	} );

	const setLogos = ( next ) => setAttributes( { logos: next } );
	const onSelectMedia = ( media ) => {
		if ( media ) {
			setLogos( logosFromMedia( media, logos ) );
		}
	};
	const updateLogo = ( index, changes ) =>
		setLogos(
			logos.map( ( logo, i ) =>
				i === index ? { ...logo, ...changes } : logo
			)
		);

	if ( logos.length === 0 ) {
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
							value={ logos
								.map( ( logo ) => logo.id )
								.filter( Boolean ) }
							render={ ( { open } ) => (
								<ToolbarButton onClick={ open }>
									{ __(
										'Edit logos',
										'simple-logo-gallery'
									) }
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
				</PanelBody>
				<PanelBody
					title={ __( 'Logos', 'simple-logo-gallery' ) }
					initialOpen={ false }
				>
					<ul className="simple-logo-gallery-logo-list">
						{ logos.map( ( logo, index ) => {
							const name =
								logo.alt ||
								sprintf(
									/* translators: %d: position of the logo in the row. */
									__( 'Logo %d', 'simple-logo-gallery' ),
									index + 1
								);
							return (
								<li
									key={ `${ logo.id || logo.url }-${ index }` }
									className="simple-logo-gallery-logo-list__item"
								>
									<div className="simple-logo-gallery-logo-list__header">
										<span className="simple-logo-gallery-logo-list__thumb">
											<img src={ logo.url } alt="" />
										</span>
										<span className="simple-logo-gallery-logo-list__name">
											{ name }
										</span>
										<span className="simple-logo-gallery-logo-list__actions">
											<Button
												size="small"
												icon="arrow-up-alt2"
												label={ sprintf(
													/* translators: %s: logo name. */
													__(
														'Move %s earlier',
														'simple-logo-gallery'
													),
													name
												) }
												disabled={ index === 0 }
												accessibleWhenDisabled
												onClick={ () =>
													setLogos(
														moveItem(
															logos,
															index,
															index - 1
														)
													)
												}
											/>
											<Button
												size="small"
												icon="arrow-down-alt2"
												label={ sprintf(
													/* translators: %s: logo name. */
													__(
														'Move %s later',
														'simple-logo-gallery'
													),
													name
												) }
												disabled={
													index === logos.length - 1
												}
												accessibleWhenDisabled
												onClick={ () =>
													setLogos(
														moveItem(
															logos,
															index,
															index + 1
														)
													)
												}
											/>
											<Button
												size="small"
												icon="no-alt"
												label={ sprintf(
													/* translators: %s: logo name. */
													__(
														'Remove %s',
														'simple-logo-gallery'
													),
													name
												) }
												onClick={ () =>
													setLogos(
														logos.filter(
															( _, i ) =>
																i !== index
														)
													)
												}
											/>
										</span>
									</div>
									<TextControl
										label={ sprintf(
											/* translators: %s: logo name. */
											__(
												'Link for %s',
												'simple-logo-gallery'
											),
											name
										) }
										hideLabelFromVision
										type="url"
										placeholder={ __(
											'Link (optional)',
											'simple-logo-gallery'
										) }
										value={ logo.href || '' }
										onChange={ ( value ) =>
											updateLogo( index, {
												href: value.trim() || undefined,
											} )
										}
										__next40pxDefaultSize
										__nextHasNoMarginBottom
									/>
								</li>
							);
						} ) }
					</ul>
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
					<p className="description">
						{ __(
							'Alternative text comes from each image in the Media Library.',
							'simple-logo-gallery'
						) }
					</p>
					<Button
						variant="secondary"
						size="compact"
						onClick={ () =>
							setLogos( withoutMeasurements( logos ) )
						}
					>
						{ __( 'Measure logos again', 'simple-logo-gallery' ) }
					</Button>
				</PanelBody>
			</InspectorControls>
			<div { ...blockProps }>
				<Gallery logos={ logos } />
			</div>
		</>
	);
}
