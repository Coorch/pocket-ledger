import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'precache-ledger-assets',
      apply: 'build',
      generateBundle(_, bundle) {
        const assets = Object.keys(bundle).filter(name => /\.(js|css)$/.test(name)).sort();
        const version = createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0, 12);
        const worker = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8');
        const build = { version, assets: assets.map(name => '/' + name) };
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `self.ledgerBuild = ${JSON.stringify(build)};\n${worker}`,
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/zrender/')) return 'chart-renderer';
          if (id.includes('/node_modules/echarts/')) return 'charts';
        },
      },
    },
  },
  server: { host: true, port: 5173 },
});
