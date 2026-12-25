import { HTTPException } from "hono/http-exception";
import { expect, it } from "vite-plus/test";
import { clientKey, createShareLookupLimit } from "./share-lookup-limit";

const miss = async () => {
  throw new HTTPException(404);
};
const status = (attempt: Promise<unknown>) =>
  attempt.then(
    () => 200,
    (error: HTTPException) => error.status,
  );

it("blocks one client after 30 unknown links, even in parallel, until the window ends", async () => {
  let time = 0;
  const limited = createShareLookupLimit(() => time);
  const burst = await Promise.all(
    Array.from({ length: 40 }, () => status(limited("1.1.1.1", miss))),
  );
  expect(burst.filter((code) => code === 404)).toHaveLength(30);
  expect(burst.filter((code) => code === 429)).toHaveLength(10);
  expect(await status(limited("2.2.2.2", miss))).toBe(404);
  time = 10 * 60 * 1000;
  expect(await status(limited("1.1.1.1", miss))).toBe(404);
});

it("never counts links that exist", async () => {
  const limited = createShareLookupLimit();
  for (let count = 0; count < 100; count++)
    expect(await status(limited("1.1.1.1", async () => "page"))).toBe(200);
});

it("counts an IPv6 /64 as one client", () => {
  expect(clientKey("2001:db8::1")).toBe(clientKey("2001:0db8:0:0:9::2"));
  expect(clientKey("2001:db8:0:1::1")).not.toBe(clientKey("2001:db8::1"));
  expect(clientKey("::1")).toBe("0:0:0:0");
});
