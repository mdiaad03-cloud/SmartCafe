import { describe, it, expect, vi, afterEach } from "vitest";
import { preparePhoto } from "../utils/image";
import { parsePrice } from "../utils/price";
import { resolveDrinkImage } from "../data/drinkImages";
import api from "../services/api";
import { uploadImage } from "../services/menuAdminService";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("parsePrice", () => {
  it("accepts Latin, Arabic and Persian digits", () => {
    expect(parsePrice("45.50")).toEqual({ value: 45.5 });
    expect(parsePrice(" ١٢٣٫٤ ")).toEqual({ value: 123.4 });
    expect(parsePrice("۷")).toEqual({ value: 7 });
  });

  it("rejects empty, negative and too precise values", () => {
    for (const text of ["", "-1", "1.234", "1e3", "4,5"]) {
      expect(parsePrice(text).error).toBe("admin.errPriceFormat");
    }
  });
});

describe("resolveDrinkImage", () => {
  it("puts the API base in front of uploaded photos without a double slash", () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.test/");
    expect(resolveDrinkImage({ image: "/api/item/image/abc" })).toBe("https://api.test/api/item/image/abc");
    expect(resolveDrinkImage({ image: "/other.png" })).toBe("/other.png");
    expect(resolveDrinkImage({ image: "https://cdn.test/a.png" })).toBe("https://cdn.test/a.png");
  });

  it("keeps the path on the same origin without a base", () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    expect(resolveDrinkImage({ image: "/api/item/image/abc" })).toBe("/api/item/image/abc");
  });
});

// jsdom has no canvas, so the encoder is faked: `size(type, quality)` decides each result.
function fakeCanvas(size, supported = ["image/webp", "image/jpeg"]) {
  const context = { drawImage: vi.fn(), fillRect: vi.fn() };
  const canvas = {
    getContext: () => context,
    toBlob: (done, type, quality) => {
      const actual = supported.includes(type) ? type : "image/png";
      done({ type: actual, size: size(actual, quality) });
    },
  };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 3000, height: 1500, close: vi.fn() }));
  vi.spyOn(document, "createElement").mockReturnValue(canvas);
  return { canvas, context };
}

describe("preparePhoto", () => {
  it("shrinks to 900px and lowers the quality until it fits", async () => {
    const { canvas } = fakeCanvas((type, quality) => (quality > 0.7 ? 600 * 1024 : 100));
    const blob = await preparePhoto({});
    expect([canvas.width, canvas.height]).toEqual([900, 450]);
    expect(blob).toEqual({ type: "image/webp", size: 100 });
  });

  it("falls back to JPEG on a white background", async () => {
    const { context } = fakeCanvas(() => 100, ["image/jpeg"]);
    expect((await preparePhoto({})).type).toBe("image/jpeg");
    expect(context.fillRect).toHaveBeenCalled();
  });

  it("rejects a file that is not an image", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("bad")));
    await expect(preparePhoto({})).rejects.toThrow();
  });
});

describe("uploadImage", () => {
  it("posts the photo as multipart field 'file'", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { url: "/api/item/image/abc" } });
    await expect(uploadImage(new Blob(["x"], { type: "image/jpeg" }))).resolves.toEqual({ url: "/api/item/image/abc" });
    const [path, form] = post.mock.calls[0];
    expect(path).toBe("/api/item/uploadImage");
    expect(form.get("file").name).toBe("photo.jpg");
  });
});
