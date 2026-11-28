import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, { Request } from 'express';
import { join } from 'node:path';

import { SsrRequestContext } from './app/app.tokens';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    index: false,
    redirect: false,
    setHeaders: (res, path) => res.setHeader('Cache-Control', cacheControl(path)),
  }),
);

/**
 * Build output named by its content (main-AB12CD.js) never changes, so browsers and Cloudflare
 * keep it for a year. Pages must be checked every time, so a deploy shows at once. Everything
 * else keeps its name across deploys, such as best-in-slot lists and icons, and is kept an hour.
 */
export function cacheControl(path: string): string {
  if (/\.html$/.test(path)) return 'no-cache';
  if (/[\\/](main|chunk|polyfills|styles)-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(path)) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=3600';
}

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  const context: SsrRequestContext = { clientIp: clientIp(req) };
  angularApp
    .handle(req, context)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * The visitor's address: the first X-Forwarded-For hop when behind the edge proxy, otherwise the peer.
 */
function clientIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  const firstHop = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return (firstHop || req.socket.remoteAddress)?.replace(/^::ffff:/, '');
}

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
