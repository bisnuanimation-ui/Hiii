import React, { useEffect, useState } from 'react';
import {
  AnimePencilStyle,
  DrawStyle,
  EngineMode,
  InBetweenRenderMode,
  OnlineProvider,
  ProjectRecord,
  StudioHealthInfo,
} from '../types/studio';
import { RealModelManager } from './RealModelManager';
import { AdminPanel } from './AdminPanel';
import { AppUpdateCard } from './AppUpdateCard';
import { ApiRoutingMode, DirectVaultConfig, safeParseJsonResponse } from '../lib/directApiVault';
import { RemoteUpdateManifest } from '../lib/appUpdater';
import {
  Check,
  Cloud,
  Copy,
  Cpu,
  Crown,
  Download,
  FilePlus2,
  FolderOpen,
  FolderPlus,
  HardDrive,
  KeyRound,
  Loader2,
  Mic,
  Palette,
  PenTool,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';

export interface OfflineModelPackMeta {
  id: string;
  category: 'builtin' | 'openweight';
  title: string;
  subtitle: string;
  engineLabel: string;
  sizeLabel: string;
  fullWeightLabel?: string;
  ramLabel?: string;
  licenseLabel?: string;
  repoId?: string;
  best?: boolean;
  recommended?: boolean;
  icon: typeof Sparkles;
  cachePayload: {
    version: string;
    engine: string;
    category: 'builtin' | 'openweight';
    repoId?: string;
    approxWeightSize?: string;
    capabilities: string[];
  };
}

export const OFFLINE_MODEL_PACKS: OfflineModelPackMeta[] = [
  {
    id: 'gemma-4bit',
    category: 'builtin',
    title: 'Gemma 4-bit + Anime Genga Logic',
    subtitle: 'বাংলা ও ইংরেজি ডিরেকশন, অটো Disney প্রিন্সিপাল ও ফ্রেম-বাই-ফ্রেম অ্যানিমে ব্লকিং',
    engineLabel: 'Best · Built-in Logic',
    sizeLabel: 'Lightweight local cache',
    best: true,
    icon: Sparkles,
    cachePayload: {
      version: '2.1.0',
      engine: 'gemma-4bit-local-logic',
      category: 'builtin',
      capabilities: ['bangla-director', 'auto-principles', 'anime-genga-blocking', 'pair-bridge-plan'],
    },
  },
  {
    id: 'anime-pose-pack',
    category: 'builtin',
    title: 'Japanese Anime Pose & Rig Pack',
    subtitle: 'হাত-কব্জি-আঙুল বাঁকা, চুল/কোট ফলো-থ্রু, মাথা ঘোরানো ও Genga/Douga প্রিসেট',
    engineLabel: 'Articulated Pencil Rig',
    sizeLabel: 'Lightweight local cache',
    icon: PenTool,
    cachePayload: {
      version: '2.0.0',
      engine: 'anime-pencil-rig',
      category: 'builtin',
      capabilities: ['sharp-jaw-eyes', 'spiky-hair-lag', 'hand-poses', 'head-turn', 'smear-arcs'],
    },
  },
  {
    id: 'rife-interp',
    category: 'builtin',
    title: 'RIFE / SDF Morph Interpolation',
    subtitle: 'যেকোনো ২টি ফ্রেম সিলেক্ট করে অফলাইনে মাঝের ফ্রেম ও শেপ-প্রিজার্ভিং ওয়ার্প',
    engineLabel: 'GPU / WebGL Ready',
    sizeLabel: 'Lightweight local cache',
    icon: HardDrive,
    cachePayload: {
      version: '1.8.0',
      engine: 'rife-sdf-morph',
      category: 'builtin',
      capabilities: ['frame-pair-diff', 'sdf-morph', 'arc-easing', 'ghost-cleanup'],
    },
  },
  {
    id: 'whisper-base',
    category: 'builtin',
    title: 'Voice Speech Input',
    subtitle: 'মাইক দিয়ে সরাসরি বাংলা ও ইংরেজি লাইভ ভয়েস কমান্ড',
    engineLabel: 'Browser Speech Engine',
    sizeLabel: 'Lightweight local cache',
    icon: Mic,
    cachePayload: {
      version: '1.2.0',
      engine: 'browser-speech-adapter',
      category: 'builtin',
      capabilities: ['bn-bd-speech', 'en-us-speech', 'interim-transcript'],
    },
  },
];

interface EnginePanelProps {
  engineMode: EngineMode;
  onlineProvider: OnlineProvider;
  offlinePacks: Record<string, boolean>;
  activeOfflineModel: string;
  autoPrinciples: boolean;
  drawStyle: DrawStyle;
  pencilStyle: AnimePencilStyle;
  inbetweenRenderMode: InBetweenRenderMode;
  defaultBridgeCount: number;
  projects: ProjectRecord[];
  currentProjectId: string;
  startBlankOnLaunch: boolean;
  onChangeStartBlankOnLaunch: (v: boolean) => void;
  onOpenNewProjectModal: () => void;
  onCreateBlankFile: (customName?: string) => void;
  onOpenGallery: () => void;
  onOpenProject: (project: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onDeleteAllProjects: () => void;
  onClearCurrentCanvas: () => void;
  onChangeEngineMode: (m: EngineMode) => void;
  onChangeOnlineProvider: (p: OnlineProvider) => void;
  onDownloadOfflinePack: (id: string, payload: OfflineModelPackMeta['cachePayload']) => void;
  onDeleteOfflinePack: (id: string) => void;
  onClearAllOfflinePacks: () => void;
  onSelectActiveOfflineModel: (id: string) => void;
  onChangeAutoPrinciples: (v: boolean) => void;
  onChangeDrawStyle: (s: DrawStyle) => void;
  onChangePencilStyle: (s: AnimePencilStyle) => void;
  onChangeInbetweenRenderMode: (m: InBetweenRenderMode) => void;
  onChangeDefaultBridgeCount: (n: number) => void;
  onOpenAdminPanel: () => void;
  routingMode: ApiRoutingMode;
  onChangeRoutingMode: (mode: ApiRoutingMode) => void;
  adminToken: string | null;
  onChangeAdminToken: (next: string | null) => void;
  directConfig: DirectVaultConfig | null;
  directPasscode: string | null;
  onDirectUnlocked: (cfg: DirectVaultConfig, passcode: string) => void;
  onDirectLocked: () => void;
  onUpdateFound: (manifest: RemoteUpdateManifest) => void;
  livePushStatus?: 'connecting' | 'live' | 'error';
  latestRemoteUpdate?: RemoteUpdateManifest | null;
}

const DRAW_STYLES: Array<{ id: DrawStyle; label: string; desc: string }> = [
  { id: 'cel-shaded', label: 'Cel-Shaded', desc: 'গ্রেডিয়েন্ট, শ্যাডো ও গ্লসি হাইলাইট' },
  { id: 'clean-ink', label: 'Clean Ink', desc: 'পরিষ্কার ফ্ল্যাট কালার ও ইংক আউটলাইন' },
  { id: 'sketch', label: 'Rough Sketch', desc: 'হালকা লাইন-আর্ট রাফ অ্যানিমেশন' },
];

const PENCIL_STYLES: Array<{ id: AnimePencilStyle; label: string; desc: string }> = [
  { id: 'genga', label: 'Genga (Key Pencil)', desc: 'হালকা নীল গাইড + ২B গ্রাফাইট পেন্সিল' },
  { id: 'douga', label: 'Douga (Clean Ink)', desc: 'পরিষ্কার অ্যানিমে ক্লিন-আপ ইংক লাইন' },
  { id: 'rough-pencil', label: 'Rough Sketch', desc: 'হ্যান্ড-ড্রন এক্সপ্রেসিভ রাফ পেন্সিল' },
];

export function EnginePanel({
  engineMode,
  onlineProvider,
  offlinePacks,
  activeOfflineModel,
  autoPrinciples,
  drawStyle,
  pencilStyle,
  inbetweenRenderMode,
  defaultBridgeCount,
  projects,
  currentProjectId,
  startBlankOnLaunch,
  onChangeStartBlankOnLaunch,
  onOpenNewProjectModal,
  onCreateBlankFile,
  onOpenGallery,
  onOpenProject,
  onDeleteProject,
  onDeleteAllProjects,
  onClearCurrentCanvas,
  onChangeEngineMode,
  onChangeOnlineProvider,
  onDownloadOfflinePack,
  onDeleteOfflinePack,
  onClearAllOfflinePacks,
  onSelectActiveOfflineModel,
  onChangeAutoPrinciples,
  onChangeDrawStyle,
  onChangePencilStyle,
  onChangeInbetweenRenderMode,
  onChangeDefaultBridgeCount,
  onOpenAdminPanel,
  routingMode,
  onChangeRoutingMode,
  adminToken,
  onChangeAdminToken,
  directConfig,
  directPasscode,
  onDirectUnlocked,
  onDirectLocked,
  onUpdateFound,
  livePushStatus,
  latestRemoteUpdate,
}: EnginePanelProps) {
  const [health, setHealth] = useState<StudioHealthInfo | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [copiedRepoId, setCopiedRepoId] = useState<string | null>(null);
  const [newBlankName, setNewBlankName] = useState('');
  const [confirmDeleteAllProjects, setConfirmDeleteAllProjects] = useState(false);
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const webGpuSupported = typeof navigator !== 'undefined' && 'gpu' in navigator;

  useEffect(() => {
    if (routingMode === 'direct') {
      setHealth(null);
      return;
    }
    fetch('/api/health')
      .then((r) => (r.ok ? safeParseJsonResponse<StudioHealthInfo>(r) : null))
      .then((d) => setHealth(d))
      .catch(() => setHealth(null));
  }, [routingMode]);

  const readyPacks = OFFLINE_MODEL_PACKS.filter((p) => Boolean(offlinePacks[p.id]));
  const bestPack = OFFLINE_MODEL_PACKS.find((p) => p.best) ?? OFFLINE_MODEL_PACKS[0];
  const activePack = OFFLINE_MODEL_PACKS.find(
    (p) => p.id === activeOfflineModel && Boolean(offlinePacks[p.id])
  );

  const handleCopyRepo = (repoId: string) => {
    try {
      navigator.clipboard?.writeText(repoId);
      setCopiedRepoId(repoId);
      window.setTimeout(() => setCopiedRepoId((cur) => (cur === repoId ? null : cur)), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const measurePackBytes = (id: string): number => {
    try {
      const raw = localStorage.getItem(`komaflow_pack_${id}`);
      if (raw) return new Blob([raw]).size;
    } catch {
      // Ignore storage access errors
    }
    return 0;
  };

  const totalCacheBytes = readyPacks.reduce((sum, p) => {
    const measured = measurePackBytes(p.id);
    if (measured > 0) return sum + measured;
    return sum + new Blob([JSON.stringify(p.cachePayload)]).size;
  }, 0);

  const formatBytes = (bytes: number) => {
    if (bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const handleDownloadPack = (pack: OfflineModelPackMeta) => {
    if (downloadingId) return;
    setConfirmDeleteId(null);
    setConfirmClearAll(false);
    setDownloadingId(pack.id);
    setDownloadProgress(20);

    window.setTimeout(() => setDownloadProgress(62), 180);
    window.setTimeout(() => setDownloadProgress(92), 360);
    window.setTimeout(() => {
      onDownloadOfflinePack(pack.id, pack.cachePayload);
      setDownloadProgress(100);
      window.setTimeout(() => {
        setDownloadingId(null);
        setDownloadProgress(0);
      }, 160);
    }, 520);
  };

  const handleConfirmDelete = (id: string) => {
    onDeleteOfflinePack(id);
    setConfirmDeleteId(null);
  };

  const handleUseBest = () => {
    if (offlinePacks[bestPack.id]) {
      onSelectActiveOfflineModel(bestPack.id);
    } else {
      handleDownloadPack(bestPack);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#141519] text-white p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Studio Admin: Project & Blank File Manager */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <FolderOpen className="w-4 h-4 text-emerald-300" />
                <span>Studio Admin · Projects &amp; Files</span>
              </div>
              <div className="text-[11px] text-white/55 mt-0.5">
                মোট প্রজেক্ট: <span className="font-mono text-white/85">{projects.length}</span> · আগে থেকে কোনো ডেমো ফাইল রাখা হয় না
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenGallery}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1 transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Gallery
            </button>
          </div>

          {/* Quick Create New Blank File / Project */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newBlankName}
              onChange={(e) => setNewBlankName(e.target.value)}
              placeholder="নতুন ফাইল বা প্রজেক্টের নাম (যেমন: Scene 01)"
              className="flex-1 px-3 py-2 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-emerald-400"
            />
            <button
              type="button"
              onClick={() => {
                onCreateBlankFile(newBlankName.trim() || undefined);
                setNewBlankName('');
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0b1210] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Blank File
            </button>
            <button
              type="button"
              onClick={onOpenNewProjectModal}
              className="px-3.5 py-2 rounded-xl bg-[#2B7FF7] hover:bg-[#3b8bff] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              New Project
            </button>
          </div>

          {/* Always Start Blank Setting + Clear Canvas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold">Always Start Blank</div>
                <div className="text-[10px] text-white/55">
                  অ্যাপ খুললেই ফাঁকা ক্যানভাস ও ০টি ডেমো ফাইল
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChangeStartBlankOnLaunch(!startBlankOnLaunch)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  startBlankOnLaunch
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                    : 'bg-white/10 text-white/65'
                }`}
              >
                {startBlankOnLaunch ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClearCurrentCanvas}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/85 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                Clear Current Canvas
              </button>

              {projects.length > 0 && !confirmDeleteAllProjects && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteProjectId(null);
                    setConfirmDeleteAllProjects(true);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete All
                </button>
              )}
              {confirmDeleteAllProjects && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAllProjects();
                      setConfirmDeleteAllProjects(false);
                    }}
                    className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-rose-600 text-white"
                  >
                    সব ডিলিট
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAllProjects(false)}
                    className="px-2 py-1 rounded-lg text-[10px] bg-white/10 text-white/80"
                  >
                    বাতিল
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Saved Project List */}
          {projects.length === 0 ? (
            <div className="p-3 rounded-xl bg-black/25 border border-dashed border-white/15 text-center text-[11px] text-white/55">
              এখনো কোনো ফাইল তৈরি করা হয়নি। উপরের <span className="text-emerald-300 font-semibold">New Blank File</span> বা <span className="text-[#60A5FA] font-semibold">New Project</span> বাটনে ক্লিক করে নতুন ফাইল তৈরি করুন।
            </div>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto studio-scroll pr-0.5">
              {projects.map((proj) => {
                const isCurrent = proj.id === currentProjectId;
                const isConfirming = confirmDeleteProjectId === proj.id;
                return (
                  <div
                    key={proj.id}
                    className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'bg-[#2B7FF7]/15 border-[#2B7FF7]/40'
                        : 'bg-black/25 border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                        <span>{proj.name}</span>
                        {isCurrent && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#2B7FF7]/30 text-sky-200">
                            OPEN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-white/45">
                        {proj.width}×{proj.height} · {proj.fps}fps
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProject(proj.id);
                              setConfirmDeleteProjectId(null);
                            }}
                            className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-rose-600 text-white"
                          >
                            ডিলিট
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProjectId(null)}
                            className="px-2 py-1 rounded-lg text-[10px] bg-white/10 text-white/80"
                          >
                            বাতিল
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenProject(proj)}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-white/10 hover:bg-white/20 text-white"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteAllProjects(false);
                              setConfirmDeleteProjectId(proj.id);
                            }}
                            aria-label={`Delete ${proj.name}`}
                            className="p-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-400/25"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Studio Admin & AI Intelligence Settings */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Settings2 className="w-4 h-4 text-[#60A5FA]" />
              <span>Settings &amp; Studio Admin</span>
            </div>
            <span className="text-[11px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 rounded-full">
              Auto-Analysis Ready
            </span>
          </div>

          {/* Auto-Principle Analysis Switch */}
          <div className="p-3 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-violet-500/20 flex items-center justify-center shrink-0">
                <Wand2 className="w-4 h-4 text-violet-300" />
              </div>
              <div>
                <div className="text-xs font-semibold">Auto-Analyze Disney Principles</div>
                <div className="text-[11px] text-white/60">
                  ডিরেকশন বা ২টি ফ্রেম দেখে AI নিজেই সেরা ৩–৪টি প্রিন্সিপাল বেছে ড্রয়িং ও ব্লকিং করবে
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChangeAutoPrinciples(!autoPrinciples)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                autoPrinciples
                  ? 'bg-[#2B7FF7] text-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {autoPrinciples ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* AI Drawing Quality / Style */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              <span>AI Drawing Style &amp; Quality</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {DRAW_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onChangeDrawStyle(st.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    drawStyle === st.id
                      ? 'bg-[#2B7FF7]/20 border-[#2B7FF7]'
                      : 'bg-black/25 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold">{st.label}</div>
                  <div className="text-[10px] text-white/60 mt-0.5">{st.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Anime Pencil Frame-by-Frame Mode */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
              <PenTool className="w-3.5 h-3.5 text-emerald-300" />
              <span>In-Between Frame Style (Anime Pencil vs Morph)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeInbetweenRenderMode('anime-pencil')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  inbetweenRenderMode === 'anime-pencil'
                    ? 'bg-emerald-500/20 border-emerald-400'
                    : 'bg-black/25 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold">Anime Pencil (Articulated)</div>
                <div className="text-[10px] text-white/60 mt-0.5">
                  হাত-কব্জি-আঙুল বাঁকা ও মাথা ঘোরানোসহ আসল পেন্সিল ফ্রেম ড্রয়িং
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChangeInbetweenRenderMode('sdf-morph')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  inbetweenRenderMode === 'sdf-morph'
                    ? 'bg-[#2B7FF7]/20 border-[#2B7FF7]'
                    : 'bg-black/25 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold">SDF Single-Line Morph</div>
                <div className="text-[10px] text-white/60 mt-0.5">
                  কাস্টম আঁকা স্কেচের জন্য দ্রুত অফলাইন শেপ-মর্ফ
                </div>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              {PENCIL_STYLES.map((ps) => (
                <button
                  key={ps.id}
                  type="button"
                  onClick={() => onChangePencilStyle(ps.id)}
                  className={`p-2 rounded-xl border text-left transition-all ${
                    pencilStyle === ps.id
                      ? 'bg-sky-500/20 border-sky-400'
                      : 'bg-black/25 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[11px] font-bold">{ps.label}</div>
                  <div className="text-[10px] text-white/55 mt-0.5">{ps.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Default Bridge Frame Count */}
          <div className="p-3 rounded-xl bg-black/25 border border-white/10 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold">Default Pair-Bridge Frames (A↔B)</div>
              <div className="text-[11px] text-white/60">
                যেকোনো ২টি ফ্রেম সিলেক্ট করে মাঝখানে কয়টি নতুন ফ্রেম জেনারেট হবে
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeDefaultBridgeCount(Math.max(1, defaultBridgeCount - 1))}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-bold"
              >
                -
              </button>
              <span className="w-7 text-center font-mono text-sm font-bold">{defaultBridgeCount}</span>
              <button
                type="button"
                onClick={() => onChangeDefaultBridgeCount(Math.min(12, defaultBridgeCount + 1))}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-bold"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Offline vs Online Mode Toggle */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
          <div className="text-sm font-bold">Engine Mode</div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChangeEngineMode('offline')}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                engineMode === 'offline'
                  ? 'bg-emerald-500/18 border-emerald-400 ring-1 ring-emerald-400/60'
                  : 'bg-black/25 border-white/10 hover:border-white/25'
              }`}
            >
              <Cpu className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold">Offline (On-Device)</div>
                <div className="text-[11px] text-white/65 mt-0.5">
                  ইন্টারনেট ছাড়াই ফোনের প্রসেসর ও GPU দিয়ে ড্রয়িং, ব্লকিং ও কমান্ড চালান
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onChangeEngineMode('online')}
              className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 ${
                engineMode === 'online'
                  ? 'bg-[#2B7FF7]/20 border-[#2B7FF7] ring-1 ring-[#2B7FF7]/60'
                  : 'bg-black/25 border-white/10 hover:border-white/25'
              }`}
            >
              <Cloud className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold">Online (Cloud AI)</div>
                <div className="text-[11px] text-white/65 mt-0.5">
                  Gemini অথবা ChatGPT (OpenAI) দিয়ে ভেক্টর ড্রয়িং ও ইন-বিটুইন প্ল্যানিং
                </div>
              </div>
            </button>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 space-y-1.5">
            <div className="text-[11px] font-bold text-emerald-300">
              Offline ↔ Online Full Feature Parity
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10px] text-white/75">
              <span>• Anime Pencil (Genga / Douga / Rough)</span>
              <span>• Auto 3–4 Disney Principles Analysis</span>
              <span>• Frame A↔B Motion &amp; Direction Tracking</span>
              <span>• Bending Wrists, Fingers &amp; Head Turns</span>
              <span>• Continuous Pair-Bridge Timeline</span>
              <span>• Bengali / English AI Director &amp; Voice</span>
            </div>
          </div>
        </div>

        {/* Real On-Device WebGPU AI Models (~376 MB – 2.2 GB, real download/cache/delete/inference) */}
        <RealModelManager />

        {/* Built-in Instant Offline Engine Modules */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold flex flex-wrap items-center gap-2">
                <span>Offline Model Packs</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                  {readyPacks.length}/{OFFLINE_MODEL_PACKS.length} Ready
                </span>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                    webGpuSupported
                      ? 'bg-sky-500/15 text-sky-300 border-sky-400/30'
                      : 'bg-white/10 text-white/60 border-white/15'
                  }`}
                >
                  {webGpuSupported ? 'WebGPU Ready' : 'CPU / WASM'}
                </span>
              </div>
              <div className="text-[11px] text-white/55 mt-0.5">
                Active:{' '}
                <span className="text-white/90 font-semibold">
                  {activePack ? activePack.title : 'কোনো মডেল সিলেক্ট করা নেই'}
                </span>{' '}
                · Local Cache: <span className="font-mono">{formatBytes(totalCacheBytes)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(!offlinePacks[bestPack.id] || activeOfflineModel !== bestPack.id) && (
                <button
                  type="button"
                  onClick={handleUseBest}
                  disabled={downloadingId !== null}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                >
                  <Crown className="w-3.5 h-3.5" />
                  {offlinePacks[bestPack.id] ? 'Use Best' : 'Download Best'}
                </button>
              )}

              {readyPacks.length > 0 && !confirmClearAll && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setConfirmClearAll(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 inline-flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete All
                </button>
              )}

              {confirmClearAll && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllOfflinePacks();
                      setConfirmClearAll(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors"
                  >
                    সব ডিলিট
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
                  >
                    বাতিল
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {OFFLINE_MODEL_PACKS.map((pack) => {
              const Icon = pack.icon;
              const enabled = Boolean(offlinePacks[pack.id]);
              const isActive = enabled && activeOfflineModel === pack.id;
              const isDownloading = downloadingId === pack.id;
              const isConfirmingDelete = confirmDeleteId === pack.id;
              const isOpenWeight = pack.category === 'openweight';
              const packBytes = enabled
                ? measurePackBytes(pack.id) || new Blob([JSON.stringify(pack.cachePayload)]).size
                : new Blob([JSON.stringify(pack.cachePayload)]).size;

              return (
                <div
                  key={pack.id}
                  className={`p-3 rounded-xl border transition-all space-y-2 ${
                    pack.best
                      ? 'bg-amber-500/[0.06] border-amber-400/35'
                      : pack.recommended
                        ? 'bg-sky-500/[0.06] border-sky-400/35'
                        : isActive
                          ? 'bg-emerald-500/[0.07] border-emerald-400/35'
                          : 'bg-black/25 border-white/10'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          pack.best
                            ? 'bg-amber-500/20'
                            : isOpenWeight
                              ? 'bg-sky-500/20'
                              : 'bg-white/10'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 ${
                            pack.best
                              ? 'text-amber-300'
                              : isOpenWeight
                                ? 'text-sky-300'
                                : 'text-emerald-300'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold">{pack.title}</span>
                          {pack.best && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-amber-500/25 text-amber-200 border border-amber-400/45">
                              <Crown className="w-2.5 h-2.5" />
                              Best
                            </span>
                          )}
                          {pack.recommended && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-sky-500/25 text-sky-200 border border-sky-400/40">
                              Top ~1 GB Free
                            </span>
                          )}
                          {isOpenWeight && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-white/10 text-white/80">
                              {pack.fullWeightLabel}
                            </span>
                          )}
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide bg-emerald-500/25 text-emerald-200 border border-emerald-400/40">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-white/60 leading-snug mt-0.5">
                          {pack.subtitle}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-mono text-white/45 mt-1">
                          <span>{pack.engineLabel}</span>
                          {pack.ramLabel && <span>· {pack.ramLabel}</span>}
                          {pack.licenseLabel && <span>· {pack.licenseLabel}</span>}
                          <span>
                            · {formatBytes(packBytes)}{' '}
                            {enabled ? (isOpenWeight ? '(Profile cached)' : '(Cached)') : '(Not cached)'}
                          </span>
                        </div>
                        {pack.repoId && (
                          <button
                            type="button"
                            onClick={() => handleCopyRepo(pack.repoId!)}
                            className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/35 hover:bg-black/55 border border-white/10 text-[10px] font-mono text-sky-200/90 transition-colors"
                            title="Copy HuggingFace / GGUF model ID"
                          >
                            {copiedRepoId === pack.repoId ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-300" />
                                Copied ID
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                {pack.repoId}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {!enabled ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadPack(pack)}
                          disabled={downloadingId !== null}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                            pack.best
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#141519]'
                              : 'bg-[#2B7FF7] hover:bg-[#3b8bff] text-white'
                          }`}
                        >
                          {isDownloading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              {downloadProgress}%
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              {isOpenWeight ? 'Save Profile' : 'Download'}
                            </>
                          )}
                        </button>
                      ) : isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleConfirmDelete(pack.id)}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors"
                          >
                            ডিলিট
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
                          >
                            বাতিল
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectActiveOfflineModel(pack.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                              isActive
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : 'bg-white/10 hover:bg-white/20 text-white/85'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            {isActive ? 'Ready' : 'Select'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmClearAll(false);
                              setConfirmDeleteId(pack.id);
                            }}
                            title={`Delete ${pack.title}`}
                            aria-label={`Delete ${pack.title}`}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-400/30 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isDownloading && (
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          pack.best ? 'bg-amber-400' : isOpenWeight ? 'bg-sky-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${downloadProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-white/55 bg-black/25 rounded-xl px-3 py-2 border border-white/10">
            এগুলো ইনস্ট্যান্ট <span className="text-emerald-300 font-semibold">Built-in</span> অ্যানিমেশন ইঞ্জিন—WebGPU ছাড়াও যেকোনো ফোনে সাথে সাথে চলে। আর আসল ~376 MB–2.2 GB AI মডেল ডাউনলোড ও চালাতে উপরের <span className="text-sky-300 font-semibold">Real On-Device WebGPU Models</span> প্যানেল ব্যবহার করুন।
          </p>
        </div>

        {/* Embedded Admin Panel (API Settings) with Auto | Direct | Server — matches screenshot */}
        <AdminPanel
          embedded
          routingMode={routingMode}
          onChangeRoutingMode={onChangeRoutingMode}
          token={adminToken}
          onChangeToken={onChangeAdminToken}
          directConfig={directConfig}
          directPasscode={directPasscode}
          onDirectUnlocked={onDirectUnlocked}
          onDirectLocked={onDirectLocked}
          onHealthUpdated={(next) => setHealth(next)}
          onSelectActiveProvider={(provider) => {
            onChangeOnlineProvider(provider);
            onChangeEngineMode('online');
          }}
        />

        {/* Self-Hosted APK Update Notification Card — matches screenshot */}
        <AppUpdateCard
          onUpdateFound={onUpdateFound}
          livePushStatus={livePushStatus}
          latestRemoteUpdate={latestRemoteUpdate}
        />

        {/* Online Cloud Providers Summary */}
        <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold">Online AI Provider Status</span>
              <ShieldCheck className="w-4 h-4 text-[#60A5FA]" />
            </div>
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Full Screen
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  id: 'gemini' as OnlineProvider,
                  title: 'Gemini',
                  model:
                    (routingMode === 'direct'
                      ? directConfig?.providers?.gemini?.model
                      : health?.providers?.gemini?.model) || 'gemini-2.5-flash',
                  configured:
                    routingMode === 'direct'
                      ? Boolean(directConfig?.providers?.gemini?.apiKey)
                      : Boolean(health?.geminiConfigured || directConfig?.providers?.gemini?.apiKey),
                  desc: 'বাংলা ও ছবি দেখে অটো-প্রিন্সিপাল ড্রয়িং ও ইন-বিটুইন প্ল্যানিং',
                },
                {
                  id: 'claude' as OnlineProvider,
                  title: 'Claude (Anthropic)',
                  model:
                    (routingMode === 'direct'
                      ? directConfig?.providers?.claude?.model
                      : health?.providers?.claude?.model) || 'claude-sonnet-4-20250514',
                  configured:
                    routingMode === 'direct'
                      ? Boolean(directConfig?.providers?.claude?.apiKey)
                      : Boolean(health?.claudeConfigured || directConfig?.providers?.claude?.apiKey),
                  desc: 'স্মার্ট বাংলা ডিরেকশন, ভিশন ও অ্যানিমেশন ব্লকিং',
                },
                {
                  id: 'openai' as OnlineProvider,
                  title: 'OpenAI / ChatGPT',
                  model:
                    (routingMode === 'direct'
                      ? directConfig?.providers?.openai?.model
                      : health?.providers?.openai?.model) || 'gpt-4o-mini',
                  configured:
                    routingMode === 'direct'
                      ? Boolean(directConfig?.providers?.openai?.apiKey)
                      : Boolean(health?.openaiConfigured || directConfig?.providers?.openai?.apiKey),
                  desc: 'ডিরেকশন অ্যানালাইসিস ও ভেক্টর JSON ব্লকিং অ্যাকশন',
                },
                {
                  id: 'custom' as OnlineProvider,
                  title: 'Plot / OpenRouter / Custom',
                  model:
                    (routingMode === 'direct'
                      ? directConfig?.providers?.custom?.model
                      : health?.providers?.custom?.model) || 'Any model ID',
                  configured:
                    routingMode === 'direct'
                      ? Boolean(
                          directConfig?.providers?.custom?.apiKey &&
                            directConfig?.providers?.custom?.baseUrl
                        )
                      : Boolean(
                          health?.customConfigured ||
                            (directConfig?.providers?.custom?.apiKey &&
                              directConfig?.providers?.custom?.baseUrl)
                        ),
                  desc: 'যেকোনো OpenAI-compatible এন্ডপয়েন্ট ও সব মডেল',
                },
              ]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeOnlineProvider(item.id);
                  onChangeEngineMode('online');
                }}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  onlineProvider === item.id
                    ? 'bg-[#2B7FF7]/20 border-[#2B7FF7]'
                    : 'bg-black/25 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate">
                    {item.title}
                  </span>
                  <span
                    className={`shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      item.configured
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {item.configured ? 'Connected' : 'Not set'}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-sky-200/80 mt-0.5 truncate">
                  {item.model}
                </div>
                <div className="text-[11px] text-white/60 mt-1">
                  {item.desc}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
