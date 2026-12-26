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
