/**
 * 100% Offline Auto-Color Frame Propagation Engine
 *
 * Takes a colored reference frame (e.g., Frame 1) and propagates its colors
 * sequentially into the closed line-art regions of target frames (F2..F12)
 * purely on-device via Canvas pixels — no internet, no API key, no model download.
 */

export interface AutoColorOptions {
  /** Threshold (10..150) for treating dark/opaque strokes as ink outlines */
  lineThreshold?: number;
  /** Under-line color bleed (0..3 px) to prevent white halos next to black lines */
  bleedPx?: number;
  /** Skip regions that already contain painted color (preserves manual edits) */
  skipAlreadyColored?: boolean;
  /** Keep background transparent inside the standalone color layer output */
  progress?: (done: number, total: number, frameIdx: number) => void;
}

export interface AutoColorFrameResult {
  frameIndex: number;
  coloredDataUrl: string;
  colorLayerDataUrl: string;
  matchedRegions: number;
  totalRegions: number;
}

interface RegionDescriptor {
  id: number;
  area: number;
  cx: number;
  cy: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
  touchesEdge: boolean;
  pixels: number[];
  /** Dominant RGBA color if painted (null if unpainted white/transparent) */
  color: [number, number, number, number] | null;
  isPainted: boolean;
}

interface FrameAnalysis {
  workW: number;
  workH: number;
  labels: Int32Array;
  inkMask: Uint8Array;
  inkCx: number;
  inkCy: number;
  inkCount: number;
  regions: RegionDescriptor[];
  paintedPixels: Array<{ x: number; y: number; r: number; g: number; b: number; a: number }>;
}

const MAX_WORK_DIM = 420;

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load frame image'));
    img.src = url;
  });
}

function getLuminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getChroma(r: number, g: number, b: number): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

function detectIsTransparentCanvas(data: Uint8ClampedArray): boolean {
  let transparentCount = 0;
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / 2500));
  let sampled = 0;
  for (let i = 0; i < total; i += step) {
    if (data[i * 4 + 3] < 40) transparentCount += 1;
    sampled += 1;
  }
  return sampled > 0 && transparentCount / sampled > 0.2;
}

function buildInkMask(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  lineThreshold: number,
  isTransparent: boolean
): Uint8Array {
  const n = w * h;
  const rawInk = new Uint8Array(n);
  const darkCutoff = Math.max(20, Math.min(200, 255 - lineThreshold * 1.4));
  const chromaCutoff = Math.max(28, lineThreshold * 0.75);

  for (let i = 0; i < n; i += 1) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 35) continue;
    const lum = getLuminance(r, g, b);
    const chroma = getChroma(r, g, b);
    // Treat dark, low-chroma strokes as line-art outlines
    if (lum < darkCutoff && chroma < chromaCutoff) {
      rawInk[i] = 1;
    } else if (isTransparent && a > 190 && lum < darkCutoff + 35 && chroma < chromaCutoff + 18) {
      rawInk[i] = 1;
    }
  }

  // Light 1px gap-closing pass: bridge 1px horizontal/vertical breaks between ink pixels
  const closed = new Uint8Array(rawInk);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const p = y * w + x;
      if (rawInk[p]) continue;
      if (
        (rawInk[p - 1] && rawInk[p + 1]) ||
        (rawInk[p - w] && rawInk[p + w])
      ) {
        closed[p] = 1;
      }
    }
  }
  return closed;
}

function isPaintedColorPixel(
  r: number,
  g: number,
  b: number,
  a: number,
  isInk: boolean,
  isTransparent: boolean
): boolean {
  if (isInk) return false;
  if (a < 80) return false;
  if (isTransparent) return true;
  const lum = getLuminance(r, g, b);
  const chroma = getChroma(r, g, b);
  // Skip pure/near-white paper pixels
  if (lum > 240 && chroma < 16) return false;
  return true;
}

function computeDominantColor(
  pixels: number[],
  data: Uint8ClampedArray,
  inkMask: Uint8Array,
  isTransparent: boolean
): { color: [number, number, number, number] | null; isPainted: boolean } {
  // Bucket colors at 4-bit quantization (16 levels per channel) to pick clean flat color
  const buckets = new Map<string, { count: number; r: number; g: number; b: number; a: number }>();
  let paintedCount = 0;

  for (let k = 0; k < pixels.length; k += 1) {
    const p = pixels[k];
    if (inkMask[p]) continue;
    const idx = p * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (!isPaintedColorPixel(r, g, b, a, false, isTransparent)) continue;
    paintedCount += 1;
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.a += a;
    } else {
      buckets.set(key, { count: 1, r, g, b, a });
    }
  }

  if (paintedCount < Math.max(4, pixels.length * 0.12)) {
    return { color: null, isPainted: false };
  }

  let best: { count: number; r: number; g: number; b: number; a: number } | null = null;
  for (const entry of buckets.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  if (!best) return { color: null, isPainted: false };

  return {
    color: [
      Math.round(best.r / best.count),
      Math.round(best.g / best.count),
      Math.round(best.b / best.count),
      255,
    ],
    isPainted: true,
  };
}

function analyzeFrame(
  imageData: ImageData,
  lineThreshold: number
): FrameAnalysis {
  const { width: workW, height: workH, data } = imageData;
  const n = workW * workH;
  const isTransparent = detectIsTransparentCanvas(data);
  const inkMask = buildInkMask(data, workW, workH, lineThreshold, isTransparent);

  let inkSumX = 0;
  let inkSumY = 0;
  let inkCount = 0;
  for (let y = 0; y < workH; y += 1) {
    for (let x = 0; x < workW; x += 1) {
      if (inkMask[y * workW + x]) {
        inkSumX += x;
        inkSumY += y;
        inkCount += 1;
      }
    }
  }
  const inkCx = inkCount > 0 ? inkSumX / inkCount : workW / 2;
  const inkCy = inkCount > 0 ? inkSumY / inkCount : workH / 2;

  const labels = new Int32Array(n);
  labels.fill(-1);
  const regions: RegionDescriptor[] = [];
  const stack: number[] = [];

  for (let y = 0; y < workH; y += 1) {
    for (let x = 0; x < workW; x += 1) {
      const start = y * workW + x;
      if (inkMask[start] || labels[start] !== -1) continue;

      const regionId = regions.length;
      const pixels: number[] = [];
      let sumX = 0;
      let sumY = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let touchesEdge = false;

      stack.length = 0;
      stack.push(start);
      labels[start] = regionId;

      while (stack.length > 0) {
        const p = stack.pop()!;
        const px = p % workW;
        const py = (p - px) / workW;
        pixels.push(p);
        sumX += px;
        sumY += py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (px === 0 || py === 0 || px === workW - 1 || py === workH - 1) {
          touchesEdge = true;
        }

        if (px > 0) {
          const left = p - 1;
          if (!inkMask[left] && labels[left] === -1) {
            labels[left] = regionId;
            stack.push(left);
          }
        }
        if (px < workW - 1) {
          const right = p + 1;
          if (!inkMask[right] && labels[right] === -1) {
            labels[right] = regionId;
            stack.push(right);
          }
        }
        if (py > 0) {
          const up = p - workW;
          if (!inkMask[up] && labels[up] === -1) {
            labels[up] = regionId;
            stack.push(up);
          }
        }
        if (py < workH - 1) {
          const down = p + workW;
          if (!inkMask[down] && labels[down] === -1) {
            labels[down] = regionId;
            stack.push(down);
          }
        }
      }

      if (pixels.length < 3) continue;

      const dominant = computeDominantColor(pixels, data, inkMask, isTransparent);
      // Skip large outer background regions touching canvas border unless intentionally painted with color
      const isOuterBg = touchesEdge && pixels.length > n * 0.14;
      if (isOuterBg && !dominant.isPainted) continue;

      regions.push({
        id: regionId,
        area: pixels.length,
        cx: sumX / pixels.length,
        cy: sumY / pixels.length,
        minX,
        minY,
        maxX,
        maxY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        touchesEdge,
        pixels,
        color: isOuterBg ? null : dominant.color,
        isPainted: isOuterBg ? false : dominant.isPainted,
      });
    }
  }

  // Subsample painted pixels as fallback for freehand brush colors inside unclosed areas
  const paintedPixels: FrameAnalysis['paintedPixels'] = [];
  const stride = 4;
  for (let y = 0; y < workH; y += stride) {
    for (let x = 0; x < workW; x += stride) {
      const p = y * workW + x;
      if (inkMask[p]) continue;
      const idx = p * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (isPaintedColorPixel(r, g, b, a, false, isTransparent)) {
        paintedPixels.push({ x, y, r, g, b, a: 255 });
      }
    }
  }

  return {
    workW,
    workH,
    labels,
    inkMask,
    inkCx,
    inkCy,
    inkCount,
    regions,
    paintedPixels,
  };
}

function matchRegionColor(
  target: RegionDescriptor,
  prev: FrameAnalysis,
  shiftX: number,
  shiftY: number
): [number, number, number, number] | null {
  const diag = Math.hypot(prev.workW, prev.workH) || 1;
  const paintedRegions = prev.regions.filter((r) => r.isPainted && r.color);

  // Build lookup map of prev regionId -> RegionDescriptor
  const byId = new Map<number, RegionDescriptor>();
  for (const r of paintedRegions) byId.set(r.id, r);

  // Count shifted pixel overlap against painted regions in prev frame
  const overlapCounts = new Map<number, number>();
  const sampleStep = Math.max(1, Math.floor(target.pixels.length / 450));
  let sampled = 0;

  for (let i = 0; i < target.pixels.length; i += sampleStep) {
    const p = target.pixels[i];
    const tx = p % prev.workW;
    const ty = (p - tx) / prev.workW;
    const px = Math.round(tx - shiftX);
    const py = Math.round(ty - shiftY);
    if (px < 0 || py < 0 || px >= prev.workW || py >= prev.workH) continue;
    const lbl = prev.labels[py * prev.workW + px];
    if (lbl !== -1 && byId.has(lbl)) {
      overlapCounts.set(lbl, (overlapCounts.get(lbl) || 0) + 1);
    }
    sampled += 1;
  }

  let bestColor: [number, number, number, number] | null = null;
  let bestScore = -1;

  for (const pr of paintedRegions) {
    const overlapHits = overlapCounts.get(pr.id) || 0;
    const overlapRatio = sampled > 0 ? overlapHits / sampled : 0;

    const shiftedCx = pr.cx + shiftX;
    const shiftedCy = pr.cy + shiftY;
    const dist = Math.hypot(target.cx - shiftedCx, target.cy - shiftedCy) / diag;
    const distScore = Math.max(0, 1 - dist * 3.4);

    const areaRatio = Math.min(target.area, pr.area) / Math.max(1, Math.max(target.area, pr.area));
    const aspectT = target.w / Math.max(1, target.h);
    const aspectP = pr.w / Math.max(1, pr.h);
    const aspectScore = Math.min(aspectT, aspectP) / Math.max(0.01, Math.max(aspectT, aspectP));

    const score =
      overlapRatio * 0.62 +
      distScore * 0.22 +
      areaRatio * 0.1 +
      aspectScore * 0.06;

    if (score > bestScore) {
      bestScore = score;
      bestColor = pr.color;
    }
  }

  if (bestColor && bestScore >= 0.16) {
    return bestColor;
  }

  // Fallback: nearest painted pixel in previous frame around shifted centroid
  if (prev.paintedPixels.length > 0) {
    const goalX = target.cx - shiftX;
    const goalY = target.cy - shiftY;
    let nearestDist = Infinity;
    let nearest: FrameAnalysis['paintedPixels'][0] | null = null;
    for (let i = 0; i < prev.paintedPixels.length; i += 1) {
      const pp = prev.paintedPixels[i];
      const d = Math.hypot(pp.x - goalX, pp.y - goalY);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = pp;
      }
    }
    if (nearest && nearestDist / diag < 0.2) {
      return [nearest.r, nearest.g, nearest.b, 255];
    }
  }

  return null;
}

function renderColorMaskToFullRes(
  workColors: Uint8ClampedArray,
  workW: number,
  workH: number,
  fullW: number,
  fullH: number,
  targetImg: HTMLImageElement,
  bleedPx: number
): { coloredDataUrl: string; colorLayerDataUrl: string } {
  // Put low-res flat region colors onto a small canvas
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = workW;
  smallCanvas.height = workH;
  const sctx = smallCanvas.getContext('2d')!;
  const sImg = sctx.createImageData(workW, workH);
  sImg.data.set(workColors);

  // Optional under-line bleed to remove white gaps next to black ink lines
  if (bleedPx > 0) {
    const src = new Uint8ClampedArray(workColors);
    for (let pass = 0; pass < bleedPx; pass += 1) {
      const current = new Uint8ClampedArray(sImg.data);
      for (let y = 1; y < workH - 1; y += 1) {
        for (let x = 1; x < workW - 1; x += 1) {
          const idx = (y * workW + x) * 4;
          if (current[idx + 3] > 0) continue;
          const neighbors = [idx - 4, idx + 4, idx - workW * 4, idx + workW * 4];
          for (const nIdx of neighbors) {
            if (current[nIdx + 3] > 0) {
              sImg.data[idx] = current[nIdx];
              sImg.data[idx + 1] = current[nIdx + 1];
              sImg.data[idx + 2] = current[nIdx + 2];
              sImg.data[idx + 3] = 255;
              break;
            }
          }
        }
      }
      void src;
    }
  }
  sctx.putImageData(sImg, 0, 0);

  // Full-resolution standalone color layer canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = fullW;
  colorCanvas.height = fullH;
  const cctx = colorCanvas.getContext('2d')!;
  cctx.imageSmoothingEnabled = true;
  cctx.drawImage(smallCanvas, 0, 0, fullW, fullH);
  const colorLayerDataUrl = colorCanvas.toDataURL('image/png');

  // Composited frame: color underneath + crisp original line-art on top
  const outCanvas = document.createElement('canvas');
  outCanvas.width = fullW;
  outCanvas.height = fullH;
  const octx = outCanvas.getContext('2d')!;
  octx.drawImage(colorCanvas, 0, 0);

  // Re-composite original frame on top with white paper turned transparent so ink stays razor sharp
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = fullW;
  inkCanvas.height = fullH;
  const ictx = inkCanvas.getContext('2d')!;
  ictx.drawImage(targetImg, 0, 0, fullW, fullH);
  const inkImg = ictx.getImageData(0, 0, fullW, fullH);
  const d = inkImg.data;
  const isTransparent = detectIsTransparentCanvas(d);
  if (!isTransparent) {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = getLuminance(r, g, b);
      const chroma = getChroma(r, g, b);
      if (lum > 232 && chroma < 18) {
        d[i + 3] = 0;
      } else if (lum > 180 && chroma < 24) {
        // Soft anti-aliased transition for clean ink edges over fill color
        d[i + 3] = Math.round(((232 - lum) / 52) * 255);
      }
    }
    ictx.putImageData(inkImg, 0, 0);
  }
  octx.drawImage(inkCanvas, 0, 0);

  return {
    coloredDataUrl: outCanvas.toDataURL('image/png'),
    colorLayerDataUrl,
  };
}

/**
 * Run offline color propagation across a sequence of frame dataUrls starting from referenceIndex.
 */
export async function propagateColorsOffline(
  frameUrls: string[],
  referenceIndex: number,
  targetIndices: number[],
  width: number,
  height: number,
  options: AutoColorOptions = {}
): Promise<AutoColorFrameResult[]> {
  const lineThreshold = options.lineThreshold ?? 68;
  const bleedPx = Math.max(0, Math.min(3, Math.round(options.bleedPx ?? 1)));
  const skipAlreadyColored = options.skipAlreadyColored ?? true;

  const refUrl = frameUrls[referenceIndex];
  if (!refUrl || targetIndices.length === 0) return [];

  const scale = Math.min(1, MAX_WORK_DIM / Math.max(width, height, 1));
  const workW = Math.max(32, Math.round(width * scale));
  const workH = Math.max(32, Math.round(height * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const wctx = workCanvas.getContext('2d', { willReadFrequently: true })!;

  const analyzeUrl = async (url: string): Promise<{ img: HTMLImageElement; analysis: FrameAnalysis }> => {
    const img = await loadImg(url);
    wctx.clearRect(0, 0, workW, workH);
    wctx.drawImage(img, 0, 0, workW, workH);
    const imgData = wctx.getImageData(0, 0, workW, workH);
    return { img, analysis: analyzeFrame(imgData, lineThreshold) };
  };

  const refData = await analyzeUrl(refUrl);
  const paintedInRef = refData.analysis.regions.filter((r) => r.isPainted).length;
  if (paintedInRef === 0 && refData.analysis.paintedPixels.length < 5) {
    throw new Error('রেফারেন্স ফ্রেমে কোনো কালার পাওয়া যায়নি! আগে ফ্রেমটিতে অন্তত একটি রঙ করুন।');
  }

  // Sort target frames outward from referenceIndex so chaining tracks smoothly
  const forward = targetIndices.filter((i) => i > referenceIndex).sort((a, b) => a - b);
  const backward = targetIndices.filter((i) => i < referenceIndex).sort((a, b) => b - a);
  const batches = [forward, backward].filter((b) => b.length > 0);

  const results: AutoColorFrameResult[] = [];
  let doneCount = 0;

  for (const batch of batches) {
    let prevAnalysis: FrameAnalysis = refData.analysis;

    for (const idx of batch) {
      const targetUrl = frameUrls[idx];
      if (!targetUrl) {
        doneCount += 1;
        options.progress?.(doneCount, targetIndices.length, idx);
        continue;
      }

      const { img: targetImg, analysis: targetAnalysis } = await analyzeUrl(targetUrl);

      // Estimate frame-to-frame global ink motion offset
      const shiftX =
        prevAnalysis.inkCount > 10 && targetAnalysis.inkCount > 10
          ? targetAnalysis.inkCx - prevAnalysis.inkCx
          : 0;
      const shiftY =
        prevAnalysis.inkCount > 10 && targetAnalysis.inkCount > 10
          ? targetAnalysis.inkCy - prevAnalysis.inkCy
          : 0;

      const workColors = new Uint8ClampedArray(workW * workH * 4);
      let matchedRegions = 0;
      let totalRegions = 0;

      for (const region of targetAnalysis.regions) {
        if (region.touchesEdge && region.area > workW * workH * 0.14) continue;
        totalRegions += 1;

        if (skipAlreadyColored && region.isPainted && region.color) {
          // Keep user's manual color on this region and chain it to next frame
          matchedRegions += 1;
          for (const p of region.pixels) {
            const ci = p * 4;
            workColors[ci] = region.color[0];
            workColors[ci + 1] = region.color[1];
            workColors[ci + 2] = region.color[2];
            workColors[ci + 3] = 255;
          }
          continue;
        }

        const matchedColor = matchRegionColor(region, prevAnalysis, shiftX, shiftY);
        if (matchedColor) {
          matchedRegions += 1;
          region.color = matchedColor;
          region.isPainted = true;
          for (const p of region.pixels) {
            const ci = p * 4;
            workColors[ci] = matchedColor[0];
            workColors[ci + 1] = matchedColor[1];
            workColors[ci + 2] = matchedColor[2];
            workColors[ci + 3] = 255;
          }
        }
      }

      const rendered = renderColorMaskToFullRes(
        workColors,
        workW,
        workH,
        width,
        height,
        targetImg,
        bleedPx
      );

      results.push({
        frameIndex: idx,
        coloredDataUrl: rendered.coloredDataUrl,
        colorLayerDataUrl: rendered.colorLayerDataUrl,
        matchedRegions,
        totalRegions,
      });

      // Chain colored regions forward so moving poses stay aligned
      prevAnalysis = targetAnalysis;
      doneCount += 1;
      options.progress?.(doneCount, targetIndices.length, idx);

      // Yield to browser UI thread so progress bar animates smoothly on mobile
      await new Promise((r) => window.setTimeout(r, 12));
    }
  }

  return results;
}
