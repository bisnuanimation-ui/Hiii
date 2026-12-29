import React, { useMemo, useState } from 'react';
import { BrushKind, BrushSettings } from '../types/studio';
import { Minus, Plus, Search, X } from 'lucide-react';

interface BrushPreset {
  id: string;
  name: string;
  category: 'Simple' | 'Sketch' | 'Comic' | 'Ink' | 'Airbrush' | 'Paint' | 'Brush' | 'Vector';
  kind: BrushKind;
  size: number;
  hardness: number;
  opacity: number;
  stabilizer: number;
  taper: boolean;
}

const BRUSH_PRESETS: BrushPreset[] = [
  { id: 'dip-soft', name: 'Dip Pen (Soft)', category: 'Ink', kind: 'pen', size: 12, hardness: 0.72, opacity: 1, stabilizer: 7, taper: true },
  { id: 'dip-hard', name: 'Dip Pen (Hard)', category: 'Ink', kind: 'pen', size: 10, hardness: 0.98, opacity: 1, stabilizer: 7, taper: true },
  { id: 'digital-pen', name: 'Digital Pen', category: 'Ink', kind: 'pen', size: 8, hardness: 1, opacity: 1, stabilizer: 8, taper: false },
  { id: 'dip-bleed', name: 'Dip Pen (Bleed)', category: 'Comic', kind: 'pen', size: 14, hardness: 0.55, opacity: 0.94, stabilizer: 6, taper: true },
  { id: 'felt-soft', name: 'Felt Tip Pen (Soft)', category: 'Simple', kind: 'marker', size: 18, hardness: 0.85, opacity: 0.82, stabilizer: 5, taper: false },
  { id: 'glass-pen', name: 'Glass Pen', category: 'Ink', kind: 'pen', size: 6, hardness: 0.95, opacity: 0.9, stabilizer: 8, taper: true },
  { id: 'gpen-smooth', name: 'G-Pen (Smooth)', category: 'Comic', kind: 'pen', size: 8, hardness: 0.96, opacity: 1, stabilizer: 9, taper: true },
  { id: 'mapping-pen', name: 'Mapping Pen', category: 'Comic', kind: 'pen', size: 4, hardness: 0.98, opacity: 1, stabilizer: 8, taper: true },
  { id: 'scribble-pen', name: 'Scribble Pen', category: 'Sketch', kind: 'pencil', size: 5, hardness: 0.8, opacity: 0.85, stabilizer: 4, taper: true },
  { id: 'pencil-graph', name: 'Pencil (Graphite)', category: 'Sketch', kind: 'pencil', size: 7, hardness: 0.5, opacity: 0.65, stabilizer: 4, taper: false },
  { id: 'pencil-mod', name: 'Pencil Mod', category: 'Sketch', kind: 'pencil', size: 9, hardness: 0.58, opacity: 0.72, stabilizer: 5, taper: true },
  { id: 'pencil-mech', name: 'Mechanical Pencil', category: 'Sketch', kind: 'pencil', size: 3, hardness: 0.75, opacity: 0.72, stabilizer: 5, taper: false },
  { id: 'air-norm', name: 'Airbrush (Normal)', category: 'Airbrush', kind: 'airbrush', size: 42, hardness: 0.15, opacity: 0.55, stabilizer: 4, taper: false },
  { id: 'air-tri', name: 'Airbrush (Triangle)', category: 'Airbrush', kind: 'airbrush', size: 52, hardness: 0.22, opacity: 0.45, stabilizer: 4, taper: false },
  { id: 'air-trap-20', name: 'Airbrush (Trapezoid 20%)', category: 'Airbrush', kind: 'airbrush', size: 68, hardness: 0.1, opacity: 0.22, stabilizer: 3, taper: false },
  { id: 'air-trap-40', name: 'Airbrush (Trapezoid 40%)', category: 'Airbrush', kind: 'airbrush', size: 62, hardness: 0.16, opacity: 0.4, stabilizer: 3, taper: false },
  { id: 'air-trap-60', name: 'Airbrush (Trapezoid 60%)', category: 'Airbrush', kind: 'airbrush', size: 58, hardness: 0.24, opacity: 0.6, stabilizer: 3, taper: false },
  { id: 'wc-edge', name: 'Watercolor (Edge)', category: 'Paint', kind: 'marker', size: 28, hardness: 0.4, opacity: 0.52, stabilizer: 6, taper: false },
  { id: 'gouache-mix', name: 'Gouache (Mix)', category: 'Paint', kind: 'marker', size: 24, hardness: 0.68, opacity: 0.88, stabilizer: 6, taper: false },
  { id: 'acrylic-water', name: 'Acrylic (Water)', category: 'Paint', kind: 'marker', size: 26, hardness: 0.6, opacity: 0.78, stabilizer: 5, taper: false },
  { id: 'oil-soft', name: 'Oil (Soft)', category: 'Paint', kind: 'smudge', size: 30, hardness: 0.5, opacity: 0.85, stabilizer: 5, taper: false },
  { id: 'oil-hard', name: 'Oil (Hard)', category: 'Paint', kind: 'marker', size: 24, hardness: 0.88, opacity: 0.96, stabilizer: 6, taper: false },
  { id: 'hair-brush', name: 'Hair', category: 'Brush', kind: 'pen', size: 16, hardness: 0.76, opacity: 0.92, stabilizer: 8, taper: true },
  { id: 'blur-brush', name: 'Blurring Brush', category: 'Brush', kind: 'blur', size: 28, hardness: 0.3, opacity: 0.7, stabilizer: 4, taper: false },
  { id: 'flat-point', name: 'Flat Brush (Point)', category: 'Brush', kind: 'marker', size: 20, hardness: 0.92, opacity: 0.9, stabilizer: 6, taper: true },
  { id: 'flat-normal', name: 'Flat Brush (Normal)', category: 'Brush', kind: 'marker', size: 26, hardness: 0.88, opacity: 0.88, stabilizer: 6, taper: false },
  { id: 'flat-curve', name: 'Flat Brush (Curve)', category: 'Brush', kind: 'marker', size: 24, hardness: 0.84, opacity: 0.86, stabilizer: 6, taper: true },
  { id: 'flat-angle', name: 'Flat Brush (Angle)', category: 'Brush', kind: 'marker', size: 22, hardness: 0.9, opacity: 0.92, stabilizer: 6, taper: false },
  { id: 'flat-fan', name: 'Flat Brush (Fan)', category: 'Brush', kind: 'airbrush', size: 38, hardness: 0.32, opacity: 0.48, stabilizer: 5, taper: false },
  { id: 'vec-dip', name: 'Vector Dip Pen', category: 'Vector', kind: 'pen', size: 9, hardness: 1, opacity: 1, stabilizer: 9, taper: true },
  { id: 'vec-felt', name: 'Vector Felt Tip', category: 'Vector', kind: 'marker', size: 14, hardness: 0.92, opacity: 0.9, stabilizer: 8, taper: false },
  { id: 'sparkle', name: 'Sparkle Star Pen', category: 'Comic', kind: 'special', size: 18, hardness: 0.9, opacity: 0.95, stabilizer: 3, taper: false },
];

const CATEGORIES = ['All', 'Simple', 'Ink', 'Sketch', 'Comic', 'Airbrush', 'Paint', 'Brush', 'Vector'] as const;

interface BrushLibrarySheetProps {
  brush: BrushSettings;
  onSelectPreset: (patch: Partial<BrushSettings>) => void;
  onClose: () => void;
}

export function BrushLibrarySheet({ brush, onSelectPreset, onClose }: BrushLibrarySheetProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [activePresetId, setActivePresetId] = useState('dip-soft');

  const filtered = useMemo(
    () =>
      BRUSH_PRESETS.filter((p) => {
        if (category !== 'All' && p.category !== category) return false;
        if (query.trim() && !p.name.toLowerCase().includes(query.toLowerCase())) return false;
        return true;
      }),
    [category, query]
  );

  const renderStrokeSvg = (p: BrushPreset | { size: number; hardness: number; opacity: number }) => {
    const sw = Math.max(2, Math.min(18, p.size * 0.48));
    return (
      <svg viewBox="0 0 180 28" className="w-full h-7">
        <path
          d="M 8 18 C 46 4, 88 26, 134 12 C 152 6, 166 12, 174 16"
          fill="none"
          stroke="currentColor"
          strokeWidth={sw}
          strokeLinecap="round"
          strokeOpacity={Math.max(0.3, p.opacity)}
          style={{
            filter: p.hardness < 0.45 ? 'blur(1.4px)' : undefined,
          }}
        />
      </svg>
    );
  };

  return (
    <div
      className="ibis-sheet rounded-2xl w-[338px] max-w-[95vw] max-h-[78vh] flex flex-col text-white overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-white/10">
        <span className="text-sm font-semibold">Brush ({BRUSH_PRESETS.length})</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close brush library"
          className="w-6 h-6 flex items-center justify-center text-white/70 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Curved Stroke Preview Banner */}
      <div className="px-4 py-2.5 bg-white/95 text-[#18181b] border-b border-black/15">
        {renderStrokeSvg(brush)}
        <div className="flex items-center justify-between text-[11px] font-medium text-neutral-600 mt-0.5">
          <span>{BRUSH_PRESETS.find((x) => x.id === activePresetId)?.name ?? 'Custom Pen'}</span>
          <span className="font-mono tabular-nums">
            {brush.size.toFixed(1)}px · {Math.round(brush.opacity * 100)}%
          </span>
        </div>
      </div>

      {/* Search Strip */}
      <div className="px-3 py-2 border-b border-white/10 bg-black/20 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brushes…"
            className="w-full pl-8 pr-2.5 py-1 text-xs rounded-md bg-white/10 text-white placeholder-white/45 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7]"
          />
        </div>
      </div>

      {/* Left Category Rail + Brush List */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div className="w-16 shrink-0 bg-black/25 border-r border-white/10 overflow-y-auto studio-scroll py-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`w-full py-2.5 px-1 text-[10px] font-medium text-center transition-colors ${
                category === cat
                  ? 'bg-[#2B7FF7]/30 text-white border-r-2 border-[#2B7FF7]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-1.5 space-y-1">
          {filtered.map((p) => {
            const active = activePresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePresetId(p.id);
                  onSelectPreset({
                    kind: p.kind,
                    size: p.size,
                    hardness: p.hardness,
                    opacity: p.opacity,
                    stabilizer: p.stabilizer,
                    taper: p.taper,
                  });
                }}
                className={`w-full rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                  active
                    ? 'bg-[#dce8fb] text-[#18181b]'
                    : 'bg-white/90 text-[#18181b] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="truncate">{p.name}</span>
                  <span className="font-mono tabular-nums text-[10px] text-neutral-500">
                    {p.size.toFixed(1)}
                  </span>
                </div>
                <div className="text-[#111827]">{renderStrokeSvg(p)}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Thickness & Opacity Sliders (blue track matching video) */}
      <div className="p-3 bg-black/35 border-t border-white/10 space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-white/80 w-16">Thickness</span>
          <button
            type="button"
            onClick={() => onSelectPreset({ size: Math.max(1, brush.size - 1) })}
            className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={1}
            max={120}
            value={brush.size}
            onChange={(e) => onSelectPreset({ size: Number(e.target.value) })}
            style={{
              background: `linear-gradient(90deg, ${brush.color.toLowerCase() === '#000000' ? '#2B7FF7' : brush.color} ${((brush.size - 1) / 119) * 100}%, #737373 ${((brush.size - 1) / 119) * 100}%)`,
            }}
            className="ibis-slider flex-1"
          />
          <button
            type="button"
            onClick={() => onSelectPreset({ size: Math.min(120, brush.size + 1) })}
            className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-white/80 w-16">Opacity</span>
          <button
            type="button"
            onClick={() =>
              onSelectPreset({ opacity: Math.max(0.05, Number((brush.opacity - 0.05).toFixed(2))) })
            }
            className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(brush.opacity * 100)}
            onChange={(e) => onSelectPreset({ opacity: Number(e.target.value) / 100 })}
            className="ibis-slider-opacity flex-1"
          />
          <button
            type="button"
            onClick={() =>
              onSelectPreset({ opacity: Math.min(1, Number((brush.opacity + 0.05).toFixed(2))) })
            }
            className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
