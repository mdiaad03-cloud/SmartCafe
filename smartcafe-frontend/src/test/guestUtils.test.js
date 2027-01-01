import { describe, expect, it } from "vitest";
import { contrastWithWhite, readableAccent } from "../utils/contrast";
import { buildCsp, cspPlugin } from "../utils/csp";
import { dayMonthYear } from "../utils/date";
import { slugFromPath } from "../utils/guestSession";

describe("branding contrast", () => {
  it("keeps an accent that already carries white text", () => {
    expect(readableAccent("#F25A3C")).toBe("#F25A3C");
    expect(readableAccent("#000000")).toBe("#000000");
  });

  it("darkens a light accent until white text has 3:1", () => {
    for (const color of ["#FFFFFF", "#FFEE00", "#ffb340", "#A0E0FF"]) {
      const result = readableAccent(color);
      expect(result).not.toBe(color);
      expect(contrastWithWhite(result)).toBeGreaterThanOrEqual(3);
    }
  });

  it("ignores anything that is not #RRGGBB", () => {
    for (const value of [null, undefined, "", "red", "#fff", "#12345g", "url(x)"]) {
      expect(readableAccent(value)).toBeNull();
    }
  });
});

describe("CSP", () => {
  it("allows only the API origin beyond the site itself", () => {
    const csp = buildCsp("https://api.example.test/base/");
    expect(csp).toContain("default-src 'self';");
    expect(csp).toContain("script-src 'self';");
    expect(csp).toContain("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com");
    expect(csp).toContain("font-src https://fonts.gstatic.com");
    expect(csp).toContain("img-src 'self' data: blob: https: https://api.example.test;");
    expect(csp).toContain("connect-src 'self' https://api.example.test;");
    expect(csp).toContain("media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
    expect(csp).not.toContain("/base");
  });

  it("stays same-origin without an API URL", () => {
    for (const url of ["", undefined, "/api"]) {
      expect(buildCsp(url)).toContain("connect-src 'self';");
    }
  });

  it("adds the meta tag to builds only", () => {
    const plugin = cspPlugin("https://api.example.test");
    expect(plugin.apply).toBe("build");
    const [tag] = plugin.transformIndexHtml();
    expect(tag).toMatchObject({ tag: "meta", injectTo: "head-prepend" });
    expect(tag.attrs["http-equiv"]).toBe("Content-Security-Policy");
    expect(tag.attrs.content).toBe(buildCsp("https://api.example.test"));
  });
});

it("reads the cafe slug from the URL and ignores a malformed one", () => {
  expect(slugFromPath("/c/demo/booking")).toBe("demo");
  expect(slugFromPath("/c/caf%C3%A9")).toBe("café");
  expect(slugFromPath("/c/%E0")).toBeNull();
  expect(slugFromPath("/menu")).toBeNull();
});

it("writes dates as dd/mm/yyyy", () => {
  expect(dayMonthYear("2030-06-01")).toBe("01/06/2030");
  expect(dayMonthYear("")).toBe("");
});
