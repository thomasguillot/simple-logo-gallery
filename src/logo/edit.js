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
import {
	PanelBody,
	Popover,
	ToolbarButton,
	ToolbarGroup,
} from '@wordpress/components';
import { useRegistry, useSelect } from '@wordpress/data';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import {
	getImageStyle,
	getItemStyle,
	hasCrop,
	isMeasured,
	isMediaOf,
	logoFromMedia,
} from '../utils';
import { useMeasurement } from './use-measurement';

const BLOCK = 'wp-block-simple-logo-gallery';

const getMediaQuery = ( id ) => [
	'postType',
	'attachment',
	id,
	{ context: 'view' },
];

/**
 * Say which alt text visitors get, and where to change it.
 *
 * @param {Object} props
 * @param {Object} props.attributes Block attributes.
 * @return {Element} The text.
 */
function AltText( { attributes } ) {
	const { id, url, alt } = attributes;
	const registry = useRegistry();
	const item = useSelect(
		( select ) =>
			id
				? select( 'core' )?.getEntityRecord( ...getMediaQuery( id ) )
				: undefined,
		[ id ]
	);

	// The media window changes an alt text without telling the editor, so read
	// it again each time a logo is selected or replaced.
	useEffect( () => {
		const query = getMediaQuery( id );
		if (
			registry
				.select( 'core' )
				?.hasFinishedResolution( 'getEntityRecord', query )
		) {
			registry
				.dispatch( 'core' )
				.invalidateResolution( 'getEntityRecord', query );
		}
	}, [ registry, id, alt ] );

	if ( isMediaOf( item, url ) ) {
		return (
			<p>
				{ item.alt_text
					? sprintf(
							/* translators: %s: alternative text of a logo. */
							__(
								'Alternative text: %s. Change it in the Media Library.',
								'simple-logo-gallery'
							),
							item.alt_text
						)
					: __(
							'No alternative text in the Media Library. Add it there so screen readers can name this logo.',
							'simple-logo-gallery'
						) }
			</p>
		);
	}

	return (
		<p>
			{ alt
				? sprintf(
						/* translators: %s: alternative text of a logo. */
						__( 'Alternative text: %s.', 'simple-logo-gallery' ),
						alt
					)
				: __(
						'No alternative text. Replace this logo with one from the Media Library to add it.',
						'simple-logo-gallery'
					) }
		</p>
	);
}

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
			<InspectorControls>
				<PanelBody>
					<AltText attributes={ attributes } />
				</PanelBody>
			</InspectorControls>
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
