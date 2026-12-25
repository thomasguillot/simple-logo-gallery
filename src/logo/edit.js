/**
 * WordPress dependencies
 */
import {
	BlockControls,
	// The stable LinkControl export is newer than the oldest WordPress
	// version this plugin supports.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalLinkControl as LinkControl,
	MediaReplaceFlow,
	store as blockEditorStore,
	useBlockProps,
} from '@wordpress/block-editor';
import { Popover, ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { measureLogos } from '../measure';
import {
	getImageStyle,
	getItemStyle,
	hasCrop,
	isMeasured,
	logoFromMedia,
} from '../utils';

const BLOCK = 'wp-block-simple-logo-gallery';

/**
 * Measure a logo that has no stored size yet and save the result.
 *
 * Runs for a newly added or replaced logo, and for logos converted from a
 * version 1 block. The change is not an undo step: the author didn't make it.
 *
 * @param {Object}                       attributes    Block attributes.
 * @param {(attributes: Object) => void} setAttributes Block attribute setter.
 */
function useMeasurement( attributes, setAttributes ) {
	const { __unstableMarkNextChangeAsNotPersistent: markNotPersistent } =
		useDispatch( blockEditorStore );

	// URLs already tried, so a logo that can't be loaded isn't retried forever.
	const attempted = useRef( new Set() );
	const { url } = attributes;
	const needsMeasuring =
		!! url && ! isMeasured( attributes ) && ! attempted.current.has( url );

	useEffect( () => {
		if ( ! needsMeasuring ) {
			return;
		}
		attempted.current.add( url );

		let cancelled = false;
		measureLogos( [ url ] ).then( ( results ) => {
			if ( cancelled ) {
				attempted.current.delete( url );
				return;
			}
			const metrics = results.get( url );
			if ( metrics ) {
				markNotPersistent?.();
				// Clear what a new measurement doesn't set.
				setAttributes( {
					crop: undefined,
					dy: undefined,
					...metrics,
				} );
			}
		} );

		return () => {
			cancelled = true;
		};
	}, [ needsMeasuring, url, markNotPersistent, setAttributes ] );
}

export default function LogoEdit( { attributes, setAttributes, isSelected } ) {
	const { id, url, alt, href } = attributes;
	const [ isEditingLink, setIsEditingLink ] = useState( false );
	const [ linkAnchor, setLinkAnchor ] = useState( null );

	useMeasurement( attributes, setAttributes );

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
