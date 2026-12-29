import React, { useEffect, useRef, useState } from 'react';
import { STUDIO_SWATCHES } from '../lib/principles';
import { Grid3X3, Minus, Plus, SlidersHorizontal, X } from 'lucide-react';

interface ColorWheelSheetProps {
  color: string;
  opacity: number;
  onChangeColor: (hex: string) => void;
  onChangeOpacity: (opacity: number) => void;
  onClose: () => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c.padEnd(6, '0');
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export function ColorWheelSheet({
  color,
  opacity,
  onChangeColor,
  onChangeOpacity,
  onClose,
}: ColorWheelSheetProps) {
  const [tab, setTab] = useState<'hsb' | 'rgb' | 'palette'>('hsb');
  const [prevColor] = useState(color);
  const wheelRef = useRef<HTMLCanvasElement | null>(null);
  const dragModeRef = useRef<'none' | 'hue' | 'sv'>('none');

  const [r, g, b] = hexToRgb(color);
  const [h, s, v] = rgbToHsv(r, g, b);

  const SIZE = 216;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const OUTER_R = 102;
  const INNER_R = 80;
  const HALF_SQ = 52; // inner diamond/square half-width

  useEffect(() => {
    const canvas = wheelRef.current;
    if (!canvas || tab !== 'hsb') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Draw outer Hue ring
    for (let deg = 0; deg < 360; deg += 1) {
      const a0 = ((deg - 1) * Math.PI) / 180;
      const a1 = ((deg + 1) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(CX, CY, (OUTER_R + INNER_R) / 2, a0, a1);
      ctx.strokeStyle = `hsl(${deg}, 100%, 50%)`;
      ctx.lineWidth = OUTER_R - INNER_R;
      ctx.stroke();
    }

    // Draw rotated SV diamond (matching the exact app look!)
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(Math.PI / 4);

    // Base hue fill
    const [hr, hg, hb] = hsvToRgb(h, 1, 1);
    ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
    ctx.fillRect(-HALF_SQ, -HALF_SQ, HALF_SQ * 2, HALF_SQ * 2);

    // White gradient (saturation left->right)
    const wg = ctx.createLinearGradient(-HALF_SQ, 0, HALF_SQ, 0);
    wg.addColorStop(0, 'rgba(255,255,255,1)');
    wg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(-HALF_SQ, -HALF_SQ, HALF_SQ * 2, HALF_SQ * 2);

    // Black gradient (value top->bottom)
    const bg = ctx.createLinearGradient(0, -HALF_SQ, 0, HALF_SQ);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = bg;
    ctx.fillRect(-HALF_SQ, -HALF_SQ, HALF_SQ * 2, HALF_SQ * 2);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-HALF_SQ, -HALF_SQ, HALF_SQ * 2, HALF_SQ * 2);

    // SV indicator dot inside rotated space
    const sx = s * HALF_SQ * 2 - HALF_SQ;
    const sy = (1 - v) * HALF_SQ * 2 - HALF_SQ;
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Hue ring indicator
    const ha = (h * Math.PI) / 180;
    const hrMid = (OUTER_R + INNER_R) / 2;
    const hx = CX + Math.cos(ha) * hrMid;
    const hy = CY + Math.sin(ha) * hrMid;
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [h, s, v, tab]);

  const handleWheelPointer = (e: React.PointerEvent<HTMLCanvasElement>, start: boolean) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * SIZE;
    const py = ((e.clientY - rect.top) / rect.height) * SIZE;
    const dx = px - CX;
    const dy = py - CY;
    const dist = Math.hypot(dx, dy);

    if (start) {
      dragModeRef.current = dist >= INNER_R - 4 ? 'hue' : 'sv';
    }
    if (dragModeRef.current === 'hue') {
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const [nr, ng, nb] = hsvToRgb(deg, s, v);
      onChangeColor(rgbToHex(nr, ng, nb));
    } else if (dragModeRef.current === 'sv') {
      // Un-rotate by -45deg
      const cos = Math.cos(-Math.PI / 4);
      const sin = Math.sin(-Math.PI / 4);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      const ns = Math.max(0, Math.min(1, (rx + HALF_SQ) / (HALF_SQ * 2)));
      const nv = Math.max(0, Math.min(1, 1 - (ry + HALF_SQ) / (HALF_SQ * 2)));
      const [nr, ng, nb] = hsvToRgb(h, ns, nv);
      onChangeColor(rgbToHex(nr, ng, nb));
    }
  };

  return (
    <div
      className="ibis-sheet rounded-2xl w-[308px] max-w-[94vw] text-white overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header matching video: "Color" + previous/current split swatch + close */}
      <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-white/10">
        <span className="text-sm font-semibold">Color</span>
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-14 rounded overflow-hidden border border-white/25">
            <div className="flex-1" style={{ backgroundColor: prevColor }} title="Previous" />
            <div className="flex-1" style={{ backgroundColor: color }} title="Current" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close color panel"
            className="w-6 h-6 flex items-center justify-center text-white/70 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-3.5 space-y-3">
        {tab === 'hsb' && (
          <div className="flex flex-col items-center gap-2">
            <canvas
              ref={wheelRef}
              width={SIZE}
              height={SIZE}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                handleWheelPointer(e, true);
              }}
              onPointerMove={(e) => {
                if (dragModeRef.current !== 'none') handleWheelPointer(e, false);
              }}
              onPointerUp={() => {
                dragModeRef.current = 'none';
              }}
              onPointerCancel={() => {
                dragModeRef.current = 'none';
              }}
              className="w-[208px] h-[208px] touch-none cursor-crosshair"
            />
            <div className="w-full flex items-center justify-between text-[11px] font-mono text-white/80">
              <span>{color.toUpperCase()}</span>
              <span>
                H {Math.round(h)}° · S {Math.round(s * 100)}% · B {Math.round(v * 100)}%
              </span>
            </div>
          </div>
        )}

        {tab === 'palette' && (
          <div className="grid grid-cols-6 gap-2 py-2">
            {[
              ...STUDIO_SWATCHES,
              '#FDE047',
              '#86EFAC',
              '#93C5FD',
              '#C4B5FD',
              '#FDA4AF',
              '#FDBA74',
              '#E5E7EB',
              '#6B7280',
            ].map((hex, i) => (
              <button
                key={`${hex}-${i}`}
                type="button"
                onClick={() => onChangeColor(hex)}
                className={`aspect-square rounded-md border ${
                  color.toLowerCase() === hex.toLowerCase()
                    ? 'border-white ring-2 ring-[#2B7FF7]'
                    : 'border-white/20'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        )}

        {/* RGB Sliders (shown in HSB & RGB views just like the video!) */}
        {tab !== 'palette' && (
          <div className="space-y-2.5 pt-1">
            {[
              {
                label: 'R',
                val: r,
                grad: `linear-gradient(90deg, rgb(0,${g},${b}), rgb(255,${g},${b}))`,
                set: (nv: number) => onChangeColor(rgbToHex(nv, g, b)),
              },
              {
                label: 'G',
                val: g,
                grad: `linear-gradient(90deg, rgb(${r},0,${b}), rgb(${r},255,${b}))`,
                set: (nv: number) => onChangeColor(rgbToHex(r, nv, b)),
              },
              {
                label: 'B',
                val: b,
                grad: `linear-gradient(90deg, rgb(${r},${g},0), rgb(${r},${g},255))`,
                set: (nv: number) => onChangeColor(rgbToHex(r, g, nv)),
              },
            ].map((ch) => (
              <div key={ch.label} className="flex items-center gap-2">
                <span className="text-[11px] font-mono w-7 text-white/85 tabular-nums">
                  {ch.val}
                </span>
                <button
                  type="button"
                  onClick={() => ch.set(Math.max(0, ch.val - 1))}
                  className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={ch.val}
                  onChange={(e) => ch.set(Number(e.target.value))}
                  style={{ background: ch.grad }}
                  className="ibis-slider flex-1"
                />
                <button
                  type="button"
                  onClick={() => ch.set(Math.min(255, ch.val + 1))}
                  className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Opacity Checkerboard Slider */}
        <div className="flex items-center gap-2 pt-1 border-t border-white/10">
          <span className="text-[11px] font-mono w-9 text-white/85 tabular-nums">
            {Math.round(opacity * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onChangeOpacity(Math.max(0.05, Number((opacity - 0.05).toFixed(2))))}
            className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(opacity * 100)}
            onChange={(e) => onChangeOpacity(Number(e.target.value) / 100)}
            className="ibis-slider-opacity flex-1"
          />
          <button
            type="button"
            onClick={() => onChangeOpacity(Math.min(1, Number((opacity + 0.05).toFixed(2))))}
            className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Bottom Tabs: Palette | RGB | HSB (matching video!) */}
      <div className="grid grid-cols-3 border-t border-white/10 bg-black/25 text-[11px]">
        {(
          [
            { id: 'palette', label: 'Palette', icon: Grid3X3 },
            { id: 'rgb', label: 'RGB', icon: SlidersHorizontal },
            { id: 'hsb', label: 'HSB', icon: Grid3X3 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2 flex flex-col items-center gap-0.5 transition-colors ${
                active ? 'text-white bg-white/10' : 'text-white/55 hover:text-white/85'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
