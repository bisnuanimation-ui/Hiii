import React, { useState } from 'react';
import { TimelineFrame } from '../types/studio';
import { Loader2, PaintBucket, Sparkles, X } from 'lucide-react';

export type AutoColorScope = 'forward' | 'all' | 'backward';

interface AutoColorModalProps {
  frames: TimelineFrame[];
  activeFrameIdx: number;
  running: boolean;
  progress: { done: number; total: number; frameIdx: number } | null;
  onRun: (opts: {
    referenceIndex: number;
    scope: AutoColorScope;
    lineThreshold: number;
    bleedPx: number;
    skipAlreadyColored: boolean;
    separateColorLayer: boolean;
  }) => void;
  onClose: () => void;
}

export function AutoColorModal({
  frames,
  activeFrameIdx,
  running,
  progress,
  onRun,
  onClose,
}: AutoColorModalProps) {
  const [referenceIndex, setReferenceIndex] = useState(activeFrameIdx);
  const [scope, setScope] = useState<AutoColorScope>('forward');
  const [lineThreshold, setLineThreshold] = useState(68);
  const [bleedPx, setBleedPx] = useState(1);
  const [skipAlreadyColored, setSkipAlreadyColored] = useState(true);
  const [separateColorLayer, setSeparateColorLayer] = useState(true);

  const targetCount = frames.filter((f, idx) => {
    if (idx === referenceIndex || !f.dataUrl) return false;
    if (scope === 'forward') return idx > referenceIndex;
    if (scope === 'backward') return idx < referenceIndex;
    return true;
  }).length;

  return (
    <div className="fixed inset-0 z-[125] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-white/15 text-white shadow-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-[#141519] flex items-center justify-center shrink-0">
              <PaintBucket className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">Auto-Color Frames (Offline)</h3>
              <p className="text-[10px] text-white/55">
                ১টি ফ্রেম কালার করুন — বাকি ফ্রেমে নিজে থেকেই অফলাইনে রঙ বসে যাবে
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/65 hover:text-white disabled:opacity-40"
            aria-label="Close auto color dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Reference Frame Picker */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-white/65">
              Reference Colored Frame (যে ফ্রেমে রঙ করেছেন)
            </label>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 studio-scroll">
              {frames.map((f, idx) => {
                const selected = idx === referenceIndex;
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={!f.dataUrl || running}
                    onClick={() => setReferenceIndex(idx)}
                    className={`shrink-0 w-12 rounded-lg overflow-hidden border transition-all disabled:opacity-35 ${
                      selected
                        ? 'border-amber-400 ring-2 ring-amber-400/60 scale-[1.03]'
                        : 'border-white/15 hover:border-white/35'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-white flex items-center justify-center">
                      {f.dataUrl ? (
                        <img
                          src={f.dataUrl}
                          alt={`F${idx + 1}`}
                          className="w-full h-full object-contain pointer-events-none"
                        />
                      ) : (
                        <span className="text-[9px] text-neutral-400">Empty</span>
                      )}
                    </div>
                    <div
                      className={`text-[9px] font-mono text-center py-0.5 ${
                        selected ? 'bg-amber-400 text-[#141519] font-bold' : 'bg-black/60 text-white/80'
                      }`}
                    >
                      F{idx + 1}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scope */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-white/65">
              Apply To
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'forward', label: `F${referenceIndex + 1} → End` },
                  { id: 'all', label: 'All Frames' },
                  { id: 'backward', label: `Start ← F${referenceIndex + 1}` },
                ] as Array<{ id: AutoColorScope; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={running}
                  onClick={() => setScope(item.id)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                    scope === item.id
                      ? 'bg-[#2B7FF7]/25 border-[#2B7FF7] text-sky-200'
                      : 'bg-black/25 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-2">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/10 cursor-pointer text-xs">
              <span className="text-white/85">আলাদা <span className="font-mono text-amber-300">Auto Color</span> লেয়ারে রঙ বসাও (লাইন নিরাপদ থাকবে)</span>
              <input
                type="checkbox"
                checked={separateColorLayer}
                disabled={running}
                onChange={(e) => setSeparateColorLayer(e.target.checked)}
                className="rounded border-white/30"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/10 cursor-pointer text-xs">
              <span className="text-white/85">আগে রঙ করা অংশ অপরিবর্তিত রাখো</span>
              <input
                type="checkbox"
                checked={skipAlreadyColored}
                disabled={running}
                onChange={(e) => setSkipAlreadyColored(e.target.checked)}
                className="rounded border-white/30"
              />
            </label>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-white/65">Line Sensitivity</span>
                <span className="font-mono text-amber-300">{lineThreshold}</span>
              </div>
              <input
                type="range"
                min={25}
                max={125}
                value={lineThreshold}
                disabled={running}
                onChange={(e) => setLineThreshold(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-white/65">Under-Line Bleed</span>
                <span className="font-mono text-amber-300">{bleedPx}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                value={bleedPx}
                disabled={running}
                onChange={(e) => setBleedPx(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          </div>

          {/* Progress */}
          {running && progress && (
            <div className="p-2.5 rounded-xl bg-amber-400/15 border border-amber-400/35 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-amber-200">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Coloring F{progress.frameIdx + 1}...
                </span>
                <span className="font-mono">
                  {progress.done}/{progress.total}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={running || targetCount === 0 || !frames[referenceIndex]?.dataUrl}
            onClick={() =>
              onRun({
                referenceIndex,
                scope,
                lineThreshold,
                bleedPx,
                skipAlreadyColored,
                separateColorLayer,
              })
            }
            className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-[#141519] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {running
              ? 'Auto-Coloring...'
              : targetCount === 0
                ? 'কোনো খালি টার্গেট ফ্রেম নেই'
                : `Auto-Color ${targetCount} Frames (100% Offline)`}
          </button>
        </div>
      </div>
    </div>
  );
}
