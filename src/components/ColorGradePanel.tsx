import React, { useEffect, useRef, useState } from 'react';
import { ColorGradeSettings } from '../types/studio';
import { DEFAULT_GRADE, GRADE_PRESETS } from '../lib/principles';
import { GPUColorGrader } from '../lib/webglGrade';
import { loadImage } from '../lib/interpolation';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../lib/sampleRigs';
import { Download, RotateCcw } from 'lucide-react';

interface ColorGradePanelProps {
  frameDataUrl: string;
  frameLabel: string;
  grade: ColorGradeSettings;
  onChangeGrade: (next: ColorGradeSettings) => void;
}

interface ColorWheelProps {
  label: string;
  value: { x: number; y: number };
  onChange: (next: { x: number; y: number }) => void;
}

function ColorWheel({ label, value, onChange }: ColorWheelProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const r = rect.width / 2;
    let nx = (clientX - (rect.left + r)) / r;
    let ny = (clientY - (rect.top + r)) / r;
    const dist = Math.hypot(nx, ny);
    if (dist > 1) {
      nx /= dist;
      ny /= dist;
    }
    onChange({ x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) });
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={wheelRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onDoubleClick={() => onChange({ x: 0, y: 0 })}
        className="relative w-24 h-24 rounded-full border border-[#333846] cursor-crosshair touch-none shadow-inner"
        style={{
          background:
            'radial-gradient(circle, rgba(128,128,128,0.85) 0%, rgba(128,128,128,0.1) 60%, transparent 100%), conic-gradient(from 90deg, #ef4444, #f59e0b, #10b981, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
        }}
      >
        <div
          className="pointer-events-none absolute w-3.5 h-3.5 rounded-full bg-white border-2 border-[#141519] shadow"
          style={{
            left: `${50 + value.x * 42}%`,
            top: `${50 + value.y * 42}%`,
            transform: 'translate(-50%, -50%)',
          }}
        />
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
        <span className="font-medium text-[#E2E8F0]">{label}</span>
        <button
          type="button"
          onClick={() => onChange({ x: 0, y: 0 })}
          className="text-[#64748B] hover:text-[#CBD5E1] text-[10px]"
          title={`Reset ${label}`}
        >
          Reset
        </button>
      </div>
    </div>
  );
}

export function ColorGradePanel({
  frameDataUrl,
  frameLabel,
  grade,
  onChangeGrade,
}: ColorGradePanelProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const histCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const graderRef = useRef<GPUColorGrader | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [splitPos, setSplitPos] = useState(0);
  const [gpuActive, setGpuActive] = useState(true);
  const [sourceReady, setSourceReady] = useState(false);

  // Build white-backed source canvas so color grading reflects true cel colors
  useEffect(() => {
    let active = true;
    loadImage(frameDataUrl)
      .then((img) => {
        if (!active) return;
        const c = document.createElement('canvas');
        c.width = CANVAS_WIDTH;
        c.height = CANVAS_HEIGHT;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        sourceCanvasRef.current = c;
        setSourceReady(true);
      })
      .catch(() => setSourceReady(false));
    return () => {
      active = false;
    };
  }, [frameDataUrl]);

  // Initialize WebGL GPU shader pipeline
  useEffect(() => {
    if (!glCanvasRef.current) return;
    if (!graderRef.current) {
      graderRef.current = new GPUColorGrader(glCanvasRef.current);
      setGpuActive(graderRef.current.isGPUActive());
    }
  }, []);

  // Re-render GPU shader & live RGB histogram whenever parameters change
  useEffect(() => {
    if (!sourceReady || !sourceCanvasRef.current || !graderRef.current) return;
    graderRef.current.render(sourceCanvasRef.current, grade, splitPos);
    if (histCanvasRef.current) {
      graderRef.current.computeHistogram(histCanvasRef.current);
    }
  }, [grade, splitPos, sourceReady, frameDataUrl]);

  const update = <K extends keyof ColorGradeSettings>(
    key: K,
    value: ColorGradeSettings[K]
  ) => {
    onChangeGrade({ ...grade, [key]: value });
  };

  const handleExportGraded = () => {
    if (!glCanvasRef.current || !sourceCanvasRef.current || !graderRef.current) return;
    graderRef.current.render(sourceCanvasRef.current, grade, 0);
    const url = glCanvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `komaflow-graded-${frameLabel.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
    if (splitPos > 0) {
      graderRef.current.render(sourceCanvasRef.current, grade, splitPos);
    }
  };

  const sliders: Array<{
    key: Exclude<keyof ColorGradeSettings, 'lift' | 'gamma' | 'gain'>;
    label: string;
    min: number;
    max: number;
  }> = [
    { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
    { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
    { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
    { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
    { key: 'vibrance', label: 'Vibrance', min: -100, max: 100 },
    { key: 'temperature', label: 'Temperature', min: -100, max: 100 },
    { key: 'tint', label: 'Tint', min: -100, max: 100 },
    { key: 'hueShift', label: 'Hue Shift', min: -180, max: 180 },
    { key: 'glow', label: 'Soft Glow', min: 0, max: 100 },
    { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
    { key: 'sharpness', label: 'Crisp Ink', min: 0, max: 100 },
  ];

  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden bg-[#141519]">
      {/* Live WebGL Viewport */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 lg:p-8 min-h-[280px] relative">
        <div className="w-full max-w-4xl flex items-center justify-between mb-3 text-xs text-[#94A3B8]">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#F1F5F9]">Color Grade Preview</span>
            <span aria-hidden="true">·</span>
            <span>{frameLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{gpuActive ? 'WebGL GPU' : '2D Fallback'}</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] flex items-center gap-2">
              <span>Split Compare</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(splitPos * 100)}
                onChange={(e) => setSplitPos(Number(e.target.value) / 100)}
                className="studio-slider w-24"
              />
            </label>
          </div>
        </div>

        <div
          className="relative w-full max-w-4xl shadow-[0_24px_70px_rgba(0,0,0,0.6)] ring-1 ring-white/10 bg-white overflow-hidden"
          style={{ aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}` }}
        >
          <canvas
            ref={glCanvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            className="w-full h-full block"
          />
          {splitPos > 0 && splitPos < 1 && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/90 shadow"
              style={{ left: `${splitPos * 100}%` }}
            >
              <span className="absolute top-3 -left-14 text-[10px] font-mono text-white bg-black/60 px-1.5 py-0.5 rounded">
                Original
              </span>
              <span className="absolute top-3 left-2 text-[10px] font-mono text-white bg-black/60 px-1.5 py-0.5 rounded">
                Graded
              </span>
            </div>
          )}
        </div>

        {/* Presets Row */}
        <div className="w-full max-w-4xl mt-4 flex items-center gap-2 overflow-x-auto pb-1 studio-scroll">
          {GRADE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeGrade({ ...DEFAULT_GRADE, ...preset.settings })}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1C1E24] hover:bg-[#262933] border border-[#2A2D36] text-[#E2E8F0] whitespace-nowrap shrink-0 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Right Grading Controls */}
      <aside className="w-full lg:w-[360px] shrink-0 bg-[#1C1E24] border-t lg:border-t-0 lg:border-l border-[#2A2D36] flex flex-col max-h-[50vh] lg:max-h-full overflow-y-auto studio-scroll">
        <div className="p-4 border-b border-[#2A2D36] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F1F5F9]">Studio Color Pipeline</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onChangeGrade({ ...DEFAULT_GRADE });
                setSplitPos(0);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#262933]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleExportGraded}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#3B82F6] hover:bg-[#2563EB] text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Save PNG
            </button>
          </div>
        </div>

        {/* Live RGB Histogram */}
        <div className="p-4 border-b border-[#2A2D36]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-[#CBD5E1]">RGB Waveform Histogram</span>
            <span className="text-[11px] font-mono text-[#64748B] tabular-nums">Live</span>
          </div>
          <canvas
            ref={histCanvasRef}
            width={320}
            height={72}
            className="w-full h-[72px] rounded-md bg-[#111216] border border-[#2A2D36]"
          />
        </div>

        {/* 3-Way Color Balance Wheels */}
        <div className="p-4 border-b border-[#2A2D36]">
          <div className="text-xs font-medium text-[#CBD5E1] mb-3">3-Way Color Wheels</div>
          <div className="grid grid-cols-3 gap-2">
            <ColorWheel
              label="Shadows"
              value={grade.lift}
              onChange={(lift) => update('lift', lift)}
            />
            <ColorWheel
              label="Midtones"
              value={grade.gamma}
              onChange={(gamma) => update('gamma', gamma)}
            />
            <ColorWheel
              label="Highlights"
              value={grade.gain}
              onChange={(gain) => update('gain', gain)}
            />
          </div>
        </div>

        {/* Primary & Secondary Sliders */}
        <div className="p-4 space-y-3.5">
          {sliders.map((s) => (
            <div key={s.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">{s.label}</span>
                <span className="font-mono tabular-nums text-[#94A3B8]">
                  {grade[s.key] > 0 ? `+${grade[s.key]}` : grade[s.key]}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={grade[s.key]}
                onChange={(e) => update(s.key, Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
