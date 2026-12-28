/**
 * WordPress dependencies
 */
const config = require( '@wordpress/scripts/config/webpack.config' );

/**
 * External dependencies
 */
const path = require( 'path' );
const { optimize } = require( 'svgo' );

const logos = path.join( __dirname, 'demo', 'logos' );

// The logos of the example go into the script as short data addresses: no file
// to find, and no request. The rule of @wordpress/scripts would add a React
// component for each of them.
module.exports = {
	...config,
	module: {
		...config.module,
		rules: [
			...config.module.rules.map( ( rule ) =>
				String( rule.test ) === String( /\.svg$/ )
					? { ...rule, exclude: logos }
					: rule
			),
			{
				test: /\.svg$/,
				include: logos,
				type: 'asset/inline',
				generator: {
					dataUrl: ( content ) =>
						`data:image/svg+xml,${ optimize( content.toString(), {
							floatPrecision: 1,
							plugins: [
								{
									name: 'preset-default',
									params: {
										overrides: {
											convertPathData: {
												// Makes svgo 3 stop with an error.
												curveSmoothShorthands: false,
											},
										},
									},
								},
							],
						} )
							.data.replace( /"/g, "'" )
							.replace( /[%#<>]/g, encodeURIComponent ) }`,
				},
			},
		],
	},
};
