/**
 * Access gate: a simple shared-password screen in front of every route and
 * static asset. Runs at the edge (Vercel Routing Middleware / Next middleware).
 *
 * The password itself lives in auth.config.ts (or the APP_PASSWORD env var).
 */

const COOKIE_NAME = 'alh_access';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
export const ACCESS_LOGIN_PATH = '/__access/login';
export const ACCESS_LOGOUT_PATH = '/__access/logout';

async function tokenFor(password: string): Promise<string> {
  const data = new TextEncoder().encode(`alharis-access:v1:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

function safeNext(value: unknown): string {
  const next = typeof value === 'string' ? value : '/';
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  if (next.startsWith('/__access/')) return '/';
  return next;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function gatePage(appName: string, next: string, error: boolean): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>Sign in · ${escapeHtml(appName)}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: radial-gradient(1200px 600px at 50% -10%, #12324a 0%, #071420 55%, #040b12 100%); color: #e6f1f8; }
  .card { width: min(400px, calc(100vw - 32px)); padding: 36px 32px 30px; border-radius: 16px;
    background: rgba(10, 28, 42, 0.86); border: 1px solid rgba(94, 200, 255, 0.22);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45); }
  .brand { display: flex; align-items: center; gap: 12px; margin-bottom: 26px; }
  .mark { width: 38px; height: 38px; border-radius: 9px; border: 2px solid #34c6ff;
    display: grid; place-items: center; font-weight: 800; color: #34c6ff; letter-spacing: .5px; }
  .brand strong { display: block; font-size: 17px; letter-spacing: 2px; }
  .brand span { display: block; font-size: 12px; color: #8fb3c8; margin-top: 2px; }
  h1 { font-size: 20px; margin: 0 0 8px; font-weight: 600; }
  p { margin: 0 0 22px; color: #9fbfd2; font-size: 14px; line-height: 1.5; }
  label { display: block; font-size: 12px; color: #8fb3c8; margin-bottom: 6px; letter-spacing: .4px; }
  input[type=password] { width: 100%; padding: 12px 14px; border-radius: 10px; font-size: 15px;
    background: #061520; color: #e6f1f8; border: 1px solid rgba(143, 179, 200, 0.35); outline: none; }
  input[type=password]:focus { border-color: #34c6ff; box-shadow: 0 0 0 3px rgba(52, 198, 255, 0.18); }
  button { margin-top: 18px; width: 100%; padding: 12px 14px; border: 0; border-radius: 10px;
    background: #1aa7e8; color: #021018; font-weight: 700; font-size: 15px; cursor: pointer; }
  button:hover { background: #34c6ff; }
  .error { margin: 14px 0 0; color: #ff8a8a; font-size: 13px; }
  .foot { margin-top: 22px; font-size: 11px; color: #5f8399; text-align: center; }
</style>
</head>
<body>
  <main class="card">
    <div class="brand">
      <div class="mark">AH</div>
      <div><strong>AL-HARIS</strong><span>${escapeHtml(appName)}</span></div>
    </div>
    <h1>Restricted access</h1>
    <p>This workspace is available to authorised users only. Enter the access password to continue.</p>
    <form method="post" action="${ACCESS_LOGIN_PATH}" autocomplete="off">
      <label for="pw">Access password</label>
      <input id="pw" name="password" type="password" required autofocus />
      <input id="next" name="next" type="hidden" value="${escapeHtml(next)}" />
      ${error ? '<div class="error" role="alert">That password is not correct. Please try again.</div>' : ''}
      <button type="submit">Continue</button>
    </form>
    <div class="foot">Confidential. Access is limited to approved users.</div>
  </main>
  <script>
    (function () {
      var n = document.getElementById('next');
      if (n && location.pathname.indexOf('/__access/') !== 0) n.value = location.pathname + location.search + location.hash;
      else if (n && location.hash) n.value = n.value + location.hash;
    })();
  </script>
</body>
</html>`;
  return new Response(html, {
    status: 401,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

/**
 * Returns a Response when the request must be answered by the gate
 * (sign-in page, sign-in result, sign-out), or null when the visitor is
 * already signed in and the request can continue to the app.
 */
export async function accessGate(request: Request, password: string, appName: string): Promise<Response | null> {
  const url = new URL(request.url);
  const expected = await tokenFor(password);

  if (url.pathname === ACCESS_LOGOUT_PATH) {
    return new Response(null, {
      status: 303,
      headers: {
        location: new URL('/', url).toString(),
        'set-cookie': `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store',
      },
    });
  }

  if (url.pathname === ACCESS_LOGIN_PATH) {
    if (request.method !== 'POST') return gatePage(appName, '/', false);
    let submitted = '';
    let next = '/';
    try {
      const form = await request.formData();
      submitted = String(form.get('password') ?? '');
      next = safeNext(form.get('next'));
    } catch {
      return gatePage(appName, '/', true);
    }
    if ((await tokenFor(submitted)) !== expected) return gatePage(appName, next, true);
    return new Response(null, {
      status: 303,
      headers: {
        location: new URL(next, url).toString(),
        'set-cookie': `${COOKIE_NAME}=${expected}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
        'cache-control': 'no-store',
      },
    });
  }

  if (readCookie(request, COOKIE_NAME) === expected) return null;
  return gatePage(appName, safeNext(url.pathname + url.search), false);
}
