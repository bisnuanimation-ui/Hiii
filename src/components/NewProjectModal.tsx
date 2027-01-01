import React, { useEffect, useState } from 'react';
import { ProjectRecord } from '../types/studio';
import { RigPresetId } from '../lib/sampleRigs';
import { ChevronDown, ChevronUp, Minus, Pencil, Plus, X } from 'lucide-react';

interface NewProjectModalProps {
  currentProject: ProjectRecord;
  savedProjects: ProjectRecord[];
  onCreateProject: (project: ProjectRecord, rigPreset: RigPresetId) => void;
  onSelectProject: (project: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onClose: () => void;
}

interface ResolutionTier {
  id: string;
  tierLabel: string;
  shortLabel: string;
  qualityTag: '4K' | '2K' | 'FHD' | 'HD' | 'SD' | 'LOW';
  w: number;
  h: number;
}

interface PlatformPresetRow {
  id: string;
  platform: string;
  aspect: string;
  ratioClass: string;
  defaultTierIdx: number;
  tiers: ResolutionTier[];
}

const ANIMATION_PLATFORMS: PlatformPresetRow[] = [
  {
    id: 'youtube_16_9',
    platform: 'YouTube / Widescreen',
    aspect: '16 : 9',
    ratioClass: 'w-6 h-3.5',
    defaultTierIdx: 2, // 1080p default, expandable up to 4K and down to 360p Low
    tiers: [
      { id: '4k', tierLabel: '4K UHD', shortLabel: '4K', qualityTag: '4K', w: 3840, h: 2160 },
      { id: '2k', tierLabel: '2K QHD', shortLabel: '2K', qualityTag: '2K', w: 2560, h: 1440 },
      { id: '1080p', tierLabel: 'Full HD 1080p', shortLabel: '1080p', qualityTag: 'FHD', w: 1920, h: 1080 },
      { id: '720p', tierLabel: 'HD 720p', shortLabel: '720p', qualityTag: 'HD', w: 1280, h: 720 },
      { id: '480p', tierLabel: 'SD 480p', shortLabel: '480p', qualityTag: 'SD', w: 854, h: 480 },
      { id: '360p', tierLabel: 'Low Draft 360p', shortLabel: 'Low', qualityTag: 'LOW', w: 640, h: 360 },
    ],
  },
  {
    id: 'reels_9_16',
    platform: 'Reels / Shorts / TikTok',
    aspect: '9 : 16',
    ratioClass: 'w-3.5 h-6',
    defaultTierIdx: 2,
    tiers: [
      { id: '4k', tierLabel: '4K Vertical', shortLabel: '4K', qualityTag: '4K', w: 2160, h: 3840 },
      { id: '2k', tierLabel: '2K Vertical', shortLabel: '2K', qualityTag: '2K', w: 1440, h: 2560 },
      { id: '1080p', tierLabel: 'Full HD 1080p', shortLabel: '1080p', qualityTag: 'FHD', w: 1080, h: 1920 },
      { id: '720p', tierLabel: 'HD 720p', shortLabel: '720p', qualityTag: 'HD', w: 720, h: 1280 },
      { id: '480p', tierLabel: 'SD 480p', shortLabel: '480p', qualityTag: 'SD', w: 480, h: 854 },
      { id: '360p', tierLabel: 'Low Draft 360p', shortLabel: 'Low', qualityTag: 'LOW', w: 360, h: 640 },
    ],
  },
  {
    id: 'instagram_4_5',
    platform: 'Instagram Feed',
    aspect: '4 : 5',
    ratioClass: 'w-4 h-5',
    defaultTierIdx: 2,
    tiers: [
      { id: '4k', tierLabel: '4K Portrait', shortLabel: '4K', qualityTag: '4K', w: 2160, h: 2700 },
      { id: '2k', tierLabel: '2K Portrait', shortLabel: '2K', qualityTag: '2K', w: 1440, h: 1800 },
      { id: '1080p', tierLabel: 'Full HD', shortLabel: '1080p', qualityTag: 'FHD', w: 1080, h: 1350 },
      { id: '720p', tierLabel: 'HD 720p', shortLabel: '720p', qualityTag: 'HD', w: 720, h: 900 },
      { id: '480p', tierLabel: 'Low Draft', shortLabel: 'Low', qualityTag: 'LOW', w: 480, h: 600 },
    ],
  },
  {
    id: 'square_1_1',
    platform: 'Square Social',
    aspect: '1 : 1',
    ratioClass: 'w-5 h-5',
    defaultTierIdx: 2,
    tiers: [
      { id: '4k', tierLabel: '4K Square', shortLabel: '4K', qualityTag: '4K', w: 2160, h: 2160 },
      { id: '2k', tierLabel: '2K Square', shortLabel: '2K', qualityTag: '2K', w: 1440, h: 1440 },
      { id: '1080p', tierLabel: 'Full HD', shortLabel: '1080p', qualityTag: 'FHD', w: 1080, h: 1080 },
      { id: '720p', tierLabel: 'HD 720p', shortLabel: '720p', qualityTag: 'HD', w: 720, h: 720 },
      { id: '480p', tierLabel: 'Low Draft', shortLabel: 'Low', qualityTag: 'LOW', w: 480, h: 480 },
    ],
  },
  {
    id: 'anime_4_3',
    platform: 'Classic Anime / TV',
    aspect: '4 : 3',
    ratioClass: 'w-5 h-4',
    defaultTierIdx: 3,
    tiers: [
      { id: '4k', tierLabel: '4K (4:3)', shortLabel: '4K', qualityTag: '4K', w: 2880, h: 2160 },
      { id: '2k', tierLabel: '2K (4:3)', shortLabel: '2K', qualityTag: '2K', w: 1920, h: 1440 },
      { id: '1080p', tierLabel: 'Full HD (4:3)', shortLabel: '1080p', qualityTag: 'FHD', w: 1440, h: 1080 },
      { id: '720p', tierLabel: 'HD 720p', shortLabel: '720p', qualityTag: 'HD', w: 960, h: 720 },
      { id: '480p', tierLabel: 'SD 480p', shortLabel: '480p', qualityTag: 'SD', w: 640, h: 480 },
      { id: '360p', tierLabel: 'Low Draft', shortLabel: 'Low', qualityTag: 'LOW', w: 480, h: 360 },
    ],
  },
  {
    id: 'cinema_21_9',
    platform: 'Cinema / Ultrawide',
    aspect: '21 : 9',
    ratioClass: 'w-6 h-2.5',
    defaultTierIdx: 1,
    tiers: [
      { id: '4k', tierLabel: '4K Cinema', shortLabel: '4K', qualityTag: '4K', w: 3840, h: 1644 },
      { id: '2k', tierLabel: '2K Cinema', shortLabel: '2K', qualityTag: '2K', w: 2560, h: 1080 },
      { id: '720p', tierLabel: 'HD 720p', shortLabel: '720p', qualityTag: 'HD', w: 1680, h: 720 },
      { id: '480p', tierLabel: 'Low Draft', shortLabel: 'Low', qualityTag: 'LOW', w: 1120, h: 480 },
    ],
  },
];

export function NewProjectModal({
  savedProjects,
  onCreateProject,
  onClose,
}: NewProjectModalProps) {
  const [selectedTiers, setSelectedTiers] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    ANIMATION_PLATFORMS.forEach((p) => {
      map[p.id] = p.defaultTierIdx;
    });
    return map;
  });
  const [expandedPlatformId, setExpandedPlatformId] = useState<string | null>('youtube_16_9');
  const [customW, setCustomW] = useState(1920);
  const [customH, setCustomH] = useState(1080);
  const [showCustomEdit, setShowCustomEdit] = useState(false);
  const [projectName, setProjectName] = useState('');

  const [fpsDialog, setFpsDialog] = useState<{ label: string; w: number; h: number } | null>(null);
  const [fps, setFps] = useState(12);
  const [runnerPhase, setRunnerPhase] = useState(0);

  useEffect(() => {
    if (!fpsDialog) return;
    const ms = Math.max(16, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      setRunnerPhase((p) => (p + 1) % 8);
    }, ms);
    return () => window.clearInterval(timer);
  }, [fps, fpsDialog]);

  const createAndClose = (
    label: string,
    w: number,
    h: number,
    chosenFps = 12,
    rig: RigPresetId = 'blank'
  ) => {
    const trimmed = projectName.trim();
    const project: ProjectRecord = {
      id: `proj-${Date.now()}`,
      name: trimmed || `${label} ${savedProjects.length + 1}`,
      width: Math.max(240, Math.min(4096, Math.round(w))),
      height: Math.max(240, Math.min(4096, Math.round(h))),
      fps: chosenFps,
      targetFrameCount: 12,
      paperColor: '#FFFFFF',
      updatedAt: new Date().toISOString(),
    };
    onCreateProject(project, rig);
    onClose();
  };

  const stride = Math.sin((runnerPhase / 8) * Math.PI * 2) * 34;
  const bounce = Math.abs(Math.sin((runnerPhase / 8) * Math.PI * 2)) * 8;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[90vh] bg-[#F2F2F4] text-[#111827] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[48px] shrink-0 px-4 bg-[#E5E5E7] border-b border-[#D4D4D8] flex items-center justify-between">
          <span className="text-[16px] font-bold text-[#111827]">New Animation</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 flex items-center justify-center text-[#111827] hover:bg-black/10 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll">
          <div className="border-b border-[#E4E4E7] bg-white px-4 py-3">
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="প্রজেক্টের নাম লিখুন (যেমন: Scene 01)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2B7FF7]"
            />
          </div>

          <div className="px-4 py-1.5 text-xs font-semibold text-[#52525B] bg-[#EBEBED] flex items-center justify-between">
            <span>Animation Platforms</span>
            <span className="text-[11px] font-normal text-[#71717A]">Low 360p — 4K UHD</span>
          </div>

          {ANIMATION_PLATFORMS.map((row) => {
            const tierIdx = selectedTiers[row.id] ?? row.defaultTierIdx;
            const activeTier = row.tiers[tierIdx] ?? row.tiers[0];
            const isExpanded = expandedPlatformId === row.id;

            return (
              <div key={row.id} className="border-b border-[#E4E4E7] bg-white">
                <div className="flex items-center justify-between px-4 py-3 gap-2 min-h-[56px]">
                  <button
                    type="button"
                    onClick={() =>
                      setFpsDialog({
                        label: `${row.platform} (${activeTier.shortLabel})`,
                        w: activeTier.w,
                        h: activeTier.h,
                      })
                    }
                    className="flex-1 flex items-center justify-between gap-2 text-left min-w-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-7 flex items-center justify-center shrink-0">
                        <div className={`border-2 border-[#3F3F46] rounded-[2px] ${row.ratioClass}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-[#111827] truncate">
                          {row.platform}
                        </div>
                        <div className="text-[11px] text-[#71717A] font-mono tabular-nums">
                          {row.aspect} · {activeTier.tierLabel}
                        </div>
                      </div>
                    </div>
                    <span className="text-[12px] font-mono tabular-nums text-[#3F3F46] whitespace-nowrap shrink-0">
                      {activeTier.w} × {activeTier.h}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPlatformId((cur) => (cur === row.id ? null : row.id))
                    }
                    aria-label={`Choose resolution for ${row.platform}`}
                    className="h-9 px-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#18181B] flex items-center gap-1 text-[11px] font-semibold shrink-0"
                  >
                    <span>{activeTier.shortLabel}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-3 pt-1 flex flex-wrap gap-1.5 bg-[#FAFAFA] border-t border-[#F4F4F5]">
                    {row.tiers.map((tier, idx) => {
                      const active = idx === tierIdx;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => {
                            setSelectedTiers((prev) => ({ ...prev, [row.id]: idx }));
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                            active
                              ? 'bg-[#2B7FF7] text-white shadow-sm'
                              : 'bg-white border border-[#D4D4D8] text-[#27272A] hover:bg-[#F4F4F5]'
                          }`}
                        >
                          <span className="font-semibold">{tier.shortLabel}</span>
                          <span
                            className={`font-mono tabular-nums text-[10px] ${
                              active ? 'text-blue-100' : 'text-[#71717A]'
                            }`}
                          >
                            {tier.w}×{tier.h}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() =>
                        setFpsDialog({
                          label: `${row.platform} (${activeTier.shortLabel})`,
                          w: activeTier.w,
                          h: activeTier.h,
                        })
                      }
                      className="ml-auto px-3 py-1.5 rounded-lg bg-[#18181B] hover:bg-black text-white text-[11px] font-semibold whitespace-nowrap"
                    >
                      Use {activeTier.shortLabel} →
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* Custom Animation Canvas Size (240px - 4096px) */}
          <div className="border-b border-[#E4E4E7] bg-white">
            <div className="flex items-center justify-between px-4 py-3 gap-2 min-h-[56px]">
              <button
                type="button"
                onClick={() => setShowCustomEdit(true)}
                className="flex-1 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 flex items-center justify-center shrink-0">
                    <div className="w-5 h-5 border-2 border-dashed border-[#3F3F46] rounded-[2px]" />
                  </div>
                  <div>
                    <div className="text-[14px] font-semibold text-[#111827]">Custom Size</div>
                    <div className="text-[11px] text-[#71717A]">240px — 4096px (4K Max)</div>
                  </div>
                </div>
                <span className="text-[12px] font-mono tabular-nums text-[#3F3F46] whitespace-nowrap">
                  {customW} × {customH}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowCustomEdit(true)}
                aria-label="Edit custom dimensions"
                className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#52525B] hover:text-[#111827]"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Custom Width/Height Editor Modal */}
      {showCustomEdit && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setShowCustomEdit(false)}
        >
          <div
            className="w-full max-w-xs bg-white text-[#111827] rounded-2xl p-4 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">Custom Animation Size</span>
              <button type="button" onClick={() => setShowCustomEdit(false)}>
                <X className="w-4 h-4 text-[#71717A]" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[#52525B]">Width (px)</span>
                <input
                  type="number"
                  min={240}
                  max={4096}
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-[#D4D4D8] rounded-lg font-mono tabular-nums"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-[#52525B]">Height (px)</span>
                <input
                  type="number"
                  min={240}
                  max={4096}
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value))}
                  className="w-full px-2.5 py-2 border border-[#D4D4D8] rounded-lg font-mono tabular-nums"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomEdit(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D4D4D8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCustomEdit(false);
                  setFpsDialog({ label: 'Custom', w: customW, h: customH });
                }}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#2B7FF7] text-white"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Animation FPS Picker Dialog */}
      {fpsDialog && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setFpsDialog(null)}
        >
          <div
            className="w-full max-w-sm bg-[#F5F5F7] text-[#111827] rounded-xl shadow-2xl border border-[#D4D4D8] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 bg-[#E5E5E7] border-b border-[#D4D4D8] flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{fpsDialog.label}</div>
                <div className="text-[11px] font-mono tabular-nums text-[#52525B]">
                  {fpsDialog.w} × {fpsDialog.h} px
                </div>
              </div>
              <button type="button" onClick={() => setFpsDialog(null)}>
                <X className="w-4 h-4 text-[#111827]" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="w-full aspect-[16/10] bg-white border border-[#D4D4D8] rounded-lg flex items-center justify-center">
                <svg viewBox="0 0 120 90" className="w-28 h-24">
                  <g transform={`translate(64, ${46 - bounce})`}>
                    <circle cx="0" cy="-18" r="7" fill="none" stroke="#18181B" strokeWidth="2" />
                    <line x1="0" y1="-11" x2="-3" y2="10" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
                    <line
                      x1="-3"
                      y1="10"
                      x2={Math.sin((stride * Math.PI) / 180) * 20}
                      y2={10 + Math.cos((stride * Math.PI) / 180) * 20}
                      stroke="#18181B"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="-3"
                      y1="10"
                      x2={-Math.sin((stride * Math.PI) / 180) * 20}
                      y2={10 + Math.cos((stride * Math.PI) / 180) * 20}
                      stroke="#18181B"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <line
                      x1="-1"
                      y1="-5"
                      x2={-Math.sin((stride * Math.PI) / 180) * 16}
                      y2={-5 + Math.cos((stride * Math.PI) / 180) * 14}
                      stroke="#18181B"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </g>
                </svg>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-[#18181B]">
                  <span>Frames Per Second</span>
                  <span className="font-mono tabular-nums font-bold">{fps} FPS</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[8, 12, 24, 30].map((presetFps) => (
                    <button
                      key={presetFps}
                      type="button"
                      onClick={() => setFps(presetFps)}
                      className={`py-1.5 rounded-lg text-xs font-mono font-semibold ${
                        fps === presetFps
                          ? 'bg-[#2B7FF7] text-white'
                          : 'bg-white border border-[#D4D4D8] text-[#18181B] hover:bg-black/5'
                      }`}
                    >
                      {presetFps} fps
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFps((v) => Math.max(1, v - 1))}
                    className="w-7 h-7 rounded-full bg-[#3F3F46] text-white flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={60}
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    style={{
                      background: `linear-gradient(90deg, #2B7FF7 ${((fps - 1) / 59) * 100}%, #A1A1AA ${((fps - 1) / 59) * 100}%)`,
                    }}
                    className="ibis-slider flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setFps((v) => Math.min(60, v + 1))}
                    className="w-7 h-7 rounded-full bg-[#3F3F46] text-white flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-[#D4D4D8]">
              <button
                type="button"
                onClick={() => {
                  const target = fpsDialog;
                  setFpsDialog(null);
                  createAndClose(target.label, target.w, target.h, fps, 'blank');
                }}
                className="w-full py-3 text-sm font-bold text-[#2B7FF7] hover:bg-black/5"
              >
                Create Canvas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
