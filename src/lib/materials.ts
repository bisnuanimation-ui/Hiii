export type MaterialCategory =
  | 'Tracing Sketches'
  | 'Japanese Textures'
  | 'Cloth Patterns'
  | 'Manga Effects'
  | 'Halftones';

export interface MaterialAsset {
  id: string;
  title: string;
  category: MaterialCategory;
  tags: string[];
  render: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

function drawFigureGuide(ctx: CanvasRenderingContext2D, w: number, h: number, chibi = false) {
  ctx.save();
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.7)';
  ctx.fillStyle = 'rgba(59, 130, 246, 0.08)';
  ctx.lineWidth = 3;
  const cx = w / 2;
  const headR = chibi ? Math.min(w, h) * 0.14 : Math.min(w, h) * 0.075;
  const headY = chibi ? h * 0.28 : h * 0.18;

  // Center line
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(cx, headY - headR * 1.4);
  ctx.lineTo(cx, h * 0.9);
  ctx.stroke();
  ctx.setLineDash([]);

  // Head
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crosshair on face
  ctx.beginPath();
  ctx.moveTo(cx - headR, headY + headR * 0.1);
  ctx.lineTo(cx + headR, headY + headR * 0.1);
  ctx.stroke();

  // Torso
  const shY = headY + headR * 1.25;
  const hipY = chibi ? shY + headR * 1.45 : shY + headR * 3.1;
  const shW = chibi ? headR * 0.85 : headR * 1.35;
  ctx.beginPath();
  ctx.moveTo(cx - shW, shY);
  ctx.lineTo(cx + shW, shY);
  ctx.lineTo(cx + shW * 0.72, hipY);
  ctx.lineTo(cx - shW * 0.72, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Limbs
  const limb = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x2, y2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  limb(cx - shW, shY, cx - shW * 1.35, shY + headR * (chibi ? 1.0 : 2.1));
  limb(cx + shW, shY, cx + shW * 1.35, shY + headR * (chibi ? 1.0 : 2.1));
  limb(cx - shW * 0.5, hipY, cx - shW * 0.55, hipY + headR * (chibi ? 1.25 : 3.2));
  limb(cx + shW * 0.5, hipY, cx + shW * 0.55, hipY + headR * (chibi ? 1.25 : 3.2));

  ctx.restore();
}

export const MATERIAL_LIBRARY: MaterialAsset[] = [
  {
    id: 'pose-full',
    title: 'Full Body Guide',
    category: 'Tracing Sketches',
    tags: ['human', 'anatomy', 'sketch', 'pose'],
    render: (ctx, w, h) => drawFigureGuide(ctx, w, h, false),
  },
  {
    id: 'pose-chibi',
    title: 'Chibi / Mini Guide',
    category: 'Tracing Sketches',
    tags: ['chibi', 'mini', 'character', 'sketch'],
    render: (ctx, w, h) => drawFigureGuide(ctx, w, h, true),
  },
  {
    id: 'building-grid',
    title: 'City Building Block',
    category: 'Tracing Sketches',
    tags: ['building', 'perspective', 'architecture'],
    render: (ctx, w, h) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.72)';
      ctx.lineWidth = 2.5;
      const bw = w * 0.36;
      const bh = h * 0.72;
      const x = w * 0.32;
      const y = h * 0.16;
      ctx.strokeRect(x, y, bw, bh);
      // Perspective side face
      ctx.beginPath();
      ctx.moveTo(x + bw, y);
      ctx.lineTo(x + bw + w * 0.12, y + h * 0.08);
      ctx.lineTo(x + bw + w * 0.12, y + bh - h * 0.04);
      ctx.lineTo(x + bw, y + bh);
      ctx.stroke();
      // Windows
      const cols = 4;
      const rows = 7;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = x + 16 + (c * (bw - 32)) / cols;
          const wy = y + 20 + (r * (bh - 40)) / rows;
          ctx.strokeRect(wx, wy, (bw - 48) / cols - 6, (bh - 60) / rows - 8);
        }
      }
      ctx.restore();
    },
  },
  {
    id: 'jp-seigaiha',
    title: 'Seigaiha Waves',
    category: 'Japanese Textures',
    tags: ['japanese', 'wave', 'pattern', 'color'],
    render: (ctx, w, h) => {
      const r = 42;
      ctx.save();
      for (let row = -1; row < h / (r * 0.55) + 2; row++) {
        for (let col = -1; col < w / (r * 2) + 2; col++) {
          const cx = col * r * 2 + (row % 2 === 0 ? 0 : r);
          const cy = row * r * 0.55;
          for (let ring = 4; ring >= 1; ring--) {
            ctx.beginPath();
            ctx.arc(cx, cy, (r * ring) / 4, Math.PI, 0, false);
            ctx.fillStyle = ring % 2 === 0 ? '#1E3A8A' : '#3B82F6';
            ctx.fill();
            ctx.strokeStyle = '#E0F2FE';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },
  },
  {
    id: 'jp-ichimatsu',
    title: 'Ichimatsu Check',
    category: 'Japanese Textures',
    tags: ['japanese', 'check', 'gray'],
    render: (ctx, w, h) => {
      const s = 48;
      for (let y = 0; y < h; y += s) {
        for (let x = 0; x < w; x += s) {
          ctx.fillStyle = ((x / s + y / s) % 2 === 0) ? '#14B8A6' : '#0F172A';
          ctx.fillRect(x, y, s, s);
        }
      }
    },
  },
  {
    id: 'jp-asanoha',
    title: 'Asanoha Star (Ink)',
    category: 'Japanese Textures',
    tags: ['japanese', 'star', 'gray', 'texture'],
    render: (ctx, w, h) => {
      const s = 64;
      ctx.save();
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
      ctx.lineWidth = 1.5;
      for (let y = 0; y <= h + s; y += s) {
        for (let x = 0; x <= w + s; x += s) {
          ctx.beginPath();
          ctx.moveTo(x - s / 2, y);
          ctx.lineTo(x + s / 2, y);
          ctx.moveTo(x, y - s / 2);
          ctx.lineTo(x, y + s / 2);
          ctx.moveTo(x - s / 2, y - s / 2);
          ctx.lineTo(x + s / 2, y + s / 2);
          ctx.moveTo(x + s / 2, y - s / 2);
          ctx.lineTo(x - s / 2, y + s / 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    },
  },
  {
    id: 'cloth-plaid',
    title: 'Tartan Plaid',
    category: 'Cloth Patterns',
    tags: ['cloth', 'fabric', 'plaid', 'color'],
    render: (ctx, w, h) => {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      for (let x = 0; x < w; x += step) ctx.fillRect(x, 0, 20, h);
      for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, 20);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
      for (let x = 32; x < w; x += step) ctx.fillRect(x, 0, 8, h);
      for (let y = 32; y < h; y += step) ctx.fillRect(0, y, w, 8);
    },
  },
  {
    id: 'cloth-stripes',
    title: 'Soft Diagonal Stripes',
    category: 'Cloth Patterns',
    tags: ['cloth', 'stripes', 'pattern'],
    render: (ctx, w, h) => {
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.45)';
      ctx.lineWidth = 18;
      for (let i = -h; i < w + h; i += 48) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i - h, h);
        ctx.stroke();
      }
    },
  },
  {
    id: 'fx-speedlines',
    title: 'Manga Speed Lines',
    category: 'Manga Effects',
    tags: ['manga', 'action', 'speed', 'focus'],
    render: (ctx, w, h) => {
      ctx.save();
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(w, h) * 0.65;
      const innerR = Math.min(w, h) * 0.25;
      ctx.strokeStyle = '#141519';
      for (let i = 0; i < 84; i++) {
        const a = (i / 84) * Math.PI * 2;
        const jitter = ((i * 37) % 100) / 100;
        const r0 = innerR + jitter * 48;
        ctx.lineWidth = 1.5 + (jitter > 0.6 ? 2.5 : 0.8);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
        ctx.stroke();
      }
      ctx.restore();
    },
  },
  {
    id: 'fx-sparkles',
    title: 'Sparkle Bokeh',
    category: 'Manga Effects',
    tags: ['sparkle', 'star', 'effect'],
    render: (ctx, w, h) => {
      ctx.save();
      for (let i = 0; i < 28; i++) {
        const px = ((i * 197) % 100) * 0.01 * w;
        const py = ((i * 131) % 100) * 0.01 * h;
        const r = 10 + (i % 4) * 8;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.85)' : 'rgba(56, 189, 248, 0.7)';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const rad = k % 2 === 0 ? r : r * 0.26;
          const x = px + Math.cos(a) * rad;
          const y = py + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },
  },
  {
    id: 'tone-dots',
    title: 'Screentone Dots',
    category: 'Halftones',
    tags: ['screentone', 'halftone', 'manga', 'dots'],
    render: (ctx, w, h) => {
      ctx.fillStyle = '#181A22';
      const step = 18;
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const r = 2 + (y / h) * 4.5;
          ctx.beginPath();
          ctx.arc(x + ((Math.floor(y / step) % 2) * step) / 2, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
  },
  {
    id: 'tone-rain',
    title: 'Diagonal Rain Streaks',
    category: 'Halftones',
    tags: ['rain', 'weather', 'manga', 'effect'],
    render: (ctx, w, h) => {
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 65; i++) {
        const px = ((i * 89) % 100) * 0.01 * w;
        const py = ((i * 53) % 100) * 0.01 * h;
        const len = 48 + (i % 5) * 18;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - len * 0.3, py + len);
        ctx.stroke();
      }
    },
  },
];

export function renderMaterialToDataUrl(
  asset: MaterialAsset,
  w = 960,
  h = 640
): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  asset.render(ctx, w, h);
  return c.toDataURL('image/png');
}

export function renderMaterialThumbnail(asset: MaterialAsset): string {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 110;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, c.width, c.height);
  asset.render(ctx, c.width, c.height);
  return c.toDataURL('image/png');
}
