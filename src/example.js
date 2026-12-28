/**
 * Internal dependencies
 */
import quillby from '../demo/logos/quillby.svg';
import kettle from '../demo/logos/kettle.svg';
import oddfellow from '../demo/logos/oddfellow.svg';
import marrow from '../demo/logos/marrow.svg';
import pinewave from '../demo/logos/pinewave.svg';
import tessel from '../demo/logos/tessel.svg';
import halfmoon from '../demo/logos/halfmoon.svg';
import nimbus from '../demo/logos/nimbus.svg';
import logoMetadata from './logo/block.json';

// The made-up logos of the demo with the sizes measured there, in an order that
// makes two rows of the same length.
const LOGOS = [
	[
		quillby,
		'Quillby',
		{ w: 0.819, h: 0.819, crop: [ 0.0409, 0.0409, 0.9182, 0.9182 ] },
	],
	[
		kettle,
		'Kettle',
		{ w: 4.543, h: 0.393, crop: [ 0.1797, 0.35, 0.65, 0.3 ], dy: -0.015 },
	],
	[
		oddfellow,
		'Oddfellow',
		{
			w: 1.453,
			h: 0.655,
			crop: [ 0.075, 0.2346, 0.85, 0.5308 ],
			dy: 0.064,
		},
	],
	[
		marrow,
		'Marrow',
		{ w: 1.859, h: 0.717, crop: [ 0.1658, 0.1733, 0.6684, 0.6533 ] },
	],
	[
		pinewave,
		'Pinewave',
		{
			w: 2.123,
			h: 0.445,
			crop: [ 0.1788, 0.3542, 0.6423, 0.2917 ],
			dy: 0.082,
		},
	],
	[
		tessel,
		'Tessel',
		{
			w: 0.753,
			h: 1.354,
			crop: [ 0.1444, 0.1313, 0.7111, 0.7188 ],
			dy: -0.065,
		},
	],
	[
		halfmoon,
		'Halfmoon',
		{ w: 2.599, h: 0.489, crop: [ 0.1435, 0.33, 0.7848, 0.34 ], dy: 0.042 },
	],
	[
		nimbus,
		'Nimbus',
		{ w: 2.693, h: 0.584, crop: [ 0.05, 0.1467, 0.55, 0.2067 ], dy: 0.136 },
	],
];

export default {
	attributes: { baseSize: 40, gap: 32 },
	innerBlocks: LOGOS.map( ( [ url, alt, metrics ] ) => ( {
		name: logoMetadata.name,
		attributes: { url, alt, ...metrics },
	} ) ),
};
