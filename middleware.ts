/**
 * Vercel Routing Middleware: every route and static asset sits behind the
 * shared access password (see auth.config.ts).
 */
import { accessGate } from './access-gate.js';
import { getAccessPassword } from './auth.config.js';

export const config = {
  matcher: '/:path*',
};

export default async function middleware(request: Request): Promise<Response> {
  const gated = await accessGate(request, getAccessPassword(), 'AGUP Production · Ratawi');
  if (gated) return gated;
  // Continue to the static app.
  return new Response(null, { headers: { 'x-middleware-next': '1' } });
}
