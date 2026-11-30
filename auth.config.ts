/**
 * ACCESS PASSWORD for this app's sign-in screen.
 *
 * To change it, edit ACCESS_PASSWORD below and redeploy, or set the
 * APP_PASSWORD environment variable in Vercel (it takes priority).
 * Changing it signs everyone out.
 */
export const ACCESS_PASSWORD = 'Alh-8diwdQ-KqbrPL-AyEW';

export function getAccessPassword(): string {
  const fromEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.APP_PASSWORD;
  return fromEnv && fromEnv.trim() ? fromEnv.trim() : ACCESS_PASSWORD;
}
