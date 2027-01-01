import { CameraEaseMode, CameraKeyframe, CameraPose, TimelineFrame } from '../types/studio';

export const DEFAULT_CAMERA_POSE: CameraPose = {
  zoom: 1,
  panX: 0,
  panY: 0,
  angleDeg: 0,
};

function applyEase(t: number, mode: CameraEaseMode): number {
  const c = Math.max(0, Math.min(1, t));
  if (mode === 'hold') return 0;
  if (mode === 'linear') return c;
  if (mode === 'easeIn') return c * c;
  if (mode === 'easeOut') return 1 - (1 - c) * (1 - c);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export function evaluateCameraAtUnit(
  keyframes: CameraKeyframe[],
  unit: number
): CameraPose {
  if (!keyframes || keyframes.length === 0) {
    return { ...DEFAULT_CAMERA_POSE };
  }
  const sorted = [...keyframes].sort((a, b) => a.atUnit - b.atUnit);
  if (unit <= sorted[0].atUnit) {
    return {
      zoom: sorted[0].zoom,
      panX: sorted[0].panX,
      panY: sorted[0].panY,
      angleDeg: sorted[0].angleDeg,
    };
  }
  const last = sorted[sorted.length - 1];
  if (unit >= last.atUnit) {
    return {
      zoom: last.zoom,
      panX: last.panX,
      panY: last.panY,
      angleDeg: last.angleDeg,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (unit >= k0.atUnit && unit <= k1.atUnit) {
      const span = Math.max(0.0001, k1.atUnit - k0.atUnit);
      const rawT = (unit - k0.atUnit) / span;
      const e = applyEase(rawT, k0.ease);
      return {
        zoom: k0.zoom + (k1.zoom - k0.zoom) * e,
        panX: k0.panX + (k1.panX - k0.panX) * e,
        panY: k0.panY + (k1.panY - k0.panY) * e,
        angleDeg: k0.angleDeg + (k1.angleDeg - k0.angleDeg) * e,
      };
    }
  }
  return { ...DEFAULT_CAMERA_POSE };
}

export function isCameraDefault(pose: CameraPose): boolean {
  return (
    Math.abs(pose.zoom - 1) < 0.005 &&
    Math.abs(pose.panX) < 0.005 &&
    Math.abs(pose.panY) < 0.005 &&
    Math.abs(pose.angleDeg) < 0.25
  );
}

export interface FrameExposureSpan {
  frameIndex: number;
  startUnit: number;
  duration: number;
  endUnit: number; // exclusive
}

export function buildExposureSpans(frames: TimelineFrame[]): FrameExposureSpan[] {
  let cursor = 0;
  return frames.map((f, idx) => {
    const dur = Math.max(1, f.duration || 1);
    const span: FrameExposureSpan = {
      frameIndex: idx,
      startUnit: cursor,
      duration: dur,
      endUnit: cursor + dur,
    };
    cursor += dur;
    return span;
  });
}

export function findFrameIndexAtUnit(frames: TimelineFrame[], unit: number): number {
  if (frames.length === 0) return 0;
  let cursor = 0;
  for (let i = 0; i < frames.length; i++) {
    const dur = Math.max(1, frames[i].duration || 1);
    if (unit < cursor + dur) return i;
    cursor += dur;
  }
  return frames.length - 1;
}

export function drawFrameWithCamera(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource | null,
  outW: number,
  outH: number,
  pose: CameraPose,
  paperColor = '#FFFFFF'
) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (paperColor && paperColor !== 'transparent') {
    ctx.fillStyle = paperColor;
    ctx.fillRect(0, 0, outW, outH);
  } else {
    ctx.clearRect(0, 0, outW, outH);
  }
  if (img) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(outW / 2, outH / 2);
    ctx.scale(pose.zoom, pose.zoom);
    ctx.rotate((-pose.angleDeg * Math.PI) / 180);
    ctx.translate(-pose.panX * outW, -pose.panY * outH);
    ctx.drawImage(img, -outW / 2, -outH / 2, outW, outH);
  }
  ctx.restore();
}
