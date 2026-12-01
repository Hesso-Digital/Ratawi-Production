import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

const STORAGE_KEY = 'alh_firebase_access';
const MAX_AGE_MS = 60 * 60 * 24 * 7 * 1000; // 7 days
const APP_NAME = 'AGUP Production · Ratawi';
const GATE_USERNAME = 'testuser';
const GATE_PASSWORD = 'test123';

async function tokenFor(username: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`alharis-firebase-gate:v1:${username}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readStored(expected: string): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { token?: unknown; exp?: unknown };
    if (typeof parsed.token !== 'string' || typeof parsed.exp !== 'number') return false;
    if (parsed.exp < Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return false;
    }
    return parsed.token === expected;
  } catch {
    return false;
  }
}

/**
 * Client-side access screen used only on the Firebase Hosting build
 * (VITE_FIREBASE_GATE=1). Vercel Routing Middleware does not run there,
 * and this gate uses a separate hardcoded username and password, not the
 * Vercel ACCESS_PASSWORD. A signed-in token is remembered in localStorage
 * for 7 days.
 */
export function FirebaseAccessGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ok' | 'form' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const expected = await tokenFor(GATE_USERNAME, GATE_PASSWORD);
      if (cancelled) return;
      setState(readStored(expected) ? 'ok' : 'form');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const username = String(form.get('username') ?? '');
    const password = String(form.get('password') ?? '');
    const [expected, got] = await Promise.all([
      tokenFor(GATE_USERNAME, GATE_PASSWORD),
      tokenFor(username, password),
    ]);
    if (got !== expected) {
      setState('error');
      return;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: expected, exp: Date.now() + MAX_AGE_MS }));
    setState('ok');
  }

  if (state === 'ok') return children;

  return (
    <>
      <style>{gateCss}</style>
      <main className="card">
        <div className="brand">
          <div className="mark">AH</div>
          <div>
            <strong>AL-HARIS</strong>
            <span>{APP_NAME}</span>
          </div>
        </div>
        <h1>Restricted access</h1>
        <p>This workspace is available to authorised users only. Enter your username and password to continue.</p>
        {state === 'loading' ? null : (
          <form onSubmit={onSubmit} autoComplete="off">
            <div className="field">
              <label htmlFor="user">Username</label>
              <input id="user" name="username" type="text" required autoFocus autoComplete="off" />
            </div>
            <div className="field">
              <label htmlFor="pw">Password</label>
              <input id="pw" name="password" type="password" required autoComplete="off" />
            </div>
            {state === 'error' ? (
              <div className="error" role="alert">
                That username or password is not correct. Please try again.
              </div>
            ) : null}
            <button type="submit">Continue</button>
          </form>
        )}
        <div className="foot">Confidential. Access is limited to approved users.</div>
      </main>
    </>
  );
}

const gateCss = `
  :root { color-scheme: dark; }
  html, body, #root { margin: 0; min-height: 100vh; }
  #root { display: grid; place-items: center;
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
  .field { margin-bottom: 14px; }
  label { display: block; font-size: 12px; color: #8fb3c8; margin-bottom: 6px; letter-spacing: .4px; }
  input[type=text], input[type=password] { width: 100%; padding: 12px 14px; border-radius: 10px; font-size: 15px;
    background: #061520; color: #e6f1f8; border: 1px solid rgba(143, 179, 200, 0.35); outline: none; }
  input[type=text]:focus, input[type=password]:focus { border-color: #34c6ff; box-shadow: 0 0 0 3px rgba(52, 198, 255, 0.18); }
  button { margin-top: 8px; width: 100%; padding: 12px 14px; border: 0; border-radius: 10px;
    background: #1aa7e8; color: #021018; font-weight: 700; font-size: 15px; cursor: pointer; }
  button:hover { background: #34c6ff; }
  .error { margin: 0 0 10px; color: #ff8a8a; font-size: 13px; }
  .foot { margin-top: 22px; font-size: 11px; color: #5f8399; text-align: center; }
`;
