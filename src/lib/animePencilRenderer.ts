import {
  ActivePrinciple,
  AnimeBodyPose,
  AnimeHandPose,
  AnimeHeadPose,
  AnimeJoint2D,
  AnimePencilFrame,
  AnimePencilPlan,
  AnimePencilStroke,
  AnimePencilStyle,
} from '../types/studio';
import { inferAnimeActionFromFrames } from './principleAnalyzer';

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: AnimeJoint2D, b: AnimeJoint2D, t: number): AnimeJoint2D {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function easeInOut(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

/** Deterministic small hash so graphite wobble feels hand-drawn without strobing */
function seedNoise(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Distance & unit vector helpers */
function vecSub(a: AnimeJoint2D, b: AnimeJoint2D): AnimeJoint2D {
  return [a[0] - b[0], a[1] - b[1]];
}

function vecAngle(from: AnimeJoint2D, to: AnimeJoint2D): number {
  return Math.atan2(to[1] - from[1], to[0] - from[0]);
}

function vecLen(a: AnimeJoint2D, b: AnimeJoint2D): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/**
 * Sample a smooth quadratic curve through control points into dense polyline points
 * for authentic tapered graphite pencil rendering.
 */
function sampleSmoothCurve(
  points: AnimeJoint2D[],
  closed = false,
  stepsPerSeg = 7
): AnimeJoint2D[] {
  if (points.length < 2) return points;
  if (points.length === 2) {
    const out: AnimeJoint2D[] = [];
    for (let i = 0; i <= stepsPerSeg; i++) {
      out.push(lerpPt(points[0], points[1], i / stepsPerSeg));
    }
    return out;
  }

  const pts = closed ? [...points, points[0], points[1]] : points;
  const out: AnimeJoint2D[] = [];

  if (!closed) {
    out.push(pts[0]);
    for (let i = 1; i < pts.length - 1; i++) {
      const p0 = i === 1 ? pts[0] : lerpPt(pts[i - 1], pts[i], 0.5);
      const p1 = pts[i];
      const p2 = i === pts.length - 2 ? pts[pts.length - 1] : lerpPt(pts[i], pts[i + 1], 0.5);
      for (let s = 1; s <= stepsPerSeg; s++) {
        const t = s / stepsPerSeg;
        const mt = 1 - t;
        out.push([
          mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
          mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
        ]);
      }
    }
  } else {
    for (let i = 1; i < pts.length - 1; i++) {
      const p0 = lerpPt(pts[i - 1], pts[i], 0.5);
      const p1 = pts[i];
      const p2 = lerpPt(pts[i], pts[i + 1], 0.5);
      for (let s = 0; s <= stepsPerSeg; s++) {
        const t = s / stepsPerSeg;
        const mt = 1 - t;
        out.push([
          mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
          mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
        ]);
      }
    }
  }
  return out;
}

/**
 * Draw a single hand-drawn graphite/ink pencil stroke with pressure-tapered ends
 * and subtle organic paper-grain wobble.
 */
export function drawGraphiteLine(
  ctx: CanvasRenderingContext2D,
  ptsPx: AnimeJoint2D[],
  options: {
    baseWidth: number;
    color: string;
    alpha?: number;
    wobble?: number;
    taper?: boolean;
    seed?: number;
    doublePass?: boolean;
  }
): void {
  if (ptsPx.length < 2) return;
  const {
    baseWidth,
    color,
    alpha = 0.9,
    wobble = 0.85,
    taper = true,
    seed = 1,
    doublePass = true,
  } = options;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPass = (passIdx: number, wMul: number, aMul: number, jMul: number) => {
    const n = ptsPx.length;
    ctx.strokeStyle = color;
    ctx.globalAlpha = clamp(alpha * aMul, 0.05, 1);

    for (let i = 0; i < n - 1; i++) {
      const u = i / Math.max(1, n - 1);
      const pressure = taper
        ? Math.sin(clamp(u, 0.04, 0.96) * Math.PI) * 0.65 + 0.35
        : 1;
      const w = Math.max(0.65, baseWidth * wMul * pressure);
      const j0x = seedNoise(seed + i * 1.7 + passIdx * 13.3) * wobble * jMul;
      const j0y = seedNoise(seed + i * 2.3 + passIdx * 17.9 + 5) * wobble * jMul;
      const j1x = seedNoise(seed + (i + 1) * 1.7 + passIdx * 13.3) * wobble * jMul;
      const j1y = seedNoise(seed + (i + 1) * 2.3 + passIdx * 17.9 + 5) * wobble * jMul;

      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(ptsPx[i][0] + j0x, ptsPx[i][1] + j0y);
      ctx.lineTo(ptsPx[i + 1][0] + j1x, ptsPx[i + 1][1] + j1y);
      ctx.stroke();
    }
  };

  drawPass(0, 1, 1, 1);
  if (doublePass) {
    drawPass(1, 0.58, 0.34, 2.2);
  }
  ctx.restore();
}

function toPx(pt: AnimeJoint2D, w: number, h: number): AnimeJoint2D {
  return [pt[0] * w, pt[1] * h];
}

/**
 * Draw a freeform AnimePencilStroke on canvas respecting role (construction/rough/clean/shade/motion).
 */
export function drawAnimePencilStroke(
  ctx: CanvasRenderingContext2D,
  stroke: AnimePencilStroke,
  w: number,
  h: number,
  style: AnimePencilStyle,
  seed = 1
): void {
  if (!stroke.points || stroke.points.length < 2) return;
  const scale = Math.max(0.55, w / 960);
  const sampledNorm = sampleSmoothCurve(stroke.points, Boolean(stroke.closed), 6);
  const ptsPx = sampledNorm.map((p) => toPx(p, w, h));

  const role = stroke.role || 'clean';
  if (role === 'construction' && style === 'douga') return;

  let color = stroke.color || '#22262E';
  let baseWidth = (stroke.width ?? 2.8) * scale;
  let alpha = 0.92;
  let wobble = style === 'douga' ? 0.32 : style === 'rough-pencil' ? 1.45 : 0.78;
  let doublePass = style !== 'douga';

  if (role === 'construction') {
    color = stroke.color || '#5AA8E6';
    baseWidth = Math.max(1.0, (stroke.width ?? 1.5) * scale);
    alpha = style === 'rough-pencil' ? 0.52 : 0.38;
    doublePass = false;
  } else if (role === 'rough') {
    color = stroke.color || '#454C5C';
    baseWidth = Math.max(1.2, (stroke.width ?? 2.1) * scale);
    alpha = style === 'douga' ? 0.25 : 0.62;
    wobble *= 1.3;
  } else if (role === 'shade') {
    color = stroke.color || '#586173';
    baseWidth = Math.max(1.0, (stroke.width ?? 1.4) * scale);
    alpha = 0.34;
    doublePass = false;
  } else if (role === 'motion') {
    color = stroke.color || '#64748B';
    baseWidth = Math.max(1.0, (stroke.width ?? 1.8) * scale);
    alpha = 0.48;
    doublePass = false;
  } else if (style === 'douga') {
    color = stroke.color || '#15181F';
    alpha = 0.98;
  }

  drawGraphiteLine(ctx, ptsPx, {
    baseWidth,
    color,
    alpha,
    wobble,
    taper: true,
    seed,
    doublePass,
  });
}

/**
 * Draw an articulated, bending anime hand with palm, thumb, and 4 curled/splayed fingers!
 */
function drawAnimeHand(
  ctx: CanvasRenderingContext2D,
  wristPx: AnimeJoint2D,
  forearmAngle: number,
  hand: AnimeHandPose,
  handLen: number,
  inkColor: string,
  pencilBlue: string,
  style: AnimePencilStyle,
  side: 1 | -1,
  lw: number,
  seed: number
): void {
  const wristRad = (clamp(hand.wristAngleDeg, -95, 95) * Math.PI) / 180;
  const palmAngle = forearmAngle + wristRad;

  const cos = Math.cos(palmAngle);
  const sin = Math.sin(palmAngle);
  const nx = -sin * side;
  const ny = cos * side;

  const palmLen = handLen * 0.56;
  const palmW = handLen * 0.4;

  const knuckleCenter: AnimeJoint2D = [
    wristPx[0] + cos * palmLen,
    wristPx[1] + sin * palmLen,
  ];
  const palmLeft: AnimeJoint2D = [
    wristPx[0] + cos * palmLen * 0.32 + nx * palmW * 0.48,
    wristPx[1] + sin * palmLen * 0.32 + ny * palmW * 0.48,
  ];
  const palmRight: AnimeJoint2D = [
    wristPx[0] + cos * palmLen * 0.32 - nx * palmW * 0.48,
    wristPx[1] + sin * palmLen * 0.32 - ny * palmW * 0.48,
  ];
  const knuckleL: AnimeJoint2D = [
    knuckleCenter[0] + nx * palmW * 0.52,
    knuckleCenter[1] + ny * palmW * 0.52,
  ];
  const knuckleR: AnimeJoint2D = [
    knuckleCenter[0] - nx * palmW * 0.52,
    knuckleCenter[1] - ny * palmW * 0.52,
  ];

  // Fill crisp anime paper white silhouette inside hand so lines behind don't muddy it
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(wristPx[0] + nx * palmW * 0.25, wristPx[1] + ny * palmW * 0.25);
  ctx.lineTo(palmLeft[0], palmLeft[1]);
  ctx.lineTo(knuckleL[0], knuckleL[1]);
  ctx.lineTo(knuckleR[0], knuckleR[1]);
  ctx.lineTo(palmRight[0], palmRight[1]);
  ctx.lineTo(wristPx[0] - nx * palmW * 0.25, wristPx[1] - ny * palmW * 0.25);
  ctx.closePath();
  ctx.fillStyle = style === 'rough-pencil' ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();

  // Construction wrist crease & palm box in genga/rough mode
  if (style !== 'douga') {
    ctx.save();
    ctx.strokeStyle = pencilBlue;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = Math.max(0.8, lw * 0.45);
    ctx.beginPath();
    ctx.arc(wristPx[0], wristPx[1], palmW * 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Palm contour
  const palmPts = sampleSmoothCurve([
    [wristPx[0] + nx * palmW * 0.25, wristPx[1] + ny * palmW * 0.25],
    palmLeft,
    knuckleL,
    knuckleR,
    palmRight,
    [wristPx[0] - nx * palmW * 0.25, wristPx[1] - ny * palmW * 0.25],
  ]);
  drawGraphiteLine(ctx, palmPts, {
    baseWidth: lw * 0.85,
    color: inkColor,
    alpha: 0.94,
    wobble: style === 'douga' ? 0.25 : 0.6,
    seed: seed + 11,
    doublePass: style !== 'douga',
  });

  // Determine per-finger curl & splay from gesture + explicit fingerCurl
  const baseCurl = clamp(hand.fingerCurl, 0, 1);
  const spread = clamp(hand.spread, 0, 1);
  const fingerProfiles: Array<{ lenMul: number; curl: number; splayOffset: number }> = [
    { lenMul: 0.56, curl: baseCurl, splayOffset: -0.42 }, // index
    { lenMul: 0.62, curl: baseCurl, splayOffset: -0.14 }, // middle
    { lenMul: 0.55, curl: baseCurl, splayOffset: 0.14 }, // ring
    { lenMul: 0.43, curl: baseCurl, splayOffset: 0.42 }, // pinky
  ];

  if (hand.gesture === 'fist') {
    fingerProfiles.forEach((f) => (f.curl = Math.max(f.curl, 0.88)));
  } else if (hand.gesture === 'point') {
    fingerProfiles[0].curl = 0.05;
    fingerProfiles[1].curl = 0.85;
    fingerProfiles[2].curl = 0.9;
    fingerProfiles[3].curl = 0.92;
  } else if (hand.gesture === 'pinch') {
    fingerProfiles[0].curl = 0.58;
    fingerProfiles[1].curl = 0.35;
    fingerProfiles[2].curl = 0.25;
    fingerProfiles[3].curl = 0.22;
  } else if (hand.gesture === 'bend_back') {
    fingerProfiles.forEach((f) => (f.curl = -0.22));
  } else if (hand.gesture === 'wave') {
    fingerProfiles.forEach((f, idx) => (f.curl = clamp(0.1 + idx * 0.06, 0, 0.4)));
  }

  // Draw 4 articulated fingers (2-segment bent phalanges!)
  for (let i = 0; i < 4; i++) {
    const prof = fingerProfiles[i];
    const frac = (i - 1.5) / 1.5; // -1..1
    const basePt: AnimeJoint2D = [
      knuckleCenter[0] + nx * frac * palmW * 0.42,
      knuckleCenter[1] + ny * frac * palmW * 0.42,
    ];
    const splayAngle = palmAngle + prof.splayOffset * (0.35 + spread * 0.45) * side;
    const fLen = handLen * prof.lenMul;
    const bend1 = prof.curl * 1.15 * side;
    const bend2 = prof.curl * 1.45 * side;
    const midPt: AnimeJoint2D = [
      basePt[0] + Math.cos(splayAngle + bend1 * 0.45) * fLen * 0.52,
      basePt[1] + Math.sin(splayAngle + bend1 * 0.45) * fLen * 0.52,
    ];
    const tipPt: AnimeJoint2D = [
      midPt[0] + Math.cos(splayAngle + bend2) * fLen * 0.48,
      midPt[1] + Math.sin(splayAngle + bend2) * fLen * 0.48,
    ];

    const fPts = sampleSmoothCurve([basePt, midPt, tipPt], false, 4);
    drawGraphiteLine(ctx, fPts, {
      baseWidth: lw * 0.68,
      color: inkColor,
      alpha: 0.92,
      wobble: style === 'douga' ? 0.2 : 0.45,
      taper: true,
      seed: seed + 20 + i * 7,
      doublePass: false,
    });
  }

  // Articulated thumb
  const thumbRoot: AnimeJoint2D = [
    wristPx[0] + cos * palmLen * 0.34 + nx * palmW * 0.44,
    wristPx[1] + sin * palmLen * 0.34 + ny * palmW * 0.44,
  ];
  const thumbAngle = palmAngle + 0.72 * side - (hand.gesture === 'fist' ? 0.85 * side : 0);
  const thumbMid: AnimeJoint2D = [
    thumbRoot[0] + Math.cos(thumbAngle) * handLen * 0.24,
    thumbRoot[1] + Math.sin(thumbAngle) * handLen * 0.24,
  ];
  const thumbTip: AnimeJoint2D = [
    thumbMid[0] + Math.cos(thumbAngle - 0.32 * side * clamp(baseCurl, 0, 1)) * handLen * 0.22,
    thumbMid[1] + Math.sin(thumbAngle - 0.32 * side * clamp(baseCurl, 0, 1)) * handLen * 0.22,
  ];
  drawGraphiteLine(ctx, sampleSmoothCurve([thumbRoot, thumbMid, thumbTip], false, 4), {
    baseWidth: lw * 0.74,
    color: inkColor,
    alpha: 0.94,
    wobble: style === 'douga' ? 0.2 : 0.45,
    taper: true,
    seed: seed + 55,
    doublePass: false,
  });
}

/** Draw a tapered anime limb (upper + forearm or thigh + calf) with crisp joint fold */
function drawTaperedLimbSegment(
  ctx: CanvasRenderingContext2D,
  p0: AnimeJoint2D,
  p1: AnimeJoint2D,
  w0: number,
  w1: number,
  inkColor: string,
  style: AnimePencilStyle,
  seed: number,
  shadeFold = true
): void {
  const ang = vecAngle(p0, p1);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);

  const a1: AnimeJoint2D = [p0[0] + nx * w0, p0[1] + ny * w0];
  const a2: AnimeJoint2D = [p1[0] + nx * w1, p1[1] + ny * w1];
  const b1: AnimeJoint2D = [p0[0] - nx * w0, p0[1] - ny * w0];
  const b2: AnimeJoint2D = [p1[0] - nx * w1, p1[1] - ny * w1];

  // Clean paper backing so overlapping arm crosses over torso neatly!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a1[0], a1[1]);
  ctx.lineTo(a2[0], a2[1]);
  ctx.lineTo(b2[0], b2[1]);
  ctx.lineTo(b1[0], b1[1]);
  ctx.closePath();
  ctx.fillStyle = style === 'rough-pencil' ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();

  const midA: AnimeJoint2D = [
    lerp(a1[0], a2[0], 0.5) + nx * w0 * 0.08,
    lerp(a1[1], a2[1], 0.5) + ny * w0 * 0.08,
  ];
  const midB: AnimeJoint2D = [
    lerp(b1[0], b2[0], 0.5) - nx * w0 * 0.06,
    lerp(b1[1], b2[1], 0.5) - ny * w0 * 0.06,
  ];

  const wobble = style === 'douga' ? 0.25 : style === 'rough-pencil' ? 1.25 : 0.65;
  drawGraphiteLine(ctx, sampleSmoothCurve([a1, midA, a2], false, 5), {
    baseWidth: Math.max(1.5, w0 * 0.26),
    color: inkColor,
    alpha: style === 'douga' ? 0.96 : 0.88,
    wobble,
    seed,
    doublePass: style !== 'douga',
  });
  drawGraphiteLine(ctx, sampleSmoothCurve([b1, midB, b2], false, 5), {
    baseWidth: Math.max(1.5, w0 * 0.26),
    color: inkColor,
    alpha: style === 'douga' ? 0.96 : 0.88,
    wobble,
    seed: seed + 13,
    doublePass: style !== 'douga',
  });

  // Subtle hand-drawn graphite shading hatch along shadow edge
  if (shadeFold && style !== 'douga') {
    const hStart: AnimeJoint2D = [lerp(b1[0], b2[0], 0.22), lerp(b1[1], b2[1], 0.22)];
    const hEnd: AnimeJoint2D = [lerp(b1[0], b2[0], 0.78), lerp(b1[1], b2[1], 0.78)];
    drawGraphiteLine(
      ctx,
      [
        [hStart[0] + nx * w0 * 0.25, hStart[1] + ny * w0 * 0.25],
        [hEnd[0] + nx * w1 * 0.25, hEnd[1] + ny * w1 * 0.25],
      ],
      {
        baseWidth: Math.max(0.8, w0 * 0.1),
        color: '#64748B',
        alpha: 0.26,
        wobble: 0.5,
        seed: seed + 31,
        doublePass: false,
      }
    );
  }
}

/**
 * Draw an expressive, turning anime head (Front -> 3/4 -> Side Profile)
 * complete with Loomis sphere guides, shifting jawline, nose bridge, anime eyes,
 * expression mouth, and layered flowing hair tufts reacting to hairLag!
 */
function drawTurningAnimeHead(
  ctx: CanvasRenderingContext2D,
  centerPx: AnimeJoint2D,
  r: number,
  head: AnimeHeadPose,
  inkColor: string,
  pencilBlue: string,
  style: AnimePencilStyle,
  lw: number,
  seed: number
): void {
  const yaw = clamp(head.yaw, -1, 1);
  const pitch = clamp(head.pitch, -1, 1);
  const tiltRad = (clamp(head.tiltDeg, -35, 35) * Math.PI) / 180;
  const eyeOpen = clamp(head.eyeOpen, 0, 1);
  const mouthOpen = clamp(head.mouthOpen, 0, 1);
  const lagX = clamp(head.hairLagX, -0.09, 0.09) * r * 14;
  const lagY = clamp(head.hairLagY, -0.09, 0.09) * r * 14;

  ctx.save();
  ctx.translate(centerPx[0], centerPx[1]);
  ctx.rotate(tiltRad);

  const absYaw = Math.abs(yaw);
  const dir = yaw >= 0 ? 1 : -1;

  // Back hair silhouette (sharp layered Japanese anime spikes/locks trailing behind head turn)
  const backHairSpikes: AnimeJoint2D[][] = [
    [
      [-r * (0.94 + absYaw * 0.06), -r * 0.25],
      [-r * (1.22 - yaw * 0.14) + lagX * 0.65, r * 0.28 + lagY * 0.45],
      [-r * (1.06 - yaw * 0.2) + lagX, r * 0.96 + lagY * 0.85],
      [-r * (0.76 - yaw * 0.12) + lagX * 0.72, r * 0.78 + lagY * 0.65],
    ],
    [
      [-r * (0.86 - yaw * 0.08), r * 0.52],
      [-r * 0.72 + lagX * 0.9, r * 1.16 + lagY],
      [-r * 0.4 + lagX * 0.85, r * 0.94 + lagY * 0.75],
    ],
    [
      [r * (0.92 + yaw * 0.08), -r * 0.28],
      [r * (1.24 + yaw * 0.12) + lagX * 0.65, r * 0.24 + lagY * 0.45],
      [r * (1.08 + yaw * 0.16) + lagX, r * 0.94 + lagY * 0.85],
      [r * (0.78 + yaw * 0.12) + lagX * 0.72, r * 0.76 + lagY * 0.65],
    ],
    [
      [r * (0.84 + yaw * 0.06), r * 0.5],
      [r * 0.74 + lagX * 0.9, r * 1.15 + lagY],
      [r * 0.42 + lagX * 0.85, r * 0.92 + lagY * 0.75],
    ],
  ];
  backHairSpikes.forEach((sp, i) => {
    drawGraphiteLine(ctx, sampleSmoothCurve(sp, false, 3), {
      baseWidth: lw * 0.88,
      color: inkColor,
      alpha: style === 'rough-pencil' ? 0.68 : 0.88,
      wobble: style === 'douga' ? 0.2 : 0.62,
      taper: true,
      seed: seed + 100 + i * 11,
      doublePass: style !== 'douga',
    });
  });

  // Sharp Japanese anime V-tapered jaw & angled cheekbones (no round cartoon circle!)
  const chinX = yaw * r * 0.36;
  const chinY = r * (1.1 + pitch * 0.12);
  const faceOutline: AnimeJoint2D[] = [
    [-r * (0.78 - yaw * 0.14), -r * 0.22],
    [-r * (0.82 - yaw * 0.14), r * 0.26],
    [lerp(-r * 0.66, chinX, absYaw > 0.5 ? 0.48 : 0.14), r * 0.62],
    [lerp(-r * 0.34, chinX, absYaw > 0.5 ? 0.6 : 0.2), r * 0.9],
    [chinX, chinY],
    [lerp(r * 0.34, chinX, absYaw > 0.5 ? 0.6 : 0.2), r * 0.9],
    [lerp(r * 0.66, chinX, absYaw > 0.5 ? 0.48 : 0.14), r * 0.62],
    [r * (0.82 + yaw * 0.14), r * 0.26],
    [r * (0.78 + yaw * 0.14), -r * 0.22],
  ];
  if (absYaw > 0.58) {
    // Razor-crisp anime 3/4-to-profile nose wedge protruding from cheek contour!
    const sideEdgeIdx = dir > 0 ? 7 : 1;
    faceOutline[sideEdgeIdx] = [dir * r * (0.94 + absYaw * 0.14), r * 0.35];
  }

  // Clean paper fill inside head
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, -r * 0.22);
  ctx.arc(0, -r * 0.14, r * 0.84, Math.PI, 0, false);
  for (let i = faceOutline.length - 1; i >= 0; i--) {
    ctx.lineTo(faceOutline[i][0], faceOutline[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = style === 'rough-pencil' ? 'rgba(255,255,255,0.74)' : 'rgba(255,255,255,0.96)';
  ctx.fill();
  ctx.restore();

  // Animator Loomis sphere + shadow boundary lines (non-photo blue pencil in genga/rough!)
  if (style !== 'douga') {
    ctx.save();
    ctx.strokeStyle = pencilBlue;
    ctx.globalAlpha = style === 'rough-pencil' ? 0.48 : 0.34;
    ctx.lineWidth = Math.max(0.85, lw * 0.42);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.08, r * 0.82, r * 0.84, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(yaw * r * 0.1, -r * 0.98);
    ctx.quadraticCurveTo(yaw * r * 0.68, r * 0.1, chinX, chinY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-r * 0.8, r * (0.12 + pitch * 0.16));
    ctx.quadraticCurveTo(yaw * r * 0.46, r * (0.2 + pitch * 0.22), r * 0.8, r * (0.12 + pitch * 0.16));
    ctx.stroke();
    ctx.restore();
  }

  // Visible Ear(s) with crisp inner helix line
  const drawEar = (earSide: -1 | 1, earScale: number) => {
    const ex = earSide * r * (0.83 - (earSide === dir ? absYaw * 0.34 : -absYaw * 0.05));
    const ey = r * (0.24 + pitch * 0.06);
    const earPts: AnimeJoint2D[] = [
      [ex, ey - r * 0.14],
      [ex + earSide * r * 0.16 * earScale, ey - r * 0.04],
      [ex + earSide * r * 0.08 * earScale, ey + r * 0.22],
      [ex, ey + r * 0.2],
    ];
    drawGraphiteLine(ctx, sampleSmoothCurve(earPts, false, 3), {
      baseWidth: lw * 0.68,
      color: inkColor,
      wobble: style === 'douga' ? 0.18 : 0.45,
      seed: seed + 130 + earSide * 9,
      doublePass: false,
    });
  };
  if (yaw < 0.42) drawEar(-1, clamp(1 - yaw * 0.4, 0.5, 1.1));
  if (yaw > -0.42) drawEar(1, clamp(1 + yaw * 0.4, 0.5, 1.1));

  // Crisp angled anime jawline ink
  drawGraphiteLine(ctx, sampleSmoothCurve(faceOutline, false, 4), {
    baseWidth: lw * 0.96,
    color: inkColor,
    alpha: 0.98,
    wobble: style === 'douga' ? 0.18 : 0.52,
    seed: seed + 145,
    doublePass: style !== 'douga',
  });

  // Under-jaw & side cheek anime genga shadow hatching
  if (style !== 'douga') {
    const shadeSide = yaw >= 0 ? -1 : 1;
    for (let h = 0; h < 3; h++) {
      const hy = r * (0.72 + h * 0.08);
      drawGraphiteLine(
        ctx,
        [
          [shadeSide * r * (0.48 - h * 0.08), hy],
          [shadeSide * r * (0.28 - h * 0.06), hy + r * 0.08],
        ],
        { baseWidth: lw * 0.34, color: '#64748B', alpha: 0.28, wobble: 0.2, seed: seed + 155 + h, doublePass: false }
      );
    }
  }

  // Razor-sharp Japanese anime winged almond eyes (NOT round cartoon circles!)
  const eyeCenterY = r * (0.28 + pitch * 0.16);
  const drawEye = (eyeSide: -1 | 1) => {
    const foreshorten =
      eyeSide === dir ? clamp(1 - absYaw * 0.54, 0.22, 1) : clamp(1 - absYaw * 0.16, 0.72, 1);
    if (eyeSide === dir && absYaw > 0.84) return;
    const eyeX = eyeSide * r * 0.33 + yaw * r * 0.31;
    const eyeW = r * 0.25 * foreshorten;
    const eyeH = r * 0.155 * Math.max(0.08, eyeOpen);

    // Sleek angled double-wing upper eyelash
    const outerLift = eyeSide * r * 0.045;
    const lashPts: AnimeJoint2D[] = [
      [eyeX - eyeW * 1.08, eyeCenterY - eyeH * 0.12 - (eyeSide === -1 ? outerLift : 0)],
      [eyeX - eyeW * 0.15, eyeCenterY - eyeH * 0.92],
      [eyeX + eyeW * 1.08, eyeCenterY - eyeH * 0.12 - (eyeSide === 1 ? outerLift : 0)],
    ];
    drawGraphiteLine(ctx, sampleSmoothCurve(lashPts, false, 4), {
      baseWidth: lw * 1.42,
      color: inkColor,
      alpha: 0.99,
      wobble: style === 'douga' ? 0.14 : 0.32,
      seed: seed + 170 + eyeSide * 11,
      doublePass: false,
    });

    // Subtle anime upper eyelid crease line
    drawGraphiteLine(
      ctx,
      [
        [eyeX - eyeW * 0.65, eyeCenterY - eyeH * 1.25],
        [eyeX + eyeW * 0.65, eyeCenterY - eyeH * 1.28],
      ],
      { baseWidth: lw * 0.38, color: inkColor, alpha: 0.45, wobble: 0.15, seed: seed + 175, doublePass: false }
    );

    if (eyeOpen > 0.22) {
      const gx = clamp(head.lookX + yaw * 0.25, -1, 1) * eyeW * 0.22;
      const gy = clamp(head.lookY + pitch * 0.18, -1, 1) * eyeH * 0.18;
      const irisR = eyeW * 0.48;
      const irisH = eyeH * 0.88;

      ctx.save();
      // Multi-tone anime iris gradient
      const grad = ctx.createLinearGradient(eyeX + gx, eyeCenterY + gy - irisH, eyeX + gx, eyeCenterY + gy + irisH);
      grad.addColorStop(0, '#12151C');
      grad.addColorStop(0.55, '#2E3647');
      grad.addColorStop(1, '#78849A');
      ctx.beginPath();
      ctx.ellipse(eyeX + gx, eyeCenterY + gy + eyeH * 0.06, irisR, irisH, 0, 0, Math.PI * 2);
      ctx.fillStyle = style === 'rough-pencil' ? 'rgba(30,36,48,0.75)' : grad;
      ctx.fill();
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(0.9, lw * 0.48);
      ctx.stroke();

      // Tiny dark pupil center
      ctx.beginPath();
      ctx.ellipse(eyeX + gx, eyeCenterY + gy + eyeH * 0.08, irisR * 0.38, irisH * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#0F1218';
      ctx.fill();

      // Sharp dual anime specular catchlights
      ctx.beginPath();
      ctx.arc(eyeX + gx - irisR * 0.36, eyeCenterY + gy - irisH * 0.32, Math.max(1.2, r * 0.044), 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eyeX + gx + irisR * 0.32, eyeCenterY + gy + irisH * 0.36, Math.max(0.8, r * 0.022), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
      ctx.restore();

      // Crisp lower eyelid outer corner tick
      drawGraphiteLine(
        ctx,
        [
          [eyeX - eyeW * 0.6, eyeCenterY + eyeH * 0.92],
          [eyeX + eyeW * 0.62, eyeCenterY + eyeH * 0.88],
        ],
        { baseWidth: lw * 0.52, color: inkColor, alpha: 0.72, wobble: 0.2, seed: seed + 185, doublePass: false }
      );
    }

    // Razor-thin slanted Japanese anime eyebrow
    const browSlope =
      head.expression === 'determined'
        ? eyeSide * r * 0.095
        : head.expression === 'sad'
          ? -eyeSide * r * 0.08
          : head.expression === 'surprised'
            ? -r * 0.04
            : eyeSide * r * 0.025;
    const browLift = head.expression === 'surprised' ? -r * 0.1 : 0;
    const browY = eyeCenterY - r * 0.23 + browLift;
    drawGraphiteLine(
      ctx,
      [
        [eyeX - eyeW * 0.98, browY - browSlope],
        [eyeX + eyeW * 0.96, browY + browSlope],
      ],
      {
        baseWidth: lw * 0.68,
        color: inkColor,
        alpha: 0.94,
        wobble: 0.22,
        taper: true,
        seed: seed + 200 + eyeSide * 5,
        doublePass: false,
      }
    );
  };
  drawEye(-1);
  drawEye(1);

  // Subtle sculpted anime nose bridge shadow + tip
  const noseX = yaw * r * 0.42;
  const noseY = r * (0.5 + pitch * 0.14);
  const nosePts: AnimeJoint2D[] =
    absYaw < 0.2
      ? [
          [noseX, noseY - r * 0.03],
          [noseX + dir * r * 0.03, noseY + r * 0.055],
        ]
      : [
          [noseX - dir * r * 0.03, noseY - r * 0.14],
          [noseX + dir * r * (0.09 + absYaw * 0.1), noseY + r * 0.02],
          [noseX, noseY + r * 0.075],
        ];
  drawGraphiteLine(ctx, nosePts, {
    baseWidth: lw * 0.52,
    color: inkColor,
    alpha: 0.88,
    wobble: 0.18,
    seed: seed + 215,
    doublePass: false,
  });

  // Crisp anime mouth + subtle lower lip shadow tick
  const mouthX = yaw * r * 0.36;
  const mouthY = r * (0.76 + pitch * 0.11);
  const mouthW = r * (0.145 - absYaw * 0.045);
  const smileBend =
    head.expression === 'happy'
      ? r * 0.065
      : head.expression === 'sad'
        ? -r * 0.06
        : head.expression === 'determined'
          ? -r * 0.015
          : r * 0.01;
  if (mouthOpen > 0.25 || head.expression === 'surprised') {
    const mh = r * (0.05 + mouthOpen * 0.12);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(mouthX - mouthW * 0.75, mouthY - mh * 0.25);
    ctx.quadraticCurveTo(mouthX, mouthY - mh * 0.55, mouthX + mouthW * 0.75, mouthY - mh * 0.25);
    ctx.quadraticCurveTo(mouthX, mouthY + mh * 1.15, mouthX - mouthW * 0.75, mouthY - mh * 0.25);
    ctx.closePath();
    ctx.fillStyle = '#2B313D';
    ctx.fill();
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = Math.max(0.9, lw * 0.58);
    ctx.stroke();
    ctx.restore();
  } else {
    drawGraphiteLine(
      ctx,
      sampleSmoothCurve(
        [
          [mouthX - mouthW, mouthY],
          [mouthX, mouthY + smileBend],
          [mouthX + mouthW, mouthY],
        ],
        false,
        4
      ),
      {
        baseWidth: lw * 0.62,
        color: inkColor,
        alpha: 0.92,
        wobble: 0.18,
        seed: seed + 230,
        doublePass: false,
      }
    );
    drawGraphiteLine(
      ctx,
      [
        [mouthX - mouthW * 0.25, mouthY + r * 0.08],
        [mouthX + mouthW * 0.25, mouthY + r * 0.08],
      ],
      { baseWidth: lw * 0.3, color: '#64748B', alpha: 0.38, wobble: 0.1, seed: seed + 235, doublePass: false }
    );
  }

  // Sharp layered Japanese anime bangs & sweeping side-locks (overlapping triangular tufts!)
  const crownTop: AnimeJoint2D = [yaw * r * 0.05 + lagX * 0.22, -r * 1.18];
  const lockPolys: AnimeJoint2D[][] = [
    // Left sharp side-lock framing jawline
    [
      [-r * 0.88, -r * 0.35],
      [-r * 1.02 + lagX * 0.55, r * 0.28 + lagY * 0.4],
      [-r * 0.66 + lagX * 0.92, r * 0.88 + lagY * 0.85],
      [-r * 0.72 + lagX * 0.4, r * 0.2 + lagY * 0.25],
    ],
    // Left sweeping bang wedge
    [
      [-r * 0.62, -r * 0.9],
      [-r * 0.5 + lagX * 0.35, -r * 0.28 + lagY * 0.28],
      [-r * 0.32 + lagX * 0.68, r * 0.26 + lagY * 0.48],
      [-r * 0.26 + lagX * 0.25, -r * 0.3 + lagY * 0.2],
    ],
    // Center razor-sharp anime forelock splitting eyebrows
    [
      [-r * 0.2, -r * 1.02],
      [yaw * r * 0.12 + lagX * 0.4, -r * 0.24 + lagY * 0.32],
      [yaw * r * 0.18 + lagX * 0.76, r * 0.3 + lagY * 0.5],
      [yaw * r * 0.26 + lagX * 0.28, -r * 0.34 + lagY * 0.22],
    ],
    // Right sweeping bang wedge
    [
      [r * 0.26, -r * 0.94],
      [r * 0.38 + lagX * 0.35, -r * 0.28 + lagY * 0.28],
      [r * 0.56 + lagX * 0.68, r * 0.24 + lagY * 0.46],
      [r * 0.58 + lagX * 0.25, -r * 0.32 + lagY * 0.22],
    ],
    // Right sharp side-lock framing jawline
    [
      [r * 0.86, -r * 0.38],
      [r * 1.0 + lagX * 0.55, r * 0.25 + lagY * 0.4],
      [r * 0.68 + lagX * 0.92, r * 0.86 + lagY * 0.85],
      [r * 0.72 + lagX * 0.4, r * 0.18 + lagY * 0.25],
    ],
  ];

  // Outer spiky crown silhouette
  drawGraphiteLine(
    ctx,
    sampleSmoothCurve(
      [
        [-r * 0.98, -r * 0.18],
        [-r * 1.06, -r * 0.62],
        [-r * 0.76, -r * 0.92],
        [-r * 0.56, -r * 1.1],
        crownTop,
        [r * 0.54, -r * 1.08],
        [r * 0.8, -r * 0.9],
        [r * 1.06, -r * 0.6],
        [r * 0.98, -r * 0.18],
      ],
      false,
      4
    ),
    {
      baseWidth: lw * 1.04,
      color: inkColor,
      alpha: 0.98,
      wobble: style === 'douga' ? 0.2 : 0.6,
      seed: seed + 250,
      doublePass: style !== 'douga',
    }
  );

  // Fill white backing + crisp ink edges on each foreground lock so bangs cleanly overlap eyes!
  lockPolys.forEach((poly, idx) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k][0], poly[k][1]);
    ctx.closePath();
    ctx.fillStyle = style === 'rough-pencil' ? 'rgba(255,255,255,0.64)' : 'rgba(255,255,255,0.9)';
    ctx.fill();
    ctx.restore();

    drawGraphiteLine(ctx, sampleSmoothCurve([poly[0], poly[1], poly[2]], false, 3), {
      baseWidth: lw * 0.88,
      color: inkColor,
      alpha: 0.95,
      wobble: style === 'douga' ? 0.18 : 0.48,
      taper: true,
      seed: seed + 270 + idx * 9,
      doublePass: style !== 'douga',
    });
    drawGraphiteLine(ctx, sampleSmoothCurve([poly[2], poly[3], poly[0]], false, 3), {
      baseWidth: lw * 0.68,
      color: inkColor,
      alpha: 0.88,
      wobble: style === 'douga' ? 0.18 : 0.45,
      taper: true,
      seed: seed + 300 + idx * 9,
      doublePass: false,
    });
  });

  // Classic Japanese anime hair angel-ring sheen highlight
  if (style !== 'rough-pencil') {
    drawGraphiteLine(
      ctx,
      [
        [-r * 0.56, -r * 0.6],
        [-r * 0.34, -r * 0.72],
        [-r * 0.12, -r * 0.58],
        [r * 0.14, -r * 0.7],
        [r * 0.36, -r * 0.58],
        [r * 0.56, -r * 0.66],
      ],
      {
        baseWidth: lw * 0.38,
        color: '#64748B',
        alpha: 0.38,
        wobble: 0.18,
        seed: seed + 320,
        doublePass: false,
      }
    );
  }

  ctx.restore();
}

/**
 * Render an entire articulated anime character pose in hand-drawn Japanese genga/douga pencil style!
 */
export function drawAnimeBodyPose(
  ctx: CanvasRenderingContext2D,
  pose: AnimeBodyPose,
  w: number,
  h: number,
  style: AnimePencilStyle = 'genga',
  seed = 1
): void {
  const scale = Math.max(0.55, w / 960);
  const lw = Math.max(1.8, (style === 'douga' ? 2.6 : 2.35) * scale);
  const inkColor =
    style === 'douga' ? '#14171E' : style === 'rough-pencil' ? '#3B4252' : '#252A34';
  const pencilBlue = '#5AA8E6';

  const headC = toPx(pose.headCenter, w, h);
  const headR = clamp(pose.headRadius, 0.055, 0.16) * h;
  const neck = toPx(pose.neck, w, h);
  const chest = toPx(pose.chest, w, h);
  const pelvis = toPx(pose.pelvis, w, h);
  const lSh = toPx(pose.leftShoulder, w, h);
  const lEl = toPx(pose.leftElbow, w, h);
  const lWr = toPx(pose.leftWrist, w, h);
  const rSh = toPx(pose.rightShoulder, w, h);
  const rEl = toPx(pose.rightElbow, w, h);
  const rWr = toPx(pose.rightWrist, w, h);
  const lHp = toPx(pose.leftHip, w, h);
  const lKn = toPx(pose.leftKnee, w, h);
  const lAk = toPx(pose.leftAnkle, w, h);
  const rHp = toPx(pose.rightHip, w, h);
  const rKn = toPx(pose.rightKnee, w, h);
  const rAk = toPx(pose.rightAnkle, w, h);

  const armW = headR * 0.24;
  const forearmW = headR * 0.2;
  const thighW = headR * 0.34;
  const calfW = headR * 0.25;
  const handLen = headR * 0.78;

  // Optional line-of-action & joint skeleton guides in genga/rough pencil mode
  if (style !== 'douga') {
    ctx.save();
    ctx.strokeStyle = pencilBlue;
    ctx.globalAlpha = style === 'rough-pencil' ? 0.42 : 0.28;
    ctx.lineWidth = Math.max(1.0, lw * 0.45);
    ctx.setLineDash([6 * scale, 5 * scale]);
    ctx.beginPath();
    ctx.moveTo(headC[0], headC[1] - headR * 1.15);
    ctx.quadraticCurveTo(chest[0], chest[1], pelvis[0], pelvis[1] + headR * 0.3);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pivot joint circles
    for (const jp of [neck, lSh, lEl, lWr, rSh, rEl, rWr, lHp, lKn, rHp, rKn]) {
      ctx.beginPath();
      ctx.arc(jp[0], jp[1], Math.max(2.5, headR * 0.08), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Motion smear arcs on fast frames
  if (Array.isArray(pose.smearArcs)) {
    for (let i = 0; i < pose.smearArcs.length; i++) {
      const arc = pose.smearArcs[i];
      if (arc.points && arc.points.length >= 2) {
        drawGraphiteLine(
          ctx,
          sampleSmoothCurve(arc.points.map((p) => toPx(p, w, h)), false, 6),
          {
            baseWidth: (arc.width ?? 2.2) * scale,
            color: '#64748B',
            alpha: 0.42,
            wobble: 0.6,
            taper: true,
            seed: seed + 400 + i * 19,
            doublePass: false,
          }
        );
      }
    }
  }

  // 1) Legs (behind torso hem)
  drawTaperedLimbSegment(ctx, lHp, lKn, thighW, calfW * 1.05, inkColor, style, seed + 10);
  drawTaperedLimbSegment(ctx, lKn, lAk, calfW * 0.98, calfW * 0.68, inkColor, style, seed + 20);
  drawTaperedLimbSegment(ctx, rHp, rKn, thighW, calfW * 1.05, inkColor, style, seed + 30);
  drawTaperedLimbSegment(ctx, rKn, rAk, calfW * 0.98, calfW * 0.68, inkColor, style, seed + 40);

  // Anime shoes / feet
  const drawFoot = (ankle: AnimeJoint2D, dirX: number, fSeed: number) => {
    const footPts: AnimeJoint2D[] = [
      [ankle[0] - dirX * headR * 0.14, ankle[1]],
      [ankle[0] + dirX * headR * 0.44, ankle[1] + headR * 0.14],
      [ankle[0] + dirX * headR * 0.48, ankle[1] + headR * 0.28],
      [ankle[0] - dirX * headR * 0.18, ankle[1] + headR * 0.26],
      [ankle[0] - dirX * headR * 0.14, ankle[1]],
    ];
    drawGraphiteLine(ctx, sampleSmoothCurve(footPts, false, 3), {
      baseWidth: lw * 0.85,
      color: inkColor,
      wobble: style === 'douga' ? 0.2 : 0.6,
      seed: fSeed,
      doublePass: false,
    });
  };
  drawFoot(lAk, -1, seed + 48);
  drawFoot(rAk, 1, seed + 49);

  // 2) Neck
  drawTaperedLimbSegment(
    ctx,
    [headC[0] + pose.head.yaw * headR * 0.08, headC[1] + headR * 0.72],
    neck,
    headR * 0.22,
    headR * 0.25,
    inkColor,
    style,
    seed + 52,
    false
  );

  // 3) Torso & dynamic jacket/shirt silhouette (sways by coatLag!)
  const coatLagX = (pose.coatLagX ?? 0) * w;
  const coatLagY = (pose.coatLagY ?? 0) * h;
  const torsoPts: AnimeJoint2D[] = [
    lSh,
    [lerp(lSh[0], pelvis[0], 0.56), lerp(lSh[1], pelvis[1], 0.52)],
    [lHp[0] - headR * 0.24 + coatLagX, lHp[1] + headR * 0.36 + coatLagY],
    [lerp(lHp[0], rHp[0], 0.5) + coatLagX, pelvis[1] + headR * 0.42 + coatLagY],
    [rHp[0] + headR * 0.24 + coatLagX, rHp[1] + headR * 0.36 + coatLagY],
    [lerp(rSh[0], pelvis[0], 0.56), lerp(rSh[1], pelvis[1], 0.52)],
    rSh,
  ];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(torsoPts[0][0], torsoPts[0][1]);
  for (let i = 1; i < torsoPts.length; i++) ctx.lineTo(torsoPts[i][0], torsoPts[i][1]);
  ctx.closePath();
  ctx.fillStyle = style === 'rough-pencil' ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();

  drawGraphiteLine(ctx, sampleSmoothCurve(torsoPts, true, 4), {
    baseWidth: lw * 0.95,
    color: inkColor,
    wobble: style === 'douga' ? 0.26 : 0.72,
    seed: seed + 60,
    doublePass: style !== 'douga',
  });

  // Collar V-neck + cloth fold creases
  drawGraphiteLine(
    ctx,
    sampleSmoothCurve(
      [
        [lerp(lSh[0], neck[0], 0.58), lSh[1]],
        [neck[0] + pose.head.yaw * headR * 0.14, lerp(neck[1], chest[1], 0.72)],
        [lerp(rSh[0], neck[0], 0.58), rSh[1]],
      ],
      false,
      4
    ),
    {
      baseWidth: lw * 0.7,
      color: inkColor,
      wobble: 0.4,
      seed: seed + 72,
      doublePass: false,
    }
  );
  // Subtle diagonal anime cloth fold shadow lines
  drawGraphiteLine(
    ctx,
    [
      [lerp(chest[0], lSh[0], 0.35), chest[1]],
      [lerp(pelvis[0], lHp[0], 0.4) + coatLagX * 0.4, pelvis[1] + headR * 0.08],
    ],
    { baseWidth: lw * 0.42, color: '#64748B', alpha: 0.36, wobble: 0.4, seed: seed + 77, doublePass: false }
  );

  // 4) Articulated Left & Right Arms + Bending Wrists + Expressive Hands!
  const lForeAngle = vecAngle(lEl, lWr);
  drawTaperedLimbSegment(ctx, lSh, lEl, armW, forearmW * 1.08, inkColor, style, seed + 80);
  drawTaperedLimbSegment(ctx, lEl, lWr, forearmW, forearmW * 0.72, inkColor, style, seed + 85);
  drawAnimeHand(ctx, lWr, lForeAngle, pose.leftHand, handLen, inkColor, pencilBlue, style, -1, lw, seed + 90);

  const rForeAngle = vecAngle(rEl, rWr);
  drawTaperedLimbSegment(ctx, rSh, rEl, armW, forearmW * 1.08, inkColor, style, seed + 95);
  drawTaperedLimbSegment(ctx, rEl, rWr, forearmW, forearmW * 0.72, inkColor, style, seed + 99);
  drawAnimeHand(ctx, rWr, rForeAngle, pose.rightHand, handLen, inkColor, pencilBlue, style, 1, lw, seed + 105);

  // 5) Turning Anime Head (foreground!)
  drawTurningAnimeHead(ctx, headC, headR, pose.head, inkColor, pencilBlue, style, lw, seed + 110);
}

/**
 * Draw a complete AnimePencilFrame (body pose + optional custom pencil strokes) onto a Canvas context.
 */
export function drawAnimePencilFrame(
  ctx: CanvasRenderingContext2D,
  frame: AnimePencilFrame,
  w: number,
  h: number,
  style: AnimePencilStyle = 'genga',
  clearWhite = false
): void {
  if (clearWhite) {
    ctx.save();
    ctx.fillStyle = style === 'rough-pencil' ? '#FCFBF7' : '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const seed = (frame.index || 1) * 37.3;

  if (frame.pose) {
    drawAnimeBodyPose(ctx, frame.pose, w, h, style, seed);
  }
  if (Array.isArray(frame.strokes)) {
    for (let i = 0; i < frame.strokes.length; i++) {
      drawAnimePencilStroke(ctx, frame.strokes[i], w, h, style, seed + 500 + i * 17);
    }
  }
}

export function renderAnimePencilFrameToDataUrl(
  frame: AnimePencilFrame,
  width: number,
  height: number,
  style: AnimePencilStyle = 'genga',
  transparent = false
): string {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  drawAnimePencilFrame(ctx, frame, width, height, style, !transparent);
  return c.toDataURL('image/png');
}

/** Smoothly interpolate two hand poses with optional follow-through lag */
function lerpHand(a: AnimeHandPose, b: AnimeHandPose, t: number): AnimeHandPose {
  return {
    wristAngleDeg: lerp(a.wristAngleDeg, b.wristAngleDeg, t),
    fingerCurl: lerp(a.fingerCurl, b.fingerCurl, t),
    spread: lerp(a.spread, b.spread, t),
    gesture: t < 0.5 ? a.gesture : b.gesture,
  };
}

/** Smoothly interpolate two head poses (yaw, pitch, tilt, blinking, hair lag) */
function lerpHead(a: AnimeHeadPose, b: AnimeHeadPose, t: number, velYaw: number): AnimeHeadPose {
  const hairLag = clamp(-velYaw * 0.06, -0.07, 0.07);
  // Subtle natural blink right in the middle of a head turn!
  const turnAmt = Math.abs(b.yaw - a.yaw);
  const blink = turnAmt > 0.35 ? Math.max(0, 1 - Math.abs(t - 0.5) * 6.2) : 0;
  return {
    yaw: lerp(a.yaw, b.yaw, t),
    pitch: lerp(a.pitch, b.pitch, t),
    tiltDeg: lerp(a.tiltDeg, b.tiltDeg, t),
    eyeOpen: clamp(lerp(a.eyeOpen, b.eyeOpen, t) * (1 - blink * 0.9), 0.05, 1),
    lookX: lerp(a.lookX, b.lookX, t),
    lookY: lerp(a.lookY, b.lookY, t),
    mouthOpen: lerp(a.mouthOpen, b.mouthOpen, t),
    expression: t < 0.5 ? a.expression : b.expression,
    hairLagX: lerp(a.hairLagX, b.hairLagX, t) + hairLag,
    hairLagY: lerp(a.hairLagY, b.hairLagY, t),
  };
}

/** Arc-lift helper so elbows and wrists sweep along natural curved anime arcs */
function arcLerpPt(
  a: AnimeJoint2D,
  b: AnimeJoint2D,
  t: number,
  arcLift = 0
): AnimeJoint2D {
  const p = lerpPt(a, b, t);
  const lift = Math.sin(clamp(t, 0, 1) * Math.PI) * arcLift;
  const d = vecSub(b, a);
  const len = Math.hypot(d[0], d[1]) || 1;
  return [p[0] - (d[1] / len) * lift, p[1] + (d[0] / len) * lift];
}

/**
 * True articulated pose-to-pose in-betweener with Follow-Through lag on wrists/fingers/hair,
 * curved arcs on moving limbs, and ease-in/out timing!
 */
export function interpolateAnimePose(
  a: AnimeBodyPose,
  b: AnimeBodyPose,
  rawT: number,
  principles: ActivePrinciple[] = []
): AnimeBodyPose {
  const has = (id: string) => principles.some((p) => p.id === id);
  const tBase = has('slow_in_out') ? easeInOut(rawT) : clamp(rawT, 0, 1);
  // Follow-through lag on extremities (wrists/hands trail slightly behind elbows/torso!)
  const tFollow = has('follow_through') ? easeInOut(clamp(rawT - 0.1, 0, 1)) : tBase;
  const arcMag = has('arcs') ? 0.032 : 0.012;
  const velYaw = b.head.yaw - a.head.yaw;

  const rWrist = arcLerpPt(a.rightWrist, b.rightWrist, tFollow, -arcMag);
  const lWrist = arcLerpPt(a.leftWrist, b.leftWrist, tFollow, arcMag);

  const speed = Math.max(vecLen(a.rightWrist, b.rightWrist), vecLen(a.leftWrist, b.leftWrist));
  const showSmear = speed > 0.14 && rawT > 0.3 && rawT < 0.72;

  return {
    headCenter: arcLerpPt(a.headCenter, b.headCenter, tBase, -arcMag * 0.35),
    headRadius: lerp(a.headRadius, b.headRadius, tBase),
    head: lerpHead(a.head, b.head, tBase, velYaw),
    neck: lerpPt(a.neck, b.neck, tBase),
    chest: lerpPt(a.chest, b.chest, tBase),
    pelvis: lerpPt(a.pelvis, b.pelvis, tBase),
    leftShoulder: lerpPt(a.leftShoulder, b.leftShoulder, tBase),
    leftElbow: arcLerpPt(a.leftElbow, b.leftElbow, tBase, arcMag * 0.75),
    leftWrist: lWrist,
    leftHand: lerpHand(a.leftHand, b.leftHand, tFollow),
    rightShoulder: lerpPt(a.rightShoulder, b.rightShoulder, tBase),
    rightElbow: arcLerpPt(a.rightElbow, b.rightElbow, tBase, -arcMag * 0.75),
    rightWrist: rWrist,
    rightHand: lerpHand(a.rightHand, b.rightHand, tFollow),
    leftHip: lerpPt(a.leftHip, b.leftHip, tBase),
    leftKnee: arcLerpPt(a.leftKnee, b.leftKnee, tBase, arcMag * 0.4),
    leftAnkle: lerpPt(a.leftAnkle, b.leftAnkle, tBase),
    rightHip: lerpPt(a.rightHip, b.rightHip, tBase),
    rightKnee: arcLerpPt(a.rightKnee, b.rightKnee, tBase, -arcMag * 0.4),
    rightAnkle: lerpPt(a.rightAnkle, b.rightAnkle, tBase),
    coatLagX: lerp(a.coatLagX ?? 0, b.coatLagX ?? 0, tFollow) + clamp(-velYaw * 0.012, -0.025, 0.025),
    coatLagY: lerp(a.coatLagY ?? 0, b.coatLagY ?? 0, tFollow),
    smearArcs: showSmear
      ? [
          {
            points: [a.rightWrist, rWrist, b.rightWrist],
            width: 1.8,
          },
        ]
      : undefined,
  };
}

/** Baseline neutral anime standing pose centered nicely in the canvas */
export function makeNeutralAnimePose(): AnimeBodyPose {
  return {
    headCenter: [0.5, 0.25],
    headRadius: 0.115,
    head: {
      yaw: 0.05,
      pitch: 0,
      tiltDeg: 0,
      eyeOpen: 1,
      lookX: 0,
      lookY: 0,
      mouthOpen: 0.05,
      expression: 'neutral',
      hairLagX: 0,
      hairLagY: 0,
    },
    neck: [0.5, 0.37],
    chest: [0.5, 0.48],
    pelvis: [0.5, 0.61],
    leftShoulder: [0.42, 0.41],
    leftElbow: [0.38, 0.54],
    leftWrist: [0.39, 0.66],
    leftHand: { wristAngleDeg: 5, fingerCurl: 0.25, spread: 0.35, gesture: 'open' },
    rightShoulder: [0.58, 0.41],
    rightElbow: [0.62, 0.54],
    rightWrist: [0.61, 0.66],
    rightHand: { wristAngleDeg: -5, fingerCurl: 0.25, spread: 0.35, gesture: 'open' },
    leftHip: [0.45, 0.62],
    leftKnee: [0.44, 0.77],
    leftAnkle: [0.43, 0.91],
    rightHip: [0.55, 0.62],
    rightKnee: [0.56, 0.77],
    rightAnkle: [0.57, 0.91],
    coatLagX: 0,
    coatLagY: 0,
  };
}

export type LocalAnimeActionKind =
  | 'wave_turn'
  | 'head_turn'
  | 'wrist_bend'
  | 'punch'
  | 'jump'
  | 'walk'
  | 'dance';

/**
 * Generates an authentic frame-by-frame articulated anime pencil sequence offline!
 * Supports bending wrists/hands, raised elbows, head turns (front->3/4->profile), hair lag & smear arcs.
 */
export function buildLocalAnimePoseSequence(
  actionKind: LocalAnimeActionKind,
  frameCount: number,
  principles: ActivePrinciple[],
  style: AnimePencilStyle = 'genga'
): AnimePencilPlan {
  const count = Math.max(4, Math.min(12, Math.round(frameCount)));
  const n = makeNeutralAnimePose();

  let keyframes: AnimeBodyPose[] = [];
  let summary = '';

  if (actionKind === 'wave_turn') {
    const k1: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: -0.45, tiltDeg: -6, expression: 'happy', lookX: -0.2 },
      rightElbow: [0.67, 0.43],
      rightWrist: [0.68, 0.29],
      rightHand: { wristAngleDeg: -38, fingerCurl: 0.08, spread: 0.85, gesture: 'wave' },
      leftElbow: [0.36, 0.55],
      leftWrist: [0.34, 0.64],
    };
    const k2: AnimeBodyPose = {
      ...n,
      headCenter: [0.505, 0.242],
      head: { ...n.head, yaw: 0.0, tiltDeg: 2, expression: 'happy', mouthOpen: 0.45, hairLagX: -0.025 },
      rightElbow: [0.69, 0.39],
      rightWrist: [0.76, 0.24],
      rightHand: { wristAngleDeg: 42, fingerCurl: 0.05, spread: 0.92, gesture: 'wave' },
    };
    const k3: AnimeBodyPose = {
      ...n,
      headCenter: [0.51, 0.246],
      head: { ...n.head, yaw: 0.58, tiltDeg: 8, expression: 'happy', mouthOpen: 0.25, lookX: 0.35, hairLagX: -0.04 },
      rightElbow: [0.66, 0.42],
      rightWrist: [0.64, 0.27],
      rightHand: { wristAngleDeg: -48, fingerCurl: 0.14, spread: 0.78, gesture: 'bend_back' },
    };
    keyframes = [k1, k2, k3];
    summary = 'হ্যান্ড-ড্রন অ্যানিমে ওয়েভ ও হেড টার্ন (কব্জি বাঁকা, আঙুল খোলা-বন্ধ ও চুলের ফলো-থ্রু)';
  } else if (actionKind === 'head_turn') {
    const k1: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: -0.78, tiltDeg: -4, expression: 'neutral', lookX: -0.5 },
    };
    const k2: AnimeBodyPose = {
      ...n,
      headCenter: [0.5, 0.258],
      head: { ...n.head, yaw: 0.0, pitch: -0.15, tiltDeg: 0, eyeOpen: 0.12, expression: 'determined', hairLagX: -0.04 },
    };
    const k3: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: 0.78, tiltDeg: 5, expression: 'determined', lookX: 0.6, hairLagX: -0.02 },
    };
    keyframes = [k1, k2, k3];
    summary = 'অ্যানিমে ৩/৪ হেড টার্ন (বাম প্রোফাইল → ব্লিংক ব্রেকডাউন → ডান প্রোফাইল + চুলের ল্যাগ)';
  } else if (actionKind === 'wrist_bend') {
    const k1: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: 0.22, lookX: 0.4, expression: 'surprised' },
      rightElbow: [0.66, 0.46],
      rightWrist: [0.74, 0.34],
      rightHand: { wristAngleDeg: -68, fingerCurl: 0.05, spread: 0.9, gesture: 'bend_back' },
      leftElbow: [0.35, 0.49],
      leftWrist: [0.29, 0.39],
      leftHand: { wristAngleDeg: 55, fingerCurl: 0.2, spread: 0.7, gesture: 'open' },
    };
    const k2: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: 0.3, tiltDeg: 5, lookX: 0.5, expression: 'determined' },
      rightElbow: [0.65, 0.43],
      rightWrist: [0.76, 0.39],
      rightHand: { wristAngleDeg: 78, fingerCurl: 0.75, spread: 0.25, gesture: 'pinch' },
      leftElbow: [0.34, 0.45],
      leftWrist: [0.26, 0.42],
      leftHand: { wristAngleDeg: -64, fingerCurl: 0.85, spread: 0.2, gesture: 'fist' },
    };
    const k3: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: 0.18, tiltDeg: -4, expression: 'happy' },
      rightElbow: [0.68, 0.4],
      rightWrist: [0.78, 0.28],
      rightHand: { wristAngleDeg: -42, fingerCurl: 0.1, spread: 0.85, gesture: 'point' },
      leftElbow: [0.36, 0.52],
      leftWrist: [0.31, 0.46],
      leftHand: { wristAngleDeg: 28, fingerCurl: 0.3, spread: 0.5, gesture: 'open' },
    };
    keyframes = [k1, k2, k3];
    summary = 'হাত মচকানো ও কব্জি বাঁকানো অ্যানিমে পেন্সিল অ্যাকশন (কনুই → কব্জি → আঙুল ফলো-থ্রু)';
  } else if (actionKind === 'punch') {
    const k1: AnimeBodyPose = {
      ...n,
      headCenter: [0.45, 0.27],
      head: { ...n.head, yaw: -0.45, expression: 'determined', lookX: 0.6 },
      chest: [0.46, 0.49],
      pelvis: [0.44, 0.62],
      rightShoulder: [0.51, 0.42],
      rightElbow: [0.36, 0.49],
      rightWrist: [0.33, 0.43],
      rightHand: { wristAngleDeg: -20, fingerCurl: 0.96, spread: 0.1, gesture: 'fist' },
      leftElbow: [0.54, 0.48],
      leftWrist: [0.62, 0.42],
      leftHand: { wristAngleDeg: 10, fingerCurl: 0.85, spread: 0.2, gesture: 'fist' },
    };
    const k2: AnimeBodyPose = {
      ...n,
      headCenter: [0.54, 0.26],
      head: { ...n.head, yaw: 0.58, tiltDeg: 6, expression: 'determined', mouthOpen: 0.72, hairLagX: -0.05 },
      chest: [0.55, 0.47],
      pelvis: [0.52, 0.61],
      rightShoulder: [0.6, 0.41],
      rightElbow: [0.73, 0.41],
      rightWrist: [0.87, 0.4],
      rightHand: { wristAngleDeg: 8, fingerCurl: 0.98, spread: 0.1, gesture: 'fist' },
      leftElbow: [0.36, 0.49],
      leftWrist: [0.29, 0.56],
      leftHand: { wristAngleDeg: 30, fingerCurl: 0.92, spread: 0.1, gesture: 'fist' },
      coatLagX: -0.04,
      smearArcs: [{ points: [[0.45, 0.43], [0.66, 0.4], [0.87, 0.4]], width: 2.5 }],
    };
    keyframes = [k1, k2];
    summary = 'অ্যানিমে অ্যাকশন পাঞ্চ (অ্যান্টিসিপেশন পুল-ব্যাক → স্মিয়ার আর্কসহ ইমপ্যাক্ট)';
  } else if (actionKind === 'jump') {
    const k1: AnimeBodyPose = {
      ...n,
      headCenter: [0.5, 0.34],
      neck: [0.5, 0.45],
      chest: [0.5, 0.55],
      pelvis: [0.5, 0.67],
      leftShoulder: [0.42, 0.48],
      rightShoulder: [0.58, 0.48],
      leftElbow: [0.35, 0.58],
      rightElbow: [0.65, 0.58],
      leftWrist: [0.32, 0.66],
      rightWrist: [0.68, 0.66],
      leftKnee: [0.4, 0.78],
      rightKnee: [0.6, 0.78],
      head: { ...n.head, pitch: -0.25, expression: 'determined' },
    };
    const k2: AnimeBodyPose = {
      ...n,
      headCenter: [0.5, 0.14],
      neck: [0.5, 0.25],
      chest: [0.5, 0.35],
      pelvis: [0.5, 0.47],
      leftShoulder: [0.42, 0.28],
      rightShoulder: [0.58, 0.28],
      leftElbow: [0.35, 0.19],
      rightElbow: [0.65, 0.19],
      leftWrist: [0.31, 0.1],
      rightWrist: [0.69, 0.1],
      leftHand: { wristAngleDeg: -22, fingerCurl: 0.1, spread: 0.85, gesture: 'open' },
      rightHand: { wristAngleDeg: 22, fingerCurl: 0.1, spread: 0.85, gesture: 'open' },
      leftHip: [0.45, 0.48],
      rightHip: [0.55, 0.48],
      leftKnee: [0.42, 0.62],
      rightKnee: [0.58, 0.6],
      leftAnkle: [0.41, 0.77],
      rightAnkle: [0.57, 0.74],
      coatLagY: 0.05,
      head: { ...n.head, pitch: 0.25, hairLagY: 0.04, expression: 'happy', mouthOpen: 0.65 },
    };
    keyframes = [k1, k2, k1];
    summary = 'অ্যানিমে জাম্প সাইকেল (স্কোয়াশ অ্যান্টিসিপেশন → হাত-চুল স্ট্রেচসহ লাফ → ল্যান্ডিং)';
  } else {
    // walk / dance smooth articulated pendulum cycle
    const k1: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: -0.25, tiltDeg: -4, expression: 'happy' },
      leftElbow: [0.36, 0.47],
      leftWrist: [0.32, 0.35],
      leftHand: { wristAngleDeg: 35, fingerCurl: 0.15, spread: 0.75, gesture: 'open' },
      rightElbow: [0.64, 0.56],
      rightWrist: [0.69, 0.61],
      leftKnee: [0.4, 0.75],
      leftAnkle: [0.37, 0.9],
      rightKnee: [0.57, 0.78],
      rightAnkle: [0.62, 0.91],
    };
    const k2: AnimeBodyPose = {
      ...n,
      head: { ...n.head, yaw: 0.25, tiltDeg: 4, expression: 'happy' },
      leftElbow: [0.36, 0.56],
      leftWrist: [0.31, 0.61],
      rightElbow: [0.64, 0.47],
      rightWrist: [0.68, 0.35],
      rightHand: { wristAngleDeg: -35, fingerCurl: 0.15, spread: 0.75, gesture: 'open' },
      leftKnee: [0.43, 0.78],
      leftAnkle: [0.39, 0.91],
      rightKnee: [0.6, 0.75],
      rightAnkle: [0.63, 0.9],
    };
    keyframes = [k1, k2, k1];
    summary =
      actionKind === 'dance'
        ? 'অ্যানিমে ড্যান্স লুপ (কাঁধ-কনুই-কব্জি ও হেড টিল্টসহ ছন্দময় মুভমেন্ট)'
        : 'অ্যানিমে ওয়াক সাইকেল (হাত-পায়ের বিপরীত পেন্ডুলাম ও চুলের বাউন্স)';
  }

  const frames: AnimePencilFrame[] = [];
  for (let i = 0; i < count; i++) {
    const globalT = count > 1 ? i / (count - 1) : 0;
    const segCount = keyframes.length - 1;
    const scaled = globalT * segCount;
    const segIdx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - segIdx;
    const pose = interpolateAnimePose(keyframes[segIdx], keyframes[segIdx + 1], localT, principles);
    frames.push({
      index: i + 1,
      t: Number(globalT.toFixed(3)),
      note:
        i === 0
          ? 'Key A (Genga)'
          : i === count - 1
            ? 'Key B (Genga)'
            : `In-Between ${i}`,
      pose,
    });
  }

  return {
    engine: 'local-offline',
    style,
    summary,
    frames,
  };
}

function shiftPt(pt: AnimeJoint2D, dx: number, dy: number): AnimeJoint2D {
  return [clamp(pt[0] + dx, 0.04, 0.96), clamp(pt[1] + dy, 0.04, 0.96)];
}

/** Shifts an articulated pose smoothly so it tracks real Frame A -> Frame B centroid motion */
function translateAnimePose(pose: AnimeBodyPose, dx: number, dy: number, yawBias = 0): AnimeBodyPose {
  return {
    ...pose,
    headCenter: shiftPt(pose.headCenter, dx, dy),
    head: {
      ...pose.head,
      yaw: clamp(pose.head.yaw + yawBias, -1, 1),
    },
    neck: shiftPt(pose.neck, dx, dy),
    chest: shiftPt(pose.chest, dx, dy),
    pelvis: shiftPt(pose.pelvis, dx, dy),
    leftShoulder: shiftPt(pose.leftShoulder, dx, dy),
    leftElbow: shiftPt(pose.leftElbow, dx, dy),
    leftWrist: shiftPt(pose.leftWrist, dx, dy),
    rightShoulder: shiftPt(pose.rightShoulder, dx, dy),
    rightElbow: shiftPt(pose.rightElbow, dx, dy),
    rightWrist: shiftPt(pose.rightWrist, dx, dy),
    leftHip: shiftPt(pose.leftHip, dx, dy),
    leftKnee: shiftPt(pose.leftKnee, dx, dy),
    leftAnkle: shiftPt(pose.leftAnkle, dx, dy),
    rightHip: shiftPt(pose.rightHip, dx, dy),
    rightKnee: shiftPt(pose.rightKnee, dx, dy),
    rightAnkle: shiftPt(pose.rightAnkle, dx, dy),
    smearArcs: pose.smearArcs?.map((arc) => ({
      ...arc,
      points: arc.points.map((p) => shiftPt(p, dx, dy)),
    })),
  };
}

/**
 * 100% Offline frame-pair-aware anime pencil in-between planner.
 * Analyzes real Frame A & Frame B silhouette positions, vertical arc, and aspect ratio
 * to match Online Mode's articulated head turns, bending wrists/elbows, and hair lag!
 */
export async function buildLocalAnimeInBetweenPlan(
  frameAUrl: string,
  frameBUrl: string,
  frameCount: number,
  principles: ActivePrinciple[],
  style: AnimePencilStyle = 'genga',
  motionNotes = ''
): Promise<AnimePencilPlan> {
  const analysis = await inferAnimeActionFromFrames(frameAUrl, frameBUrl, motionNotes);
  const basePlan = buildLocalAnimePoseSequence(analysis.actionKind, frameCount, principles, style);

  const hasValid = analysis.a.valid && analysis.b.valid;
  const startOffsetX = hasValid ? clamp(analysis.a.cx - 0.5, -0.26, 0.26) : 0;
  const endOffsetX = hasValid ? clamp(analysis.b.cx - 0.5, -0.26, 0.26) : 0;
  const startOffsetY = hasValid ? clamp((analysis.a.cy - 0.5) * 0.55, -0.14, 0.14) : 0;
  const endOffsetY = hasValid ? clamp((analysis.b.cy - 0.5) * 0.55, -0.14, 0.14) : 0;
  const dirDx = endOffsetX - startOffsetX;
  const yawBias = Math.abs(dirDx) > 0.04 ? clamp(dirDx * 2.2, -0.45, 0.45) : 0;

  const frames: AnimePencilFrame[] = basePlan.frames.map((af, idx) => {
    const t = basePlan.frames.length > 1 ? idx / (basePlan.frames.length - 1) : 0.5;
    const dx = lerp(startOffsetX, endOffsetX, easeInOut(t));
    const dy = lerp(startOffsetY, endOffsetY, easeInOut(t));
    return {
      ...af,
      pose: af.pose ? translateAnimePose(af.pose, dx, dy, yawBias * t) : undefined,
    };
  });

  return {
    engine: 'local-offline',
    style,
    summary: analysis.reason,
    frames,
  };
}

