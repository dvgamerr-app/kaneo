import { HTTPException } from "hono/http-exception";
import { isIPv6 } from "node:net";

const MAX_MISSES = 30;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CLIENTS = 10_000;

// One IPv6 customer controls a whole /64, so count it as one client.
export function clientKey(ip: string | null) {
  if (!ip || !isIPv6(ip) || ip.includes(".")) return ip ?? "unknown";
  const [head = "", tail] = ip.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : 8 - start.length - end.length;
  return [...start, ...Array<string>(gap).fill("0"), ...end]
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(":");
}

// Share ids are short, so slow down clients that keep asking for unknown ones.
// Each API instance counts on its own. A lookup is counted before it runs, or
// a burst of parallel requests would all pass; a hit is then taken back.
export function createShareLookupLimit(now = Date.now) {
  const clients = new Map<string, { misses: number; endsAt: number }>();

  return async function limited<T>(
    ip: string | null,
    lookup: () => Promise<T>,
  ) {
    const key = clientKey(ip);
    const time = now();
    let entry = clients.get(key);
    if (!entry || entry.endsAt <= time) {
      entry = { misses: 0, endsAt: time + WINDOW_MS };
      clients.delete(key);
      clients.set(key, entry);
      // Insertion order is also expiry order.
      const oldest = clients.keys().next().value;
      if (clients.size > MAX_CLIENTS && oldest !== undefined)
        clients.delete(oldest);
    }
    if (entry.misses >= MAX_MISSES) {
      const retryAfter = Math.ceil((entry.endsAt - time) / 1000);
      throw new HTTPException(429, {
        res: Response.json(
          {
            message: "Too many unknown share links. Try again later.",
            code: "RATE_LIMITED",
          },
          { status: 429, headers: { "Retry-After": String(retryAfter) } },
        ),
      });
    }
    entry.misses += 1;
    const found = await lookup();
    entry.misses -= 1;
    return found;
  };
}
