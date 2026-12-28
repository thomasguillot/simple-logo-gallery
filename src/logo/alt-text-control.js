/**
 * WordPress dependencies
 */
import {
	ExternalLink,
	TextareaControl,
	// The settings of core's Image block use these two; there is no stable
	// equivalent yet.
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToolsPanel as ToolsPanel,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToolsPanelItem as ToolsPanelItem,
} from '@wordpress/components';
import { __ } from '@wordpress/i18n';

/**
 * Edit the alternative text of a logo, as core's Image block does.
 *
 * @param {Object}                  props
 * @param {string}                  props.value    The text.
 * @param {boolean}                 props.isLinked Whether the logo has a link.
 * @param {(value: string) => void} props.onChange Called with the new text.
 * @return {Element} The setting.
 */
export function AltTextControl( { value, isLinked, onChange } ) {
	const clear = () => onChange( '' );
	let note = __( 'Leave empty if decorative.', 'simple-logo-gallery' );
	if ( isLinked ) {
		note = value.trim()
			? ''
			: __(
					'If you leave it empty, screen readers read the title of the image or its file name.',
					'simple-logo-gallery'
				);
	}

	return (
		<ToolsPanel
			label={ __( 'Media', 'simple-logo-gallery' ) }
			resetAll={ clear }
		>
			<ToolsPanelItem
				label={ __( 'Alternative text', 'simple-logo-gallery' ) }
				hasValue={ () => !! value }
				onDeselect={ clear }
				isShownByDefault
			>
				<TextareaControl
					label={ __( 'Alternative text', 'simple-logo-gallery' ) }
					value={ value }
					onChange={ onChange }
					help={
						<>
							<ExternalLink
								href={ __(
									// translators: Localized tutorial, if one exists. W3C Web Accessibility Initiative link has list of existing translations.
									'https://www.w3.org/WAI/tutorials/images/decision-tree/',
									'simple-logo-gallery'
								) }
							>
								{ __(
									'Describe the purpose of the image.',
									'simple-logo-gallery'
								) }
							</ExternalLink>
							{ note && (
								<>
									<br />
									{ note }
								</>
							) }
						</>
					}
				/>
			</ToolsPanelItem>
		</ToolsPanel>
	);
}
