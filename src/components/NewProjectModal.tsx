import React, { useEffect, useState } from 'react';
import { ProjectRecord } from '../types/studio';
import { RigPresetId } from '../lib/sampleRigs';
import { ChevronDown, ChevronUp, FilePlus2, Minus, Pencil, Plus, X } from 'lucide-react';

interface NewProjectModalProps {
  currentProject: ProjectRecord;
  savedProjects: ProjectRecord[];
  onCreateProject: (project: ProjectRecord, rigPreset: RigPresetId) => void;
  onSelectProject: (project: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onClose: () => void;
}

interface PresetRow {
  id: string;
  label: string;
  sub?: string;
  w: number;
  h: number;
  ratioClass: string;
  editable?: boolean;
  tiers?: Array<{ tier: string; w: number; h: number }>;
}

const ILLUSTRATION_ROWS: PresetRow[] = [
  { id: 'custom', label: 'Custom', w: 2000, h: 2000, ratioClass: 'w-5 h-5 border-dashed', editable: true },
  { id: 'hd_q', label: 'HD (Quality)', w: 1440, h: 3224, ratioClass: 'w-3.5 h-6' },
  { id: 'sq_2k', label: '1 : 1 (2K)', w: 2048, h: 2048, ratioClass: 'w-5 h-5' },
  { id: 'p34_2k', label: '3 : 4 (2K)', w: 1536, h: 2048, ratioClass: 'w-4 h-5' },
  { id: 'p916_2k', label: '9 : 16 (2K)', w: 1080, h: 1920, ratioClass: 'w-3.5 h-5.5' },
  { id: 'x_hdr', label: 'X Header', w: 1500, h: 500, ratioClass: 'w-6 h-3' },
  { id: 'stamp', label: 'Chat Stamp', w: 370, h: 320, ratioClass: 'w-5 h-4' },
  { id: 'vert', label: 'Vertical', w: 690, h: 4096, ratioClass: 'w-2.5 h-6' },
];

const PRINT_ROWS: PresetRow[] = [
  { id: 'manga', label: 'Manga Manuscript', w: 1476, h: 2085, ratioClass: 'w-4 h-5' },
  { id: 'postcard', label: 'Postcard (JP)', sub: '300 dpi', w: 1181, h: 1748, ratioClass: 'w-3.5 h-5' },
  { id: 'a4', label: 'A4', sub: '150 dpi', w: 1240, h: 1754, ratioClass: 'w-4 h-5' },
  { id: 'a5', label: 'A5', sub: '150 dpi', w: 874, h: 1240, ratioClass: 'w-4 h-5' },
  { id: 'b4', label: 'B4', sub: '150 dpi', w: 1476, h: 2085, ratioClass: 'w-4 h-5' },
  { id: 'b5', label: 'B5', sub: '150 dpi', w: 1039, h: 1476, ratioClass: 'w-4 h-5' },
];

const ANIMATION_ROWS: PresetRow[] = [
  {
    id: 'a_11',
    label: '1 : 1 (LLD)',
    w: 640,
    h: 640,
    ratioClass: 'w-5 h-5',
    tiers: [
      { tier: '1 : 1 (LLD)', w: 640, h: 640 },
      { tier: '1 : 1 (LD)', w: 800, h: 800 },
      { tier: '1 : 1 (SD)', w: 1024, h: 1024 },
    ],
  },
  {
    id: 'a_34',
    label: '3 : 4 (LD)',
    w: 640,
    h: 480,
    ratioClass: 'w-5 h-4',
    tiers: [
      { tier: '3 : 4 (LLD)', w: 256, h: 192 },
      { tier: '3 : 4 (LD)', w: 640, h: 480 },
      { tier: '3 : 4 (SD)', w: 1024, h: 768 },
      { tier: '3 : 4 (HD)', w: 1280, h: 960 },
    ],
  },
  {
    id: 'a_916',
    label: '16 : 9 (SD)',
    w: 1280,
    h: 720,
    ratioClass: 'w-6 h-3.5',
    tiers: [
      { tier: '16 : 9 (SD)', w: 1280, h: 720 },
      { tier: '16 : 9 (HD)', w: 1920, h: 1080 },
    ],
  },
  {
    id: 'a_custom',
    label: 'Custom',
    w: 960,
    h: 640,
    ratioClass: 'w-5 h-5 border-dashed',
    editable: true,
  },
];

export function NewProjectModal({
  savedProjects,
  onCreateProject,
  onClose,
}: NewProjectModalProps) {
  const [customW, setCustomW] = useState(960);
  const [customH, setCustomH] = useState(640);
  const [showCustomEdit, setShowCustomEdit] = useState(false);
  const [projectName, setProjectName] = useState('');

  const [openTierId, setOpenTierId] = useState<string | null>(null);
  const [fpsDialog, setFpsDialog] = useState<{ label: string; w: number; h: number } | null>(null);
  const [fps, setFps] = useState(12);
  const [runnerPhase, setRunnerPhase] = useState(0);

  // Live animated running stick-figure ticker matching video 00:19
  useEffect(() => {
    if (!fpsDialog) return;
    const ms = Math.max(16, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      setRunnerPhase((p) => (p + 1) % 8);
    }, ms);
    return () => window.clearInterval(timer);
  }, [fps, fpsDialog]);

  const createAndClose = (label: string, w: number, h: number, chosenFps = 12, rig: RigPresetId = 'blank') => {
    const trimmed = projectName.trim();
    const project: ProjectRecord = {
      id: `proj-${Date.now()}`,
      name: trimmed || `${label} ${savedProjects.length + 1}`,
      width: Math.max(256, Math.min(4096, w)),
      height: Math.max(192, Math.min(4096, h)),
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

  const renderRow = (row: PresetRow, isAnimation = false) => (
    <div key={row.id} className="relative border-b border-[#E4E4E7] bg-white">
      <div className="flex items-center justify-between px-4 py-3 gap-3">
        <button
          type="button"
          onClick={() => {
            if (isAnimation) {
              setFpsDialog({ label: row.label, w: row.w, h: row.h });
            } else if (row.editable) {
              setCustomW(row.w);
              setCustomH(row.h);
              setShowCustomEdit(true);
            } else {
              createAndClose(row.label, row.w, row.h, 12, 'blank');
            }
          }}
          className="flex-1 flex items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 flex items-center justify-center shrink-0">
              <div className={`border-2 border-[#3F3F46] rounded-[1px] ${row.ratioClass}`} />
            </div>
            <span className="text-[14px] font-medium text-[#111827] truncate">{row.label}</span>
          </div>
          <span className="text-[13px] font-mono tabular-nums text-[#3F3F46] whitespace-nowrap">
            {row.sub ? `${row.sub} ` : ''}
            {row.w} x {row.h}
          </span>
        </button>

        {row.editable && (
          <button
            type="button"
            onClick={() => {
              setCustomW(row.w);
              setCustomH(row.h);
              setShowCustomEdit(true);
            }}
            aria-label="Edit custom dimensions"
            className="w-7 h-7 flex items-center justify-center text-[#52525B] hover:text-[#111827]"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}

        {row.tiers && (
          <button
            type="button"
            onClick={() => setOpenTierId((id) => (id === row.id ? null : row.id))}
            aria-label="Choose resolution tier"
            className="w-7 h-7 flex items-center justify-center text-[#52525B] hover:text-[#111827]"
          >
            {openTierId === row.id ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Exact Dark Resolution Tier Dropdown matching video 00:17–00:18 */}
      {row.tiers && openTierId === row.id && (
        <div className="absolute right-3 top-12 z-30 w-56 rounded-xl bg-[#27272A]/95 backdrop-blur-md text-white shadow-2xl border border-white/15 overflow-hidden">
          {row.tiers.map((t) => (
            <button
              key={t.tier}
              type="button"
              onClick={() => {
                setOpenTierId(null);
                setFpsDialog({ label: t.tier, w: t.w, h: t.h });
              }}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-[#2B7FF7] transition-colors border-b border-white/10 last:border-b-0"
            >
              <span className="font-medium">{t.tier}</span>
              <span className="font-mono tabular-nums text-white/80">
                {t.w} x {t.h}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[90vh] bg-[#F2F2F4] text-[#111827] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar matching video 00:13: bold "New" + X */}
        <div className="h-[48px] shrink-0 px-4 bg-[#E5E5E7] border-b border-[#D4D4D8] flex items-center justify-between">
          <span className="text-[16px] font-bold text-[#111827]">New</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center text-[#111827] hover:bg-black/10 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Vertical Preset Rows */}
        <div className="flex-1 overflow-y-auto studio-scroll">
          {/* Project Name + Quick Blank File Creation */}
          <div className="border-b border-[#E4E4E7] bg-white p-3.5 space-y-2.5">
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="প্রজেক্ট বা নতুন ফাইলের নাম লিখুন (যেমন: Episode 1)"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[#D4D4D8] bg-[#FAFAFA] text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#2B7FF7]"
            />
            <button
              type="button"
              onClick={() => createAndClose('Blank File', 960, 640, 12, 'blank')}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#2B7FF7] hover:bg-[#1d6fe6] text-white flex items-center justify-center gap-2 text-xs font-semibold transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              Create New Blank File (Empty Canvas)
            </button>
          </div>

          <div className="px-4 py-1.5 text-xs font-semibold text-[#52525B] bg-[#EBEBED]">
            Illustration
          </div>
          {ILLUSTRATION_ROWS.map((row) => renderRow(row, false))}

          <div className="px-4 py-1.5 text-xs font-semibold text-[#52525B] bg-[#EBEBED]">
            For Printing
          </div>
          {PRINT_ROWS.map((row) => renderRow(row, false))}

          <div className="px-4 py-1.5 text-xs font-semibold text-[#52525B] bg-[#EBEBED]">
            Animation
          </div>
          {ANIMATION_ROWS.map((row) => renderRow(row, true))}

          <div className="px-4 py-1.5 text-xs font-semibold text-[#52525B] bg-[#EBEBED]">
            Brush
          </div>
          {renderRow({ id: 'brush_pat', label: 'Brush Pattern', w: 512, h: 512, ratioClass: 'w-5 h-5' }, false)}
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
              <span className="text-sm font-bold">Custom Canvas Size</span>
              <button type="button" onClick={() => setShowCustomEdit(false)}>
                <X className="w-4 h-4 text-[#71717A]" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="text-[#52525B]">Width (px)</span>
                <input
                  type="number"
                  min={256}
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
                  min={192}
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
                onClick={() => createAndClose('Custom', customW, customH, fps, 'blank')}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#2B7FF7] text-white"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exact White Animation FPS Picker Dialog matching video 00:19 */}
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
              <span className="text-sm font-bold">Animation</span>
              <button type="button" onClick={() => setFpsDialog(null)}>
                <X className="w-4 h-4 text-[#111827]" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Crisp White Preview Canvas with Running Figure */}
              <div className="w-full aspect-[16/10] bg-white border border-[#D4D4D8] flex items-center justify-center">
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

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#18181B]">
                  <span>Frames Per Second</span>
                  <span className="font-mono tabular-nums font-bold">{fps}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFps((v) => Math.max(1, v - 1))}
                    className="w-6 h-6 rounded-full bg-[#3F3F46] text-white flex items-center justify-center"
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
                    className="w-6 h-6 rounded-full bg-[#3F3F46] text-white flex items-center justify-center"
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
                className="w-full py-3 text-sm font-bold text-[#111827] hover:bg-black/5"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
