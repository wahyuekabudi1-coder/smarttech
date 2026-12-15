import app from '../server.ts';

export function normalizeVercelRequestUrl(req: any): string {
  const rawUrl = req?.url || req?.originalUrl || '/';
  const fallbackOriginal =
    (typeof req?.headers?.['x-vercel-original-url'] === 'string' &&
      req.headers['x-vercel-original-url']) ||
    (typeof req?.headers?.['x-forwarded-uri'] === 'string' && req.headers['x-forwarded-uri']) ||
    '';

  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const cleanPathname = parsed.pathname.replace(/\/+$/, '') || '/';
    const rewriteSubpath = parsed.searchParams.get('__vercel_path');

    if (rewriteSubpath !== null) {
      parsed.searchParams.delete('__vercel_path');
      const normalizedSub = rewriteSubpath.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      if (cleanPathname === '/api' || cleanPathname === '/api/index' || cleanPathname === '/') {
        const targetPath = normalizedSub ? `/api/${normalizedSub}` : '/api';
        return `${targetPath}${qs ? `?${qs}` : ''}`;
      }
      return `${parsed.pathname}${qs ? `?${qs}` : ''}`;
    }

    if (
      (cleanPathname === '/api' || cleanPathname === '/api/index') &&
      fallbackOriginal.startsWith('/api/')
    ) {
      return fallbackOriginal;
    }

    if (!parsed.pathname.startsWith('/api') && !parsed.pathname.startsWith('/_')) {
      return `/api${parsed.pathname.startsWith('/') ? '' : '/'}${parsed.pathname}${parsed.search}`;
    }

    return rawUrl;
  } catch {
    if (!rawUrl.startsWith('/api') && !rawUrl.startsWith('/_')) {
      return '/api' + (rawUrl.startsWith('/') ? rawUrl : '/' + rawUrl);
    }
    return rawUrl;
  }
}

// Vercel Serverless Function entry point
export default function handler(req: any, res: any) {
  req.url = normalizeVercelRequestUrl(req);
  return app(req, res);
}

