import React from 'react';
import { BlendModeId, LayerItem } from '../types/studio';
import { BLEND_MODES } from '../lib/principles';
import {
  ArrowDown,
  ArrowUp,
  Contrast,
  Copy,
  CornerDownRight,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  Menu,
  Merge,
  Minus,
  Move,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';

interface LayerSheetProps {
  layers: LayerItem[];
  activeLayerId: string;
  frameLabel?: string;
  hasSelection: boolean;
  showPaperBg: boolean;
  layerBg: 'white' | 'light-checker' | 'dark-checker';
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMergeDown: () => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onUpdateLayer: (id: string, patch: Partial<LayerItem>) => void;
  onImportPhoto: () => void;
  onFlipX: () => void;
  onFlipY: () => void;
  onInvert: () => void;
  onClearLayer: () => void;
  onOpenFx: () => void;
  onSelectTransformTool: () => void;
  onSelectAll: () => void;
  onInvertSelection: () => void;
  onClearSelection: () => void;
  onChangeBg: (bg: 'white' | 'light-checker' | 'dark-checker') => void;
  onClose: () => void;
}

export function LayerSheet({
  layers,
  activeLayerId,
  frameLabel,
  hasSelection,
  showPaperBg,
  layerBg,
  onSelectLayer,
  onAddLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMergeDown,
  onMoveLayer,
  onUpdateLayer,
  onImportPhoto,
  onFlipX,
  onFlipY,
  onInvert,
  onClearLayer,
  onOpenFx,
  onSelectTransformTool,
  onSelectAll,
  onInvertSelection,
  onClearSelection,
  onChangeBg,
  onClose,
}: LayerSheetProps) {
  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? layers[0];
  const activeIdx = layers.findIndex((l) => l.id === activeLayerId);

  return (
    <div
      className="ibis-sheet rounded-2xl w-[364px] max-w-[96vw] text-white overflow-hidden select-none flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header matching video 00:04 & 00:39 */}
      <div className="px-3.5 py-2 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="text-[14px] font-semibold">Layer</span>
          {frameLabel && (
            <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-200 font-mono text-[10px] font-semibold">
              {frameLabel}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close layers"
          className="w-6 h-6 flex items-center justify-center text-white/75 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 3-Column Body: Left Icon Rail | Center Layer Stack | Right Icon Rail */}
      <div className="flex items-stretch min-h-[260px] max-h-[52vh]">
        {/* Left Rail */}
        <div className="w-11 shrink-0 bg-black/35 border-r border-white/10 flex flex-col items-center justify-center gap-2 py-2">
          <button
            type="button"
            onClick={onAddLayer}
            title="Add layer"
            className="w-8 h-8 rounded bg-black/50 hover:bg-white/20 flex items-center justify-center"
          >
            <Plus className="w-4.5 h-4.5" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicateLayer(activeLayer.id)}
            title="Duplicate layer"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onImportPhoto}
            title="Import photo"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onMergeDown}
            disabled={activeIdx <= 0}
            title="Merge down"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center disabled:opacity-30"
          >
            <Merge className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteLayer(activeLayer.id)}
            disabled={layers.length <= 1}
            title="Delete layer"
            className="w-8 h-8 rounded hover:bg-rose-500/30 flex items-center justify-center disabled:opacity-30"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Center Scrollable Stack */}
        <div className="flex-1 overflow-y-auto studio-scroll p-1.5 space-y-1 bg-[#2C2C2E]/80">
          {/* Selection Layer Row matching video 00:39 */}
          <div className="rounded-md bg-white text-[#18181B] px-2 py-1.5 flex items-center gap-2 border border-black/10">
            <div className="w-12 h-9 rounded-sm border border-[#E11D48]/30 bg-rose-100/70 flex items-center justify-center text-[9px] text-rose-700 font-medium shrink-0">
              Mask
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold truncate">Selection Layer</div>
              <div className="flex items-center gap-1 mt-0.5">
                <button
                  type="button"
                  onClick={onSelectAll}
                  className="text-[9px] px-1 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200"
                >
                  All
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={onInvertSelection}
                  className="text-[9px] px-1 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 disabled:opacity-35"
                >
                  Inv
                </button>
                <button
                  type="button"
                  disabled={!hasSelection}
                  onClick={onClearSelection}
                  className="text-[9px] px-1 py-0.5 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 disabled:opacity-35"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          {/* Artwork Layers (Top-to-Bottom) */}
          {[...layers].reverse().map((layer, revIdx) => {
            const layerNum = layers.length - revIdx;
            const active = layer.id === activeLayerId;
            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`rounded-md px-2 py-1.5 flex items-center gap-2 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#DCE8FB] border-[#2B7FF7] text-[#111827]'
                    : 'bg-white border-black/10 text-[#18181B] hover:bg-neutral-50'
                }`}
              >
                {/* Checkerboard mini preview */}
                <div className="w-12 h-9 rounded-sm border border-neutral-300 canvas-checkerboard-light shrink-0 flex items-center justify-center">
                  <span className="text-[10px] font-mono text-neutral-600 font-semibold">
                    {layerNum}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold truncate">{layer.name}</div>
                  <div className="flex items-center justify-between text-[10px] text-neutral-600 mt-0.5">
                    <span>{BLEND_MODES.find((m) => m.id === layer.blendMode)?.label ?? 'Normal'}</span>
                    <span className="font-mono tabular-nums">{Math.round(layer.opacity * 100)}%</span>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-0.5 shrink-0">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { visible: !layer.visible });
                      }}
                      className="w-5 h-5 flex items-center justify-center text-neutral-700"
                      aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                    >
                      {layer.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 opacity-40" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateLayer(layer.id, { locked: !layer.locked });
                      }}
                      className="w-5 h-5 flex items-center justify-center text-neutral-600"
                      aria-label={layer.locked ? 'Unlock' : 'Lock'}
                    >
                      {layer.locked ? (
                        <Lock className="w-3 h-3 text-amber-600" />
                      ) : (
                        <Unlock className="w-3 h-3 opacity-35" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLayer(layer.id, 'up');
                      }}
                      className="w-4 h-4 flex items-center justify-center text-neutral-500 hover:text-black"
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-2.5 h-2.5" />
                    </button>
                    <Menu className="w-3 h-3 text-neutral-400" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLayer(layer.id, 'down');
                      }}
                      className="w-4 h-4 flex items-center justify-center text-neutral-500 hover:text-black"
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Rail matching video 00:04 & 00:39 */}
        <div className="w-11 shrink-0 bg-black/35 border-l border-white/10 flex flex-col items-center justify-center gap-2 py-2">
          <button
            type="button"
            onClick={onClearLayer}
            title="Clear layer"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <Eraser className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onInvert}
            title="Invert layer colors"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <Contrast className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onSelectTransformTool}
            title="Transform / Move"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <Move className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenFx}
            title="FX / Color Grade"
            className="w-8 h-8 rounded hover:bg-[#2B7FF7]/30 flex items-center justify-center text-xs font-extrabold tracking-tight"
          >
            FX
          </button>
          <button
            type="button"
            onClick={onFlipX}
            title="Flip layer horizontally"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <FlipHorizontal2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onFlipY}
            title="Flip layer vertically"
            className="w-8 h-8 rounded hover:bg-white/15 flex items-center justify-center"
          >
            <FlipVertical2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Controls matching video: Clipping | Alpha Lock | Blend Dropdown | 3 Bg Swatches | Opacity Slider */}
      <div className="p-2.5 bg-black/45 border-t border-white/10 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateLayer(activeLayer.id, { clipBelow: !activeLayer.clipBelow })}
            title="Clipping Mask"
            className={`w-9 h-8 rounded-md border flex items-center justify-center ${
              activeLayer.clipBelow
                ? 'bg-[#2B7FF7] border-[#2B7FF7] text-white'
                : 'bg-black/50 border-white/20 text-white/80'
            }`}
          >
            <CornerDownRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayer(activeLayer.id, { alphaLock: !activeLayer.alphaLock })}
            title="Alpha Lock"
            className={`w-9 h-8 rounded-md border flex items-center justify-center text-sm font-serif font-bold ${
              activeLayer.alphaLock
                ? 'bg-[#2B7FF7] border-[#2B7FF7] text-white'
                : 'bg-black/50 border-white/20 text-white/80'
            }`}
          >
            α
          </button>
          <select
            value={activeLayer.blendMode}
            onChange={(e) =>
              onUpdateLayer(activeLayer.id, { blendMode: e.target.value as BlendModeId })
            }
            className="flex-1 h-8 rounded-md bg-white text-[#111827] text-xs font-medium px-2 focus:outline-none"
          >
            {BLEND_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          {/* Background Swatches: White / Light Checker / Dark Checker */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeBg('white')}
              title="White paper"
              className={`w-6 h-6 rounded-sm bg-white border ${
                showPaperBg ? 'border-[#2B7FF7] ring-1 ring-[#2B7FF7]' : 'border-white/30'
              }`}
            />
            <button
              type="button"
              onClick={() => onChangeBg('light-checker')}
              title="Light transparent"
              className={`w-6 h-6 rounded-sm canvas-checkerboard-light border ${
                !showPaperBg && layerBg === 'light-checker'
                  ? 'border-[#2B7FF7] ring-1 ring-[#2B7FF7]'
                  : 'border-white/30'
              }`}
            />
            <button
              type="button"
              onClick={() => onChangeBg('dark-checker')}
              title="Dark transparent"
              className={`w-6 h-6 rounded-sm canvas-checkerboard border ${
                !showPaperBg && layerBg === 'dark-checker'
                  ? 'border-[#2B7FF7] ring-1 ring-[#2B7FF7]'
                  : 'border-white/30'
              }`}
            />
          </div>
        </div>

        {/* Opacity Slider */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono tabular-nums text-white/90 w-9">
            {Math.round(activeLayer.opacity * 100)}%
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(activeLayer.id, {
                opacity: Math.max(0, Number((activeLayer.opacity - 0.05).toFixed(2))),
              })
            }
            className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(activeLayer.opacity * 100)}
            onChange={(e) =>
              onUpdateLayer(activeLayer.id, { opacity: Number(e.target.value) / 100 })
            }
            className="ibis-slider-opacity flex-1"
          />
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(activeLayer.id, {
                opacity: Math.min(1, Number((activeLayer.opacity + 0.05).toFixed(2))),
              })
            }
            className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
