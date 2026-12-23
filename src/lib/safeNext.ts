// Any origin works here: it only shows whether a link tries to leave the site.
const BASE = 'https://site.invalid';

/** Where to go after signing in. Anything that isn't a page on this site becomes the home page. */
export function safeNext(next: string | null): string {
  if (!next?.startsWith('/')) return '/';
  try {
    const url = new URL(next, BASE);
    decodeURI(url.pathname); // throws on broken escapes like "/join/%"
    if (url.origin !== BASE || url.pathname.startsWith('//')) return '/';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}
