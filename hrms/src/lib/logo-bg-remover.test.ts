import { describe, expect, it } from "vitest";
import { findOpaqueBounds, removeLogoSquareBackground } from "./logo-bg-remover";

function makeSolidImage(w: number, h: number, r: number, g: number, b: number, a = 255) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = a;
  }
  return data;
}

function fillRect(
  data: Uint8ClampedArray,
  w: number,
  x0: number,
  y0: number,
  rw: number,
  rh: number,
  r: number,
  g: number,
  b: number,
  a = 255
) {
  for (let y = y0; y < y0 + rh; y++) {
    for (let x = x0; x < x0 + rw; x++) {
      const o = (y * w + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = a;
    }
  }
}

describe("removeLogoSquareBackground", () => {
  it("removes a solid black square background and enclosed black holes while preserving the logo emblem", () => {
    const w = 40;
    const h = 40;
    // Pure black square background
    const data = makeSolidImage(w, h, 4, 4, 6, 255);
    // Draw a hollow cyan/gold emblem ring (outer 10..30, inner hole 16..24)
    fillRect(data, w, 10, 10, 20, 20, 53, 208, 255, 255);
    fillRect(data, w, 16, 16, 8, 8, 2, 2, 3, 255);

    const res = removeLogoSquareBackground(data, w, h);
    expect(res.changed).toBe(true);
    expect(res.bgType).toBe("black");

    // Outer corner must be fully transparent
    expect(data[3]).toBe(0);
    // Enclosed black hole inside the emblem ring must also be transparent
    expect(data[(20 * w + 20) * 4 + 3]).toBe(0);
    // Emblem ring pixel itself must remain opaque
    expect(data[(12 * w + 12) * 4 + 3]).toBe(255);

    // Tight bounding box should match the emblem (10..29)
    const bounds = findOpaqueBounds(data, w, h);
    expect(bounds).toEqual({ minX: 10, minY: 10, maxX: 29, maxY: 29 });
  });

  it("removes a solid white square background while keeping dark logo artwork", () => {
    const w = 40;
    const h = 40;
    const data = makeSolidImage(w, h, 255, 255, 255, 255);
    fillRect(data, w, 12, 12, 16, 16, 15, 30, 65, 255);

    const res = removeLogoSquareBackground(data, w, h);
    expect(res.changed).toBe(true);
    expect(res.bgType).toBe("white");
    expect(data[3]).toBe(0);
    expect(data[(20 * w + 20) * 4 + 3]).toBe(255);
  });

  it("leaves already-transparent PNG logos untouched", () => {
    const w = 32;
    const h = 32;
    const data = makeSolidImage(w, h, 0, 0, 0, 0);
    fillRect(data, w, 8, 8, 16, 16, 255, 200, 50, 255);

    const res = removeLogoSquareBackground(data, w, h);
    expect(res.changed).toBe(false);
    expect(res.bgType).toBe("transparent");
    expect(data[(16 * w + 16) * 4 + 3]).toBe(255);
  });

  it("does not corrupt a varied full-bleed photographic image", () => {
    const w = 32;
    const h = 32;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        data[o] = (x * 8) % 256;
        data[o + 1] = (y * 8) % 256;
        data[o + 2] = ((x + y) * 6) % 256;
        data[o + 3] = 255;
      }
    }

    const res = removeLogoSquareBackground(data, w, h);
    expect(res.changed).toBe(false);
    expect(res.bgType).toBe("none");
  });
});
