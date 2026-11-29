import type { Plugin } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
export function pwa(offline = true): Plugin {
  return {
    name: 'hum-local-shell',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'link',
          attrs: { rel: 'manifest', href: './manifest.webmanifest' },
          injectTo: 'head',
        },
        {
          tag: 'meta',
          attrs: { name: 'theme-color', content: '#000000' },
          injectTo: 'head',
        },
      ];
    },
    generateBundle(_options, bundle) {
      if (!offline) return;
      const assets = Object.keys(bundle).filter((name) =>
        /\.(?:js|css)$/.test(name),
      );
      const precache = [
        './',
        './index.html',
        './manifest.webmanifest',
        './icons/icon-192.png',
        './icons/icon-512.png',
        ...assets.map((name) => `./${name}`),
      ];
      const source = readFileSync('build/service-worker.template.js', 'utf8');
      const audio = readdirSync('public/audio')
        .filter((name) => /\.(m4a|mp3)$/.test(name))
        .sort();
      const fingerprint = createHash('sha256');
      for (const name of audio)
        fingerprint.update(name).update(readFileSync(`public/audio/${name}`));
      const version = fingerprint
        .update(source + assets.join(','))
        .update(readFileSync('public/manifest.webmanifest'))
        .update(readFileSync('public/icons/icon-192.png'))
        .update(readFileSync('public/icons/icon-512.png'))
        .digest('hex')
        .slice(0, 16);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: source
          .replace('__CACHE_VERSION__', version)
          .replace(/['"]__PRECACHE__['"]/, JSON.stringify(precache)),
      });
    },
  };
}
