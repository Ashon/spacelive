import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Wallpaper hosts load index.html from file://, where module scripts cannot be
// fetched. Inlining everything into one HTML file keeps the build portable.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'es2022' },
});
