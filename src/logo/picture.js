/**
 * WordPress dependencies
 */
import { Spinner } from '@wordpress/components';

/**
 * Internal dependencies
 */
import { getImageStyle, hasCrop } from '../utils';

const BLOCK = 'wp-block-simple-logo-gallery';

/**
 * The image of a logo in its box, with a spinner while it uploads.
 *
 * @param {Object} props
 * @param {Object} props.logo Logo attributes.
 * @param {string} props.alt  Alternative text.
 * @return {Element} The image.
 */
export function LogoPicture( { logo, alt = '' } ) {
	return (
		<>
			<span
				className={ `${ BLOCK }__logo${
					hasCrop( logo ) ? ' is-cropped' : ''
				}` }
			>
				<img
					className={ `${ BLOCK }__image` }
					src={ logo.url }
					alt={ alt }
					style={ getImageStyle( logo ) }
					draggable={ false }
				/>
			</span>
			{ logo.isUploading && <Spinner /> }
		</>
	);
}
