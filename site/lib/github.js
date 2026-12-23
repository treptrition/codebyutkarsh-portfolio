// Live GitHub repository sync (@treptrition) with graceful offline/rate-limit fallback cache
const CACHE_KEY = 'ut.gh.repos.v1';
const CACHE_MS = 15 * 60 * 1000;

export async function fetchRepos(user = 'treptrition') {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Date.now() - parsed.at < CACHE_MS && Array.isArray(parsed.repos)) {
        return { repos: parsed.repos, cached: true };
      }
    }
  } catch (_) {}

  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=24`);
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const list = await res.json();
  const repos = (Array.isArray(list) ? list : [])
    .filter((r) => !r.fork)
    .map((r) => ({
      name: r.name,
      description: r.description || 'Public repository on GitHub.',
      url: r.html_url,
      language: r.language || 'Code',
      stars: r.stargazers_count || 0,
      updated: r.updated_at,
    }));
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), repos })); } catch (_) {}
  return { repos, cached: false };
}
