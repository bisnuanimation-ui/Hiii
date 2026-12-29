import { SmartTextSettings, TextBubbleStyle } from '../types/studio';

export const SMART_TEXT_FONTS = [
  { id: '"Plus Jakarta Sans", sans-serif', label: 'Studio Sans' },
  { id: '"DM Sans", sans-serif', label: 'Clean Body' },
  { id: '"JetBrains Mono", monospace', label: 'Mono Code' },
  { id: 'Georgia, serif', label: 'Editorial Serif' },
  { id: '"Trebuchet MS", "Arial Black", sans-serif', label: 'Manga Bold' },
];

export const TEXT_BUBBLE_OPTIONS: Array<{ id: TextBubbleStyle; label: string }> = [
  { id: 'none', label: 'Plain' },
  { id: 'speech', label: 'Speech' },
  { id: 'thought', label: 'Thought' },
  { id: 'burst', label: 'Burst' },
  { id: 'banner', label: 'Banner' },
];

export const DEFAULT_SMART_TEXT: SmartTextSettings = {
  content: 'Jump!',
  fontFamily: '"Plus Jakarta Sans", sans-serif',
  fontSize: 64,
  fontWeight: '700',
  color: '#141519',
  strokeColor: '#FFFFFF',
  strokeWidth: 8,
  letterSpacing: 1,
  curveAmount: 18,
  rotationDeg: -4,
  shadow: true,
  bubbleStyle: 'speech',
  bubbleFill: '#FFFFFF',
  bubbleStroke: '#141519',
  x: 0.5,
  y: 0.24,
};

function measureSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): number {
  if (!text) return 0;
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    w += ctx.measureText(text[i]).width;
    if (i < text.length - 1) w += letterSpacing;
  }
  return w;
}

function drawSpacedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number,
  strokeWidth: number,
  strokeColor: string,
  fillColor: string
) {
  const totalW = measureSpacedText(ctx, text, letterSpacing);
  let curX = -totalW / 2;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const cw = ctx.measureText(ch).width;
    const center = curX + cw / 2;
    if (strokeWidth > 0) {
      ctx.lineWidth = strokeWidth;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = strokeColor;
      ctx.strokeText(ch, center, 0);
    }
    ctx.fillStyle = fillColor;
    ctx.fillText(ch, center, 0);
    curX += cw + letterSpacing;
  }
}

function drawCurvedLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  curveAmount: number,
  letterSpacing: number,
  strokeWidth: number,
  strokeColor: string,
  fillColor: string
) {
  const totalW = measureSpacedText(ctx, text, letterSpacing);
  if (totalW <= 1) return;

  // Higher |curveAmount| => tighter radius; sign flips upward/downward arch
  const norm = curveAmount / 100;
  const maxArcRad = Math.abs(norm) * Math.PI * 0.72;
  const radius = totalW / Math.max(0.08, maxArcRad);
  const sign = norm >= 0 ? 1 : -1;

  let offset = -totalW / 2;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const cw = ctx.measureText(ch).width;
    const charMid = offset + cw / 2;
    const theta = (charMid / radius) * sign;

    ctx.save();
    ctx.translate(
      Math.sin(theta) * radius * sign,
      (1 - Math.cos(theta)) * radius * sign
    );
    ctx.rotate(theta);

    if (strokeWidth > 0) {
      ctx.lineWidth = strokeWidth;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = strokeColor;
      ctx.strokeText(ch, 0, 0);
    }
    ctx.fillStyle = fillColor;
    ctx.fillText(ch, 0, 0);
    ctx.restore();

    offset += cw + letterSpacing;
  }
}

function drawBubbleBackdrop(
  ctx: CanvasRenderingContext2D,
  style: TextBubbleStyle,
  boxW: number,
  boxH: number,
  fill: string,
  stroke: string
) {
  if (style === 'none') return;

  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';

  const rx = boxW / 2 + 28;
  const ry = boxH / 2 + 20;

  if (style === 'speech') {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pointer tail
    ctx.beginPath();
    ctx.moveTo(-rx * 0.25, ry * 0.8);
    ctx.lineTo(-rx * 0.42, ry + 26);
    ctx.lineTo(-rx * 0.02, ry * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-rx * 0.25, ry * 0.82);
    ctx.lineTo(-rx * 0.42, ry + 26);
    ctx.lineTo(-rx * 0.02, ry * 0.92);
    ctx.stroke();
  } else if (style === 'thought') {
    const bumps = 10;
    ctx.beginPath();
    for (let i = 0; i <= bumps; i++) {
      const a = (i / bumps) * Math.PI * 2;
      const aNext = ((i + 0.5) / bumps) * Math.PI * 2;
      const x1 = Math.cos(a) * rx;
      const y1 = Math.sin(a) * ry;
      const cx = Math.cos(aNext) * (rx + 18);
      const cy = Math.sin(aNext) * (ry + 15);
      if (i === 0) ctx.moveTo(x1, y1);
      else ctx.quadraticCurveTo(cx, cy, x1, y1);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trailing thought dots
    for (const [dx, dy, r] of [
      [-rx * 0.35, ry + 18, 9],
      [-rx * 0.52, ry + 36, 5.5],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'burst') {
    const spikes = 16;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const factor = i % 2 === 0 ? 1.24 : 0.92;
      const px = Math.cos(a) * rx * factor;
      const py = Math.sin(a) * ry * factor;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'banner') {
    const w = rx * 2;
    const h = ry * 1.65;
    const r = 14;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, r);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSmartText(
  ctx: CanvasRenderingContext2D,
  settings: SmartTextSettings,
  canvasWidth: number,
  canvasHeight: number,
  showBoundingBox = false
) {
  const text = settings.content.trim();
  if (!text) return;

  const lines = text.split('\n').slice(0, 6);
  const cx = settings.x * canvasWidth;
  const cy = settings.y * canvasHeight;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((settings.rotationDeg * Math.PI) / 180);

  ctx.font = `${settings.fontWeight} ${settings.fontSize}px ${settings.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lineHeight = settings.fontSize * 1.18;
  const maxLineW = Math.max(
    60,
    ...lines.map((l) => measureSpacedText(ctx, l, settings.letterSpacing))
  );
  const totalH = Math.max(settings.fontSize, lines.length * lineHeight);

  if (settings.shadow) {
    ctx.shadowColor = 'rgba(20, 21, 25, 0.28)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
  }

  drawBubbleBackdrop(
    ctx,
    settings.bubbleStyle,
    maxLineW,
    totalH,
    settings.bubbleFill,
    settings.bubbleStroke
  );

  // Clear shadow before fine text stroke so ink stays razor sharp
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  const startY = -((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.save();
    ctx.translate(0, startY + idx * lineHeight);
    if (Math.abs(settings.curveAmount) > 4 && lines.length === 1) {
      drawCurvedLine(
        ctx,
        line,
        settings.curveAmount,
        settings.letterSpacing,
        settings.strokeWidth,
        settings.strokeColor,
        settings.color
      );
    } else {
      drawSpacedLine(
        ctx,
        line,
        settings.letterSpacing,
        settings.strokeWidth,
        settings.strokeColor,
        settings.color
      );
    }
    ctx.restore();
  });

  if (showBoundingBox) {
    const bw = maxLineW + 70;
    const bh = totalH + 54;
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.setLineDash([]);

    // Corner handles
    ctx.fillStyle = '#3B82F6';
    for (const [hx, hy] of [
      [-bw / 2, -bh / 2],
      [bw / 2, -bh / 2],
      [-bw / 2, bh / 2],
      [bw / 2, bh / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
