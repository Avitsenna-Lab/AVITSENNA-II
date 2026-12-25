import type { Request, Response, NextFunction } from 'express';

interface RateBucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight in-memory sliding-window rate limiter.
 * Zero external dependencies; suitable for single-instance deployment.
 * (Use Redis/Cloud Armor for multi-instance horizontal scaling.)
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message?: string;
}) {
  const buckets = new Map<string, RateBucket>();

  // Opportunistic cleanup so the map stays bounded in memory
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }, Math.max(options.windowMs, 60_000));
  if (typeof timer.unref === 'function') timer.unref();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    // Use Express req.ip so X-Forwarded-For is only trusted when trust proxy is explicitly configured.
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - bucket.count)));

    if (bucket.count > options.maxRequests) {
      const retrySec = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retrySec)));
      res.status(429).json({
        error: options.message || 'Too many requests. Please try again later.',
        retryAfterSeconds: Math.max(1, retrySec),
      });
      return;
    }
    next();
  };
}

/**
 * Defense-in-depth CSRF / Cross-Origin guard for state-changing API calls.
 * Because AVITSENNA II uses in-memory Bearer tokens (not cookies), standard
 * cross-site cookie CSRF is already mitigated; this additionally rejects
 * browser-originated mutations whose Origin header does not match Host /
 * X-Forwarded-Host.
 */
export function sameOriginGuard(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Non-browser clients (curl, server tests, CLI) omit Origin
    next();
    return;
  }

  let originHost = '';
  try {
    originHost = new URL(String(origin)).host.toLowerCase();
  } catch {
    res.status(403).json({ error: 'Invalid Origin header' });
    return;
  }

  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const host = String(req.headers.host || '').trim().toLowerCase();

  if (
    (forwardedHost && originHost === forwardedHost) ||
    (host && originHost === host) ||
    originHost.startsWith('localhost:') ||
    originHost.startsWith('127.0.0.1:')
  ) {
    next();
    return;
  }

  res.status(403).json({ error: 'Cross-origin state-changing request rejected' });
}

export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}
