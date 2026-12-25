import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import 'dotenv/config';
import { PORT } from './server/config.ts';
import { getDb } from './server/db.ts';
import { seedInitialKnowledgeBase } from './server/seed.ts';
import { createApiRouter } from './server/api.ts';
import { applySecurityHeaders } from './server/security.ts';

async function startServer() {
  const db = getDb();
  seedInitialKnowledgeBase(db);

  const app = express();
  app.disable('x-powered-by');
  const trustProxyRaw = process.env.AVITSENNA_TRUST_PROXY;
  if (trustProxyRaw === 'true') {
    app.set('trust proxy', true);
  } else if (trustProxyRaw === 'false') {
    app.set('trust proxy', false);
  } else if (trustProxyRaw && /^\d+$/.test(trustProxyRaw.trim())) {
    app.set('trust proxy', Number(trustProxyRaw.trim()));
  } else {
    app.set('trust proxy', process.env.K_SERVICE ? 1 : false);
  }

  // Baseline security headers (omitting X-Frame-Options so preview iframe works)
  app.use(applySecurityHeaders);

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));

  app.use('/api', createApiRouter(db));

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AVITSENNA II server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AVITSENNA II server:', err);
  process.exit(1);
});
