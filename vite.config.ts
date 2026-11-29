import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { pwa } from './build/pwa';

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'single' ? false : 'public',
  plugins: mode === 'single' ? [viteSingleFile()] : [pwa(mode !== 'wechat')],
  build: {
    outDir:
      mode === 'single'
        ? 'dist-single'
        : mode === 'wechat'
          ? 'dist-wechat'
          : 'dist',
  },
}));
