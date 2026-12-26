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
 * Load the Media Library items of a gallery's logos, again when they are
 * already there: the media window changes them without telling the editor.
 *
 * @param {Object}   registry Data registry.
 * @param {number[]} ids      Attachment IDs.
 */
export function loadMedia( registry, ids ) {
	if ( ! ids.length ) {
		return;
	}
	const query = [
		'postType',
		'attachment',
		{ include: ids, per_page: -1, context: 'view' },
	];
	registry
		.dispatch( 'core' )
		.invalidateResolution( 'getEntityRecords', query );
	registry.select( 'core' ).getEntityRecords( ...query );
}
