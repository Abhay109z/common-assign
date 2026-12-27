import cors from 'cors';
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import authRoutes from './routes/authRoutes.ts';
import postRoutes from './routes/postRoutes.ts';
import uploadRoutes, { UPLOADS_DIR } from './routes/uploadRoutes.ts';

function normalizeOrigin(raw: string): string {
  return raw.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
}

function parseAllowedOrigins(): Set<string> {
  const configured = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
  const appUrl = normalizeOrigin(process.env.APP_URL || '');
  if (appUrl && /^https?:\/\//.test(appUrl)) {
    configured.push(appUrl);
  }
  return new Set(configured);
}

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = parseAllowedOrigins();

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests or curl/health checks have no Origin header.
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = normalizeOrigin(origin);
        if (allowedOrigins.size === 0 || allowedOrigins.has(normalized)) {
          callback(null, true);
          return;
        }
        // Allow localhost dev origins.
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    })
  );

  app.use(express.json({ limit: '8mb' }));

  let servedUploadsDir = UPLOADS_DIR;
  try {
    if (!fs.existsSync(servedUploadsDir)) {
      fs.mkdirSync(servedUploadsDir, { recursive: true });
    }
  } catch {
    servedUploadsDir = path.join(os.tmpdir(), 'commons-uploads');
    fs.mkdirSync(servedUploadsDir, { recursive: true });
  }

  app.use(
    '/uploads',
    express.static(servedUploadsDir, {
      fallthrough: false,
      dotfiles: 'ignore',
      maxAge: '7d',
      setHeaders(res) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Global error handler keeps stack traces off client responses.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({ error: 'Origin not permitted.' });
      return;
    }
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({ error: 'Request payload is too large (max 5 MB image).' });
      return;
    }
    console.error('Server error:', err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return app;
}
