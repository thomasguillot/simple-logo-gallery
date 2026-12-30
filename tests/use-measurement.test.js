// @vitest-environment jsdom

/**
 * External dependencies
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/**
 * WordPress dependencies
 */
import { createElement, createRoot, flushSync } from '@wordpress/element';

/**
 * Internal dependencies
 */
import { measureLogos } from '../src/measure';
import { useMeasurement } from '../src/logo/use-measurement';

const updateBlockAttributes = vi.hoisted( () => vi.fn() );
const getEntityRecord = vi.hoisted( () => vi.fn() );

vi.mock( '@wordpress/block-editor', () => ( { store: {} } ) );
vi.mock( '@wordpress/data', () => {
	const registry = {
		select: () => ( { getSettings: () => ( {} ) } ),
		dispatch: () => undefined,
	};
	return {
		resolveSelect: () => ( { getEntityRecord } ),
		useDispatch: () => ( { updateBlockAttributes } ),
		useRegistry: () => registry,
	};
} );
vi.mock( '../src/uploads', () => ( { MEASURING_TIME: 5000 } ) );
vi.mock( '../src/use-automatic-change', () => {
	const changeAutomatically = ( change ) => change();
	return { useAutomaticChange: () => changeAutomatically };
} );
vi.mock( '../src/measure', () => ( { measureLogos: vi.fn() } ) );

const METRICS = { w: 2, h: 0.5 };
let root;

function Logo( props ) {
	useMeasurement( 'logo', props );
	return null;
}

const render = ( attributes ) =>
	flushSync( () => root.render( createElement( Logo, attributes ) ) );

beforeEach( () => {
	vi.clearAllMocks();
	measureLogos.mockImplementation( ( [ url ] ) =>
		Promise.resolve( new Map( [ [ url, METRICS ] ] ) )
	);
	root = createRoot( document.createElement( 'div' ) );
} );

afterEach( () => root.unmount() );

it( 'measures a logo again once its size is cleared', async () => {
	render( { url: 'a.png' } );
	await vi.waitFor( () =>
		expect( updateBlockAttributes ).toHaveBeenCalledTimes( 1 )
	);

	render( { url: 'a.png', ...METRICS } );
	render( { url: 'a.png' } );
	await vi.waitFor( () =>
		expect( updateBlockAttributes ).toHaveBeenCalledTimes( 2 )
	);
	expect( updateBlockAttributes ).toHaveBeenLastCalledWith(
		'logo',
		expect.objectContaining( METRICS )
	);
} );

it( 'keeps the result when the logo renders again while it is measured', async () => {
	let finish;
	measureLogos.mockReturnValue(
		new Promise( ( resolve ) => ( finish = resolve ) )
	);
	render( { url: 'a.png' } );
	render( { url: 'a.png', alt: 'A' } );

	finish( new Map( [ [ 'a.png', METRICS ] ] ) );
	await vi.waitFor( () =>
		expect( updateBlockAttributes ).toHaveBeenCalledTimes( 1 )
	);
} );

it( 'measures the whole file of a logo saved in a smaller size', async () => {
	const url = 'https://example.org/a-150x150.png';
	const full = 'https://example.org/a.png';
	getEntityRecord.mockResolvedValue( { source_url: full } );
	render( { id: 1, url } );
	await vi.waitFor( () =>
		expect( updateBlockAttributes ).toHaveBeenCalledWith(
			'logo',
			expect.objectContaining( { ...METRICS, url: full } )
		)
	);
	expect( measureLogos ).toHaveBeenCalledWith( [ full ] );
} );

it( 'measures the saved file when the Media Library has no other', async () => {
	const url = 'https://example.org/a-150x150.png';
	getEntityRecord.mockRejectedValue( new Error( 'Not found' ) );
	render( { id: 1, url } );
	await vi.waitFor( () =>
		expect( measureLogos ).toHaveBeenCalledWith( [ url ] )
	);
} );
