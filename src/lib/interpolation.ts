import {
  ActivePrinciple,
  InBetweenFrameParam,
  InBetweenPlan,
} from '../types/studio';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './sampleRigs';

export interface SubjectBounds {
  cx: number;
  cy: number;
  w: number;
  h: number;
  isBlank: boolean;
}

interface ForegroundInfo {
  useAlpha: boolean;
  bgR: number;
  bgG: number;
  bgB: number;
}

interface ComponentBox {
  cx: number;
  cy: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
  label: number;
}

export function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode frame image'));
    img.src = dataUrl;
  });
}

function detectBackground(data: Uint8ClampedArray, width: number, height: number): ForegroundInfo {
  let transparentCount = 0;
  const stride = 4;
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      if (data[(y * width + x) * 4 + 3] < 24) transparentCount++;
    }
  }
  const sampledTotal = Math.ceil(width / stride) * Math.ceil(height / stride);
  const useAlpha = transparentCount > sampledTotal * 0.1;
  return { useAlpha, bgR: data[0], bgG: data[1], bgB: data[2] };
}

function isPixelActive(
  data: Uint8ClampedArray,
  idx: number,
  bg: ForegroundInfo
): boolean {
  if (bg.useAlpha) return data[idx + 3] > 28;
  const dr = Math.abs(data[idx] - bg.bgR);
  const dg = Math.abs(data[idx + 1] - bg.bgG);
  const db = Math.abs(data[idx + 2] - bg.bgB);
  return dr + dg + db > 42;
}

function measureSubjectBounds(canvas: HTMLCanvasElement): SubjectBounds {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      cx: canvas.width / 2,
      cy: canvas.height / 2,
      w: canvas.width,
      h: canvas.height,
      isBlank: true,
    };
  }
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  const bg = detectBackground(data, width, height);

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let sumX = 0;
  let sumY = 0;
  let count = 0;

  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (isPixelActive(data, (y * width + x) * 4, bg)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
        count++;
      }
    }
  }

  if (count < 20) {
    return { cx: width / 2, cy: height / 2, w: width, h: height, isBlank: true };
  }

  return {
    cx: sumX / count,
    cy: sumY / count,
    w: Math.max(16, maxX - minX),
    h: Math.max(16, maxY - minY),
    isBlank: false,
  };
}

/**
 * Computes an approximate Euclidean Distance Transform (2-pass Chamfer 3-4)
 * on a binary grid (mask[i] === 1 means ink/foreground).
 * Returns distance to the nearest foreground pixel for every cell.
 */
function computeDistanceField(mask: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e6;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    dist[i] = mask[i] ? 0 : INF;
  }

  // Forward pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      let d = dist[i];
      if (x > 0 && dist[i - 1] + 1 < d) d = dist[i - 1] + 1;
      if (y > 0) {
        const up = row - w + x;
        if (dist[up] + 1 < d) d = dist[up] + 1;
        if (x > 0 && dist[up - 1] + 1.414 < d) d = dist[up - 1] + 1.414;
        if (x + 1 < w && dist[up + 1] + 1.414 < d) d = dist[up + 1] + 1.414;
      }
      dist[i] = d;
    }
  }

  // Backward pass
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const i = row + x;
      let d = dist[i];
      if (x + 1 < w && dist[i + 1] + 1 < d) d = dist[i + 1] + 1;
      if (y + 1 < h) {
        const dn = row + w + x;
        if (dist[dn] + 1 < d) d = dist[dn] + 1;
        if (x > 0 && dist[dn - 1] + 1.414 < d) d = dist[dn - 1] + 1.414;
        if (x + 1 < w && dist[dn + 1] + 1.414 < d) d = dist[dn + 1] + 1.414;
      }
      dist[i] = d;
    }
  }

  return dist;
}

/**
 * Signed Distance Field: negative INSIDE foreground, positive OUTSIDE.
 */
function computeSignedDistanceField(mask: Uint8Array, w: number, h: number): Float32Array {
  const outside = computeDistanceField(mask, w, h);
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inv[i] = mask[i] ? 0 : 1;
  const inside = computeDistanceField(inv, w, h);
  const sdf = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    sdf[i] = mask[i] ? -inside[i] : outside[i];
  }
  return sdf;
}

/**
 * Detects separate characters/objects inside a frame (e.g. 2 stick figures)
 * using morphological dilation + connected component labeling on a compact grid.
 */
function extractComponents(
  srcCanvas: HTMLCanvasElement,
  gw: number,
  gh: number
): {
  labels: Int32Array;
  components: ComponentBox[];
  mask: Uint8Array;
  data: Uint8ClampedArray;
  bg: ForegroundInfo;
  isLineArt: boolean;
} {
  const gCanvas = document.createElement('canvas');
  gCanvas.width = gw;
  gCanvas.height = gh;
  const gCtx = gCanvas.getContext('2d', { willReadFrequently: true })!;
  gCtx.drawImage(srcCanvas, 0, 0, gw, gh);
  const imgData = gCtx.getImageData(0, 0, gw, gh).data;
  const bg = detectBackground(imgData, gw, gh);

  const mask = new Uint8Array(gw * gh);
  let activeCount = 0;
  let darkInkCount = 0;

  for (let i = 0; i < gw * gh; i++) {
    const p = i * 4;
    if (isPixelActive(imgData, p, bg)) {
      mask[i] = 1;
      activeCount++;
      const lum = imgData[p] * 0.299 + imgData[p + 1] * 0.587 + imgData[p + 2] * 0.114;
      if (lum < 140) darkInkCount++;
    }
  }

  // Sparse strokes or mostly dark ink => line-art/character animation mode (ideal for crisp SDF morph!)
  const coverage = activeCount / (gw * gh);
  const isLineArt = coverage < 0.22 || (activeCount > 0 && darkInkCount / activeCount > 0.45);

  // Dilate mask by 2px so slightly detached stick-figure heads/limbs stay grouped as 1 character
  const dilated = new Uint8Array(gw * gh);
  const rad = 2;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let found = 0;
      for (let dy = -rad; dy <= rad && !found; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= gh) continue;
        const row = ny * gw;
        for (let dx = -rad; dx <= rad; dx++) {
          const nx = x + dx;
          if (nx >= 0 && nx < gw && mask[row + nx]) {
            found = 1;
            break;
          }
        }
      }
      dilated[y * gw + x] = found;
    }
  }

  const labels = new Int32Array(gw * gh);
  const components: ComponentBox[] = [];
  const queueX = new Int32Array(gw * gh);
  const queueY = new Int32Array(gw * gh);
  let nextLabel = 1;
  const minArea = Math.max(18, Math.round(gw * gh * 0.0008));

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const start = y * gw + x;
      if (!dilated[start] || labels[start] !== 0) continue;

      let head = 0;
      let tail = 0;
      queueX[tail] = x;
      queueY[tail] = y;
      tail++;
      labels[start] = nextLabel;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let sumX = 0;
      let sumY = 0;
      let area = 0;

      while (head < tail) {
        const cx = queueX[head];
        const cy = queueY[head];
        head++;
        const idx = cy * gw + cx;
        if (mask[idx]) {
          sumX += cx;
          sumY += cy;
          area++;
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;
        }
        for (let d = 0; d < 4; d++) {
          const nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0);
          const ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
          if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue;
          const nIdx = ny * gw + nx;
          if (dilated[nIdx] && labels[nIdx] === 0) {
            labels[nIdx] = nextLabel;
            queueX[tail] = nx;
            queueY[tail] = ny;
            tail++;
          }
        }
      }

      if (area >= minArea) {
        components.push({
          label: nextLabel,
          cx: sumX / area,
          cy: sumY / area,
          minX,
          minY,
          maxX,
          maxY,
          area,
        });
      }
      nextLabel++;
    }
  }

  // Sort left-to-right so matching is intuitive even when subjects stand close
  components.sort((a, b) => a.cx - b.cx);

  return { labels, components, mask, data: imgData, bg, isLineArt };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 100% on-device offline interpolation planner shaped by Disney's 12 Principles.
 */
export function buildLocalInBetweenPlan(
  frameCount: number,
  principles: ActivePrinciple[],
  preserveShape: boolean
): InBetweenPlan {
  const getW = (id: string) => principles.find((p) => p.id === id)?.weight ?? 0;

  const wSquash = getW('squash_stretch');
  const wAnticipation = getW('anticipation');
  const wFollow = getW('follow_through');
  const wSlow = getW('slow_in_out');
  const wArcs = getW('arcs');
  const wSecondary = getW('secondary_action');
  const wTiming = getW('timing');
  const wExag = getW('exaggeration');
  const wSolid = getW('solid_drawing');

  const shapeDamp = preserveShape ? 1 - wSolid * 0.35 : 1.12;
  const exagMult = 1 + wExag * 0.3;
  const arcPeakY = -0.09 * wArcs * exagMult;

  const frames: InBetweenFrameParam[] = [];
  for (let i = 1; i <= frameCount; i++) {
    const raw = i / (frameCount + 1);
    const eased = raw * (1 - wSlow) + easeInOutCubic(raw) * wSlow;

    let t = eased;
    let note = 'In-between';

    if (wAnticipation > 0.05 && raw < 0.22) {
      const dip = Math.sin((raw / 0.22) * Math.PI);
      t -= dip * 0.07 * wAnticipation;
      note = 'Anticipation dip';
    }

    if (wFollow > 0.05 && raw > 0.72) {
      const over = Math.sin(((raw - 0.72) / 0.28) * Math.PI);
      t += over * 0.05 * wFollow;
      note = 'Follow-through settle';
    }

    if (wTiming > 0.1 && raw >= 0.36 && raw <= 0.64) {
      note = 'Fast breakdown';
    }

    const arcSin = Math.sin(Math.PI * Math.max(0, Math.min(1, raw)));
    const arcOffsetY = arcSin * arcPeakY;
    const arcOffsetX = Math.sin(Math.PI * 2 * raw) * 0.008 * wSecondary;

    // Subtle volume-preserving squash & stretch so lines stay razor-sharp
    const squashWave = Math.sin(raw * Math.PI * 2) * 0.075 * wSquash * shapeDamp * exagMult;
    const stretchAxis = Math.sin(raw * Math.PI) * 0.06 * wSquash * shapeDamp;
    const scaleY = Number(
      Math.max(0.84, Math.min(1.18, 1 + stretchAxis - squashWave * 0.5)).toFixed(3)
    );
    const scaleX = Number(Math.max(0.84, Math.min(1.18, 1 / scaleY)).toFixed(3));

    const rotationDeg = Number(
      (Math.sin(raw * Math.PI) * 4.5 * wSecondary * exagMult - (t < 0 ? 3 : 0)).toFixed(2)
    );
    const skewX = Number((Math.cos(raw * Math.PI) * 0.05 * wFollow * shapeDamp).toFixed(3));

    if (raw < 0.14 && wAnticipation <= 0.05) note = 'Ease-out start';
    if (raw > 0.44 && raw < 0.56) note = 'Apex breakdown';
    if (raw > 0.85 && wFollow <= 0.05) note = 'Ease-in cushion';

    frames.push({
      index: i,
      t: Number(t.toFixed(4)),
      morphWeight: Number(Math.max(0, Math.min(1, eased)).toFixed(4)),
      arcOffsetX: Number(arcOffsetX.toFixed(4)),
      arcOffsetY: Number(arcOffsetY.toFixed(4)),
      scaleX,
      scaleY,
      rotationDeg,
      skewX,
      smear: 0, // Zero muddy ghosting by default for crisp single-stroke clarity!
      secondaryLag: Number((Math.sin(raw * Math.PI) * 0.04 * wFollow).toFixed(4)),
      note,
    });
  }

  return {
    engine: 'local-offline',
    summary: `On-device SDF morph engine computed ${frameCount} crisp, single-line in-between frames across ${principles.length} active animation principles (zero ghosting).`,
    detectedMotion: 'Per-character component tracking with Signed Distance Field stroke interpolation.',
    arcControlPoint: { x: 0, y: Number(arcPeakY.toFixed(3)) },
    frames,
    principleBreakdown: principles.slice(0, 6).map((p) => ({
      id: p.id,
      application: `Applied locally at ${Math.round(p.weight * 100)}% strength to spacing and deformation curves.`,
    })),
  };
}

/**
 * Renders a razor-sharp SDF-morphed PNG patch for one matched character pair
 * (e.g. Stick Figure A -> Stick Figure B) so limbs/heads morph into ONE crisp stroke
 * instead of ugly double-ghosted overlapping images!
 */
function renderComponentSdfMorph(
  srcA: Uint8ClampedArray,
  labelsA: Int32Array,
  compA: ComponentBox,
  bgA: ForegroundInfo,
  srcB: Uint8ClampedArray,
  labelsB: Int32Array,
  compB: ComponentBox,
  bgB: ForegroundInfo,
  gw: number,
  gh: number,
  t: number,
  scaleX: number,
  scaleY: number,
  arcOffX: number,
  arcOffY: number,
  outCtx: CanvasRenderingContext2D
): void {
  const pad = 10;
  const wA = Math.max(8, compA.maxX - compA.minX + 1);
  const hA = Math.max(8, compA.maxY - compA.minY + 1);
  const wB = Math.max(8, compB.maxX - compB.minX + 1);
  const hB = Math.max(8, compB.maxY - compB.minY + 1);

  const patchW = Math.min(gw, Math.max(wA, wB) + pad * 2);
  const patchH = Math.min(gh, Math.max(hA, hB) + pad * 2);
  const halfW = Math.floor(patchW / 2);
  const halfH = Math.floor(patchH / 2);

  // Extract centered binary masks + average ink colors for A and B
  const maskA = new Uint8Array(patchW * patchH);
  const maskB = new Uint8Array(patchW * patchH);
  let rA = 0, gA = 0, bA = 0, cA = 0;
  let rB = 0, gB = 0, bB = 0, cB = 0;

  for (let py = 0; py < patchH; py++) {
    const syA = Math.round(compA.cy + (py - halfH));
    const syB = Math.round(compB.cy + (py - halfH));
    for (let px = 0; px < patchW; px++) {
      const pIdx = py * patchW + px;
      const sxA = Math.round(compA.cx + (px - halfW));
      if (sxA >= 0 && sxA < gw && syA >= 0 && syA < gh) {
        const idxA = syA * gw + sxA;
        if (labelsA[idxA] === compA.label) {
          const p4 = idxA * 4;
          if (isPixelActive(srcA, p4, bgA)) {
            maskA[pIdx] = 1;
            rA += srcA[p4]; gA += srcA[p4 + 1]; bA += srcA[p4 + 2]; cA++;
          }
        }
      }
      const sxB = Math.round(compB.cx + (px - halfW));
      if (sxB >= 0 && sxB < gw && syB >= 0 && syB < gh) {
        const idxB = syB * gw + sxB;
        if (labelsB[idxB] === compB.label) {
          const p4 = idxB * 4;
          if (isPixelActive(srcB, p4, bgB)) {
            maskB[pIdx] = 1;
            rB += srcB[p4]; gB += srcB[p4 + 1]; bB += srcB[p4 + 2]; cB++;
          }
        }
      }
    }
  }

  const sdfA = computeSignedDistanceField(maskA, patchW, patchH);
  const sdfB = computeSignedDistanceField(maskB, patchW, patchH);

  // Interpolated solid ink color (blends cleanly without grey fade!)
  const avgR = Math.round((cA ? rA / cA : 20) * (1 - t) + (cB ? rB / cB : 20) * t);
  const avgG = Math.round((cA ? gA / cA : 20) * (1 - t) + (cB ? gB / cB : 20) * t);
  const avgB = Math.round((cA ? bA / cA : 20) * (1 - t) + (cB ? bB / cB : 20) * t);

  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = patchW;
  patchCanvas.height = patchH;
  const pCtx = patchCanvas.getContext('2d')!;
  const outImg = pCtx.createImageData(patchW, patchH);
  const od = outImg.data;

  // Threshold produces ONE crisp anti-aliased stroke halfway between A and B!
  const tc = Math.max(0, Math.min(1, t));
  for (let i = 0; i < patchW * patchH; i++) {
    const val = sdfA[i] * (1 - tc) + sdfB[i] * tc;
    // Smooth 1.2px anti-aliased edge around 0 (interior negative -> solid alpha 255)
    if (val <= 0.7) {
      const alpha = val <= -0.45 ? 255 : Math.round(((0.7 - val) / 1.15) * 255);
      const p4 = i * 4;
      od[p4] = avgR;
      od[p4 + 1] = avgG;
      od[p4 + 2] = avgB;
      od[p4 + 3] = Math.max(0, Math.min(255, alpha));
    }
  }
  pCtx.putImageData(outImg, 0, 0);

  // Upscale smoothly back to full canvas resolution at the exact interpolated centroid
  const targetCx = ((compA.cx + (compB.cx - compA.cx) * t) / gw) * CANVAS_WIDTH + arcOffX * CANVAS_WIDTH;
  const targetCy = ((compA.cy + (compB.cy - compA.cy) * t) / gh) * CANVAS_HEIGHT + arcOffY * CANVAS_HEIGHT;
  const destW = (patchW / gw) * CANVAS_WIDTH;
  const destH = (patchH / gh) * CANVAS_HEIGHT;

  outCtx.save();
  outCtx.translate(targetCx, targetCy);
  outCtx.scale(scaleX, scaleY);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(patchCanvas, -destW / 2, -destH / 2, destW, destH);
  outCtx.restore();
}

/**
 * Renders crisp, single-line, shape-preserving in-between frames!
 * Automatically detects MULTIPLE characters/objects in a frame (like 2 stick figures)
 * and morphs EACH character independently via Signed Distance Field interpolation —
 * eliminating ugly faded double-ghosting completely!
 */
export async function renderInBetweenFrames(
  firstDataUrl: string,
  lastDataUrl: string,
  plan: InBetweenPlan,
  preserveShape: boolean
): Promise<string[]> {
  const [imgA, imgB] = await Promise.all([loadImage(firstDataUrl), loadImage(lastDataUrl)]);

  const cA = document.createElement('canvas');
  cA.width = CANVAS_WIDTH;
  cA.height = CANVAS_HEIGHT;
  const ctxA = cA.getContext('2d')!;
  drawFitContain(ctxA, imgA, CANVAS_WIDTH, CANVAS_HEIGHT);

  const cB = document.createElement('canvas');
  cB.width = CANVAS_WIDTH;
  cB.height = CANVAS_HEIGHT;
  const ctxB = cB.getContext('2d')!;
  drawFitContain(ctxB, imgB, CANVAS_WIDTH, CANVAS_HEIGHT);

  const gw = 320;
  const gh = 214;
  const extA = extractComponents(cA, gw, gh);
  const extB = extractComponents(cB, gw, gh);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = CANVAS_WIDTH;
  outCanvas.height = CANVAS_HEIGHT;
  const outCtx = outCanvas.getContext('2d')!;

  const useSdfMode =
    extA.isLineArt &&
    extB.isLineArt &&
    extA.components.length > 0 &&
    extB.components.length > 0 &&
    extA.components.length <= 6 &&
    extB.components.length <= 6;

  // Match components greedily by nearest centroid (keeps Left Figure -> Left Figure, Right -> Right!)
  const pairs: Array<{ a: ComponentBox; b: ComponentBox }> = [];
  if (useSdfMode) {
    const usedB = new Set<number>();
    if (extA.components.length === 2 && extB.components.length === 2) {
      // Pick the permutation with smaller total travel distance
      const direct =
        Math.hypot(extA.components[0].cx - extB.components[0].cx, extA.components[0].cy - extB.components[0].cy) +
        Math.hypot(extA.components[1].cx - extB.components[1].cx, extA.components[1].cy - extB.components[1].cy);
      const crossed =
        Math.hypot(extA.components[0].cx - extB.components[1].cx, extA.components[0].cy - extB.components[1].cy) +
        Math.hypot(extA.components[1].cx - extB.components[0].cx, extA.components[1].cy - extB.components[0].cy);
      if (crossed < direct) {
        pairs.push({ a: extA.components[0], b: extB.components[1] });
        pairs.push({ a: extA.components[1], b: extB.components[0] });
      } else {
        pairs.push({ a: extA.components[0], b: extB.components[0] });
        pairs.push({ a: extA.components[1], b: extB.components[1] });
      }
    } else if (extA.components.length === extB.components.length) {
      for (let i = 0; i < extA.components.length; i++) {
        pairs.push({ a: extA.components[i], b: extB.components[i] });
      }
    } else {
      for (let i = 0; i < extA.components.length; i++) {
        let bestJ = -1;
        let bestDist = Infinity;
        for (let j = 0; j < extB.components.length; j++) {
          if (usedB.has(j)) continue;
          const d = Math.hypot(
            extA.components[i].cx - extB.components[j].cx,
            extA.components[i].cy - extB.components[j].cy
          );
          if (d < bestDist) {
            bestDist = d;
            bestJ = j;
          }
        }
        if (bestJ !== -1) {
          pairs.push({ a: extA.components[i], b: extB.components[bestJ] });
          usedB.add(bestJ);
        }
      }
    }
  }

  const boundsA = measureSubjectBounds(cA);
  const boundsB = measureSubjectBounds(cB);

  const results: string[] = [];

  for (const frame of plan.frames) {
    outCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const t = frame.t;

    if (useSdfMode && pairs.length > 0) {
      // Crisp per-character Signed Distance Field morph (ZERO double-ghosting!)
      for (const pair of pairs) {
        renderComponentSdfMorph(
          extA.data,
          extA.labels,
          pair.a,
          extA.bg,
          extB.data,
          extB.labels,
          pair.b,
          extB.bg,
          gw,
          gh,
          t,
          frame.scaleX,
          frame.scaleY,
          frame.arcOffsetX,
          frame.arcOffsetY,
          outCtx
        );
      }
    } else {
      // Solid color / multi-layer painted fallback: sharp single-pass cross-over without faded ghosts
      const dx = boundsB.cx - boundsA.cx;
      const dy = boundsB.cy - boundsA.cy;
      const targetCx = boundsA.cx + dx * t + frame.arcOffsetX * CANVAS_WIDTH;
      const targetCy = boundsA.cy + dy * t + frame.arcOffsetY * CANVAS_HEIGHT;
      const rotRad = (frame.rotationDeg * Math.PI) / 180;
      const tc = Math.max(0, Math.min(1, frame.morphWeight));

      // Sharp sigmoid cut minimizes ugly half-opacity double exposure for full-color drawings
      const crispCut = preserveShape
        ? tc < 0.5
          ? Math.pow(tc * 2, 2.2) * 0.5
          : 1 - Math.pow((1 - tc) * 2, 2.2) * 0.5
        : tc;

      drawTransformedFrame(
        outCtx,
        crispCut <= 0.5 ? cA : cB,
        crispCut <= 0.5 ? boundsA : boundsB,
        targetCx,
        targetCy,
        frame.scaleX,
        frame.scaleY,
        rotRad,
        frame.skewX,
        1
      );
      if (crispCut > 0.12 && crispCut < 0.88) {
        drawTransformedFrame(
          outCtx,
          crispCut <= 0.5 ? cB : cA,
          crispCut <= 0.5 ? boundsB : boundsA,
          targetCx,
          targetCy,
          frame.scaleX,
          frame.scaleY,
          rotRad,
          frame.skewX,
          crispCut <= 0.5 ? crispCut : 1 - crispCut
        );
      }
    }

    results.push(outCanvas.toDataURL('image/png'));
  }

  return results;
}

function drawTransformedFrame(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  bounds: SubjectBounds,
  targetCx: number,
  targetCy: number,
  scaleX: number,
  scaleY: number,
  rotRad: number,
  skewX: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(targetCx, targetCy);
  ctx.transform(1, 0, skewX, 1, 0, 0);
  ctx.rotate(rotRad);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(source, -bounds.cx, -bounds.cy);
  ctx.restore();
}

export function drawFitContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const ratio = Math.min(w / img.width, h / img.height);
  const dw = img.width * ratio;
  const dh = img.height * ratio;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export function computeArcPathPoints(
  firstCenter: { x: number; y: number },
  lastCenter: { x: number; y: number },
  plan: InBetweenPlan
): Array<{ x: number; y: number; t: number }> {
  return plan.frames.map((f) => ({
    x: firstCenter.x + (lastCenter.x - firstCenter.x) * f.t + f.arcOffsetX * CANVAS_WIDTH,
    y: firstCenter.y + (lastCenter.y - firstCenter.y) * f.t + f.arcOffsetY * CANVAS_HEIGHT,
    t: f.t,
  }));
}

export async function measureDataUrlCentroid(
  dataUrl: string
): Promise<{ x: number; y: number }> {
  const img = await loadImage(dataUrl);
  const c = document.createElement('canvas');
  c.width = CANVAS_WIDTH;
  c.height = CANVAS_HEIGHT;
  const ctx = c.getContext('2d')!;
  drawFitContain(ctx, img, CANVAS_WIDTH, CANVAS_HEIGHT);
  const b = measureSubjectBounds(c);
  return { x: b.cx, y: b.cy };
}
