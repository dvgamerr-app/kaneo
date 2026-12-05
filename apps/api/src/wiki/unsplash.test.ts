import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  downloadUnsplashCover,
  isUnsplashEnabled,
  searchUnsplashPhotos,
} from "./unsplash";

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
const fetchMock = vi.fn();
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

beforeEach(() => {
  vi.stubEnv("UNSPLASH_ACCESS_KEY", "test-key");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("Unsplash", () => {
  it("is off without an access key", () => {
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "  ");
    expect(isUnsplashEnabled()).toBe(false);
  });

  it("returns only photos whose thumbnails live on Unsplash", async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        results: [
          {
            id: "abcdef123",
            alt_description: "Beach",
            urls: { small: "https://images.unsplash.com/photo-1?w=400" },
            user: { name: "Aldo", links: { html: "https://unsplash.com/@a" } },
          },
          {
            id: "zzzzzz999",
            urls: { small: "https://evil.example/photo.jpg" },
          },
        ],
      }),
    );
    const photos = await searchUnsplashPhotos("beach", 1);
    expect(photos.map((photo) => photo.id)).toEqual(["abcdef123"]);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toContain("/search/photos?");
    expect(String(url)).toContain("query=beach");
    expect(init.headers.Authorization).toBe("Client-ID test-key");
  });

  it("downloads the Unsplash-hosted image for a photo id", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({
          urls: { regular: "https://images.unsplash.com/photo-1?w=1080" },
          links: {
            download_location: "https://api.unsplash.com/photos/x/download",
          },
        }),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array(jpeg)))
      .mockResolvedValueOnce(json({}));
    const cover = await downloadUnsplashCover("abcdef123");
    expect(cover.mimeType).toBe("image/jpeg");
    expect(cover.bytes.equals(jpeg)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("never fetches an image host other than images.unsplash.com", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ urls: { regular: "http://169.254.169.254/latest" } }),
    );
    await expect(downloadUnsplashCover("abcdef123")).rejects.toMatchObject({
      status: 502,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects ids that are not Unsplash photo ids", async () => {
    await expect(downloadUnsplashCover("../admin")).rejects.toMatchObject({
      status: 400,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a download that is not a supported image", async () => {
    fetchMock
      .mockResolvedValueOnce(
        json({ urls: { regular: "https://images.unsplash.com/p?w=1080" } }),
      )
      .mockResolvedValueOnce(new Response("<html></html>"));
    await expect(downloadUnsplashCover("abcdef123")).rejects.toMatchObject({
      status: 502,
    });
  });
});
