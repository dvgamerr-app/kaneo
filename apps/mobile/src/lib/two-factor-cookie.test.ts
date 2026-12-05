import { describe, expect, it } from "vite-plus/test";
import { twoFactorCookie } from "./two-factor-cookie";

describe("twoFactorCookie", () => {
  it("finds the cookie among several", () => {
    expect(
      twoFactorCookie(
        "better-auth.session_token=; Max-Age=0; Path=/, better-auth.two_factor=abc.def%3D; Max-Age=600; Path=/; HttpOnly",
      ),
    ).toBe("better-auth.two_factor=abc.def%3D");
  });
  it("keeps secure prefixes", () => {
    expect(twoFactorCookie("__Secure-better-auth.two_factor=xyz; Secure")).toBe(
      "__Secure-better-auth.two_factor=xyz",
    );
  });
  it("returns null without one", () => {
    expect(twoFactorCookie(null)).toBeNull();
    expect(twoFactorCookie("a=b")).toBeNull();
  });
});
