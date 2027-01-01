import { loadImage } from './interpolation';

export interface FrameGuessPoint {
  x: number;
  y: number;
}

export interface FrameGuessBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
  angleRad: number;
  scaleX: number;
  scaleY: number;
}

export interface FrameGuessResult {
  guideDataUrl: string;
  prevCenter: FrameGuessPoint;
  nextCenter: FrameGuessPoint;
  guessedCenter: FrameGuessPoint;
  arcControl: FrameGuessPoint;
  arcPoints: FrameGuessPoint[];
  guessedBox: FrameGuessBox;
  principles: string[];
  summary: string;
  t: number;
  easedT: number;
  prevLabel?: string;
  nextLabel?: string;
}

interface AnalyzedPose {
  cx: number;
  cy: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
  area: number;
  angleRad: number;
  anisotropy: number;
  isBlank: boolean;
  /** Tight mask canvas containing clean extracted foreground ink/pixels */
  inkCanvas: HTMLCanvasElement;
  scaleToDocX: number;
  scaleToDocY: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function shortestAngleDelta(fromRad: number, toRad: number): number {
  let d = ((toRad - fromRad + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  // Treat 180-deg flip of principal axis as identical orientation
  if (d > Math.PI / 2) d -= Math.PI;
  if (d < -Math.PI / 2) d += Math.PI;
  return d;
}

function detectBg(data: Uint8ClampedArray, w: number, h: number) {
  let transparentCount = 0;
  let total = 0;
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      total++;
      if (data[(y * w + x) * 4 + 3] < 24) transparentCount++;
    }
  }
  const useAlpha = transparentCount > total * 0.08;
  // Sample 4 corners to estimate paper color robustly
  const corners = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  for (const [cx, cy] of corners) {
    const i = (cy * w + cx) * 4;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  return {
    useAlpha,
    bgR: Math.round(r / 4),
    bgG: Math.round(g / 4),
    bgB: Math.round(b / 4),
  };
}

function analyzePoseFromImage(
  img: HTMLImageElement,
  docW: number,
  docH: number,
  maxWork = 360
): AnalyzedPose {
  const aspect = docW / Math.max(1, docH);
  const workW = aspect >= 1 ? maxWork : Math.max(64, Math.round(maxWork * aspect));
  const workH = aspect >= 1 ? Math.max(64, Math.round(maxWork / aspect)) : maxWork;

  const canvas = document.createElement('canvas');
  canvas.width = workW;
  canvas.height = workH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, workW, workH);

  const imgData = ctx.getImageData(0, 0, workW, workH);
  const data = imgData.data;
  const bg = detectBg(data, workW, workH);

  // Extract clean deep golden-amber foreground ink on transparent background
  const inkCanvas = document.createElement('canvas');
  inkCanvas.width = workW;
  inkCanvas.height = workH;
  const inkCtx = inkCanvas.getContext('2d')!;
  const inkImg = inkCtx.createImageData(workW, workH);
  const out = inkImg.data;

  let count = 0;
  let sumX = 0;
  let sumY = 0;
  let sumW = 0;
  let minX = workW;
  let minY = workH;
  let maxX = -1;
  let maxY = -1;

  const activeWeights = new Float32Array(workW * workH);

  for (let y = 0; y < workH; y++) {
    for (let x = 0; x < workW; x++) {
      const p = y * workW + x;
      const i = p * 4;
      const a = data[i + 3];
      let strength = 0;

      if (bg.useAlpha) {
        if (a > 20) {
          strength = a / 255;
        }
      } else {
        if (a > 20) {
          const dr = data[i] - bg.bgR;
          const dg = data[i + 1] - bg.bgG;
          const db = data[i + 2] - bg.bgB;
          const dist = Math.sqrt(dr * dr + dg * dg + db * db);
          if (dist > 24) {
            strength = clamp((dist - 16) / 110, 0.38, 1);
          }
        }
      }

      if (strength > 0) {
        activeWeights[p] = strength;
        count++;
        sumW += strength;
        sumX += x * strength;
        sumY += y * strength;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;

        // Deep rich amber-gold (#D97706 -> 217, 119, 6) for sharp high-contrast visibility on white paper
        out[i] = 217;
        out[i + 1] = 119;
        out[i + 2] = 6;
        out[i + 3] = Math.round(clamp(strength * 255, 140, 255));
      }
    }
  }

  inkCtx.putImageData(inkImg, 0, 0);

  const scaleToDocX = docW / workW;
  const scaleToDocY = docH / workH;

  if (count < 8 || maxX < minX || maxY < minY) {
    return {
      cx: docW / 2,
      cy: docH / 2,
      minX: docW * 0.35,
      minY: docH * 0.35,
      maxX: docW * 0.65,
      maxY: docH * 0.65,
      w: docW * 0.3,
      h: docH * 0.3,
      area: 0,
      angleRad: 0,
      anisotropy: 0,
      isBlank: true,
      inkCanvas,
      scaleToDocX,
      scaleToDocY,
    };
  }

  const cxWork = sumX / sumW;
  const cyWork = sumY / sumW;

  // Principal axis angle & anisotropy via central second moments
  let mu20 = 0;
  let mu02 = 0;
  let mu11 = 0;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const wVal = activeWeights[y * workW + x];
      if (wVal <= 0) continue;
      const dx = x - cxWork;
      const dy = y - cyWork;
      mu20 += wVal * dx * dx;
      mu02 += wVal * dy * dy;
      mu11 += wVal * dx * dy;
    }
  }
  const angleRad = 0.5 * Math.atan2(2 * mu11, mu20 - mu02);
  const diff = Math.sqrt(Math.max(0, (mu20 - mu02) * (mu20 - mu02) + 4 * mu11 * mu11));
  const l1 = Math.max(1e-5, (mu20 + mu02 + diff) * 0.5);
  const l2 = Math.max(1e-5, (mu20 + mu02 - diff) * 0.5);
  const anisotropy = clamp(1 - Math.sqrt(l2 / l1), 0, 1);

  return {
    cx: cxWork * scaleToDocX,
    cy: cyWork * scaleToDocY,
    minX: minX * scaleToDocX,
    minY: minY * scaleToDocY,
    maxX: maxX * scaleToDocX,
    maxY: maxY * scaleToDocY,
    w: Math.max(8, (maxX - minX + 1) * scaleToDocX),
    h: Math.max(8, (maxY - minY + 1) * scaleToDocY),
    area: count,
    angleRad,
    anisotropy,
    isBlank: false,
    inkCanvas,
    scaleToDocX,
    scaleToDocY,
  };
}

function quadBezierPoint(
  p0: FrameGuessPoint,
  p1: FrameGuessPoint,
  p2: FrameGuessPoint,
  t: number
): FrameGuessPoint {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/**
 * 100% Offline Smart Frame-Guess Engine
 * Uses the 12 Principles of Animation (Slow In/Out, Arcs, Squash & Stretch,
 * Follow-Through Tilt, Staging) to predict the ideal breakdown pose between
 * two drawn frames and render a crisp deep yellow-amber guide overlay. No AI/API required.
 */
export async function computeOfflineFrameGuess(options: {
  prevUrl: string;
  nextUrl: string;
  t: number;
  width: number;
  height: number;
  prevLabel?: string;
  nextLabel?: string;
}): Promise<FrameGuessResult | null> {
  const { prevUrl, nextUrl, width, height, prevLabel, nextLabel } = options;
  if (!prevUrl || !nextUrl || width <= 0 || height <= 0) return null;

  const t = clamp(options.t, 0.05, 0.95);

  const [prevImg, nextImg] = await Promise.all([loadImage(prevUrl), loadImage(nextUrl)]);
  const prevPose = analyzePoseFromImage(prevImg, width, height);
  const nextPose = analyzePoseFromImage(nextImg, width, height);

  if (prevPose.isBlank || nextPose.isBlank) return null;

  const prevCenter = { x: prevPose.cx, y: prevPose.cy };
  const nextCenter = { x: nextPose.cx, y: nextPose.cy };

  const dx = nextCenter.x - prevCenter.x;
  const dy = nextCenter.y - prevCenter.y;
  const dist = Math.hypot(dx, dy);
  const docDiag = Math.hypot(width, height);
  const motionNorm = dist / Math.max(1, docDiag);

  // 1) Slow In & Slow Out timing curve
  const easedT = easeInOutCubic(t);

  // 2) Natural Arc trajectory (never robotic straight line when subject moves)
  const midX = (prevCenter.x + nextCenter.x) * 0.5;
  const midY = (prevCenter.y + nextCenter.y) * 0.5;

  let perpX = 0;
  let perpY = -1;
  if (dist > 4) {
    const ux = dx / dist;
    const uy = dy / dist;
    perpX = -uy;
    perpY = ux;
    if (Math.abs(ux) > 0.35 && perpY > 0) {
      perpX = -perpX;
      perpY = -perpY;
    } else if (Math.abs(ux) <= 0.35 && perpX < 0) {
      perpX = -perpX;
      perpY = -perpY;
    }
  }

  const arcBulge = dist > 8 ? clamp(dist * 0.16, 6, Math.min(width, height) * 0.16) : 0;
  const arcControl = {
    x: clamp(midX + perpX * arcBulge, width * 0.04, width * 0.96),
    y: clamp(midY + perpY * arcBulge, height * 0.04, height * 0.96),
  };

  const arcPoints: FrameGuessPoint[] = [];
  const samples = 16;
  for (let i = 0; i <= samples; i++) {
    arcPoints.push(quadBezierPoint(prevCenter, arcControl, nextCenter, i / samples));
  }

  const guessedCenter = quadBezierPoint(prevCenter, arcControl, nextCenter, easedT);

  // 3) Volume-preserving Squash & Stretch peaking at mid-flight speed
  const speedEnvelope = Math.sin(Math.PI * easedT);
  const stretchStrength = clamp(motionNorm * 0.55, 0, 0.14) * speedEnvelope;
  const scaleRatioX = prevPose.w > 1 ? clamp(nextPose.w / prevPose.w, 0.5, 2) : 1;
  const scaleRatioY = prevPose.h > 1 ? clamp(nextPose.h / prevPose.h, 0.5, 2) : 1;

  const guessedW = prevPose.w + (nextPose.w - prevPose.w) * easedT;
  const guessedH = prevPose.h + (nextPose.h - prevPose.h) * easedT;

  const horizontalMotion = Math.abs(dx) >= Math.abs(dy);
  const stretchScale = 1 + stretchStrength;
  const squashScale = 1 / stretchScale;
  const motionScaleX = horizontalMotion ? stretchScale : squashScale;
  const motionScaleY = horizontalMotion ? squashScale : stretchScale;

  // 4) Follow-Through / Secondary Tilt along motion tangent
  const canUsePrincipalAngle = prevPose.anisotropy > 0.25 && nextPose.anisotropy > 0.25;
  const baseDeltaAngle = canUsePrincipalAngle
    ? shortestAngleDelta(prevPose.angleRad, nextPose.angleRad)
    : 0;
  const dynamicLean =
    motionNorm > 0.03
      ? clamp((dx / Math.max(1, docDiag)) * 0.42, -0.14, 0.14) * speedEnvelope
      : 0;
  const guessedAngleRad = (canUsePrincipalAngle ? prevPose.angleRad + baseDeltaAngle * easedT : 0) + dynamicLean;

  // 5) Render razor-sharp deep golden-amber guide onto high-res guide canvas
  const renderScale = Math.min(1, 1080 / Math.max(width, height));
  const outW = Math.max(192, Math.round(width * renderScale));
  const outH = Math.max(192, Math.round(height * renderScale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const octx = outCanvas.getContext('2d')!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';

  const drawWarpedPose = (
    pose: AnalyzedPose,
    alpha: number,
    targetScaleX: number,
    targetScaleY: number,
    rotOffsetRad: number
  ) => {
    octx.save();
    octx.globalAlpha = alpha;
    octx.translate(guessedCenter.x * renderScale, guessedCenter.y * renderScale);
    octx.rotate(rotOffsetRad);
    octx.scale(targetScaleX * motionScaleX, targetScaleY * motionScaleY);
    octx.translate(-pose.cx * renderScale, -pose.cy * renderScale);
    octx.drawImage(pose.inkCanvas, 0, 0, outW, outH);
    octx.restore();
  };

  // Blend previous & next poses aligned to the guessed breakdown position at deep crisp opacity
  const prevBlendWeight = clamp(1 - easedT * 0.72, 0.35, 0.96);
  const nextBlendWeight = clamp(0.28 + easedT * 0.68, 0.35, 0.96);

  const prevToTargetX = 1 + (scaleRatioX - 1) * easedT;
  const prevToTargetY = 1 + (scaleRatioY - 1) * easedT;
  const nextToTargetX = 1 + (1 / scaleRatioX - 1) * (1 - easedT);
  const nextToTargetY = 1 + (1 / scaleRatioY - 1) * (1 - easedT);

  const prevRot = (canUsePrincipalAngle ? baseDeltaAngle * easedT : 0) + dynamicLean;
  const nextRot = (canUsePrincipalAngle ? -baseDeltaAngle * (1 - easedT) : 0) + dynamicLean;

  // Sharp, solid composite pass (no blurry wash)
  drawWarpedPose(prevPose, prevBlendWeight, prevToTargetX, prevToTargetY, prevRot);
  drawWarpedPose(nextPose, nextBlendWeight, nextToTargetX, nextToTargetY, nextRot);

  // Boost color depth into vivid deep gold-amber (#B45309 core / #D97706 edge) with sharp contrast
  const finalImg = octx.getImageData(0, 0, outW, outH);
  const fd = finalImg.data;
  for (let i = 0; i < fd.length; i += 4) {
    const a = fd[i + 3];
    if (a > 20) {
      // Smooth contrast boost for crisp line edges
      const boosted = clamp(((a / 255) - 0.14) * 1.48, 0.28, 1);
      fd[i] = Math.round(217 - boosted * 35); // R: 182..217 (deep rich gold-amber)
      fd[i + 1] = Math.round(135 - boosted * 48); // G: 87..135
      fd[i + 2] = Math.round(10 - boosted * 4); // B: 6..10
      fd[i + 3] = Math.round(clamp(boosted * 255, 115, 255));
    } else {
      fd[i + 3] = 0;
    }
  }
  octx.putImageData(finalImg, 0, 0);

  const principles: string[] = ['Slow In/Out'];
  if (arcBulge >= 6) principles.push('Arc');
  if (stretchStrength >= 0.025) principles.push('Squash & Stretch');
  if (Math.abs(dynamicLean) >= 0.02 || Math.abs(baseDeltaAngle) >= 0.06) {
    principles.push('Follow-Through');
  }
  principles.push('Pose Timing');

  return {
    guideDataUrl: outCanvas.toDataURL('image/png'),
    prevCenter,
    nextCenter,
    guessedCenter,
    arcControl,
    arcPoints,
    guessedBox: {
      cx: guessedCenter.x,
      cy: guessedCenter.y,
      w: guessedW * motionScaleX,
      h: guessedH * motionScaleY,
      angleRad: guessedAngleRad,
      scaleX: motionScaleX,
      scaleY: motionScaleY,
    },
    principles,
    summary: principles.slice(0, 3).join(' · '),
    t,
    easedT,
    prevLabel,
    nextLabel,
  };
}
