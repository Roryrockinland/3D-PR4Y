import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function localAiDevProxyPlugin() {
  return {
    name: 'pr4y-local-ai-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/__pr4y_ai_proxy__', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        const chunks = [];
        let totalBytes = 0;
        const maxBytes = 25 * 1024 * 1024;
        let tooLarge = false;

        req.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > maxBytes) {
            tooLarge = true;
            chunks.length = 0;
          } else if (!tooLarge) {
            chunks.push(chunk);
          }
        });

        req.on('end', async () => {
          if (tooLarge) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Payload terlalu besar (maks. 25 MB).' }));
            return;
          }
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            const targetUrl = String(parsed?.targetUrl || '').trim();
            if (!/^https?:\/\/.+/i.test(targetUrl)) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'URL target proxy tidak valid.' }));
              return;
            }
            const outHeaders = { 'Content-Type': 'application/json' };
            if (parsed?.headers && typeof parsed.headers === 'object') {
              for (const [k, v] of Object.entries(parsed.headers)) {
                const lower = k.toLowerCase();
                if (lower === 'authorization' || lower === 'x-api-key' || lower === 'anthropic-version') {
                  outHeaders[k] = String(v);
                }
              }
            }
            const upstream = await fetch(targetUrl, {
              method: 'POST',
              headers: outHeaders,
              body: JSON.stringify(parsed?.body ?? {}),
            });
            const text = await upstream.text();
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
            res.end(text);
          } catch (err) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: 'Dev proxy gagal menghubungi server AI: ' + (err?.message || String(err)),
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), localAiDevProxyPlugin()],
  optimizeDeps: {
    include: ['react', 'react-dom', 'three', 'zustand', 'lucide-react'],
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'zustand'],
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'xlsx-vendor': ['xlsx'],
        },
      },
    },
  },
});
