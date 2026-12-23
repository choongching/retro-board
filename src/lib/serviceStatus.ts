import { toast } from 'sonner';

// One toast that says why JomRetro isn't responding, and goes away by itself
// once it is. A paused Supabase project answers with 540, but browsers may
// report that as a plain network failure, so failures are always double-checked.

type Status = 'ok' | 'offline' | 'down';

const MESSAGES = {
  offline: "You're offline. Check your internet connection.",
  down: "JomRetro is temporarily unavailable. It's not your connection. Please try again later.",
};

const TOAST_ID = 'service-status';
const RECHECK_MS = 15_000;
const TIMEOUT_MS = 8_000;

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

let status: Status = 'ok';
let checking = false;
let timer: number | undefined;

// Gateway errors and Supabase's own 54x codes. A plain 500 is one request
// failing, not an outage.
export function isOutageStatus(code: number): boolean {
  return code >= 502;
}

// Passed to the Supabase client, so every request it makes is covered.
export const watchedFetch: typeof fetch = async (input, init) => {
  try {
    const response = await fetch(input, init);
    if (isOutageStatus(response.status)) void checkService();
    return response;
  } catch (error) {
    if (!init?.signal?.aborted) void checkService();
    throw error;
  }
};

async function checkService() {
  if (checking) return;
  checking = true;
  window.clearTimeout(timer);
  try {
    setStatus(await probe());
  } finally {
    checking = false;
  }
  if (status !== 'ok') timer = window.setTimeout(checkService, RECHECK_MS);
}

async function probe(): Promise<Status> {
  if (!navigator.onLine) return 'offline';
  if (await databaseResponds()) return 'ok';
  return (await siteResponds()) ? 'down' : 'offline';
}

async function databaseResponds(): Promise<boolean> {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/boards?select=id&limit=1`, {
      headers: { apikey: SUPABASE_KEY },
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return !isOutageStatus(response.status);
  } catch {
    return false;
  }
}

// The site is hosted separately from the database, so if it still answers,
// the visitor's connection is fine.
async function siteResponds(): Promise<boolean> {
  try {
    await fetch('/', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return true;
  } catch {
    return false;
  }
}

function setStatus(next: Status) {
  if (next === status) return;
  status = next;
  if (next === 'ok') toast.dismiss(TOAST_ID);
  else toast.error(MESSAGES[next], { id: TOAST_ID, duration: Infinity });
}

window.addEventListener('offline', () => void checkService());
window.addEventListener('online', () => {
  if (status !== 'ok') void checkService();
});
