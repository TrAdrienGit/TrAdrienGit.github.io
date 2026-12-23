import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));

// Demos run in sandboxed frames, whose origin is opaque: module scripts and fonts need this header.
// GitHub Pages sends it by itself.
const headers = { 'Access-Control-Allow-Origin': '*' };

/**
 * The development server refuses requests from other sites, and a sandboxed frame counts as one: demos stayed blank in
 * their page. Only requests sent by a page of this very server are let through; no other site can forge a referrer.
 */
const allowOwnFrames = {
  name: 'allow-own-frames',
  configureServer(server) {
    server.httpServer?.prependListener('request', ({ headers }) => {
      if (headers['sec-fetch-site'] !== 'cross-site' || !URL.canParse(headers.referer ?? '')) return;
      if (new URL(headers.referer).host === headers.host) headers['sec-fetch-site'] = 'same-origin';
    });
  },
};

/** Project pages are read from files that Vite does not import: without this, a new project needs a restart. */
const watchContent = {
  name: 'watch-content',
  configureServer(server) {
    server.watcher.add([at('./content'), at('./demos')]);
    server.watcher.on('all', (_event, file) => {
      if (!/[\\/]content[\\/].+\.(ya?ml|md)$/.test(file)) return;
      for (const environment of Object.values(server.environments)) environment.moduleGraph.invalidateAll();
      server.ws.send({ type: 'full-reload' });
    });
  },
};

export default defineConfig({
  site: 'https://tradriengit.github.io',
  trailingSlash: 'always',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  server: { port: 4321, headers },
  vite: {
    plugins: [allowOwnFrames, watchContent],
    resolve: { alias: { '@': at('./src'), '@demos': at('./demos') } },
    build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  },
});
