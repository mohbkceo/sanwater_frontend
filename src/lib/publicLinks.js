export function publicSiteUrl(path) {
  const origin = import.meta.env.VITE_PUBLIC_SITE_ORIGIN || window.location.origin;
  const url = new URL(origin);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid public origin');
  return new URL(path, url.origin).href;
}
export const applicationPath = id => `/hiring/${encodeURIComponent(id)}/apply`;
