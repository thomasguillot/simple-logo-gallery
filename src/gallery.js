/**
 * Internal dependencies
 */
import { getImageStyle, getItemStyle, hasCrop, isMeasured } from './utils';

const BLOCK = 'wp-block-simple-logo-gallery';

/**
 * The logo list. Mirrors the markup simple_logo_gallery_render() prints, minus
 * the links, so the editor shows what the front end will.
 *
 * @param {Object} props
 * @param {Array}  props.logos Logos attribute.
 * @return {Element} The list.
 */
export default function Gallery( { logos } ) {
	return (
		// Safari drops list semantics from a list without markers; the role
		// puts them back.
		// eslint-disable-next-line jsx-a11y/no-redundant-roles
		<ul className={ `${ BLOCK }__list` } role="list">
			{ logos.map( ( logo, index ) => {
				const measured = isMeasured( logo );
				const classes = [ `${ BLOCK }__logo` ];
				if ( hasCrop( logo ) ) {
					classes.push( 'is-cropped' );
				}
				return (
					<li
						key={ `${ logo.id || logo.url }-${ index }` }
						className={ `${ BLOCK }__item${
							measured ? '' : ' is-unmeasured'
						}` }
						style={ getItemStyle( logo ) }
					>
						<span className={ classes.join( ' ' ) }>
							<img
								className={ `${ BLOCK }__image` }
								src={ logo.url }
								alt={ logo.alt || '' }
								style={ getImageStyle( logo ) }
								draggable={ false }
							/>
						</span>
					</li>
				);
			} ) }
		</ul>
	);
}
