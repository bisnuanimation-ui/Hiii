import React, { useEffect, useRef, useState } from 'react';
import { ActivePrinciple } from '../types/studio';
import { DISNEY_PRINCIPLES } from '../lib/principles';
import { Check, Info, Sparkles } from 'lucide-react';

interface PrinciplesPanelProps {
  selected: ActivePrinciple[];
  onChangeSelected: (next: ActivePrinciple[]) => void;
  onApplyAndGoStudio: () => void;
}

const MAX_SELECT = 4;
const MIN_RECOMMENDED = 3;

export function PrinciplesPanel({
  selected,
  onChangeSelected,
  onApplyAndGoStudio,
}: PrinciplesPanelProps) {
  const [limitHint, setLimitHint] = useState('');
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const isSelected = (id: string) => selected.some((p) => p.id === id);
  const getWeight = (id: string) =>
    selected.find((p) => p.id === id)?.weight ??
    DISNEY_PRINCIPLES.find((d) => d.id === id)?.defaultWeight ??
    0.75;

  const togglePrinciple = (id: string) => {
    setLimitHint('');
    if (isSelected(id)) {
      if (selected.length <= 1) {
        setLimitHint('কমপক্ষে ১টি প্রিন্সিপাল সিলেক্ট রাখুন।');
        return;
      }
      onChangeSelected(selected.filter((p) => p.id !== id));
    } else {
      if (selected.length >= MAX_SELECT) {
        setLimitHint('একসাথে সর্বোচ্চ ৪টি প্রিন্সিপাল ব্যবহার করা যাবে — আগে একটি আনসিলেক্ট করুন।');
        return;
      }
      const def = DISNEY_PRINCIPLES.find((d) => d.id === id);
      onChangeSelected([...selected, { id, weight: def?.defaultWeight ?? 0.78 }]);
    }
  };

  const updateWeight = (id: string, weight: number) => {
    onChangeSelected(selected.map((p) => (p.id === id ? { ...p, weight } : p)));
  };

  // Live combined animation preview reflecting the exact 3–4 selected principles
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const has = (id: string) => selected.some((p) => p.id === id);
    const weightOf = (id: string) => selected.find((p) => p.id === id)?.weight ?? 0;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const period = has('timing') ? 1650 : 2100;
      const rawT = ((now - start) % period) / period;

      // Apply Slow In / Slow Out easing when selected
      let t = rawT < 0.5 ? rawT * 2 : (1 - rawT) * 2;
      if (has('slow_in_out')) {
        t = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      }

      // Anticipation dip near start
      let antOffset = 0;
      if (has('anticipation') && rawT < 0.14) {
        antOffset = Math.sin((rawT / 0.14) * Math.PI) * 14 * weightOf('anticipation');
      }

      const x = 44 + t * (w - 88);
      const arcLift = has('arcs') ? 58 + 20 * weightOf('exaggeration') : 16;
      const baseY = h - 28;
      const y = baseY - Math.sin(t * Math.PI) * arcLift + antOffset;

      let sx = 1;
      let sy = 1;
      if (has('squash_stretch')) {
        const contact = Math.max(0, 1 - Math.sin(t * Math.PI) * 2.4);
        const exag = has('exaggeration') ? 1.3 : 1;
        const amp = (0.28 * weightOf('squash_stretch') + 0.08) * exag;
        sx = 1 + contact * amp - (1 - contact) * amp * 0.4;
        sy = 1 / sx;
      }

      ctx.clearRect(0, 0, w, h);

      // Background staging spotlight
      if (has('staging')) {
        const grad = ctx.createRadialGradient(x, y, 8, x, h / 2, 110);
        grad.addColorStop(0, 'rgba(250, 204, 21, 0.24)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Baseline
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, baseY + 14);
      ctx.lineTo(w - 20, baseY + 14);
      ctx.stroke();

      // Dashed Arc trail
      if (has('arcs')) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const px = 44 + u * (w - 88);
          const py = baseY - Math.sin(u * Math.PI) * arcLift;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Follow-through trailing scarf/tail dots
      if (has('follow_through') || has('secondary_action')) {
        const dir = rawT < 0.5 ? -1 : 1;
        for (let k = 1; k <= 4; k++) {
          const lagX = x + dir * k * 14;
          const lagY = y + Math.sin(now * 0.012 + k) * 4;
          ctx.fillStyle = `rgba(244, 63, 94, ${0.5 - k * 0.1})`;
          ctx.beginPath();
          ctx.arc(lagX, lagY, Math.max(4, 12 - k * 2), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Main animated ball
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      ctx.fillStyle = has('appeal') ? '#38BDF8' : '#EF4444';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [selected]);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#141519] text-white p-3 sm:p-5 space-y-4">
      {/* Top Active 3–4 Combination Preview Showcase */}
      <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 flex flex-col lg:flex-row gap-4 items-stretch">
        <div className="flex-1 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <span>12 Principles of Animation</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                    selected.length >= MIN_RECOMMENDED
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  {selected.length} / {MAX_SELECT} Active
                </span>
              </h2>
              <p className="text-xs text-white/65 mt-0.5">
                একসাথে ৩–৪টি প্রিন্সিপাল সিলেক্ট করুন — AI Director ও ইন-বিটুইন ইঞ্জিন সরাসরি এগুলো মেনে অ্যানিমেট করবে।
              </p>
            </div>
            <button
              type="button"
              onClick={onApplyAndGoStudio}
              className="px-3.5 py-2 rounded-xl bg-[#2B7FF7] hover:bg-[#1D6FE0] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Apply to Studio
            </button>
          </div>

          {limitHint && (
            <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs flex items-center gap-2">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>{limitHint}</span>
            </div>
          )}

          {/* Selected 3–4 Thumbnail Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {selected.map((item) => {
              const def = DISNEY_PRINCIPLES.find((d) => d.id === item.id);
              if (!def) return null;
              return (
                <div
                  key={item.id}
                  className="shrink-0 w-[132px] rounded-xl bg-black/35 border border-[#2B7FF7]/60 p-2 space-y-1.5"
                >
                  <div
                    className="w-full aspect-square rounded-lg bg-white border border-black/10"
                    style={{
                      backgroundImage: `url(${def.sheetUrl})`,
                      backgroundSize: '200% 200%',
                      backgroundPosition: def.quadPos,
                      backgroundRepeat: 'no-repeat',
                    }}
                  />
                  <div className="text-[11px] font-semibold truncate">{def.bnLabel || def.label}</div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={Math.round(item.weight * 100)}
                      onChange={(e) => updateWeight(item.id, Number(e.target.value) / 100)}
                      className="ibis-slider flex-1"
                    />
                    <span className="text-[10px] font-mono tabular-nums text-white/75 w-7 text-right">
                      {Math.round(item.weight * 100)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Combined Motion Canvas */}
        <div className="lg:w-[300px] shrink-0 rounded-xl bg-[#0F1117] border border-white/10 p-3 flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-white/70 mb-1">
            Combined Live Preview ({selected.length})
          </div>
          <canvas
            ref={previewCanvasRef}
            width={276}
            height={146}
            className="w-full h-[146px] rounded-lg bg-[#0A0C10]"
          />
          <div className="text-[10px] text-white/50 mt-1.5 truncate">
            {selected
              .map((s) => DISNEY_PRINCIPLES.find((d) => d.id === s.id)?.shortLabel)
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>

      {/* All 12 Principles Illustrated Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {DISNEY_PRINCIPLES.map((p) => {
          const active = isSelected(p.id);
          const weight = getWeight(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => togglePrinciple(p.id)}
              className={`group rounded-2xl overflow-hidden text-left border transition-all flex flex-col ${
                active
                  ? 'bg-[#2B7FF7]/18 border-[#2B7FF7] ring-2 ring-[#2B7FF7]/50'
                  : 'bg-[#1C1E24] border-white/10 hover:border-white/30'
              }`}
            >
              <div className="relative w-full aspect-square bg-white overflow-hidden">
                <div
                  className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
                  style={{
                    backgroundImage: `url(${p.sheetUrl})`,
                    backgroundSize: '200% 200%',
                    backgroundPosition: p.quadPos,
                    backgroundRepeat: 'no-repeat',
                  }}
                />
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono">
                  {p.number}
                </span>
                <div
                  className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                    active ? 'bg-[#2B7FF7] text-white' : 'bg-black/45 text-white/60'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </div>
              <div className="p-2.5 flex-1 flex flex-col gap-0.5">
                <div className="text-xs font-bold leading-snug">{p.bnLabel || p.label}</div>
                <div className="text-[10px] text-white/60 leading-tight">{p.label}</div>
                {active && (
                  <div className="text-[10px] font-mono text-[#60A5FA] mt-auto pt-1">
                    Strength: {Math.round(weight * 100)}%
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
