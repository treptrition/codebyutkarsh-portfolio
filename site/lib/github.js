// Live GitHub repository sync (@treptrition) with 15-min localStorage cache
const KEY = 'ux.gh.repos.v1';
const TTL = 15 * 60 * 1000;

export async function fetchRepos(user = 'treptrition') {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && Date.now() - p.at < TTL && Array.isArray(p.repos)) return { repos: p.repos, cached: true };
    }
  } catch (_) {}
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=24`);
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const arr = await res.json();
  const repos = (Array.isArray(arr) ? arr : []).filter((r) => !r.fork).map((r) => ({
    name: r.name,
    description: r.description || 'Public repository on GitHub.',
    url: r.html_url,
    language: r.language || 'Code',
    stars: r.stargazers_count || 0,
    updated: r.updated_at,
  }));
  try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), repos })); } catch (_) {}
  return { repos, cached: false };
}
