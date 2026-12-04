/**
 * The operator secret, kept in this browser.
 *
 * The site has no accounts, so the operator routes are guarded by a shared secret set on the host
 * (`ADMIN_SECRET`) rather than by a sign-in. It is typed into the console once and kept here; clearing site
 * data forgets it, which is the same as losing a session and is the honest behaviour for a secret.
 */
const KEY = "kada_admin_secret";

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

/** Same-tab notice that the stored secret changed. The storage event does not fire in the tab that wrote it. */
export function subscribeAdminSecret(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAdminSecret(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setAdminSecret(secret: string): void {
  try {
    localStorage.setItem(KEY, secret);
  } catch {
    // Storage can be unavailable (private mode); the console then asks every time, which still works.
  }
  emit();
}

/**
 * Forgets the secret in this browser.
 *
 * The deployment still has it. Clearing site data, or this call, only removes the copy this browser replays.
 */
export function clearAdminSecret(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable; the caller still drops its in-memory copy.
  }
  emit();
}
