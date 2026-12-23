// Static Hostinger-safe site JSON loader (zero /api/site 404 errors).
let promise = null;
const SNAPSHOT = new URL('../data/site.json', import.meta.url).href;

export function getSite() {
  if (!promise) {
    promise = fetch(SNAPSHOT, { headers: { accept: 'application/json' } })
      .then((r) => r.json())
      .catch(() => ({ settings: {}, projects: [] }));
  }
  return promise;
}
