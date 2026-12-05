import { HTTPException } from "hono/http-exception";
import { hasMagicBytes } from "../user/avatar";

const apiOrigin = "https://api.unsplash.com";
const imageHost = "images.unsplash.com";
const maxCoverBytes = 5 * 1024 * 1024;
const photoIdPattern = /^[A-Za-z0-9_-]{6,32}$/;

export type UnsplashPhoto = {
  id: string;
  thumbUrl: string;
  description: string | null;
  authorName: string;
  authorUrl: string;
};

type RawPhoto = {
  id?: string;
  alt_description?: string | null;
  urls?: { small?: string; regular?: string };
  links?: { download_location?: string };
  user?: { name?: string; links?: { html?: string } };
};

function accessKey() {
  return process.env.UNSPLASH_ACCESS_KEY?.trim() || null;
}

export function isUnsplashEnabled() {
  return accessKey() !== null;
}

function isUnsplashImage(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === imageHost;
  } catch {
    return false;
  }
}

async function unsplash(path: string, params: Record<string, string> = {}) {
  const key = accessKey();
  if (!key)
    throw new HTTPException(404, { message: "Unsplash is not configured" });
  const url = new URL(path, apiOrigin);
  for (const [name, value] of Object.entries(params))
    url.searchParams.set(name, value);
  const response = await fetch(url, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!response?.ok)
    throw new HTTPException(502, { message: "Unsplash is unavailable" });
  return response.json() as Promise<unknown>;
}

function toPhoto(raw: RawPhoto): UnsplashPhoto | null {
  if (
    !raw.id ||
    !photoIdPattern.test(raw.id) ||
    !isUnsplashImage(raw.urls?.small)
  )
    return null;
  return {
    id: raw.id,
    thumbUrl: raw.urls.small,
    description: raw.alt_description ?? null,
    authorName: raw.user?.name ?? "Unsplash",
    authorUrl: raw.user?.links?.html ?? "https://unsplash.com",
  };
}

export async function searchUnsplashPhotos(query: string, page: number) {
  const common = {
    page: String(page),
    per_page: "24",
    orientation: "landscape",
  };
  const body = query
    ? ((await unsplash("/search/photos", { ...common, query })) as {
        results?: RawPhoto[];
      })
    : { results: (await unsplash("/photos", common)) as RawPhoto[] };
  return (body.results ?? [])
    .map(toPhoto)
    .filter((photo): photo is UnsplashPhoto => photo !== null);
}

// The browser only sends a photo id; the image URL always comes from Unsplash.
export async function downloadUnsplashCover(photoId: string) {
  if (!photoIdPattern.test(photoId))
    throw new HTTPException(400, { message: "Invalid Unsplash photo" });
  const photo = (await unsplash(`/photos/${photoId}`)) as RawPhoto;
  const source = photo.urls?.regular;
  if (!isUnsplashImage(source))
    throw new HTTPException(502, { message: "Unsplash is unavailable" });
  const response = await fetch(source, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  const length = Number(response?.headers.get("content-length") ?? 0);
  if (!response?.ok || length > maxCoverBytes)
    throw new HTTPException(502, { message: "Unsplash is unavailable" });
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > maxCoverBytes)
    throw new HTTPException(413, { message: "Image exceeds 5 MiB" });
  const mimeType = (["image/jpeg", "image/png", "image/webp"] as const).find(
    (type) => hasMagicBytes(type, bytes),
  );
  if (!mimeType)
    throw new HTTPException(502, { message: "Unsplash is unavailable" });
  // Unsplash asks API users to report a download when a photo is used.
  const tracking = photo.links?.download_location;
  if (tracking?.startsWith(apiOrigin + "/")) {
    const key = accessKey();
    void fetch(tracking, {
      headers: { Authorization: `Client-ID ${key}` },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    }).catch(() => undefined);
  }
  return { bytes, mimeType };
}
