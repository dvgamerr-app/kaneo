import type { Context } from "hono";

type StoredImage = { mimeType: string; data: Buffer | null };

// An image never changes under its id, so the id is its ETag. "no-cache" makes
// the browser ask on every view: access is still checked, but an unchanged
// image costs a 304 instead of a new download.
export async function wikiImageResponse(
  c: Context,
  imageId: string,
  load: (withData: boolean) => Promise<StoredImage>,
) {
  const etag = `"${imageId}"`;
  const cached = c.req.header("If-None-Match")?.includes(etag) ?? false;
  const image = await load(!cached);
  const headers = {
    ETag: etag,
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
  };
  if (!image.data) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(image.data), {
    headers: { ...headers, "Content-Type": image.mimeType },
  });
}
