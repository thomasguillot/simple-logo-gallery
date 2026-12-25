/**
 * WordPress dependencies
 */
import { SVG, Path, Circle } from '@wordpress/primitives';

// Two logos, stacked the way the core Gallery icon stacks two images, and
// drawn on the same grid and line weight as the core Site Logo icon.
export default (
	<SVG
		viewBox="0 0 24 24"
		xmlns="http://www.w3.org/2000/svg"
		style={ { fill: 'none' } }
		stroke="currentColor"
		strokeWidth="1.5"
		strokeLinejoin="round"
	>
		<Circle cx="10" cy="10" r="5.25" />
		<Path d="M4.98 11.56 7.62 10l2.74.97 2.36-1.69s1.58.66 2.5 1.32" />
		{ /* The logo behind, cut back along the front one's curve. */ }
		<Path
			fill="currentColor"
			stroke="none"
			d="M17.44 9.09A6 6 0 1 1 9.09 17.44A7.5 7.5 0 0 0 11.08 17.42A4.5 4.5 0 0 0 17.42 11.08A7.5 7.5 0 0 0 17.44 9.09Z"
		/>
	</SVG>
);
