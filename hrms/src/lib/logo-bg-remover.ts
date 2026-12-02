/**
 * Automatic square-background removal & tight-cropping for company logos
 * embedded onto the Digital ID card (both 3D preview, print sheet, and 300 DPI PNG export).
 *
 * Strips solid black, near-black, white, or uniform square backdrops (including enclosed
 * dark/white pockets inside rings/shields/letters) with anti-aliased edge feathering
 * and color decontamination so the logo embeds cleanly with zero square box or halo.
 */

export type BgRemovalResult = {
  changed: boolean;
  bgType: "transparent" | "black" | "white" | "solid" | "none";
};

function rgbDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Pure RGBA pixel-buffer processor (works in both browser Canvas ImageData and Node tests).
 * Mutates `data` in place to make detected square backgrounds transparent.
 */
export function removeLogoSquareBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number
): BgRemovalResult {
  const total = width * height;
  if (total === 0 || data.length < total * 4) {
    return { changed: false, bgType: "none" };
  }

  // 1. Sample perimeter pixels around all 4 edges (not just 4 corners, so subtle gradients/vignettes still register).
  const borderSamples: number[] = [];
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));

  for (let x = 0; x < width; x += stepX) {
    borderSamples.push(x); // top edge
    borderSamples.push((height - 1) * width + x); // bottom edge
  }
  for (let y = 0; y < height; y += stepY) {
    borderSamples.push(y * width); // left edge
    borderSamples.push(y * width + (width - 1)); // right edge
  }

  // If the perimeter is already mostly transparent, keep original transparency untouched.
  let transparentBorderCount = 0;
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  for (const idx of borderSamples) {
    const o = idx * 4;
    if (data[o + 3] < 24) {
      transparentBorderCount++;
    } else {
      rs.push(data[o]);
      gs.push(data[o + 1]);
      bs.push(data[o + 2]);
    }
  }

  if (transparentBorderCount / borderSamples.length >= 0.7) {
    return { changed: false, bgType: "transparent" };
  }
  if (rs.length === 0) {
    return { changed: false, bgType: "none" };
  }

  // Dominant border background color (robust median)
  const bgR = median(rs);
  const bgG = median(gs);
  const bgB = median(bs);
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
  const bgChroma = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);

  const isBlackBg = bgLum <= 48 && bgChroma <= 34;
  const isWhiteBg = bgLum >= 218 && bgChroma <= 30;

  // Verify the perimeter actually forms a consistent square backdrop (so we never corrupt full-bleed photos).
  const perimeterTolerance = isBlackBg ? 68 : isWhiteBg ? 52 : 42;
  let matchingBorderCount = 0;
  for (const idx of borderSamples) {
    const o = idx * 4;
    if (data[o + 3] < 24) {
      matchingBorderCount++;
      continue;
    }
    const dist = rgbDistance(data[o], data[o + 1], data[o + 2], bgR, bgG, bgB);
    if (dist <= perimeterTolerance) matchingBorderCount++;
  }

  const borderUniformity = matchingBorderCount / borderSamples.length;
  const requiredUniformity = isBlackBg || isWhiteBg ? 0.62 : 0.78;
  if (borderUniformity < requiredUniformity) {
    return { changed: false, bgType: "none" };
  }

  const bgType: "black" | "white" | "solid" = isBlackBg ? "black" : isWhiteBg ? "white" : "solid";

  // 2. Flood-fill from all border pixels to strip the outer square backdrop cleanly.
  const hardDist = isBlackBg ? 58 : isWhiteBg ? 46 : 40;
  const softDist = isBlackBg ? 115 : isWhiteBg ? 92 : 76;

  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total); // 1 = confirmed background
  const stack: number[] = [];

  for (let x = 0; x < width; x++) {
    stack.push(x);
    stack.push((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    stack.push(y * width);
    stack.push(y * width + (width - 1));
  }

  let removedCount = 0;

  while (stack.length > 0) {
    const idx = stack.pop()!;
    if (visited[idx]) continue;
    visited[idx] = 1;

    const o = idx * 4;
    if (data[o + 3] < 24) {
      bgMask[idx] = 1;
    } else {
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const dist = rgbDistance(r, g, b, bgR, bgG, bgB);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);

      const matchesBg =
        dist <= hardDist ||
        (isBlackBg && lum <= 36 && chroma <= 26) ||
        (isWhiteBg && lum >= 232 && chroma <= 22);

      if (!matchesBg) continue;
      bgMask[idx] = 1;
      removedCount++;
    }

    const px = idx % width;
    const py = (idx / width) | 0;
    if (px > 0 && !visited[idx - 1]) stack.push(idx - 1);
    if (px < width - 1 && !visited[idx + 1]) stack.push(idx + 1);
    if (py > 0 && !visited[idx - width]) stack.push(idx - width);
    if (py < height - 1 && !visited[idx + width]) stack.push(idx + width);
  }

  // Safety guard: if almost the entire image got wiped (>97%), abort so we don't erase a blank/monochrome graphic.
  if (removedCount === 0 || removedCount > total * 0.97) {
    return { changed: false, bgType: "none" };
  }

  // 3. Also remove enclosed background pockets (e.g., black voids trapped inside rings, shields, or letters on black-bg logos).
  if (isBlackBg || isWhiteBg) {
    for (let idx = 0; idx < total; idx++) {
      if (bgMask[idx]) continue;
      const o = idx * 4;
      if (data[o + 3] < 24) {
        bgMask[idx] = 1;
        continue;
      }
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);

      if (isBlackBg && lum <= 22 && chroma <= 16) {
        bgMask[idx] = 1;
        removedCount++;
      } else if (isWhiteBg && lum >= 242 && chroma <= 14) {
        bgMask[idx] = 1;
        removedCount++;
      }
    }
  }

  // Re-check safety guard after enclosed pocket cleanup
  if (removedCount > total * 0.97) {
    return { changed: false, bgType: "none" };
  }

  // Apply transparency to confirmed background pixels
  for (let idx = 0; idx < total; idx++) {
    if (bgMask[idx]) {
      data[idx * 4 + 3] = 0;
    }
  }

  // 4. Anti-aliased edge feathering + color decontamination (eliminates dark/white fringe halos around logo edges).
  // Run 2 boundary rings so soft JPEG glows/anti-aliasing blend seamlessly into the ID card surface.
  const isNearBg = new Uint8Array(total);
  for (let idx = 0; idx < total; idx++) {
    if (bgMask[idx]) continue;
    const px = idx % width;
    const py = (idx / width) | 0;
    if (
      (px > 0 && bgMask[idx - 1]) ||
      (px < width - 1 && bgMask[idx + 1]) ||
      (py > 0 && bgMask[idx - width]) ||
      (py < height - 1 && bgMask[idx + width])
    ) {
      isNearBg[idx] = 1;
    }
  }

  // Expand ring by 1 more pixel for smooth feathering
  const featherRing = new Uint8Array(isNearBg);
  for (let idx = 0; idx < total; idx++) {
    if (bgMask[idx] || isNearBg[idx]) continue;
    const px = idx % width;
    const py = (idx / width) | 0;
    if (
      (px > 0 && isNearBg[idx - 1]) ||
      (px < width - 1 && isNearBg[idx + 1]) ||
      (py > 0 && isNearBg[idx - width]) ||
      (py < height - 1 && isNearBg[idx + width])
    ) {
      featherRing[idx] = 1;
    }
  }

  for (let idx = 0; idx < total; idx++) {
    if (!featherRing[idx]) continue;
    const o = idx * 4;
    const a0 = data[o + 3];
    if (a0 === 0) continue;

    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const dist = rgbDistance(r, g, b, bgR, bgG, bgB);

    if (dist < softDist) {
      const t = Math.max(0, Math.min(1, (dist - hardDist * 0.5) / Math.max(1, softDist - hardDist * 0.5)));
      const newAlpha = Math.round(a0 * t);
      data[o + 3] = newAlpha;

      // Decontaminate RGB by removing the background color contribution from semi-transparent edge pixels
      if (newAlpha > 8 && t > 0.08 && t < 0.98) {
        data[o] = Math.max(0, Math.min(255, Math.round((r - bgR * (1 - t)) / t)));
        data[o + 1] = Math.max(0, Math.min(255, Math.round((g - bgG * (1 - t)) / t)));
        data[o + 2] = Math.max(0, Math.min(255, Math.round((b - bgB * (1 - t)) / t)));
      }
    }
  }

  return { changed: true, bgType };
}

/**
 * Finds the tight bounding box of all non-transparent pixels in an RGBA buffer,
 * so empty transparent borders left after background removal can be trimmed cleanly.
 */
export function findOpaqueBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 16
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (data[(row + x) * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Browser helper: loads an image URL / data URL into an offscreen canvas,
 * removes its square black/white/solid background, tightly crops excess transparent margins,
 * and returns a crisp transparent PNG data URL ready for embedded rendering & export.
 */
export function cleanLogoDataUrl(
  src: string,
  maxDim = 1024
): Promise<{ dataUrl: string; cleaned: boolean; bgType: BgRemovalResult["bgType"] }> {
  return new Promise((resolve) => {
    if (!src || src.startsWith("data:image/svg+xml")) {
      resolve({ dataUrl: src, cleaned: false, bgType: "transparent" });
      return;
    }
    if (typeof document === "undefined" || typeof Image === "undefined") {
      resolve({ dataUrl: src, cleaned: false, bgType: "none" });
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || 1;
        const h0 = img.naturalHeight || 1;
        const scale = Math.min(1, maxDim / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));

        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve({ dataUrl: src, cleaned: false, bgType: "none" });
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const result = removeLogoSquareBackground(imgData.data, w, h);

        if (!result.changed) {
          resolve({ dataUrl: src, cleaned: false, bgType: result.bgType });
          return;
        }

        ctx.putImageData(imgData, 0, 0);

        // Tight-crop transparent margins with small 3% breathing room so logo fills its embedded slot cleanly.
        const bounds = findOpaqueBounds(imgData.data, w, h);
        if (bounds) {
          const bw = bounds.maxX - bounds.minX + 1;
          const bh = bounds.maxY - bounds.minY + 1;
          const pad = Math.round(Math.max(bw, bh) * 0.03);
          const cropW = bw + pad * 2;
          const cropH = bh + pad * 2;
          const cropped = document.createElement("canvas");
          cropped.width = cropW;
          cropped.height = cropH;
          const cctx = cropped.getContext("2d");
          if (cctx) {
            cctx.drawImage(cv, bounds.minX, bounds.minY, bw, bh, pad, pad, bw, bh);
            resolve({ dataUrl: cropped.toDataURL("image/png"), cleaned: true, bgType: result.bgType });
            return;
          }
        }

        resolve({ dataUrl: cv.toDataURL("image/png"), cleaned: true, bgType: result.bgType });
      } catch {
        resolve({ dataUrl: src, cleaned: false, bgType: "none" });
      }
    };
    img.onerror = () => resolve({ dataUrl: src, cleaned: false, bgType: "none" });
    img.src = src;
  });
}

/**
 * Draws an image into a target box on a 2D canvas preserving its natural aspect ratio (object-fit: contain).
 */
export function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}
