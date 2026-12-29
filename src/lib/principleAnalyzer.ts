import { ActivePrinciple } from '../types/studio';
import { loadImage } from './interpolation';

export interface AutoPrincipleResult {
  principles: ActivePrinciple[];
  reason: string;
}

/**
 * Analyzes Bengali, Banglish, or English animation directions and automatically
 * chooses the optimal 3–4 Disney Principles of Animation with tuned strengths.
 */
export function analyzePromptForPrinciples(rawPrompt: string): AutoPrincipleResult {
  const text = rawPrompt.trim().toLowerCase();

  // Bounce / jump / fall / elastic ball / jumping dog
  if (/বাউন্স|bounce|জাম্প|jump|লাফ|fall|পড়ে|বল|ball|ডগ|ডোগ|কুকুর|dog/.test(text)) {
    return {
      principles: [
        { id: 'squash_stretch', weight: 0.88 },
        { id: 'arcs', weight: 0.9 },
        { id: 'slow_in_out', weight: 0.85 },
        { id: 'anticipation', weight: 0.72 },
      ],
      reason: 'বাউন্স/জাম্প মোশনের জন্য Squash & Stretch, Arcs, Slow In/Out ও Anticipation সবচেয়ে ভালো কাজ করে।',
    };
  }

  // Walk / run / character / cat / hero pose
  if (/হাঁট|walk|দৌড়|run|মানুষ|ছেলে|মেয়ে|character|hero|বিড়াল|cat/.test(text)) {
    return {
      principles: [
        { id: 'pose_to_pose', weight: 0.9 },
        { id: 'follow_through', weight: 0.78 },
        { id: 'secondary_action', weight: 0.7 },
        { id: 'timing', weight: 0.82 },
      ],
      reason: 'ক্যারেক্টার ও হাঁটা/দৌড়ের জন্য Pose to Pose, Follow Through, Secondary Action ও Timing সিলেক্ট করা হয়েছে।',
    };
  }

  // Fly / bird / cloud / scarf / wind / gentle drift
  if (/পাখি|bird|উড়|fly|মেঘ|cloud|বাতাস|wind|ভাস|float/.test(text)) {
    return {
      principles: [
        { id: 'arcs', weight: 0.92 },
        { id: 'follow_through', weight: 0.86 },
        { id: 'slow_in_out', weight: 0.84 },
        { id: 'appeal', weight: 0.76 },
      ],
      reason: 'উড়ন্ত বা হালকা মোশনের জন্য Arcs, Follow Through, Slow In/Out ও Appeal বেছে নেওয়া হয়েছে।',
    };
  }

  // Fast action / hit / punch / car / zoom / burst
  if (/গাড়ি|car|জোরে|fast|স্পিড|speed|ধাক্কা|punch|kick|hit|বিস্ফোরণ|burst/.test(text)) {
    return {
      principles: [
        { id: 'anticipation', weight: 0.86 },
        { id: 'exaggeration', weight: 0.84 },
        { id: 'timing', weight: 0.92 },
        { id: 'squash_stretch', weight: 0.74 },
      ],
      reason: 'ফাস্ট অ্যাকশন ও ইমপ্যাক্টের জন্য Anticipation, Exaggeration, Timing ও Squash & Stretch ব্যবহার করা হচ্ছে।',
    };
  }

  // Scenery / house / tree / sun / staging / composition
  if (/ঘর|বাড়ি|house|গাছ|tree|সূর্য|sun|দৃশ্য|scene|draw|আঁক|আঁকো/.test(text)) {
    return {
      principles: [
        { id: 'staging', weight: 0.9 },
        { id: 'solid_drawing', weight: 0.92 },
        { id: 'appeal', weight: 0.86 },
        { id: 'secondary_action', weight: 0.65 },
      ],
      reason: 'পরিষ্কার ড্রয়িং ও কম্পোজিশনের জন্য Staging, Solid Drawing, Appeal ও Secondary Action সিলেক্ট করা হয়েছে।',
    };
  }

  // Balanced default
  return {
    principles: [
      { id: 'solid_drawing', weight: 0.88 },
      { id: 'arcs', weight: 0.82 },
      { id: 'slow_in_out', weight: 0.82 },
      { id: 'appeal', weight: 0.78 },
    ],
    reason: 'স্মুথ এবং ব্যালান্সড অ্যানিমেশনের জন্য Solid Drawing, Arcs, Slow In/Out ও Appeal সিলেক্ট করা হয়েছে।',
  };
}

export interface QuickMetrics {
  cx: number;
  cy: number;
  w: number;
  h: number;
  valid: boolean;
}

export async function measureFrameMetrics(dataUrl: string): Promise<QuickMetrics> {
  if (!dataUrl) return { cx: 0.5, cy: 0.5, w: 0.5, h: 0.5, valid: false };
  try {
    const img = await loadImage(dataUrl);
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return { cx: 0.5, cy: 0.5, w: 0.5, h: 0.5, valid: false };
    ctx.drawImage(img, 0, 0, size, size);
    const d = ctx.getImageData(0, 0, size, size).data;

    let transparent = 0;
    for (let i = 3; i < d.length; i += 16) {
      if (d[i] < 24) transparent++;
    }
    const useAlpha = transparent > (size * size) / 4 * 0.1;
    const bgR = d[0];
    const bgG = d[1];
    const bgB = d[2];

    let minX = size;
    let minY = size;
    let maxX = 0;
    let maxY = 0;
    let sx = 0;
    let sy = 0;
    let cnt = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const active = useAlpha
          ? d[i + 3] > 24
          : Math.abs(d[i] - bgR) + Math.abs(d[i + 1] - bgG) + Math.abs(d[i + 2] - bgB) > 40;
        if (active) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          sx += x;
          sy += y;
          cnt++;
        }
      }
    }
    if (cnt < 8) return { cx: 0.5, cy: 0.5, w: 0.5, h: 0.5, valid: false };
    return {
      cx: sx / cnt / size,
      cy: sy / cnt / size,
      w: Math.max(0.05, (maxX - minX) / size),
      h: Math.max(0.05, (maxY - minY) / size),
      valid: true,
    };
  } catch {
    return { cx: 0.5, cy: 0.5, w: 0.5, h: 0.5, valid: false };
  }
}

/**
 * Compares any two selected frames on-device and automatically selects the best
 * 3–4 Disney Principles based on real motion distance, vertical jump, and scale change.
 */
export async function analyzeFramePairForPrinciples(
  frameAUrl: string,
  frameBUrl: string
): Promise<AutoPrincipleResult> {
  const [a, b] = await Promise.all([
    measureFrameMetrics(frameAUrl),
    measureFrameMetrics(frameBUrl),
  ]);

  if (!a.valid || !b.valid) {
    return {
      principles: [
        { id: 'solid_drawing', weight: 0.9 },
        { id: 'slow_in_out', weight: 0.8 },
        { id: 'appeal', weight: 0.78 },
      ],
      reason: 'পরিষ্কার শেপ-প্রিজার্ভিং ব্লেন্ডের জন্য Solid Drawing, Slow In/Out ও Appeal সিলেক্ট করা হয়েছে।',
    };
  }

  const dx = Math.abs(b.cx - a.cx);
  const dy = Math.abs(b.cy - a.cy);
  const dist = Math.hypot(dx, dy);
  const scaleDiff = Math.abs(b.h - a.h) / Math.max(0.1, a.h);
  const aspectA = a.w / a.h;
  const aspectB = b.w / b.h;
  const aspectDiff = Math.abs(aspectB - aspectA);

  if (dy > 0.14 || scaleDiff > 0.25) {
    return {
      principles: [
        { id: 'squash_stretch', weight: Math.min(0.95, 0.65 + scaleDiff * 0.6) },
        { id: 'arcs', weight: 0.88 },
        { id: 'anticipation', weight: 0.7 },
        { id: 'slow_in_out', weight: 0.84 },
      ],
      reason: `বড় উল্লম্ব বা সাইজ পরিবর্তন পাওয়া গেছে — Squash & Stretch, Arcs, Anticipation ও Slow In/Out অটো-সিলেক্ট হয়েছে।`,
    };
  }

  if (dist > 0.16) {
    return {
      principles: [
        { id: 'arcs', weight: 0.9 },
        { id: 'slow_in_out', weight: 0.88 },
        { id: 'follow_through', weight: 0.78 },
        { id: 'solid_drawing', weight: 0.86 },
      ],
      reason: `দূরত্বে মুভমেন্ট পাওয়া গেছে (${Math.round(dist * 100)}%) — Arcs, Slow In/Out, Follow Through ও Solid Drawing অটো-সিলেক্ট হয়েছে।`,
    };
  }

  if (aspectDiff > 0.2) {
    return {
      principles: [
        { id: 'squash_stretch', weight: 0.78 },
        { id: 'secondary_action', weight: 0.75 },
        { id: 'solid_drawing', weight: 0.92 },
        { id: 'appeal', weight: 0.82 },
      ],
      reason: 'পোজ/সিলুয়েটের পরিবর্তন পাওয়া গেছে — Squash & Stretch, Secondary Action, Solid Drawing ও Appeal অটো-সিলেক্ট হয়েছে।',
    };
  }

  return {
    principles: [
      { id: 'slow_in_out', weight: 0.85 },
      { id: 'solid_drawing', weight: 0.92 },
      { id: 'timing', weight: 0.76 },
      { id: 'appeal', weight: 0.8 },
    ],
    reason: 'ছোট ও সূক্ষ্ম নড়াচড়ার জন্য Slow In/Out, Solid Drawing, Timing ও Appeal সবচেয়ে ভালো কাজ করবে।',
  };
}

export interface OfflinePairAnalysis {
  a: QuickMetrics;
  b: QuickMetrics;
  actionKind: 'wave_turn' | 'head_turn' | 'wrist_bend' | 'punch' | 'jump' | 'walk' | 'dance';
  reason: string;
}

/**
 * Gives Offline Mode true frame-pair awareness matching Online Mode:
 * inspects both frames' real silhouette displacement, vertical arc, and aspect ratio
 * plus optional motion notes to pick the best articulated anime action.
 */
export async function inferAnimeActionFromFrames(
  frameAUrl: string,
  frameBUrl: string,
  motionNotes = ''
): Promise<OfflinePairAnalysis> {
  const [a, b] = await Promise.all([
    measureFrameMetrics(frameAUrl),
    measureFrameMetrics(frameBUrl),
  ]);

  const notes = motionNotes.trim().toLowerCase();
  if (/punch|ঘুষি|hit|fight/.test(notes)) {
    return { a, b, actionKind: 'punch', reason: 'অফলাইন অ্যানালাইসিস: অ্যাকশন পাঞ্চ ও ইমপ্যাক্ট স্মিয়ার সিলেক্ট হয়েছে।' };
  }
  if (/মচ|বাঁকা|কব্জি|wrist|bend/.test(notes)) {
    return { a, b, actionKind: 'wrist_bend', reason: 'অফলাইন অ্যানালাইসিস: হাত ও কব্জি বাঁকানো অ্যাকশন সিলেক্ট হয়েছে।' };
  }
  if (/মাথা|head/.test(notes) && !/হাত|ওয়েভ|wave/.test(notes)) {
    return { a, b, actionKind: 'head_turn', reason: 'অফলাইন অ্যানালাইসিস: ৩/৪ হেড টার্ন ও ব্লিংক ব্রেকডাউন সিলেক্ট হয়েছে।' };
  }
  if (/লাফ|জাম্প|jump/.test(notes)) {
    return { a, b, actionKind: 'jump', reason: 'অফলাইন অ্যানালাইসিস: জাম্প আর্ক ও স্কোয়াশ/স্ট্রেচ সিলেক্ট হয়েছে।' };
  }
  if (/নাচ|dance/.test(notes)) {
    return { a, b, actionKind: 'dance', reason: 'অফলাইন অ্যানালাইসিস: ছন্দময় ড্যান্স লুপ সিলেক্ট হয়েছে।' };
  }
  if (/হাঁট|walk/.test(notes)) {
    return { a, b, actionKind: 'walk', reason: 'অফলাইন অ্যানালাইসিস: ওয়াক সাইকেল পেন্ডুলাম সিলেক্ট হয়েছে।' };
  }

  if (a.valid && b.valid) {
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const aspectDiff = Math.abs(b.w / b.h - a.w / a.h);

    if (absDy > 0.14) {
      return {
        a,
        b,
        actionKind: 'jump',
        reason: 'অফলাইন ভিশন: উল্লম্ব লাফ শনাক্ত হয়েছে — অ্যান্টিসিপেশন ও জাম্প আর্ক তৈরি হচ্ছে।',
      };
    }
    if (absDx > 0.22) {
      return {
        a,
        b,
        actionKind: aspectDiff > 0.22 ? 'punch' : 'walk',
        reason: `অফলাইন ভিশন: ${dx > 0 ? 'ডানে' : 'বামে'} বড় মুভমেন্ট (${Math.round(absDx * 100)}%) শনাক্ত হয়েছে।`,
      };
    }
    if (aspectDiff > 0.18) {
      return {
        a,
        b,
        actionKind: 'wrist_bend',
        reason: 'অফলাইন ভিশন: হাত/পোজের পরিবর্তন শনাক্ত হয়েছে — কব্জি ও কনুই বাঁকানো হচ্ছে।',
      };
    }
    if (absDx > 0.05) {
      return {
        a,
        b,
        actionKind: 'head_turn',
        reason: 'অফলাইন ভিশন: দিক পরিবর্তন শনাক্ত হয়েছে — হেড টার্ন ও ফলো-থ্রু তৈরি হচ্ছে।',
      };
    }
  }

  return {
    a,
    b,
    actionKind: 'wave_turn',
    reason: 'অফলাইন অ্যানালাইসিস: ওয়েভ ও হেড টার্ন অ্যানিমেশন তৈরি হচ্ছে।',
  };
}

