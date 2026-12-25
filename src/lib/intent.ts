import type { Resource } from "@/types/db";

/**
 * Turn raw event text into intent: which resource, if any, did the user ask for?
 * Pure functions, no I/O.
 */

export function normalize(text: string): string {
  return text.trim().toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A resource is only usable with a keyword to match and something to send. */
export function isUsable(resource: Resource): boolean {
  return Boolean(
    normalize(resource.keyword) && (resource.message?.trim() || resource.resource_url?.trim()),
  );
}

/**
 * Catch-all resources have a keyword starting with "*" ("*", "*santa", ...) and
 * answer any comment. The rest of the keyword is just a name, so several reels
 * can each have their own.
 */
export function isCatchAll(resource: Resource): boolean {
  return normalize(resource.keyword).startsWith("*");
}

/** The catch-all to use when no keyword matched: a reel-specific one wins. */
export function findCatchAll(resources: Resource[]): Resource | null {
  const all = resources.filter(isCatchAll);
  return all.find((r) => r.media_id) ?? all[0] ?? null;
}

/**
 * Find the resource a message refers to. Matches the whole text exactly first,
 * then looks for an embedded keyword — word-boundary for alphanumeric keywords,
 * substring for emoji/symbol keywords.
 */
export function matchResource(text: string, resources: Resource[]): Resource | null {
  const normalized = normalize(text);
  if (!normalized) return null;

  // Exact match: the whole message is the keyword.
  for (const resource of resources) {
    if (normalize(resource.keyword) === normalized) return resource;
  }

  // Embedded match: keyword appears inside a longer message. Skipped for
  // exact-match resources so casual mentions don't trigger them.
  for (const resource of resources) {
    if (resource.exact_match) continue;
    const keyword = normalize(resource.keyword);
    if (!keyword) continue; // a blank keyword would match every message
    if (/^[a-z0-9]+$/.test(keyword)) {
      if (new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "u").test(normalized)) return resource;
    } else if (normalized.includes(keyword)) {
      return resource;
    }
  }

  return null;
}
