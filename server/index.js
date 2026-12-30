import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { synthesizeEnglishWav } from './tts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'running' });
  });

  app.get('/api/tts', async (req, res) => {
    const text = String(req.query.text || '').trim();
    const slow = req.query.slow === '1' || req.query.slow === 'true';
    if (!text) {
      return res.status(400).json({ ok: false, error: 'Missing text parameter' });
    }
    try {
      const wav = await synthesizeEnglishWav(text, slow);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(wav);
    } catch {
      return res.status(503).json({ ok: false, error: 'TTS unavailable' });
    }
  });

  if (isProd) {
    const distDir = path.join(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: rootDir,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, () => {
    console.log(`Kids English Game server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
