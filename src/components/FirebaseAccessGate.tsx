import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';

const STORAGE_KEY = 'alh_firebase_otp_v1';
const MAX_AGE_MS = 60 * 60 * 24 * 7 * 1000; // 7 days
const EXPECTED_CODE = '121212';
const CODE_LENGTH = 6;
const LABEL = 'Enter the six digit code to access the application';

async function tokenFor(code: string): Promise<string> {
  const data = new TextEncoder().encode(`alharis-firebase-gate:v3:${code}`);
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

function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Client-side access screen used only on the Firebase Hosting build
 * (VITE_FIREBASE_GATE=1). Vercel Routing Middleware does not run there.
 * A signed-in token is remembered in localStorage for 7 days.
 */
export function FirebaseAccessGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ok' | 'form' | 'error'>('loading');
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: CODE_LENGTH }, () => ''));
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const expected = await tokenFor(EXPECTED_CODE);
      if (cancelled) return;
      setState(readStored(expected) ? 'ok' : 'form');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (state === 'form' || state === 'error') {
      inputsRef.current[0]?.focus();
    }
  }, [state]);

  function focusAt(index: number) {
    const next = Math.max(0, Math.min(CODE_LENGTH - 1, index));
    inputsRef.current[next]?.focus();
    inputsRef.current[next]?.select();
  }

  function applyDigits(next: string[], startFocus: number) {
    setDigits(next);
    const firstEmpty = next.findIndex((d) => d === '');
    focusAt(firstEmpty === -1 ? CODE_LENGTH - 1 : Math.max(startFocus, firstEmpty));
  }

  function onChangeAt(index: number, value: string) {
    const clean = onlyDigits(value);
    if (clean.length === 0) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (clean.length > 1) {
      setDigits((prev) => {
        const next = [...prev];
        const chars = clean.slice(0, CODE_LENGTH - index).split('');
        chars.forEach((ch, offset) => {
          next[index + offset] = ch;
        });
        return next;
      });
      focusAt(index + clean.length);
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[index] = clean;
      return next;
    });
    if (index < CODE_LENGTH - 1) focusAt(index + 1);
  }

  function onKeyDownAt(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Backspace') {
      event.preventDefault();
      setDigits((prev) => {
        const next = [...prev];
        if (next[index]) {
          next[index] = '';
        } else if (index > 0) {
          next[index - 1] = '';
          focusAt(index - 1);
        }
        return next;
      });
      if (!digits[index] && index > 0) focusAt(index - 1);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusAt(index - 1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusAt(index + 1);
    }
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = onlyDigits(event.clipboardData.getData('text'));
    if (!pasted) return;
    event.preventDefault();
    const chars = pasted.slice(0, CODE_LENGTH).split('');
    const next = Array.from({ length: CODE_LENGTH }, (_, i) => chars[i] ?? '');
    applyDigits(next, chars.length);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitted = digits.join('');
    if (submitted.length !== CODE_LENGTH) {
      setState('error');
      return;
    }
    const [expected, got] = await Promise.all([tokenFor(EXPECTED_CODE), tokenFor(submitted)]);
    if (got !== expected) {
      setState('error');
      setDigits(Array.from({ length: CODE_LENGTH }, () => ''));
      focusAt(0);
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
        <form onSubmit={onSubmit} autoComplete="off">
          <p id="code-label" className="prompt">
            {LABEL}
          </p>
          {state === 'loading' ? null : (
            <>
              <div className="boxes" role="group" aria-labelledby="code-label">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputsRef.current[index] = el;
                    }}
                    id={index === 0 ? 'code-0' : undefined}
                    className="box"
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
                    onChange={(e) => onChangeAt(index, e.target.value)}
                    onKeyDown={(e) => onKeyDownAt(index, e)}
                    onPaste={onPaste}
                    onFocus={(e) => e.target.select()}
                  />
                ))}
              </div>
              {state === 'error' ? (
                <div className="error" role="alert">
                  Incorrect code, please try again
                </div>
              ) : null}
              <button type="submit">Submit</button>
            </>
          )}
        </form>
      </main>
    </>
  );
}

const gateCss = `
  :root { color-scheme: light; }
  html, body, #root { margin: 0; min-height: 100vh; background: #f5f6f8; }
  #root { display: grid; place-items: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1a1a1a; }
  .card { width: min(420px, calc(100vw - 32px)); padding: 36px 32px 30px; border-radius: 16px;
    background: #ffffff; border: 1px solid rgba(15, 23, 42, 0.08);
    box-shadow: 0 12px 40px rgba(15, 23, 42, 0.08); }
  .prompt { margin: 0 0 22px; color: #222; font-size: 16px; line-height: 1.5; font-weight: 500; text-align: center; }
  .boxes { display: flex; justify-content: center; gap: 10px; }
  .box { width: 48px; height: 56px; text-align: center; font-size: 22px; font-weight: 600; letter-spacing: 0;
    border-radius: 10px; border: 1px solid #cfd4dc; background: #fff; color: #111; outline: none; }
  .box:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18); }
  button { margin-top: 22px; width: 100%; padding: 12px 14px; border: 0; border-radius: 10px;
    background: #1a1a1a; color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; }
  button:hover { background: #333; }
  .error { margin: 14px 0 0; color: #c62828; font-size: 13px; text-align: center; }
`;
