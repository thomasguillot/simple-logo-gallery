import { defineConfig } from 'astro/config';

export default defineConfig( {
	// The page imports the block's stylesheet from the plugin's src/ folder.
	vite: { server: { fs: { allow: [ '..' ] } } },
} );
