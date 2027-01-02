/**
 * WordPress dependencies
 */
import { createContext } from '@wordpress/element';

/** The Media Library items of a gallery's logos, for the logos in it. */
export const MediaContext = createContext( { items: [] } );

/**
 * Arguments that select a logo's Media Library item. Everything that reads or
 * loads an item uses the same context, because the editor keeps each apart.
 *
 * @param {number} id Attachment ID.
 * @return {Array} Arguments for getEntityRecord().
 */
export const getMediaQuery = ( id ) => [
	'postType',
	'attachment',
	id,
	{ context: 'view' },
];

/**
 * Arguments that select the items of all logos at once, for getEntityRecords().
 *
 * @param {number[]} ids Attachment IDs.
 * @return {Array} The arguments.
 */
export const getMediaListQuery = ( ids ) => [
	'postType',
	'attachment',
	{ include: ids, per_page: -1, context: 'view' },
];
