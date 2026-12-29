import React, { useState } from 'react';
import { ColorGradeSettings, TimelineFrame } from '../types/studio';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../lib/sampleRigs';
import { loadImage } from '../lib/interpolation';
import { Download, Film, Grid, Image as ImageIcon, Loader2, X } from 'lucide-react';

interface ExportModalProps {
  frames: TimelineFrame[];
  activeFrame: TimelineFrame;
  fps: number;
  grade: ColorGradeSettings;
  onClose: () => void;
}

export function ExportModal({
  frames,
  activeFrame,
  fps,
  grade,
  onClose,
}: ExportModalProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const exportCurrentPng = () => {
    const a = document.createElement('a');
    a.href = activeFrame.dataUrl;
    a.download = `komaflow-${activeFrame.label.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
    setStatus(`Saved ${activeFrame.label} PNG.`);
  };

  const exportSpriteSheet = async () => {
    setBusy('sheet');
    setStatus(null);
    try {
      const cols = Math.min(5, Math.max(1, frames.length));
      const rows = Math.ceil(frames.length / cols);
      const cellW = 320;
      const cellH = Math.round((CANVAS_HEIGHT / CANVAS_WIDTH) * cellW);

      const sheet = document.createElement('canvas');
      sheet.width = cols * cellW;
      sheet.height = rows * cellH;
      const ctx = sheet.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sheet.width, sheet.height);

      for (let i = 0; i < frames.length; i++) {
        const img = await loadImage(frames[i].dataUrl);
        const col = i % cols;
        const row = Math.floor(i / cols);
        ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH);
        ctx.fillStyle = 'rgba(20,21,25,0.72)';
        ctx.fillRect(col * cellW + 6, row * cellH + 6, 46, 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 11px monospace';
        ctx.fillText(frames[i].label, col * cellW + 12, row * cellH + 19);
      }

      const a = document.createElement('a');
      a.href = sheet.toDataURL('image/png');
      a.download = `komaflow-spritesheet-${frames.length}f.png`;
      a.click();
      setStatus(`Exported ${frames.length}-frame contact sheet PNG.`);
    } catch {
      setStatus('Could not compose sprite sheet.');
    } finally {
      setBusy(null);
    }
  };

  const exportWebmVideo = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setStatus('WebM recording is not supported in this browser.');
      return;
    }
    setBusy('video');
    setStatus('Rendering animation locally…');
    try {
      const c = document.createElement('canvas');
      c.width = CANVAS_WIDTH;
      c.height = CANVAS_HEIGHT;
      const ctx = c.getContext('2d')!;
      const stream = c.captureStream(fps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      const imgs = await Promise.all(frames.map((f) => loadImage(f.dataUrl)));
      recorder.start();

      // Record 2 smooth loops
      const frameDelay = Math.max(40, Math.round(1000 / fps));
      for (let loop = 0; loop < 2; loop++) {
        for (const img of imgs) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          await new Promise((r) => window.setTimeout(r, frameDelay));
        }
      }

      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `komaflow-animation-${fps}fps.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus('Saved looping WebM video.');
    } catch {
      setStatus('WebM export failed on this device.');
    } finally {
      setBusy(null);
    }
  };

  const exportProjectJson = () => {
    const payload = {
      app: 'KomaFlow Studio',
      version: '1.2.0',
      exportedAt: new Date().toISOString(),
      fps,
      grade,
      frames: frames.map((f) => ({
        id: f.id,
        role: f.role,
        label: f.label,
        param: f.param,
        dataUrl: f.dataUrl,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'komaflow-project.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Saved KomaFlow project archive.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#1C1E24] border border-[#2A2D36] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2A2D36]">
          <h2 className="text-sm font-semibold text-[#F1F5F9]">Export On-Device</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-[#2A2D36]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          <button
            type="button"
            onClick={exportWebmVideo}
            disabled={busy !== null}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              {busy === 'video' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Film className="w-4 h-4" />
              )}
              <div>
                <div className="text-xs font-semibold">Animated Video (WebM)</div>
                <div className="text-[11px] text-blue-100">
                  {frames.length} frames · {fps} fps · local playback export
                </div>
              </div>
            </div>
            <Download className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={exportSpriteSheet}
            disabled={busy !== null}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#242730] hover:bg-[#2F333F] border border-[#2A2D36] text-[#F1F5F9] text-left"
          >
            <div className="flex items-center gap-3">
              {busy === 'sheet' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Grid className="w-4 h-4 text-[#14B8A6]" />
              )}
              <div>
                <div className="text-xs font-semibold">Contact / Sprite Sheet (PNG)</div>
                <div className="text-[11px] text-[#94A3B8]">
                  All {frames.length} frames labeled on one sheet
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#94A3B8]" />
          </button>

          <button
            type="button"
            onClick={exportCurrentPng}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#242730] hover:bg-[#2F333F] border border-[#2A2D36] text-[#F1F5F9] text-left"
          >
            <div className="flex items-center gap-3">
              <ImageIcon className="w-4 h-4 text-[#F59E0B]" />
              <div>
                <div className="text-xs font-semibold">Active Frame PNG</div>
                <div className="text-[11px] text-[#94A3B8]">
                  {activeFrame.label} · {CANVAS_WIDTH}×{CANVAS_HEIGHT}
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#94A3B8]" />
          </button>

          <button
            type="button"
            onClick={exportProjectJson}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#2A2D36] hover:bg-[#242730] text-[#CBD5E1] text-left"
          >
            <div>
              <div className="text-xs font-semibold">Project Archive (JSON)</div>
              <div className="text-[11px] text-[#94A3B8]">
                Keyframes, motion parameters &amp; color grade
              </div>
            </div>
            <Download className="w-4 h-4 text-[#94A3B8]" />
          </button>

          {status && (
            <p className="text-xs text-[#14B8A6] pt-2 text-center">{status}</p>
          )}
        </div>
      </div>
    </div>
  );
}
