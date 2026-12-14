// Optional external "Apply" link for job postings.
// Mirrors server/src/utils/applicationUrl.js — keep the two in sync.
import { applicationPath } from './publicLinks';

export const MAX_APPLICATION_URL_LENGTH = 2048;
const HAS_SCHEME = /^[a-z][a-z0-9+-]*:/i; // no dots, so "host.tld:8080" is read as a host
const FORBIDDEN_CHARACTERS = /[\s<>"`\\]/;
const hasControlCharacter = value => Array.from(value).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127);
// Public domain names only: rejects localhost, bare hosts and IP literals.
const PUBLIC_HOSTNAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i;

/** '' for empty (no link), the normalized http(s) URL when valid, or null when invalid/unsafe. */
export function normalizeApplicationUrl(value) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_APPLICATION_URL_LENGTH || FORBIDDEN_CHARACTERS.test(trimmed) || hasControlCharacter(trimmed) || trimmed.startsWith('//')) return null;
  const candidate = HAS_SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url;
  try { url = new URL(candidate); } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  if (url.username || url.password) return null;
  if (!PUBLIC_HOSTNAME.test(url.hostname)) return null;
  if (url.href.length > MAX_APPLICATION_URL_LENGTH) return null;
  return url.href;
}

/** The configured external link when it is safe to follow, otherwise ''. */
export function externalApplicationUrl(job) {
  return normalizeApplicationUrl(job?.applicationUrl) || '';
}

export function applicationHost(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/** Where "Apply" should take a visitor: the external link if configured, else the built-in form. */
export function getApplyTarget(job) {
  const external = externalApplicationUrl(job);
  return external ? { href: external, external: true } : { href: applicationPath(job?._id), external: false };
}

/** Props for an <a> that opens an external application link safely in a new tab. */
export const externalLinkProps = { target: '_blank', rel: 'noopener noreferrer' };
