export type RigPresetId = 'hopper' | 'pendulum' | 'blank';

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 640;

function drawInkCharacterPose(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    scaleX: number;
    scaleY: number;
    rotDeg: number;
    earTilt: number;
    tailWave: number;
    eyeState: 'focused' | 'joy';
  }
) {
  ctx.save();
  ctx.translate(opts.cx, opts.cy);
  ctx.rotate((opts.rotDeg * Math.PI) / 180);
  ctx.scale(opts.scaleX, opts.scaleY);

  // Flowing ribbon tail (great for Follow Through & Overlapping Action)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-48, 22);
  ctx.bezierCurveTo(
    -108,
    24 + opts.tailWave,
    -136,
    -42 + opts.tailWave * 1.4,
    -102,
    -78 + opts.tailWave * 1.1
  );
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#181A22';
  ctx.stroke();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#3B82F6';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-104, -74 + opts.tailWave * 1.1);
  ctx.lineTo(-96, -64 + opts.tailWave * 1.1);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#E0F2FE';
  ctx.stroke();
  ctx.restore();

  // Back ear
  ctx.save();
  ctx.translate(-32, -46);
  ctx.rotate((-0.38 + opts.earTilt * 0.7));
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.quadraticCurveTo(-8, -56, 4, -52);
  ctx.quadraticCurveTo(18, -42, 16, 10);
  ctx.closePath();
  ctx.fillStyle = '#2563EB';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#181A22';
  ctx.stroke();
  ctx.restore();

  // Main body cel silhouette
  ctx.beginPath();
  ctx.moveTo(-64, 18);
  ctx.bezierCurveTo(-68, -46, -24, -70, 8, -68);
  ctx.bezierCurveTo(54, -66, 72, -26, 68, 20);
  ctx.bezierCurveTo(64, 58, 30, 66, 2, 66);
  ctx.bezierCurveTo(-36, 66, -62, 52, -64, 18);
  ctx.closePath();
  ctx.fillStyle = '#60A5FA';
  ctx.fill();

  // Cel shadow crescent
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(-28, 38, 84, 52, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#2563EB';
  ctx.fill();

  // Glossy rim highlight
  ctx.beginPath();
  ctx.ellipse(24, -44, 34, 14, -0.32, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fill();

  // Soft cream belly patch
  ctx.beginPath();
  ctx.ellipse(18, 32, 34, 24, -0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.restore();

  // Outer master ink outline
  ctx.beginPath();
  ctx.moveTo(-64, 18);
  ctx.bezierCurveTo(-68, -46, -24, -70, 8, -68);
  ctx.bezierCurveTo(54, -66, 72, -26, 68, 20);
  ctx.bezierCurveTo(64, 58, 30, 66, 2, 66);
  ctx.bezierCurveTo(-36, 66, -62, 52, -64, 18);
  ctx.closePath();
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#181A22';
  ctx.stroke();

  // Front ear
  ctx.save();
  ctx.translate(28, -50);
  ctx.rotate(0.28 + opts.earTilt);
  ctx.beginPath();
  ctx.moveTo(-18, 12);
  ctx.quadraticCurveTo(-4, -56, 8, -52);
  ctx.quadraticCurveTo(22, -40, 18, 12);
  ctx.closePath();
  ctx.fillStyle = '#60A5FA';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#181A22';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(4, -30, 10, -24);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fillStyle = '#BAE6FD';
  ctx.fill();
  ctx.restore();

  // Expressive scarf accent
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, 18);
  ctx.quadraticCurveTo(4, 34, 52, 16);
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#181A22';
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();
  ctx.restore();

  // Eyes
  if (opts.eyeState === 'focused') {
    ctx.fillStyle = '#181A22';
    ctx.beginPath();
    ctx.ellipse(6, -12, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(40, -14, 6.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(8, -16, 2.8, 0, Math.PI * 2);
    ctx.arc(42, -18, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#181A22';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(8, -10, 8, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(40, -12, 7.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }

  // Little beak/smile
  ctx.strokeStyle = '#181A22';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(20, -2);
  ctx.quadraticCurveTo(25, 5, 31, -2);
  ctx.stroke();

  // Little blush ticks
  ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-6, -1, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(52, -3, 6, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPendulumPose(
  ctx: CanvasRenderingContext2D,
  angleDeg: number,
  ribbonLag: number
) {
  const pivotX = CANVAS_WIDTH / 2;
  const pivotY = 86;
  const length = 335;
  const rad = (angleDeg * Math.PI) / 180;
  const bx = pivotX + Math.sin(rad) * length;
  const by = pivotY + Math.cos(rad) * length;

  // Pivot bracket
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 14, 0, Math.PI * 2);
  ctx.fill();

  // Arm
  ctx.strokeStyle = '#181A22';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Flowing ribbon tail
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.bezierCurveTo(
    bx + ribbonLag * 0.6,
    by + 58,
    bx + ribbonLag * 1.15,
    by + 110,
    bx + ribbonLag * 1.45,
    by + 150
  );
  ctx.strokeStyle = '#181A22';
  ctx.lineWidth = 20;
  ctx.stroke();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 12;
  ctx.stroke();

  // Weight bob
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-rad);
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#14B8A6';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.arc(-18, 22, 54, 0, Math.PI * 2);
  ctx.fillStyle = '#0D9488';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(20, -24, 18, 9, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#181A22';
  ctx.stroke();
  ctx.restore();
}

export function generateRigDataUrls(preset: RigPresetId): {
  firstFrame: string;
  lastFrame: string;
  label: string;
} {
  const c1 = document.createElement('canvas');
  c1.width = CANVAS_WIDTH;
  c1.height = CANVAS_HEIGHT;
  const ctx1 = c1.getContext('2d')!;

  const c2 = document.createElement('canvas');
  c2.width = CANVAS_WIDTH;
  c2.height = CANVAS_HEIGHT;
  const ctx2 = c2.getContext('2d')!;

  if (preset === 'hopper') {
    drawInkCharacterPose(ctx1, {
      cx: 265,
      cy: 455,
      scaleX: 1.16,
      scaleY: 0.86,
      rotDeg: -6,
      earTilt: -0.35,
      tailWave: 24,
      eyeState: 'focused',
    });
    drawInkCharacterPose(ctx2, {
      cx: 695,
      cy: 235,
      scaleX: 0.9,
      scaleY: 1.12,
      rotDeg: 14,
      earTilt: 0.3,
      tailWave: -22,
      eyeState: 'joy',
    });
    return {
      firstFrame: c1.toDataURL('image/png'),
      lastFrame: c2.toDataURL('image/png'),
      label: 'Jumping Character',
    };
  }

  if (preset === 'pendulum') {
    drawPendulumPose(ctx1, -40, 75);
    drawPendulumPose(ctx2, 42, -82);
    return {
      firstFrame: c1.toDataURL('image/png'),
      lastFrame: c2.toDataURL('image/png'),
      label: 'Pendulum & Ribbon',
    };
  }

  return {
    firstFrame: c1.toDataURL('image/png'),
    lastFrame: c2.toDataURL('image/png'),
    label: 'Blank Canvas',
  };
}

export function drawPaperGuide(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  // Subtle bottom ground line
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(64, h - 108);
  ctx.lineTo(w - 64, h - 108);
  ctx.stroke();
  ctx.setLineDash([]);
}
