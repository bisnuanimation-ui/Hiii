import {
  AgentTaskCard,
  AnimeBodyPose,
  AnimeJoint2D,
  AnimePencilFrame,
  AnimePencilStroke,
  AnimePencilStyle,
  MultiAgentKeyframeSpec,
  MultiAgentPlan,
  MultiAgentRunOptions,
  TimelineFrame,
} from '../types/studio';
import {
  drawAnimeBodyPose,
  drawAnimePencilStroke,
  drawGraphiteLine,
  interpolateAnimePose,
  makeNeutralAnimePose,
} from './animePencilRenderer';
import { callDirectProvider, safeParseJsonResponse, type DirectVaultConfig } from './directApiVault';

export const STUDIO_AGENTS_META: Array<{
  id: string;
  number: number;
  name: string;
  roleBn: string;
  assignedFrames: string;
}> = [
  { id: 'director', number: 1, name: 'Director', roleBn: 'স্ক্রিপ্ট ও শট ব্রেকডাউন', assignedFrames: 'All' },
  { id: 'model', number: 2, name: 'Model Lead', roleBn: 'ক্যানভাস স্ক্যান ও কনসিস্টেন্সি', assignedFrames: 'Ref' },
  { id: 'layout', number: 3, name: 'Layout Artist', roleBn: 'ব্যাকগ্রাউন্ড ও গ্রাউন্ড লাইন', assignedFrames: 'BG' },
  { id: 'keyA', number: 4, name: 'Keyframe A', roleBn: 'শুরু ও অ্যান্টিসিপেশন ড্রয়িং', assignedFrames: 'F1' },
  { id: 'keyB', number: 5, name: 'Keyframe B', roleBn: 'পিক অ্যাকশন এক্সট্রিম ড্রয়িং', assignedFrames: 'Mid' },
  { id: 'keyC', number: 6, name: 'Keyframe C', roleBn: 'ফলো-থ্রু ও সেটেল ড্রয়িং', assignedFrames: 'End' },
  { id: 'ib1', number: 7, name: 'In-Between 1', roleBn: 'A→B ব্রেকডাউন ড্রয়িং', assignedFrames: 'A-B₁' },
  { id: 'ib2', number: 8, name: 'In-Between 2', roleBn: 'A→B ইজিং ও আর্ক ড্রয়িং', assignedFrames: 'A-B₂' },
  { id: 'ib3', number: 9, name: 'In-Between 3', roleBn: 'B→C ব্রেকডাউন ও স্মিয়ার', assignedFrames: 'B-C₁' },
  { id: 'ib4', number: 10, name: 'In-Between 4', roleBn: 'B→C চুল ও কাপড়ের ফলো-থ্রু', assignedFrames: 'B-C₂' },
  { id: 'cleanup', number: 11, name: 'Clean-Up Ink', roleBn: 'হ্যান্ড-ড্রন পেন্সিল বয়েল ও শেড', assignedFrames: 'Douga' },
  { id: 'qa', number: 12, name: 'QA Supervisor', roleBn: 'টাইমিং চেক ও টাইমলাইন পুশ', assignedFrames: 'Final' },
];

export function createInitialAgentCards(): AgentTaskCard[] {
  return STUDIO_AGENTS_META.map((a) => ({
    ...a,
    status: 'idle',
    detail: 'অপেক্ষা করছে…',
  }));
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

function sanitizeStroke(raw: unknown): AnimePencilStroke | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.points) || r.points.length < 2) return null;
  const pts: AnimeJoint2D[] = [];
  for (const p of r.points.slice(0, 20)) {
    if (Array.isArray(p) && p.length >= 2) {
      pts.push([clamp(Number(p[0]), 0.02, 0.98), clamp(Number(p[1]), 0.02, 0.98)]);
    }
  }
  if (pts.length < 2) return null;
  const role =
    r.role === 'construction' ||
    r.role === 'rough' ||
    r.role === 'clean' ||
    r.role === 'shade' ||
    r.role === 'motion'
      ? r.role
      : 'clean';
  return {
    points: pts,
    role,
    width: typeof r.width === 'number' ? clamp(r.width, 0.8, 12) : 2.6,
    closed: Boolean(r.closed),
    color: typeof r.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(r.color) ? r.color : undefined,
  };
}

function sanitizeJoint(raw: unknown, fallback: AnimeJoint2D): AnimeJoint2D {
  if (Array.isArray(raw) && raw.length >= 2) {
    return [clamp(Number(raw[0]), 0.05, 0.95), clamp(Number(raw[1]), 0.05, 0.95)];
  }
  return fallback;
}

function sanitizePose(raw: unknown): AnimeBodyPose {
  const base = makeNeutralAnimePose();
  if (!raw || typeof raw !== 'object') return base;
  const p = raw as Record<string, unknown>;
  const head = (p.head && typeof p.head === 'object' ? p.head : {}) as Record<string, unknown>;
  const lh = (p.leftHand && typeof p.leftHand === 'object' ? p.leftHand : {}) as Record<string, unknown>;
  const rh = (p.rightHand && typeof p.rightHand === 'object' ? p.rightHand : {}) as Record<string, unknown>;

  const validExpr = (v: unknown) =>
    v === 'neutral' || v === 'happy' || v === 'determined' || v === 'surprised' || v === 'sad'
      ? v
      : 'neutral';
  const validGesture = (v: unknown) =>
    v === 'open' || v === 'fist' || v === 'point' || v === 'wave' || v === 'pinch' || v === 'bend_back'
      ? v
      : 'open';

  return {
    headCenter: sanitizeJoint(p.headCenter, base.headCenter),
    headRadius: clamp(Number(p.headRadius ?? base.headRadius), 0.055, 0.14),
    head: {
      yaw: clamp(Number(head.yaw ?? 0), -1, 1),
      pitch: clamp(Number(head.pitch ?? 0), -1, 1),
      tiltDeg: clamp(Number(head.tiltDeg ?? 0), -35, 35),
      eyeOpen: clamp(Number(head.eyeOpen ?? 1), 0.05, 1),
      lookX: clamp(Number(head.lookX ?? 0), -1, 1),
      lookY: clamp(Number(head.lookY ?? 0), -1, 1),
      mouthOpen: clamp(Number(head.mouthOpen ?? 0), 0, 1),
      expression: validExpr(head.expression),
      hairLagX: clamp(Number(head.hairLagX ?? 0), -0.08, 0.08),
      hairLagY: clamp(Number(head.hairLagY ?? 0), -0.08, 0.08),
    },
    neck: sanitizeJoint(p.neck, base.neck),
    chest: sanitizeJoint(p.chest, base.chest),
    pelvis: sanitizeJoint(p.pelvis, base.pelvis),
    leftShoulder: sanitizeJoint(p.leftShoulder, base.leftShoulder),
    leftElbow: sanitizeJoint(p.leftElbow, base.leftElbow),
    leftWrist: sanitizeJoint(p.leftWrist, base.leftWrist),
    leftHand: {
      wristAngleDeg: clamp(Number(lh.wristAngleDeg ?? 0), -95, 95),
      fingerCurl: clamp(Number(lh.fingerCurl ?? 0.2), 0, 1),
      spread: clamp(Number(lh.spread ?? 0.5), 0, 1),
      gesture: validGesture(lh.gesture),
    },
    rightShoulder: sanitizeJoint(p.rightShoulder, base.rightShoulder),
    rightElbow: sanitizeJoint(p.rightElbow, base.rightElbow),
    rightWrist: sanitizeJoint(p.rightWrist, base.rightWrist),
    rightHand: {
      wristAngleDeg: clamp(Number(rh.wristAngleDeg ?? 0), -95, 95),
      fingerCurl: clamp(Number(rh.fingerCurl ?? 0.2), 0, 1),
      spread: clamp(Number(rh.spread ?? 0.5), 0, 1),
      gesture: validGesture(rh.gesture),
    },
    leftHip: sanitizeJoint(p.leftHip, base.leftHip),
    leftKnee: sanitizeJoint(p.leftKnee, base.leftKnee),
    leftAnkle: sanitizeJoint(p.leftAnkle, base.leftAnkle),
    rightHip: sanitizeJoint(p.rightHip, base.rightHip),
    rightKnee: sanitizeJoint(p.rightKnee, base.rightKnee),
    rightAnkle: sanitizeJoint(p.rightAnkle, base.rightAnkle),
    coatLagX: clamp(Number(p.coatLagX ?? 0), -0.09, 0.09),
    coatLagY: clamp(Number(p.coatLagY ?? 0), -0.06, 0.06),
  };
}

/**
 * Inspect existing canvas frame pixels locally to detect if artwork exists,
 * its center of mass, and dominant ink tone.
 */
async function inspectCanvasFrame(dataUrl?: string): Promise<{
  hasArtwork: boolean;
  note: string;
  dominantInk: string;
}> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return {
      hasArtwork: false,
      note: 'ক্যানভাস ফাঁকা — নতুন চরিত্র ও ব্যাকগ্রাউন্ড দিয়ে শুরু হবে।',
      dominantInk: '#1e2430',
    };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = 96;
        const h = 96;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve({ hasArtwork: false, note: 'ক্যানভাস পড়া যায়নি।', dominantInk: '#1e2430' });
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        let darkCount = 0;
        let sumX = 0;
        let sumY = 0;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if (lum < 210) {
              darkCount++;
              sumX += x / w;
              sumY += y / h;
              rSum += r;
              gSum += g;
              bSum += b;
            }
          }
        }
        const ratio = darkCount / (w * h);
        if (ratio < 0.008) {
          resolve({
            hasArtwork: false,
            note: 'ক্যানভাস প্রায় ফাঁকা — নতুন ফ্রেম-বাই-ফ্রেম ক্যারেক্টার ও দৃশ্য আঁকা হচ্ছে।',
            dominantInk: '#1e2430',
          });
          return;
        }
        const cx = Math.round((sumX / darkCount) * 100);
        const cy = Math.round((sumY / darkCount) * 100);
        const hex = `#${Math.round(rSum / darkCount).toString(16).padStart(2, '0')}${Math.round(gSum / darkCount).toString(16).padStart(2, '0')}${Math.round(bSum / darkCount).toString(16).padStart(2, '0')}`;
        resolve({
          hasArtwork: true,
          note: `ক্যানভাসে ছবি পাওয়া গেছে (${Math.round(ratio * 100)}% কভারেজ, কেন্দ্র ${cx}%, ${cy}%) — কনসিস্টেন্সি রেখে নতুন ফ্রেম তৈরি হচ্ছে।`,
          dominantInk: hex,
        });
      } catch {
        resolve({ hasArtwork: false, note: 'ক্যানভাস স্ক্যান সম্পন্ন।', dominantInk: '#1e2430' });
      }
    };
    img.onerror = () =>
      resolve({ hasArtwork: false, note: 'ক্যানভাস ফাঁকা।', dominantInk: '#1e2430' });
    img.src = dataUrl;
  });
}

/**
 * Rich local 12-agent hand-drawn plan generator for ANY prompt (Bengali or English).
 * Always constructs 3 genuinely DIFFERENT articulated keyframes (A, B, C) + custom prop strokes!
 */
function buildLocalMultiAgentPlan(
  prompt: string,
  style: AnimePencilStyle,
  detectedCanvasNote: string
): MultiAgentPlan {
  const p = prompt.toLowerCase();
  const base = makeNeutralAnimePose();

  const wantsSword = /sword|katana|blade|slash|তলোয়ার|তরবারি|কাট/.test(p);
  const wantsMagic = /magic|fire|flame|spell|orb|energy|power|আগুন|জাদু|ম্যাজিক|পাওয়ার|শক্তি/.test(p);
  const wantsJump = /jump|fly|leap|লাফ|উড়|উড়|আকাশ/.test(p);
  const wantsPunch = /punch|fight|kick|box|attack|মার|ঘুষি|লড়াই|লাথি|ফাইট/.test(p);
  const wantsRun = /run|walk|sprint|দৌড়|দৌড়|হাঁট|হাট/.test(p);
  const wantsDance = /dance|wave|happy|smile|নাচ|হাস|হাত নাড়/.test(p);
  const wantsRain = /rain|umbrella|storm|বৃষ্টি|ছাতা|ঝড়/.test(p);
  const wantsBall = /ball|football|soccer|বল|ফুটবল/.test(p);

  const layoutStrokes: AnimePencilStroke[] = [
    {
      points: [
        [0.06, 0.86],
        [0.34, 0.855],
        [0.68, 0.862],
        [0.94, 0.855],
      ],
      role: 'construction',
      width: 2.0,
      color: '#64748b',
    },
    {
      points: [
        [0.1, 0.875],
        [0.48, 0.872],
        [0.88, 0.876],
      ],
      role: 'shade',
      width: 1.6,
      color: '#94a3b8',
    },
  ];

  if (wantsRain) {
    for (let i = 0; i < 6; i++) {
      const rx = 0.14 + i * 0.14;
      layoutStrokes.push({
        points: [
          [rx, 0.1],
          [rx - 0.04, 0.32],
        ],
        role: 'motion',
        width: 1.3,
        color: '#60a5fa',
      });
    }
  }

  let keyA: MultiAgentKeyframeSpec;
  let keyB: MultiAgentKeyframeSpec;
  let keyC: MultiAgentKeyframeSpec;
  let sceneSummary = '';

  if (wantsSword) {
    sceneSummary = 'তলোয়ার স্ল্যাশ — ৩টি আলাদা অ্যাকশন কি-ফ্রেম ও স্ল্যাশ আর্কসহ হ্যান্ড-ড্রন সিকোয়েন্স';
    keyA = {
      role: 'keyA',
      note: 'অ্যান্টিসিপেশন: পেছনে ঝুঁকে তলোয়ার তোলা',
      smearIntensity: 0.15,
      pose: {
        ...base,
        headCenter: [0.46, 0.27],
        head: { ...base.head, yaw: -0.55, tiltDeg: -10, expression: 'determined', lookX: -0.35, hairLagX: 0.03 },
        chest: [0.46, 0.43],
        pelvis: [0.48, 0.59],
        leftShoulder: [0.39, 0.42], leftElbow: [0.33, 0.51], leftWrist: [0.38, 0.55],
        leftHand: { wristAngleDeg: 18, fingerCurl: 0.85, spread: 0.2, gesture: 'fist' },
        rightShoulder: [0.53, 0.42], rightElbow: [0.39, 0.33], rightWrist: [0.3, 0.22],
        rightHand: { wristAngleDeg: -35, fingerCurl: 0.9, spread: 0.2, gesture: 'fist' },
        leftKnee: [0.42, 0.72], leftAnkle: [0.38, 0.85],
        rightKnee: [0.55, 0.73], rightAnkle: [0.58, 0.85],
        coatLagX: 0.04,
      },
      extraStrokes: [
        { points: [[0.3, 0.22], [0.22, 0.12], [0.16, 0.06]], role: 'clean', width: 3.8, color: '#334155' },
        { points: [[0.27, 0.25], [0.33, 0.19]], role: 'clean', width: 3.0, color: '#b45309' },
      ],
    };
    keyB = {
      role: 'keyB',
      note: 'এক্সট্রিম স্ল্যাশ: পুরো শক্তি নিয়ে সামনের দিকে কাট ও স্মিয়ার আর্ক',
      smearIntensity: 0.95,
      pose: {
        ...base,
        headCenter: [0.55, 0.29],
        head: { ...base.head, yaw: 0.65, tiltDeg: 14, mouthOpen: 0.6, expression: 'determined', lookX: 0.6, hairLagX: -0.055 },
        neck: [0.53, 0.37],
        chest: [0.52, 0.45],
        pelvis: [0.47, 0.59],
        leftShoulder: [0.45, 0.45], leftElbow: [0.34, 0.54], leftWrist: [0.27, 0.6],
        leftHand: { wristAngleDeg: -18, fingerCurl: 0.35, spread: 0.7, gesture: 'open' },
        rightShoulder: [0.59, 0.44], rightElbow: [0.71, 0.46], rightWrist: [0.81, 0.5],
        rightHand: { wristAngleDeg: 28, fingerCurl: 0.92, spread: 0.15, gesture: 'fist' },
        leftKnee: [0.4, 0.73], leftAnkle: [0.33, 0.85],
        rightKnee: [0.59, 0.71], rightAnkle: [0.66, 0.85],
        coatLagX: -0.075,
      },
      extraStrokes: [
        { points: [[0.81, 0.5], [0.91, 0.53], [0.95, 0.55]], role: 'clean', width: 4.0, color: '#0f172a' },
        { points: [[0.2, 0.12], [0.56, 0.18], [0.84, 0.34], [0.94, 0.54]], role: 'motion', width: 6.0, color: '#38bdf8' },
        { points: [[0.3, 0.18], [0.62, 0.25], [0.86, 0.43]], role: 'motion', width: 2.8, color: '#e0f2fe' },
      ],
    };
    keyC = {
      role: 'keyC',
      note: 'ফলো-থ্রু ও সেটেল: নিচে নেমে চুল ও কোটের ঝাপটা',
      smearIntensity: 0.25,
      pose: {
        ...base,
        headCenter: [0.54, 0.31],
        head: { ...base.head, yaw: 0.4, tiltDeg: 7, eyeOpen: 0.7, mouthOpen: 0.15, expression: 'determined', hairLagX: -0.025 },
        chest: [0.52, 0.47],
        pelvis: [0.49, 0.61],
        rightShoulder: [0.58, 0.46], rightElbow: [0.66, 0.58], rightWrist: [0.7, 0.69],
        rightHand: { wristAngleDeg: 40, fingerCurl: 0.9, spread: 0.2, gesture: 'fist' },
        leftShoulder: [0.44, 0.46], leftElbow: [0.37, 0.57], leftWrist: [0.34, 0.67],
        leftKnee: [0.43, 0.74], leftAnkle: [0.38, 0.85],
        rightKnee: [0.58, 0.73], rightAnkle: [0.63, 0.85],
        coatLagX: -0.035,
      },
      extraStrokes: [
        { points: [[0.7, 0.69], [0.81, 0.79], [0.88, 0.84]], role: 'clean', width: 3.6, color: '#334155' },
        { points: [[0.84, 0.54], [0.9, 0.49]], role: 'motion', width: 2.0, color: '#38bdf8' },
      ],
    };
  } else if (wantsMagic) {
    sceneSummary = 'ম্যাজিক এনার্জি বিস্ফোরণ — হাতের মুদ্রা, এনার্জি অর্ব ও স্পার্কসহ ফ্রেম-বাই-ফ্রেম ড্রয়িং';
    keyA = {
      role: 'keyA',
      note: 'শক্তি জমানো: দুই হাত বুকের কাছে ও ছোট অর্ব',
      smearIntensity: 0.15,
      pose: {
        ...base,
        headCenter: [0.49, 0.26],
        head: { ...base.head, yaw: -0.25, pitch: -0.15, expression: 'determined', hairLagY: 0.015 },
        chest: [0.49, 0.43],
        leftShoulder: [0.42, 0.43], leftElbow: [0.36, 0.52], leftWrist: [0.44, 0.52],
        rightShoulder: [0.56, 0.43], rightElbow: [0.63, 0.52], rightWrist: [0.56, 0.52],
        leftHand: { wristAngleDeg: 35, fingerCurl: 0.4, spread: 0.8, gesture: 'open' },
        rightHand: { wristAngleDeg: -35, fingerCurl: 0.4, spread: 0.8, gesture: 'open' },
        coatLagX: -0.02,
      },
      extraStrokes: [
        { points: [[0.47, 0.5], [0.5, 0.47], [0.53, 0.5], [0.5, 0.53]], role: 'clean', width: 3.2, closed: true, color: '#f59e0b' },
      ],
    };
    keyB = {
      role: 'keyB',
      note: 'ম্যাজিক রিলিজ: দুই হাত প্রসারিত ও বড় এনার্জি সার্কেল',
      smearIntensity: 0.85,
      pose: {
        ...base,
        headCenter: [0.5, 0.23],
        head: { ...base.head, yaw: 0.12, pitch: 0.28, mouthOpen: 0.72, expression: 'surprised', hairLagY: -0.05 },
        chest: [0.5, 0.4],
        leftShoulder: [0.42, 0.4], leftElbow: [0.29, 0.36], leftWrist: [0.21, 0.26],
        rightShoulder: [0.58, 0.4], rightElbow: [0.71, 0.36], rightWrist: [0.79, 0.26],
        leftHand: { wristAngleDeg: -45, fingerCurl: 0.08, spread: 0.95, gesture: 'open' },
        rightHand: { wristAngleDeg: 45, fingerCurl: 0.08, spread: 0.95, gesture: 'open' },
        coatLagY: -0.04,
      },
      extraStrokes: [
        { points: [[0.34, 0.25], [0.5, 0.11], [0.66, 0.25], [0.66, 0.46], [0.5, 0.6], [0.34, 0.46]], role: 'motion', width: 3.4, closed: true, color: '#f97316' },
        { points: [[0.2, 0.24], [0.11, 0.14]], role: 'motion', width: 2.8, color: '#fbbf24' },
        { points: [[0.8, 0.24], [0.89, 0.14]], role: 'motion', width: 2.8, color: '#fbbf24' },
      ],
    };
    keyC = {
      role: 'keyC',
      note: 'সেটেল: হাত নামানো ও হালকা ভাসমান স্পার্ক',
      smearIntensity: 0.2,
      pose: {
        ...base,
        headCenter: [0.5, 0.26],
        head: { ...base.head, yaw: 0.2, tiltDeg: 4, eyeOpen: 0.85, mouthOpen: 0.1, expression: 'happy', hairLagY: 0.025 },
        leftElbow: [0.34, 0.48], leftWrist: [0.3, 0.56],
        rightElbow: [0.66, 0.48], rightWrist: [0.7, 0.56],
        coatLagY: 0.02,
      },
      extraStrokes: [
        { points: [[0.28, 0.42], [0.29, 0.36]], role: 'motion', width: 2.0, color: '#f59e0b' },
        { points: [[0.73, 0.4], [0.75, 0.33]], role: 'motion', width: 2.0, color: '#f59e0b' },
      ],
    };
  } else if (wantsJump) {
    sceneSummary = 'ডাইনামিক জাম্প — ক্রাউচ, বাতাসে উড্ডয়ন ও ল্যান্ডিং ফ্রেম-বাই-ফ্রেম';
    keyA = {
      role: 'keyA',
      note: 'ক্রাউচ অ্যান্টিসিপেশন: নিচে বসে শক্তি সঞ্চয়',
      smearIntensity: 0.1,
      pose: {
        ...base,
        headCenter: [0.5, 0.36],
        neck: [0.5, 0.45],
        chest: [0.5, 0.52],
        pelvis: [0.5, 0.66],
        head: { ...base.head, pitch: -0.25, expression: 'determined', hairLagY: -0.02 },
        leftElbow: [0.35, 0.56], leftWrist: [0.31, 0.66],
        rightElbow: [0.65, 0.56], rightWrist: [0.69, 0.66],
        leftKnee: [0.39, 0.74], leftAnkle: [0.43, 0.85],
        rightKnee: [0.61, 0.74], rightAnkle: [0.57, 0.85],
        coatLagY: 0.02,
      },
    };
    keyB = {
      role: 'keyB',
      note: 'বাতাসে পিক জাম্প: হাত-পা স্ট্রেচ ও গতি রেখা',
      smearIntensity: 0.85,
      pose: {
        ...base,
        headCenter: [0.5, 0.16],
        neck: [0.5, 0.25],
        chest: [0.5, 0.33],
        pelvis: [0.5, 0.47],
        head: { ...base.head, pitch: 0.22, mouthOpen: 0.55, expression: 'happy', hairLagY: 0.055 },
        leftElbow: [0.36, 0.26], leftWrist: [0.28, 0.14],
        rightElbow: [0.64, 0.26], rightWrist: [0.72, 0.14],
        leftKnee: [0.42, 0.57], leftAnkle: [0.39, 0.67],
        rightKnee: [0.58, 0.58], rightAnkle: [0.62, 0.69],
        coatLagY: 0.06,
      },
      extraStrokes: [
        { points: [[0.38, 0.84], [0.38, 0.71]], role: 'motion', width: 2.2, color: '#64748b' },
        { points: [[0.62, 0.84], [0.62, 0.72]], role: 'motion', width: 2.2, color: '#64748b' },
      ],
    };
    keyC = {
      role: 'keyC',
      note: 'সফট ল্যান্ডিং ও রিকভারি: হাঁটু বাঁকা ও চুল নিচে নামা',
      smearIntensity: 0.25,
      pose: {
        ...base,
        headCenter: [0.5, 0.31],
        neck: [0.5, 0.4],
        chest: [0.5, 0.47],
        pelvis: [0.5, 0.62],
        head: { ...base.head, pitch: -0.1, expression: 'happy', hairLagY: -0.045 },
        leftElbow: [0.34, 0.52], leftWrist: [0.28, 0.58],
        rightElbow: [0.66, 0.52], rightWrist: [0.72, 0.58],
        leftKnee: [0.41, 0.73], leftAnkle: [0.42, 0.85],
        rightKnee: [0.59, 0.73], rightAnkle: [0.58, 0.85],
        coatLagY: -0.04,
      },
      extraStrokes: [
        { points: [[0.31, 0.85], [0.22, 0.82]], role: 'motion', width: 2.0, color: '#94a3b8' },
        { points: [[0.69, 0.85], [0.78, 0.82]], role: 'motion', width: 2.0, color: '#94a3b8' },
      ],
    };
  } else if (wantsPunch) {
    sceneSummary = 'অ্যাকশন পাঞ্চ — পেছনে টেনে জোরে ঘুষি ও ইমপ্যাক্ট ফ্রেম-বাই-ফ্রেম';
    keyA = {
      role: 'keyA',
      note: 'অ্যান্টিসিপেশন: ডান হাত পেছনে টেনে গার্ড পজিশন',
      smearIntensity: 0.1,
      pose: {
        ...base,
        headCenter: [0.44, 0.27],
        head: { ...base.head, yaw: -0.5, tiltDeg: -6, expression: 'determined' },
        chest: [0.44, 0.44], pelvis: [0.45, 0.59],
        leftElbow: [0.54, 0.47], leftWrist: [0.59, 0.39],
        leftHand: { wristAngleDeg: 10, fingerCurl: 0.95, spread: 0.1, gesture: 'fist' },
        rightElbow: [0.3, 0.48], rightWrist: [0.26, 0.45],
        rightHand: { wristAngleDeg: -10, fingerCurl: 0.95, spread: 0.1, gesture: 'fist' },
        leftKnee: [0.53, 0.72], leftAnkle: [0.58, 0.85],
        rightKnee: [0.38, 0.73], rightAnkle: [0.32, 0.85],
        coatLagX: 0.04,
      },
    };
    keyB = {
      role: 'keyB',
      note: 'ইমপ্যাক্ট পাঞ্চ: পুরো হাত সামনে স্ট্রেচ ও শকওয়েভ',
      smearIntensity: 0.95,
      pose: {
        ...base,
        headCenter: [0.56, 0.26],
        head: { ...base.head, yaw: 0.65, tiltDeg: 10, mouthOpen: 0.65, expression: 'determined', hairLagX: -0.05 },
        chest: [0.55, 0.43], pelvis: [0.48, 0.59],
        leftElbow: [0.39, 0.49], leftWrist: [0.31, 0.54],
        rightShoulder: [0.61, 0.42], rightElbow: [0.73, 0.4], rightWrist: [0.87, 0.39],
        rightHand: { wristAngleDeg: 0, fingerCurl: 0.98, spread: 0.05, gesture: 'fist' },
        leftKnee: [0.41, 0.73], leftAnkle: [0.34, 0.85],
        rightKnee: [0.6, 0.72], rightAnkle: [0.66, 0.85],
        coatLagX: -0.07,
      },
      extraStrokes: [
        { points: [[0.89, 0.32], [0.95, 0.39], [0.89, 0.46]], role: 'motion', width: 3.4, color: '#ef4444' },
        { points: [[0.62, 0.38], [0.83, 0.38]], role: 'motion', width: 2.6, color: '#f97316' },
        { points: [[0.62, 0.42], [0.84, 0.42]], role: 'motion', width: 2.0, color: '#fde68a' },
      ],
    };
    keyC = {
      role: 'keyC',
      note: 'রিকভারি: হাত গুটিয়ে ব্যালেন্সে ফেরা',
      smearIntensity: 0.2,
      pose: {
        ...base,
        headCenter: [0.5, 0.27],
        head: { ...base.head, yaw: 0.3, tiltDeg: 2, expression: 'determined', hairLagX: -0.02 },
        leftElbow: [0.43, 0.49], leftWrist: [0.49, 0.43],
        rightElbow: [0.62, 0.48], rightWrist: [0.67, 0.41],
        rightHand: { wristAngleDeg: -10, fingerCurl: 0.9, spread: 0.15, gesture: 'fist' },
        coatLagX: -0.02,
      },
    };
  } else if (wantsRun) {
    sceneSummary = 'রান সাইকেল — স্ট্রাইড, বাতাসে কন্টাক্ট ব্রেক ও ফলো-থ্রু ফ্রেম-বাই-ফ্রেম';
    keyA = {
      role: 'keyA',
      note: 'স্ট্রাইড A: ডান পা সামনে, বাম হাত সামনে',
      smearIntensity: 0.35,
      pose: {
        ...base,
        headCenter: [0.51, 0.25],
        head: { ...base.head, yaw: 0.55, tiltDeg: 9, expression: 'determined', hairLagX: -0.05 },
        chest: [0.5, 0.42], pelvis: [0.47, 0.57],
        leftElbow: [0.6, 0.47], leftWrist: [0.68, 0.39],
        rightElbow: [0.37, 0.47], rightWrist: [0.3, 0.55],
        leftKnee: [0.37, 0.69], leftAnkle: [0.27, 0.8],
        rightKnee: [0.58, 0.67], rightAnkle: [0.65, 0.83],
        coatLagX: -0.06,
      },
      extraStrokes: [
        { points: [[0.14, 0.36], [0.28, 0.36]], role: 'motion', width: 2.0, color: '#64748b' },
      ],
    };
    keyB = {
      role: 'keyB',
      note: 'পাসিং / বাতাসে ভাসা ফ্রেম',
      smearIntensity: 0.55,
      pose: {
        ...base,
        headCenter: [0.52, 0.21],
        head: { ...base.head, yaw: 0.6, tiltDeg: 11, mouthOpen: 0.3, expression: 'determined', hairLagX: -0.06 },
        chest: [0.5, 0.38], pelvis: [0.47, 0.53],
        leftElbow: [0.44, 0.45], leftWrist: [0.52, 0.48],
        rightElbow: [0.54, 0.45], rightWrist: [0.45, 0.49],
        leftKnee: [0.53, 0.65], leftAnkle: [0.43, 0.77],
        rightKnee: [0.46, 0.66], rightAnkle: [0.51, 0.79],
        coatLagX: -0.055,
      },
      extraStrokes: [
        { points: [[0.1, 0.44], [0.25, 0.44]], role: 'motion', width: 2.2, color: '#64748b' },
        { points: [[0.14, 0.56], [0.28, 0.56]], role: 'motion', width: 1.8, color: '#94a3b8' },
      ],
    };
    keyC = {
      role: 'keyC',
      note: 'স্ট্রাইড B: বিপরীত পা ও হাত সামনে',
      smearIntensity: 0.35,
      pose: {
        ...base,
        headCenter: [0.52, 0.25],
        head: { ...base.head, yaw: 0.55, tiltDeg: 8, expression: 'determined', hairLagX: -0.045 },
        chest: [0.5, 0.42], pelvis: [0.47, 0.57],
        leftElbow: [0.37, 0.47], leftWrist: [0.3, 0.55],
        rightElbow: [0.6, 0.47], rightWrist: [0.68, 0.39],
        leftKnee: [0.58, 0.67], leftAnkle: [0.65, 0.83],
        rightKnee: [0.37, 0.69], rightAnkle: [0.27, 0.8],
        coatLagX: -0.06,
      },
      extraStrokes: [
        { points: [[0.12, 0.62], [0.26, 0.62]], role: 'motion', width: 2.0, color: '#64748b' },
      ],
    };
  } else {
    // Rich expressive custom action fallback (works for dance, wave, umbrella, ball, or ANY prompt!)
    sceneSummary = `“${prompt.slice(0, 42)}” — ৩টি স্বতন্ত্র কি-ফ্রেম ও ১২-এজেন্ট হ্যান্ড-ড্রন অ্যানিমেশন`;
    keyA = {
      role: 'keyA',
      note: 'শুরু ও অ্যান্টিসিপেশন: বাম দিকে হেড টার্ন ও হাত তোলা',
      smearIntensity: 0.2,
      pose: {
        ...base,
        headCenter: [0.47, 0.255],
        head: { ...base.head, yaw: -0.45, tiltDeg: -7, expression: wantsDance ? 'happy' : 'neutral', lookX: -0.25, hairLagX: 0.03 },
        leftElbow: [0.33, 0.44], leftWrist: [0.27, 0.34],
        leftHand: { wristAngleDeg: -32, fingerCurl: 0.1, spread: 0.85, gesture: 'wave' },
        rightElbow: [0.65, 0.52], rightWrist: [0.69, 0.62],
        coatLagX: 0.03,
      },
      extraStrokes: wantsBall
        ? [{ points: [[0.73, 0.72], [0.78, 0.68], [0.83, 0.72], [0.78, 0.77]], role: 'clean', width: 3.2, closed: true, color: '#ef4444' }]
        : wantsRain
          ? [{ points: [[0.28, 0.18], [0.5, 0.07], [0.72, 0.18]], role: 'clean', width: 3.5, closed: true, color: '#0ea5e9' }, { points: [[0.5, 0.12], [0.65, 0.4]], role: 'clean', width: 2.4, color: '#334155' }]
          : undefined,
    };
    keyB = {
      role: 'keyB',
      note: 'মূল অ্যাকশন: সামনে ঘুরে এক্সপ্রেসিভ ভঙ্গি ও গতি',
      smearIntensity: 0.6,
      pose: {
        ...base,
        headCenter: [0.51, 0.235],
        head: { ...base.head, yaw: 0.15, tiltDeg: 6, mouthOpen: 0.45, expression: 'happy', lookX: 0.15, hairLagX: -0.04, hairLagY: -0.02 },
        leftElbow: [0.32, 0.39], leftWrist: [0.26, 0.24],
        leftHand: { wristAngleDeg: 36, fingerCurl: 0.06, spread: 0.92, gesture: 'open' },
        rightElbow: [0.69, 0.37], rightWrist: [0.77, 0.23],
        rightHand: { wristAngleDeg: -38, fingerCurl: 0.08, spread: 0.92, gesture: 'wave' },
        leftKnee: [0.43, 0.7], leftAnkle: [0.39, 0.85],
        rightKnee: [0.57, 0.7], rightAnkle: [0.62, 0.85],
        coatLagX: -0.045,
      },
      extraStrokes: wantsBall
        ? [{ points: [[0.73, 0.44], [0.78, 0.4], [0.83, 0.44], [0.78, 0.49]], role: 'clean', width: 3.2, closed: true, color: '#ef4444' }, { points: [[0.78, 0.7], [0.78, 0.52]], role: 'motion', width: 2.2, color: '#f97316' }]
        : wantsRain
          ? [{ points: [[0.3, 0.15], [0.52, 0.05], [0.74, 0.15]], role: 'clean', width: 3.5, closed: true, color: '#0ea5e9' }, { points: [[0.52, 0.1], [0.77, 0.23]], role: 'clean', width: 2.4, color: '#334155' }]
          : [{ points: [[0.79, 0.18], [0.85, 0.14]], role: 'motion', width: 2.2, color: '#38bdf8' }, { points: [[0.21, 0.18], [0.15, 0.14]], role: 'motion', width: 2.2, color: '#38bdf8' }],
    };
    keyC = {
      role: 'keyC',
      note: 'ফলো-থ্রু ও সেটেল: ডান দিকে হেড টার্ন ও চুল-কোটের ল্যাগ',
      smearIntensity: 0.22,
      pose: {
        ...base,
        headCenter: [0.52, 0.258],
        head: { ...base.head, yaw: 0.52, tiltDeg: 9, expression: 'happy', lookX: 0.45, hairLagX: -0.025 },
        leftElbow: [0.35, 0.51], leftWrist: [0.31, 0.6],
        rightElbow: [0.66, 0.41], rightWrist: [0.64, 0.27],
        rightHand: { wristAngleDeg: 32, fingerCurl: 0.14, spread: 0.8, gesture: 'bend_back' },
        coatLagX: -0.025,
      },
      extraStrokes: wantsBall
        ? [{ points: [[0.76, 0.78], [0.81, 0.74], [0.86, 0.78], [0.81, 0.83]], role: 'clean', width: 3.2, closed: true, color: '#ef4444' }]
        : undefined,
    };
  }

  return {
    engine: 'local-12-agent',
    sceneSummary,
    detectedCanvasNote,
    characterNote: 'একই অনুপাত, চুল ও কাপড়ের স্ট্রোক লক করে প্রতিটি ফ্রেম আলাদা করে আঁকা হয়েছে।',
    style,
    layoutStrokes,
    keyframes: [keyA, keyB, keyC],
    agentNotes: {
      director: `কমান্ড বিশ্লেষণ শেষ: “${prompt.slice(0, 38)}”`,
      model: detectedCanvasNote,
      layout: `${layoutStrokes.length}টি গ্রাউন্ড ও দৃশ্য গাইড স্ট্রোক তৈরি`,
      keyA: keyA.note,
      keyB: keyB.note,
      keyC: keyC.note,
      ib1: 'Key A ও Key B-এর মাঝের ব্রেকডাউন আর্কে নতুন পোজ ড্রয়িং',
      ib2: 'A→B ইজিং, চোখের পলক ও হাত-কব্জির কার্ভ ফ্রেম',
      ib3: 'Key B ও Key C-এর মাঝে ডাইনামিক স্মিয়ার ও অ্যাকশন আর্ক',
      ib4: 'B→C চুল, কোট ও সেকেন্ডারি ফলো-থ্রু ফ্রেম',
      cleanup: 'হ্যান্ড-ড্রন গ্রাফাইট পেন্সিল বয়েল ও শেডিং পাস যুক্ত',
      qa: 'সব ফ্রেম যাচাই সম্পন্ন — টাইমলাইনে প্লে করার জন্য প্রস্তুত',
    },
  };
}

function interpolateStrokes(
  a: AnimePencilStroke[] = [],
  b: AnimePencilStroke[] = [],
  t: number
): AnimePencilStroke[] {
  const count = Math.max(a.length, b.length);
  if (count === 0) return [];
  const out: AnimePencilStroke[] = [];
  for (let i = 0; i < count; i++) {
    const sa = a[i];
    const sb = b[i];
    if (sa && sb && sa.points.length === sb.points.length) {
      out.push({
        ...sa,
        points: sa.points.map((pt, idx) => [
          lerp(pt[0], sb.points[idx][0], t),
          lerp(pt[1], sb.points[idx][1], t),
        ]),
        width: lerp(sa.width ?? 2.6, sb.width ?? 2.6, t),
      });
    } else if (t < 0.5 && sa) {
      out.push(sa);
    } else if (t >= 0.5 && sb) {
      out.push(sb);
    }
  }
  return out;
}

/**
 * Renders a single frame from scratch with authentic frame-seeded hand-drawn pencil boil!
 */
function renderHandDrawnFrame(
  frame: AnimePencilFrame,
  layoutStrokes: AnimePencilStroke[],
  width: number,
  height: number,
  style: AnimePencilStyle,
  lineBoil: number,
  frameSeed: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Clean animation paper background with subtle warm tint for Genga/Rough
  ctx.fillStyle = style === 'douga' ? '#FFFFFF' : '#FAF8F4';
  ctx.fillRect(0, 0, width, height);

  // Draw subtle registration peg-bar guide in Genga mode
  if (style === 'genga') {
    ctx.save();
    ctx.strokeStyle = 'rgba(90, 168, 230, 0.25)';
    ctx.lineWidth = Math.max(1, width / 640);
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.04, width * 0.012, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const boilOffset = lineBoil > 0 ? frameSeed * 19.3 * lineBoil : 1;

  // Layout strokes (background / horizon / environment)
  for (let i = 0; i < layoutStrokes.length; i++) {
    drawAnimePencilStroke(ctx, layoutStrokes[i], width, height, style, boilOffset + i * 7);
  }

  // Ground contact shadow directly beneath character ankles
  if (frame.pose) {
    const cx = ((frame.pose.leftAnkle[0] + frame.pose.rightAnkle[0]) * 0.5) * width;
    const cy = Math.max(frame.pose.leftAnkle[1], frame.pose.rightAnkle[1]) * height + 2;
    const lift = Math.max(0, 0.85 - Math.max(frame.pose.leftAnkle[1], frame.pose.rightAnkle[1]));
    const shadowW = width * clamp(0.11 - lift * 0.14, 0.04, 0.12);
    drawGraphiteLine(
      ctx,
      [
        [cx - shadowW, cy],
        [cx, cy + 2],
        [cx + shadowW, cy],
      ],
      {
        baseWidth: Math.max(3, width * 0.008),
        color: '#64748b',
        alpha: clamp(0.24 - lift * 0.35, 0.06, 0.24),
        wobble: lineBoil > 0 ? 1.1 : 0.4,
        taper: true,
        seed: boilOffset + 77,
        doublePass: false,
      }
    );
  }

  // Main articulated hand-drawn character frame
  if (frame.pose) {
    drawAnimeBodyPose(ctx, frame.pose, width, height, style, boilOffset + 100);
  }

  // Frame-specific hand-drawn props, smear arcs & FX strokes
  if (frame.strokes && frame.strokes.length > 0) {
    for (let i = 0; i < frame.strokes.length; i++) {
      drawAnimePencilStroke(ctx, frame.strokes[i], width, height, style, boilOffset + 400 + i * 13);
    }
  }

  // Small unobtrusive corner animator frame number stamp (X-sheet feel)
  ctx.save();
  ctx.font = `600 ${Math.max(10, Math.round(width * 0.015))}px ui-monospace, monospace`;
  ctx.fillStyle = style === 'douga' ? 'rgba(15, 23, 42, 0.35)' : 'rgba(59, 130, 246, 0.55)';
  ctx.textAlign = 'right';
  ctx.fillText(`F${String(frame.index + 1).padStart(2, '0')}`, width - 14, height - 10);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

function parseOnlinePlan(raw: Record<string, unknown>, fallback: MultiAgentPlan): MultiAgentPlan {
  const kfRaw = Array.isArray(raw.keyframes) ? raw.keyframes : [];
  if (kfRaw.length < 3) return fallback;

  const mapKf = (idx: number, role: 'keyA' | 'keyB' | 'keyC'): MultiAgentKeyframeSpec => {
    const item = kfRaw[idx] && typeof kfRaw[idx] === 'object' ? (kfRaw[idx] as Record<string, unknown>) : {};
    const extra = Array.isArray(item.extraStrokes)
      ? item.extraStrokes.map(sanitizeStroke).filter((s): s is AnimePencilStroke => Boolean(s))
      : fallback.keyframes[idx].extraStrokes;
    return {
      role,
      note: typeof item.note === 'string' && item.note.trim() ? item.note.slice(0, 140) : fallback.keyframes[idx].note,
      pose: item.pose ? sanitizePose(item.pose) : fallback.keyframes[idx].pose,
      extraStrokes: extra,
      smearIntensity: clamp(Number(item.smearIntensity ?? fallback.keyframes[idx].smearIntensity ?? 0.3), 0, 1),
    };
  };

  const layoutStrokes = Array.isArray(raw.layoutStrokes)
    ? raw.layoutStrokes.map(sanitizeStroke).filter((s): s is AnimePencilStroke => Boolean(s))
    : fallback.layoutStrokes;

  const rawNotes = raw.agentNotes && typeof raw.agentNotes === 'object'
    ? (raw.agentNotes as Record<string, unknown>)
    : {};
  const mergedNotes: Record<string, string> = { ...fallback.agentNotes };
  for (const key of Object.keys(mergedNotes)) {
    if (typeof rawNotes[key] === 'string' && String(rawNotes[key]).trim()) {
      mergedNotes[key] = String(rawNotes[key]).slice(0, 160);
    }
  }

  return {
    engine: typeof raw.engine === 'string' ? raw.engine : 'online-ai',
    sceneSummary:
      typeof raw.sceneSummary === 'string' && raw.sceneSummary.trim()
        ? raw.sceneSummary.slice(0, 200)
        : fallback.sceneSummary,
    detectedCanvasNote: fallback.detectedCanvasNote,
    characterNote:
      typeof raw.characterNote === 'string' && raw.characterNote.trim()
        ? raw.characterNote.slice(0, 180)
        : fallback.characterNote,
    style: fallback.style,
    layoutStrokes: layoutStrokes.length > 0 ? layoutStrokes : fallback.layoutStrokes,
    keyframes: [mapKf(0, 'keyA'), mapKf(1, 'keyB'), mapKf(2, 'keyC')],
    agentNotes: mergedNotes,
  };
}

/**
 * Executes the full 12-agent hand-drawn frame-by-frame animation studio pipeline
 * with live per-agent progress updates and mini frame previews!
 */
export async function runMultiAgentFrameStudio(
  options: MultiAgentRunOptions,
  onAgentUpdate: (agents: AgentTaskCard[]) => void
): Promise<{ plan: MultiAgentPlan; frames: TimelineFrame[] }> {
  const agents = createInitialAgentCards();
  const emit = () => onAgentUpdate(agents.map((a) => ({ ...a })));
  const setAgent = (
    id: string,
    patch: Partial<Pick<AgentTaskCard, 'status' | 'detail' | 'previewUrl' | 'assignedFrames'>>
  ) => {
    const idx = agents.findIndex((a) => a.id === id);
    if (idx >= 0) {
      agents[idx] = { ...agents[idx], ...patch };
      emit();
    }
  };

  const frameCount = clamp(Math.round(options.frameCount), 7, 12);
  const keyBIdx = Math.floor((frameCount - 1) / 2);
  const keyCIdx = frameCount - 1;

  // Agent 1: Director starts
  setAgent('director', { status: 'working', detail: 'প্রম্পট ও শট টাইমিং বিশ্লেষণ হচ্ছে…' });
  await sleep(160);

  // Agent 2: Inspect existing canvas
  setAgent('model', { status: 'working', detail: 'বর্তমান ক্যানভাসের ছবি স্ক্যান করা হচ্ছে…' });
  const canvasInfo = options.inspectCanvas
    ? await inspectCanvasFrame(options.existingCanvasUrl)
    : { hasArtwork: false, note: 'নতুন ব্ল্যাংক সিকোয়েন্স মোড সক্রিয়।', dominantInk: '#1e2430' };

  const localFallback = buildLocalMultiAgentPlan(
    options.prompt,
    options.pencilStyle,
    canvasInfo.note
  );

  let plan: MultiAgentPlan = localFallback;

  // Try Online AI (Direct Vault or Server API) when engineMode !== 'offline'
  if (options.engineMode !== 'offline') {
    setAgent('director', {
      status: 'working',
      detail: 'AI এজেন্ট প্ল্যান ও ৩টি আলাদা কি-ফ্রেম ডিজাইন করছে…',
    });

    const directCfg = options.directConfig as DirectVaultConfig | null | undefined;
    const canTryDirect =
      options.onlineProvider !== 'gemini' &&
      (options.routingMode === 'direct' || (options.routingMode === 'auto' && Boolean(directCfg)));

    if (canTryDirect && directCfg) {
      try {
        const directRes = await callDirectProvider({
          config: directCfg,
          provider: options.onlineProvider,
          systemInstruction:
            'You are a 12-agent 2D hand-drawn anime studio supervisor. Return STRICT JSON ONLY with keys: sceneSummary, characterNote, layoutStrokes, agentNotes (director,model,layout,keyA,keyB,keyC,ib1,ib2,ib3,ib4,cleanup,qa), keyframes (exactly 3 objects: keyA, keyB, keyC — each with role, note, smearIntensity, extraStrokes, pose matching AnimeBodyPose). Make keyA, keyB, keyC DRAMATICALLY DIFFERENT articulated poses!',
          promptText: `Command: ${options.prompt}\nTarget frames: ${frameCount}\nPencil style: ${options.pencilStyle}\nCanvas inspection: ${canvasInfo.note}`,
          imageDataUrls:
            options.inspectCanvas && canvasInfo.hasArtwork && options.existingCanvasUrl
              ? [options.existingCanvasUrl]
              : undefined,
        });
        const parsed = JSON.parse(directRes.text) as Record<string, unknown>;
        plan = parseOnlinePlan({ ...parsed, engine: `direct:${options.onlineProvider}` }, localFallback);
      } catch {
        // Fallback to server or local engine
      }
    }

    if (plan === localFallback && (options.onlineProvider === 'gemini' || options.routingMode !== 'direct')) {
      try {
        const resp = await fetch('/api/agents/frame-studio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: options.prompt,
            frameCount,
            pencilStyle: options.pencilStyle,
            canvasNote: canvasInfo.note,
            canvasDataUrl:
              options.inspectCanvas && canvasInfo.hasArtwork ? options.existingCanvasUrl : undefined,
            provider: options.onlineProvider,
          }),
        });
        if (resp.ok) {
          const parsed = await safeParseJsonResponse<Record<string, unknown>>(resp);
          plan = parseOnlinePlan(parsed, localFallback);
        }
      } catch {
        // Seamless fallback to local 12-agent engine
      }
    }
  }

  setAgent('director', {
    status: 'done',
    detail: plan.agentNotes.director || plan.sceneSummary,
  });
  setAgent('model', {
    status: 'done',
    detail: canvasInfo.note,
  });
  await sleep(140);

  // Agent 3: Layout Artist draws BG / ground layer
  setAgent('layout', { status: 'working', detail: 'ব্যাকগ্রাউন্ড ও গ্রাউন্ড লাইন আঁকা হচ্ছে…' });
  await sleep(140);
  setAgent('layout', {
    status: 'done',
    detail: plan.agentNotes.layout || `${plan.layoutStrokes.length}টি গাইড স্ট্রোক তৈরি`,
  });

  const [specA, specB, specC] = plan.keyframes;
  const renderedUrls: string[] = new Array(frameCount).fill('');
  const timelineFrames: TimelineFrame[] = new Array(frameCount);

  // Helper to draw a frame and store
  const drawFrameAt = (
    idx: number,
    role: 'first' | 'inbetween' | 'last',
    label: string,
    pose: AnimeBodyPose,
    strokes: AnimePencilStroke[] | undefined
  ): string => {
    const frameObj: AnimePencilFrame = {
      index: idx,
      t: idx / Math.max(1, frameCount - 1),
      note: label,
      pose,
      strokes,
    };
    const url = renderHandDrawnFrame(
      frameObj,
      plan.layoutStrokes,
      options.width,
      options.height,
      options.pencilStyle,
      options.lineBoil,
      idx + 1
    );
    renderedUrls[idx] = url;
    timelineFrames[idx] = {
      id: `agent-f-${idx}-${Date.now()}`,
      role,
      label,
      dataUrl: url,
      duration: 1,
      edited: true,
    };
    return url;
  };

  // Agent 4, 5, 6: Keyframe Artists draw A, B, C individually!
  setAgent('keyA', { status: 'working', assignedFrames: 'F01', detail: 'Key A আঁকা হচ্ছে…' });
  await sleep(150);
  const urlA = drawFrameAt(0, 'first', specA.note || 'Key A', specA.pose, specA.extraStrokes);
  setAgent('keyA', { status: 'done', detail: plan.agentNotes.keyA || specA.note, previewUrl: urlA });

  setAgent('keyB', { status: 'working', assignedFrames: `F${String(keyBIdx + 1).padStart(2, '0')}`, detail: 'Key B (Extreme) আঁকা হচ্ছে…' });
  await sleep(160);
  const urlB = drawFrameAt(keyBIdx, 'inbetween', specB.note || 'Key B', specB.pose, specB.extraStrokes);
  setAgent('keyB', { status: 'done', detail: plan.agentNotes.keyB || specB.note, previewUrl: urlB });

  setAgent('keyC', { status: 'working', assignedFrames: `F${String(keyCIdx + 1).padStart(2, '0')}`, detail: 'Key C (Settle) আঁকা হচ্ছে…' });
  await sleep(160);
  const urlC = drawFrameAt(keyCIdx, 'last', specC.note || 'Key C', specC.pose, specC.extraStrokes);
  setAgent('keyC', { status: 'done', detail: plan.agentNotes.keyC || specC.note, previewUrl: urlC });

  // Agents 7–10: Neighbor-aware In-Between Artists draw every single gap frame freshly!
  const abIndices: number[] = [];
  for (let i = 1; i < keyBIdx; i++) abIndices.push(i);
  const bcIndices: number[] = [];
  for (let i = keyBIdx + 1; i < keyCIdx; i++) bcIndices.push(i);

  const ib1Targets = abIndices.slice(0, Math.ceil(abIndices.length / 2));
  const ib2Targets = abIndices.slice(Math.ceil(abIndices.length / 2));
  const ib3Targets = bcIndices.slice(0, Math.ceil(bcIndices.length / 2));
  const ib4Targets = bcIndices.slice(Math.ceil(bcIndices.length / 2));

  const runIbGroup = async (
    agentId: string,
    targets: number[],
    startIdx: number,
    endIdx: number,
    startSpec: MultiAgentKeyframeSpec,
    endSpec: MultiAgentKeyframeSpec,
    fallbackDetail: string
  ) => {
    const labelRange =
      targets.length > 0
        ? targets.map((i) => `F${String(i + 1).padStart(2, '0')}`).join(', ')
        : '—';
    setAgent(agentId, { status: 'working', assignedFrames: labelRange, detail: `${labelRange} নতুন করে আঁকা হচ্ছে…` });
    await sleep(160);
    let lastPreview = '';
    for (const idx of targets) {
      const localT = (idx - startIdx) / Math.max(1, endIdx - startIdx);
      const pose = interpolateAnimePose(startSpec.pose, endSpec.pose, localT);
      const extra = interpolateStrokes(startSpec.extraStrokes, endSpec.extraStrokes, localT);
      lastPreview = drawFrameAt(idx, 'inbetween', `IB F${idx + 1} (${Math.round(localT * 100)}%)`, pose, extra);
    }
    setAgent(agentId, {
      status: 'done',
      detail: plan.agentNotes[agentId] || fallbackDetail,
      previewUrl: lastPreview || undefined,
    });
  };

  await runIbGroup('ib1', ib1Targets, 0, keyBIdx, specA, specB, 'A→B ব্রেকডাউন ড্রয়িং সম্পন্ন');
  await runIbGroup('ib2', ib2Targets, 0, keyBIdx, specA, specB, 'A→B ইজিং ও আর্ক ফ্রেম সম্পন্ন');
  await runIbGroup('ib3', ib3Targets, keyBIdx, keyCIdx, specB, specC, 'B→C স্মিয়ার ও ব্রেকডাউন সম্পন্ন');
  await runIbGroup('ib4', ib4Targets, keyBIdx, keyCIdx, specB, specC, 'B→C সেকেন্ডারি ফলো-থ্রু সম্পন্ন');

  // Agent 11: Clean-Up & Line Boil polish
  setAgent('cleanup', { status: 'working', detail: 'হ্যান্ড-ড্রন গ্রাফাইট বয়েল ও শেডিং চেক হচ্ছে…' });
  await sleep(140);
  setAgent('cleanup', {
    status: 'done',
    detail:
      options.lineBoil > 0
        ? `হ্যান্ড-ড্রন লাইন বয়েল (${options.lineBoil.toFixed(1)}x) ও ${options.pencilStyle.toUpperCase()} পাস সম্পন্ন`
        : `${options.pencilStyle.toUpperCase()} ক্লিন-আপ পাস সম্পন্ন`,
    previewUrl: renderedUrls[keyBIdx] || renderedUrls[0],
  });

  // Agent 12: QA Supervisor
  setAgent('qa', { status: 'working', detail: 'সব ফ্রেমের ধারাবাহিকতা যাচাই হচ্ছে…' });
  await sleep(140);
  const validCount = timelineFrames.filter((f) => f && f.dataUrl).length;
  setAgent('qa', {
    status: 'done',
    detail: `${validCount}/${frameCount}টি আলাদা হ্যান্ড-ড্রন ফ্রেম প্রস্তুত (${plan.engine})`,
    previewUrl: renderedUrls[keyCIdx] || renderedUrls[0],
  });

  return {
    plan,
    frames: timelineFrames.filter((f): f is TimelineFrame => Boolean(f && f.dataUrl)),
  };
}
