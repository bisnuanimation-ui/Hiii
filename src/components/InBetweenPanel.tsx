import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivePrinciple,
  AnimePencilPlan,
  AnimePencilStyle,
  InBetweenPlan,
  InBetweenRenderMode,
  OnlineProvider,
  TimelineFrame,
} from '../types/studio';
import { DISNEY_PRINCIPLES } from '../lib/principles';
import { RigPresetId } from '../lib/sampleRigs';
import {
  buildLocalAnimeInBetweenPlan,
  renderAnimePencilFrameToDataUrl,
} from '../lib/animePencilRenderer';
import {
  buildLocalInBetweenPlan,
  renderInBetweenFrames,
} from '../lib/interpolation';
import { safeParseJsonResponse } from '../lib/directApiVault';
import {
  AlertCircle,
  Check,
  Loader2,
  Pause,
  PenTool,
  Play,
  SlidersHorizontal,
  Upload,
  Wifi,
  WifiOff,
  ArrowRight,
  Lock,
  Unlock,
} from 'lucide-react';

interface InBetweenPanelProps {
  firstFrameUrl: string;
  lastFrameUrl: string;
  onChangeFirstFrame: (url: string) => void;
  onChangeLastFrame: (url: string) => void;
  onCaptureCurrentToSlot: (slot: 'first' | 'last') => void;
  onEditSlotInStudio: (slot: 'first' | 'last') => void;
  onLoadRigPreset: (preset: RigPresetId) => void;
  targetFrameCount: number;
  onChangeFrameCount: (count: number) => void;
  fps: number;
  onChangeFps: (fps: number) => void;
  principles: ActivePrinciple[];
  onChangePrinciples: (next: ActivePrinciple[]) => void;
  plan: InBetweenPlan | null;
  onlineProvider?: OnlineProvider;
  onApplyGeneratedSequence: (
    plan: InBetweenPlan,
    inBetweenFrames: TimelineFrame[]
  ) => void;
}

export function InBetweenPanel({
  firstFrameUrl,
  lastFrameUrl,
  onChangeFirstFrame,
  onChangeLastFrame,
  onCaptureCurrentToSlot,
  onEditSlotInStudio,
  onLoadRigPreset,
  targetFrameCount,
  onChangeFrameCount,
  fps,
  onChangeFps,
  principles,
  onChangePrinciples,
  plan,
  onlineProvider = 'gemini',
  onApplyGeneratedSequence,
}: InBetweenPanelProps) {
  const [engineMode, setEngineMode] = useState<'gemini' | 'local'>('gemini');
  const [renderMode, setRenderMode] = useState<InBetweenRenderMode>('anime-pencil');
  const [pencilStyle, setPencilStyle] = useState<AnimePencilStyle>('genga');
  const [preserveShape, setPreserveShape] = useState(true);
  const [motionNotes, setMotionNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localPreviewFrames, setLocalPreviewFrames] = useState<TimelineFrame[]>([]);
  const [activePlan, setActivePlan] = useState<InBetweenPlan | null>(plan);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);

  const fileInputFirstRef = useRef<HTMLInputElement | null>(null);
  const fileInputLastRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActivePlan(plan);
  }, [plan]);

  const previewSequence = useMemo<TimelineFrame[]>(() => {
    if (localPreviewFrames.length > 0) {
      return [
        { id: 'first', role: 'first', label: 'Key A', dataUrl: firstFrameUrl },
        ...localPreviewFrames,
        { id: 'last', role: 'last', label: 'Key B', dataUrl: lastFrameUrl },
      ];
    }
    return [
      { id: 'first', role: 'first', label: 'Key A', dataUrl: firstFrameUrl },
      { id: 'last', role: 'last', label: 'Key B', dataUrl: lastFrameUrl },
    ];
  }, [firstFrameUrl, lastFrameUrl, localPreviewFrames]);

  useEffect(() => {
    previewSequence.forEach((f) => {
      if (!f.dataUrl) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = f.dataUrl;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, [previewSequence]);

  useEffect(() => {
    if (!isPlaying || previewSequence.length < 2) return;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsedMs = 0;
    const frameMs = Math.max(16, 1000 / Math.max(1, fps));

    const tick = (now: number) => {
      elapsedMs += Math.min(200, Math.max(0, now - lastTime));
      lastTime = now;
      if (elapsedMs >= frameMs) {
        const steps = Math.floor(elapsedMs / frameMs);
        elapsedMs -= steps * frameMs;
        setPreviewIdx((i) => (i + steps) % previewSequence.length);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, fps, previewSequence.length]);

  const togglePrinciple = (id: string, defaultWeight: number) => {
    const exists = principles.find((p) => p.id === id);
    if (exists) {
      onChangePrinciples(principles.filter((p) => p.id !== id));
    } else {
      onChangePrinciples([...principles, { id, weight: defaultWeight }]);
    }
  };

  const setPrincipleWeight = (id: string, weight: number) => {
    onChangePrinciples(
      principles.map((p) => (p.id === id ? { ...p, weight } : p))
    );
  };

  const handleUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'first' | 'last'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a PNG, JPEG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (slot === 'first') onChangeFirstFrame(reader.result);
        else onChangeLastFrame(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMsg(null);

    try {
      if (renderMode === 'anime-pencil') {
        let animePlan: AnimePencilPlan;
        const cappedCount = Math.min(10, Math.max(2, targetFrameCount));

        if (engineMode === 'gemini' && navigator.onLine) {
          try {
            const res = await fetch('/api/inbetween/anime-pencil', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                provider: onlineProvider,
                firstFrame: firstFrameUrl,
                lastFrame: lastFrameUrl,
                frameCount: cappedCount,
                pencilStyle,
                motionNotes,
                principles,
                mode: 'inbetween',
              }),
            });
            const data = await safeParseJsonResponse<AnimePencilPlan & { error?: string }>(res);
            if (!res.ok) throw new Error(data.error || `Server returned ${res.status}`);
            animePlan = data as AnimePencilPlan;
          } catch {
            animePlan = await buildLocalAnimeInBetweenPlan(
              firstFrameUrl,
              lastFrameUrl,
              cappedCount,
              principles,
              pencilStyle,
              motionNotes
            );
          }
        } else {
          animePlan = await buildLocalAnimeInBetweenPlan(
            firstFrameUrl,
            lastFrameUrl,
            cappedCount,
            principles,
            pencilStyle,
            motionNotes
          );
        }

        const generated: TimelineFrame[] = animePlan.frames.map((af, idx) => ({
          id: `ap-${idx + 1}-${Date.now()}`,
          role: 'inbetween',
          label: `P${String(idx + 2).padStart(2, '0')}`,
          dataUrl: renderAnimePencilFrameToDataUrl(af, 960, 640, pencilStyle, false),
          param: {
            index: idx + 1,
            t: af.t,
            morphWeight: af.t,
            arcOffsetX: 0,
            arcOffsetY: 0,
            scaleX: 1,
            scaleY: 1,
            rotationDeg: af.pose?.head.tiltDeg ?? 0,
            skewX: 0,
            smear: af.pose?.smearArcs ? 0.35 : 0,
            secondaryLag: af.pose?.head.hairLagX ?? 0,
            note: af.note,
          },
        }));

        const synthPlan: InBetweenPlan = {
          engine: animePlan.engine,
          summary: animePlan.summary,
          detectedMotion: `Articulated Anime Pencil (${pencilStyle})`,
          arcControlPoint: { x: 0, y: -0.08 },
          frames: generated.map((g) => g.param!),
          principleBreakdown: [],
          recommendedPrinciples: animePlan.recommendedPrinciples,
        };

        setActivePlan(synthPlan);
        setLocalPreviewFrames(generated);
        setPreviewIdx(0);
        setIsPlaying(true);
        onApplyGeneratedSequence(synthPlan, generated);
        return;
      }

      let computedPlan: InBetweenPlan;

      if (engineMode === 'gemini' && navigator.onLine) {
        try {
          const res = await fetch('/api/inbetween/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: onlineProvider,
              firstFrame: firstFrameUrl,
              lastFrame: lastFrameUrl,
              frameCount: targetFrameCount,
              fps,
              preserveShape,
              motionNotes,
              principles,
            }),
          });
          const data = await safeParseJsonResponse<InBetweenPlan & { error?: string }>(res);
          if (!res.ok) throw new Error(data.error || `Server returned ${res.status}`);
          computedPlan = data as InBetweenPlan;
        } catch {
          computedPlan = buildLocalInBetweenPlan(
            targetFrameCount,
            principles,
            preserveShape
          );
        }
      } else {
        computedPlan = buildLocalInBetweenPlan(
          targetFrameCount,
          principles,
          preserveShape
        );
      }

      const urls = await renderInBetweenFrames(
        firstFrameUrl,
        lastFrameUrl,
        computedPlan,
        preserveShape
      );

      const generated: TimelineFrame[] = urls.map((url, idx) => ({
        id: `ib-${idx + 1}-${Date.now()}`,
        role: 'inbetween',
        label: `F${String(idx + 2).padStart(2, '0')}`,
        dataUrl: url,
        param: computedPlan.frames[idx],
      }));

      setActivePlan(computedPlan);
      setLocalPreviewFrames(generated);
      setPreviewIdx(0);
      setIsPlaying(true);
      onApplyGeneratedSequence(computedPlan, generated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed';
      setErrorMsg(msg);
    } finally {
      setGenerating(false);
    }
  };

  // SVG Timing & Arc preview curve based on current plan or live local math
  const curvePlan = useMemo(
    () =>
      activePlan && activePlan.frames.length === targetFrameCount
        ? activePlan
        : buildLocalInBetweenPlan(targetFrameCount, principles, preserveShape),
    [activePlan, targetFrameCount, principles, preserveShape]
  );

  const svgPoints = curvePlan.frames
    .map((f, i) => {
      const x = 18 + ((i + 1) / (curvePlan.frames.length + 1)) * 244;
      const y = 90 - f.t * 72;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const currentPreview = previewSequence[previewIdx] ?? previewSequence[0];

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#141519]">
      <div className="max-w-[1380px] mx-auto px-4 lg:px-6 py-6 grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Column: Keyframes, Preview, and Spacing Curve */}
        <section className="xl:col-span-7 flex flex-col gap-6">
          {/* Header & Engine Toggle */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2D36] pb-4">
            <div>
              <h1 className="font-[var(--font-display)] text-xl font-semibold text-[#F1F5F9] tracking-tight">
                Keyframe In-Betweening
              </h1>
              <p className="text-xs text-[#94A3B8] mt-1">
                Lock exact shapes across Key A and Key B with Disney&apos;s 12 Principles.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#1C1E24] border border-[#2A2D36] rounded-lg">
              <button
                type="button"
                onClick={() => setEngineMode('gemini')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  engineMode === 'gemini'
                    ? 'bg-[#3B82F6] text-white'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                {onlineProvider === 'claude'
                  ? 'Claude API'
                  : onlineProvider === 'openai'
                    ? 'OpenAI API'
                    : onlineProvider === 'custom'
                      ? 'Plot / Custom'
                      : 'Gemini API'}
              </button>
              <button
                type="button"
                onClick={() => setEngineMode('local')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  engineMode === 'local'
                    ? 'bg-[#2A2D36] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5" />
                Local Offline
              </button>
            </div>
          </div>

          {/* Starter Rigs quick strip */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs text-[#94A3B8]">Load starter keyframes:</span>
            <div className="flex items-center gap-2">
              {(
                [
                  { id: 'hopper', label: 'Jumping Character' },
                  { id: 'pendulum', label: 'Pendulum & Ribbon' },
                  { id: 'blank', label: 'Blank Canvas' },
                ] as const
              ).map((rig) => (
                <button
                  key={rig.id}
                  type="button"
                  onClick={() => {
                    onLoadRigPreset(rig.id);
                    setLocalPreviewFrames([]);
                    setActivePlan(null);
                  }}
                  className="px-2.5 py-1.5 text-xs rounded-md bg-[#1C1E24] hover:bg-[#262933] border border-[#2A2D36] text-[#CBD5E1] whitespace-nowrap"
                >
                  {rig.label}
                </button>
              ))}
            </div>
          </div>

          {/* First Frame & Last Frame Slots */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
            {[
              {
                slot: 'first' as const,
                title: 'First Frame · Key A',
                url: firstFrameUrl,
                inputRef: fileInputFirstRef,
                accent: 'text-[#F59E0B]',
              },
              {
                slot: 'last' as const,
                title: 'Last Frame · Key B',
                url: lastFrameUrl,
                inputRef: fileInputLastRef,
                accent: 'text-[#14B8A6]',
              },
            ].map((item) => (
              <div
                key={item.slot}
                className="bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-3 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold ${item.accent}`}>
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditSlotInStudio(item.slot)}
                    className="text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
                  >
                    Draw / Edit
                  </button>
                </div>

                <div className="w-full aspect-[3/2] bg-white rounded-lg overflow-hidden border border-[#2A2D36] relative">
                  <img
                    src={item.url}
                    alt={item.title}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => item.inputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#242730] hover:bg-[#2F333F] text-[#E2E8F0]"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Upload Image
                  </button>
                  <button
                    type="button"
                    onClick={() => onCaptureCurrentToSlot(item.slot)}
                    className="inline-flex items-center justify-center px-3 py-2 text-xs font-medium rounded-lg border border-[#2A2D36] hover:bg-[#242730] text-[#CBD5E1]"
                  >
                    Use Canvas
                  </button>
                  <input
                    ref={item.inputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleUpload(e, item.slot)}
                    className="hidden"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live Flipbook Preview + Spacing Curve */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7 bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-3 flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#F1F5F9]">Flipbook Preview</span>
                <span className="font-mono tabular-nums text-[#94A3B8]">
                  {currentPreview?.label} · {previewIdx + 1}/{previewSequence.length} · {fps} fps
                </span>
              </div>
              <div className="w-full aspect-[3/2] bg-white rounded-lg overflow-hidden border border-[#2A2D36]">
                {currentPreview && (
                  <img
                    src={currentPreview.dataUrl}
                    alt={currentPreview.label}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#242730] hover:bg-[#2F333F] text-[#F1F5F9] shrink-0"
                  aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, previewSequence.length - 1)}
                  value={Math.min(previewIdx, previewSequence.length - 1)}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setPreviewIdx(Number(e.target.value));
                  }}
                  className="studio-slider flex-1"
                />
              </div>
            </div>

            <div className="md:col-span-5 bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-3 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#F1F5F9]">Spacing &amp; Ease Curve</span>
                <span className="font-mono text-[11px] text-[#14B8A6]">
                  {curvePlan.engine === 'gemini-helium' ? 'Gemini' : 'Local'}
                </span>
              </div>
              <svg viewBox="0 0 280 108" className="w-full h-[112px] bg-[#141519] rounded-lg border border-[#2A2D36]">
                <line x1="18" y1="90" x2="262" y2="90" stroke="#2A2D36" strokeWidth="1" />
                <line x1="18" y1="18" x2="262" y2="18" stroke="#2A2D36" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="18" y1="90" x2="262" y2="18" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
                <polyline
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth="2.2"
                  points={`18,90 ${svgPoints} 262,18`}
                />
                {curvePlan.frames.map((f, i) => {
                  const x = 18 + ((i + 1) / (curvePlan.frames.length + 1)) * 244;
                  const y = 90 - f.t * 72;
                  return (
                    <circle
                      key={f.index}
                      cx={x}
                      cy={y}
                      r="3"
                      fill={i + 1 === previewIdx ? '#F59E0B' : '#14B8A6'}
                    />
                  );
                })}
              </svg>
              <div className="text-[11px] text-[#94A3B8] leading-snug">
                {activePlan?.detectedMotion ||
                  'Adjust principles on the right to reshape timing ticks, anticipation dip, and settle overshoot.'}
              </div>
            </div>
          </div>

          {/* Generated X-Sheet Strip */}
          {localPreviewFrames.length > 0 && (
            <div className="bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs text-[#E2E8F0]">
                  <span className="font-semibold">Generated In-Betweens</span>
                  <span className="text-[#64748B] mx-2">·</span>
                  <span className="font-mono tabular-nums text-[#94A3B8]">
                    {localPreviewFrames.length} frames
                  </span>
                </div>
                <span className="text-[11px] text-[#94A3B8]">
                  Synced to Studio timeline
                </span>
              </div>
              {activePlan?.summary && (
                <p className="text-xs text-[#94A3B8] leading-relaxed">{activePlan.summary}</p>
              )}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-[260px] overflow-y-auto studio-scroll pr-1">
                {localPreviewFrames.map((f, idx) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPreviewIdx(idx + 1);
                    }}
                    className={`text-left rounded-lg overflow-hidden border transition-colors bg-[#141519] ${
                      previewIdx === idx + 1
                        ? 'border-[#3B82F6]'
                        : 'border-[#2A2D36] hover:border-[#475569]'
                    }`}
                  >
                    <div className="aspect-[3/2] bg-white">
                      <img
                        src={f.dataUrl}
                        alt={f.label}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                        <span className="text-[#F1F5F9]">{f.label}</span>
                        <span className="text-[#94A3B8]">t={f.param?.t.toFixed(2)}</span>
                      </div>
                      <div className="text-[10px] text-[#64748B] truncate">
                        {f.param?.note}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Controls + Disney's 12 Principles */}
        <section className="xl:col-span-5 flex flex-col gap-4">
          <div className="bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F1F5F9]">
                <SlidersHorizontal className="w-4 h-4 text-[#3B82F6]" />
                Generation Settings
              </div>
              <button
                type="button"
                onClick={() => setPreserveShape((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                  preserveShape
                    ? 'border-[#14B8A6]/50 bg-[#14B8A6]/10 text-[#14B8A6]'
                    : 'border-[#2A2D36] text-[#94A3B8]'
                }`}
              >
                {preserveShape ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
                Shape Lock
              </button>
            </div>

            {/* Anime Pencil vs SDF Morph Toggle */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRenderMode('anime-pencil')}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-lg border inline-flex items-center justify-center gap-1.5 transition-colors ${
                    renderMode === 'anime-pencil'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#141519] border-[#2A2D36] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <PenTool className="w-3.5 h-3.5" />
                  Anime Pencil
                </button>
                <button
                  type="button"
                  onClick={() => setRenderMode('sdf-morph')}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                    renderMode === 'sdf-morph'
                      ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-sky-200'
                      : 'bg-[#141519] border-[#2A2D36] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  SDF Morph
                </button>
              </div>
              {renderMode === 'anime-pencil' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'genga', label: 'Genga' },
                      { id: 'douga', label: 'Douga' },
                      { id: 'rough-pencil', label: 'Rough' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setPencilStyle(st.id)}
                      className={`py-1.5 text-[11px] font-medium rounded-md border transition-colors ${
                        pencilStyle === st.id
                          ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                          : 'bg-[#141519] border-[#2A2D36] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Frame Count */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">In-Between Frame Count</span>
                <span className="font-mono tabular-nums text-[#F1F5F9]">
                  {targetFrameCount} frames (+2 keys)
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[4, 8, 12, 15, 24].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => onChangeFrameCount(count)}
                    className={`py-2 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                      targetFrameCount === count
                        ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                        : 'bg-[#141519] border-[#2A2D36] text-[#CBD5E1] hover:bg-[#242730]'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            {/* FPS */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Playback Rate</span>
                <span className="font-mono tabular-nums text-[#94A3B8]">{fps} fps</span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                step={2}
                value={fps}
                onChange={(e) => onChangeFps(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            {/* Optional Direction */}
            <div className="space-y-1.5">
              <label className="text-xs text-[#CBD5E1] block">
                Motion Direction (optional)
              </label>
              <input
                type="text"
                value={motionNotes}
                onChange={(e) => setMotionNotes(e.target.value)}
                placeholder="e.g. Snappy leap with soft ear lag on landing"
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141519] border border-[#2A2D36] text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <div className="space-y-1">
                  <p>{errorMsg}</p>
                  {engineMode === 'gemini' && (
                    <button
                      type="button"
                      onClick={() => setEngineMode('local')}
                      className="underline text-rose-100 font-medium"
                    >
                      Switch to Local Offline Engine
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="w-full h-11 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating {targetFrameCount} frames…
                </>
              ) : (
                <>
                  <span>
                    Generate {targetFrameCount} In-Betweens (
                    {engineMode === 'gemini' ? 'Gemini' : 'Local'})
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {/* Disney's 12 Principles Selector */}
          <div className="bg-[#1C1E24] border border-[#2A2D36] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F1F5F9]">
                Disney&apos;s 12 Principles
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                {principles.length}/12 active
              </span>
            </div>

            <div className="space-y-2 max-h-[460px] overflow-y-auto studio-scroll pr-1">
              {DISNEY_PRINCIPLES.map((p) => {
                const active = principles.find((item) => item.id === p.id);
                return (
                  <div
                    key={p.id}
                    className={`rounded-lg border p-2.5 transition-colors ${
                      active
                        ? 'bg-[#222631] border-[#3B82F6]/60'
                        : 'bg-[#17191F] border-[#262933] hover:border-[#373C4A]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePrinciple(p.id, p.defaultWeight)}
                      className="w-full flex items-start justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                            {p.number}
                          </span>
                          <span className="text-xs font-medium text-[#F1F5F9] truncate">
                            {p.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                          {p.description}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5 border ${
                          active
                            ? 'bg-[#3B82F6] border-[#3B82F6] text-white'
                            : 'border-[#333846] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </button>

                    {active && (
                      <div className="mt-2.5 flex items-center gap-2.5 pt-2 border-t border-[#2E3342]">
                        <span className="text-[10px] text-[#94A3B8] w-12">Strength</span>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={Math.round(active.weight * 100)}
                          onChange={(e) =>
                            setPrincipleWeight(p.id, Number(e.target.value) / 100)
                          }
                          className="studio-slider flex-1"
                        />
                        <span className="text-[11px] font-mono tabular-nums text-[#E2E8F0] w-9 text-right">
                          {Math.round(active.weight * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
