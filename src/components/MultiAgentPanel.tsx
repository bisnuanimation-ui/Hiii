import React, { useEffect, useRef, useState } from 'react';
import {
  ActivePrinciple,
  AgentTaskCard,
  AnimePencilStyle,
  MultiAgentPlan,
  OnlineProvider,
  TimelineFrame,
} from '../types/studio';
import {
  createInitialAgentCards,
  runMultiAgentFrameStudio,
} from '../lib/multiAgentStudio';
import type { ApiRoutingMode, DirectVaultConfig } from '../lib/directApiVault';
import {
  CheckCircle2,
  Clapperboard,
  Eye,
  Layers,
  Loader2,
  Pause,
  PenTool,
  Play,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';

interface MultiAgentPanelProps {
  existingCanvasUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  fps: number;
  onlineProvider: OnlineProvider;
  routingMode: ApiRoutingMode;
  directConfig: DirectVaultConfig | null;
  principles: ActivePrinciple[];
  onApplyFramesToTimeline: (frames: TimelineFrame[], summary: string) => void;
}

const PROMPT_PRESETS = [
  { label: 'তলোয়ার স্ল্যাশ', text: 'তলোয়ার দিয়ে সামনে ডাইনামিক স্ল্যাশ করো' },
  { label: 'ম্যাজিক বিস্ফোরণ', text: 'দুই হাত দিয়ে জাদুর এনার্জি অর্ব তৈরি করে বিস্ফোরণ করো' },
  { label: 'জাম্প ও ল্যান্ডিং', text: 'নিচে বসে জোরে লাফ দিয়ে বাতাসে উঠে স্মুথ ল্যান্ড করো' },
  { label: 'অ্যাকশন পাঞ্চ', text: 'পেছনে টেনে জোরে ঘুষি মেরে শকওয়েভ তৈরি করো' },
  { label: 'রান সাইকেল', text: 'দ্রুত দৌড়ানোর রান সাইকেল বানাও চুল ও কোট উড়িয়ে' },
  { label: 'বৃষ্টি ও ছাতা', text: 'বৃষ্টির মধ্যে ছাতা ধরে হাত নাড়িয়ে হাসো' },
];

export function MultiAgentPanel({
  existingCanvasUrl,
  canvasWidth,
  canvasHeight,
  fps,
  onlineProvider,
  routingMode,
  directConfig,
  principles,
  onApplyFramesToTimeline,
}: MultiAgentPanelProps) {
  const [prompt, setPrompt] = useState('তলোয়ার দিয়ে সামনে ডাইনামিক স্ল্যাশ করো');
  const [frameCount, setFrameCount] = useState(9);
  const [pencilStyle, setPencilStyle] = useState<AnimePencilStyle>('genga');
  const [lineBoil, setLineBoil] = useState(1.0);
  const [inspectCanvas, setInspectCanvas] = useState(true);
  const [engineMode, setEngineMode] = useState<'auto' | 'online' | 'offline'>('auto');

  const [agents, setAgents] = useState<AgentTaskCard[]>(() => createInitialAgentCards());
  const [running, setRunning] = useState(false);
  const [resultPlan, setResultPlan] = useState<MultiAgentPlan | null>(null);
  const [frames, setFrames] = useState<TimelineFrame[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const rafRef = useRef<number>(0);

  // Pre-decode frames for buttery smooth playback
  useEffect(() => {
    frames.forEach((f) => {
      if (!f.dataUrl) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = f.dataUrl;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, [frames]);

  // Smooth requestAnimationFrame preview loop
  useEffect(() => {
    if (!isPlaying || frames.length < 2) return;
    let lastTime = performance.now();
    let elapsed = 0;
    const frameMs = Math.max(16, 1000 / Math.max(1, fps));

    const tick = (now: number) => {
      elapsed += Math.min(200, Math.max(0, now - lastTime));
      lastTime = now;
      if (elapsed >= frameMs) {
        const steps = Math.floor(elapsed / frameMs);
        elapsed -= steps * frameMs;
        setPreviewIdx((i) => (i + steps) % frames.length);
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafRef.current);
  }, [isPlaying, fps, frames.length]);

  const handleRunAgents = async () => {
    if (running || !prompt.trim()) return;
    setRunning(true);
    setIsPlaying(false);
    setErrorMsg(null);
    setResultPlan(null);
    setFrames([]);
    setPreviewIdx(0);

    try {
      const { plan, frames: generated } = await runMultiAgentFrameStudio(
        {
          prompt: prompt.trim(),
          frameCount,
          pencilStyle,
          lineBoil,
          inspectCanvas,
          existingCanvasUrl,
          width: canvasWidth || 960,
          height: canvasHeight || 540,
          fps,
          engineMode,
          onlineProvider,
          routingMode,
          directConfig,
          principles,
        },
        (updated) => setAgents(updated)
      );
      setResultPlan(plan);
      setFrames(generated);
      setPreviewIdx(0);
      setIsPlaying(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'এজেন্ট স্টুডিও চালাতে সমস্যা হয়েছে।');
    } finally {
      setRunning(false);
    }
  };

  const activeFrame = frames[previewIdx] ?? null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#141519] text-white p-4 sm:p-5">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Header Card */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/30 to-sky-500/30 border border-sky-400/35 flex items-center justify-center shrink-0">
                <Users className="w-4.5 h-4.5 text-sky-300" />
              </div>
              <div>
                <h2 className="text-sm font-bold leading-tight">
                  12-Agent Hand-Drawn Frame Studio
                </h2>
                <p className="text-[11px] text-white/60">
                  ১২টি এজেন্ট মিলে বর্তমান ক্যানভাস স্ক্যান করে কি-ফ্রেম ও মাঝের প্রতিটি ফ্রেম আলাদা করে হাতে-আঁকা পেন্সিল স্টাইলে তৈরি করবে
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-violet-500/20 border border-violet-400/35 text-[10px] font-mono text-violet-200">
              {frameCount} Unique Frames
            </span>
          </div>

          {/* Prompt Box */}
          <div className="space-y-2">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="যেকোনো দৃশ্য বা অ্যাকশন লিখুন (বাংলা বা ইংরেজিতে)…"
              className="w-full px-3 py-2.5 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:ring-1 focus:ring-[#2B7FF7] resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setPrompt(preset.text)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] text-white/80 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 space-y-1">
              <div className="text-[10px] text-white/55 flex items-center justify-between">
                <span>Frames</span>
                <span className="font-mono text-white/90">{frameCount}f</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[7, 9, 12].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFrameCount(n)}
                    className={`py-1 rounded-lg text-[10px] font-bold ${
                      frameCount === n
                        ? 'bg-[#2B7FF7] text-white'
                        : 'bg-white/5 text-white/65 hover:bg-white/15'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 space-y-1">
              <div className="text-[10px] text-white/55">Pencil Style</div>
              <div className="grid grid-cols-3 gap-1">
                {(['genga', 'douga', 'rough-pencil'] as AnimePencilStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPencilStyle(st)}
                    className={`py-1 rounded-lg text-[9px] font-bold uppercase ${
                      pencilStyle === st
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                        : 'bg-white/5 text-white/60 hover:bg-white/15'
                    }`}
                  >
                    {st === 'rough-pencil' ? 'Rough' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 space-y-1">
              <div className="text-[10px] text-white/55 flex items-center justify-between">
                <span>Line Boil</span>
                <span className="font-mono text-white/90">{lineBoil.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.2}
                value={lineBoil}
                onChange={(e) => setLineBoil(Number(e.target.value))}
                className="w-full accent-[#2B7FF7]"
              />
            </div>

            <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 space-y-1">
              <div className="text-[10px] text-white/55">Engine Mode</div>
              <div className="grid grid-cols-3 gap-1">
                {(['auto', 'online', 'offline'] as const).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEngineMode(em)}
                    className={`py-1 rounded-lg text-[9px] font-bold uppercase ${
                      engineMode === em
                        ? 'bg-violet-500/30 text-violet-200 border border-violet-400/40'
                        : 'bg-white/5 text-white/60 hover:bg-white/15'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-[11px] text-white/80 cursor-pointer">
              <input
                type="checkbox"
                checked={inspectCanvas}
                onChange={(e) => setInspectCanvas(e.target.checked)}
                className="rounded border-white/30"
              />
              <Eye className="w-3.5 h-3.5 text-sky-300" />
              আগে বর্তমান ক্যানভাস স্ক্যান করে কনসিস্টেন্সি রাখো
            </label>

            <button
              type="button"
              disabled={running || !prompt.trim()}
              onClick={() => void handleRunAgents()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2B7FF7] to-violet-500 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg"
            >
              {running ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  12 Agents Drawing…
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  Run All 12 Agents
                </>
              )}
            </button>
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-[11px] text-rose-200">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Live Preview Player (appears once frames are drawn) */}
        {frames.length > 0 && (
          <div className="rounded-2xl bg-[#1C1E24] border border-emerald-400/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clapperboard className="w-4 h-4 text-emerald-300" />
                <span className="text-xs font-bold">
                  Live Frame-by-Frame Preview ({frames.length} Hand-Drawn Frames)
                </span>
                {resultPlan && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-sky-200">
                    {resultPlan.engine}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onApplyFramesToTimeline(
                      frames,
                      resultPlan?.sceneSummary || '12-Agent Hand-Drawn Sequence'
                    )
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Apply All Frames to Timeline
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-3 items-start">
              <div className="rounded-xl overflow-hidden bg-white border border-white/15 aspect-video flex items-center justify-center relative">
                {activeFrame?.dataUrl && (
                  <img
                    src={activeFrame.dataUrl}
                    alt={activeFrame.label}
                    className="w-full h-full object-contain"
                  />
                )}
                <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-mono text-white">
                  F{String(previewIdx + 1).padStart(2, '0')} / {frames.length} · {activeFrame?.label}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] uppercase tracking-wide text-white/55 font-semibold">
                  All Individually Drawn Frames
                </div>
                <div className="grid grid-cols-3 gap-1.5 max-h-56 overflow-y-auto studio-scroll pr-0.5">
                  {frames.map((f, idx) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setPreviewIdx(idx);
                      }}
                      className={`rounded-lg overflow-hidden border transition-all bg-white ${
                        idx === previewIdx
                          ? 'border-[#2B7FF7] ring-2 ring-[#2B7FF7]/60'
                          : 'border-white/15 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={f.dataUrl} alt={f.label} className="w-full aspect-video object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {resultPlan && (
              <p className="text-[11px] text-white/75 bg-black/25 rounded-xl px-3 py-2 border border-white/10">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 inline mr-1.5" />
                {resultPlan.sceneSummary}
              </p>
            )}
          </div>
        )}

        {/* 12-Agent Assignment Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white/85 flex items-center gap-1.5">
              <PenTool className="w-3.5 h-3.5 text-sky-300" />
              12-Agent Production Pipeline
            </span>
            <span className="text-[10px] font-mono text-white/50">
              {agents.filter((a) => a.status === 'done').length}/12 Completed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {agents.map((ag) => (
              <div
                key={ag.id}
                className={`rounded-xl border p-3 transition-all flex gap-2.5 items-start ${
                  ag.status === 'working'
                    ? 'bg-[#2B7FF7]/15 border-[#2B7FF7]'
                    : ag.status === 'done'
                      ? 'bg-[#1C1E24] border-emerald-400/35'
                      : 'bg-[#1C1E24]/70 border-white/10'
                }`}
              >
                <div className="w-7 h-7 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center text-[10px] font-mono font-bold shrink-0">
                  {ag.status === 'working' ? (
                    <Loader2 className="w-3.5 h-3.5 text-sky-300 animate-spin" />
                  ) : ag.status === 'done' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  ) : (
                    String(ag.number).padStart(2, '0')
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold truncate">{ag.name}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/75 shrink-0">
                      {ag.assignedFrames}
                    </span>
                  </div>
                  <div className="text-[10px] text-sky-200/80">{ag.roleBn}</div>
                  <div className="text-[10px] text-white/55 leading-snug line-clamp-2">
                    {ag.detail}
                  </div>
                </div>

                {ag.previewUrl && (
                  <div className="w-14 aspect-video rounded-md overflow-hidden bg-white border border-white/20 shrink-0">
                    <img src={ag.previewUrl} alt={ag.name} className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
