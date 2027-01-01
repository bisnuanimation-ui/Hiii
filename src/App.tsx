import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivePrinciple,
  AnimePencilPlan,
  AnimePencilStyle,
  AppMode,
  AudioTrackInfo,
  BlendModeId,
  BrushKind,
  BrushSettings,
  ColorGradeSettings,
  DirectorAction,
  DirectorBlockStep,
  DirectorResponse,
  DrawStyle,
  EngineMode,
  FillMode,
  InBetweenPlan,
  InBetweenRenderMode,
  LayerItem,
  OnlineProvider,
  ProjectRecord,
  RulerMode,
  RulerSettings,
  SelectionMode,
  ShapeDrawMode,
  SmartTextSettings,
  StabilizerSettings,
  StudioHealthInfo,
  SymmetryMode,
  TimelineFrame,
  TransformMode,
  ViewSettings,
} from './types/studio';
import { DEFAULT_GRADE } from './lib/principles';
import { runOfflineDirector } from './lib/offlineDirector';
import { getLoadedWebLlmModelId, runRealWebLlmChat } from './lib/webllmEngine';
import { analyzeFramePairForPrinciples } from './lib/principleAnalyzer';
import { generateRigDataUrls, RigPresetId } from './lib/sampleRigs';
import {
  buildLocalInBetweenPlan,
  loadImage,
  measureDataUrlCentroid,
  renderInBetweenFrames,
} from './lib/interpolation';
import {
  buildLocalAnimeInBetweenPlan,
  buildLocalAnimePoseSequence,
  LocalAnimeActionKind,
  renderAnimePencilFrameToDataUrl,
} from './lib/animePencilRenderer';
import {
  DEFAULT_SMART_TEXT,
  SMART_TEXT_FONTS,
  TEXT_BUBBLE_OPTIONS,
} from './lib/smartText';
import { MaterialAsset, renderMaterialToDataUrl } from './lib/materials';
import { StudioCanvas, StudioCanvasHandle } from './components/StudioCanvas';
import { GalleryView } from './components/GalleryView';
import { InBetweenPanel } from './components/InBetweenPanel';
import { MultiAgentPanel } from './components/MultiAgentPanel';
import { PrinciplesPanel } from './components/PrinciplesPanel';
import { ColorGradePanel } from './components/ColorGradePanel';
import { EnginePanel, OFFLINE_MODEL_PACKS, OfflineModelPackMeta } from './components/EnginePanel';
import { AdminPanel } from './components/AdminPanel';
import {
  ApiRoutingMode,
  callDirectProvider,
  DirectVaultConfig,
  hasAnyDirectApiKey,
  isDirectProviderReady,
  loadApiRoutingMode,
  loadOpenDirectConfig,
  loadOpenDirectConfigAsync,
  safeParseJsonResponse,
  saveApiRoutingMode,
} from './lib/directApiVault';
import {
  checkForAppUpdate,
  getNotificationPermissionState,
  loadAutoCheckEnabled,
  loadDismissedVersion,
  loadNotifyEnabled,
  loadPermissionPromptSeen,
  RemoteUpdateManifest,
  saveDismissedVersion,
  triggerUpdateNotification,
} from './lib/appUpdater';
import { AppPermissionsModal } from './components/AppPermissionsModal';
import { UpdateAvailableModal } from './components/UpdateAvailableModal';
import { subscribeToLiveAppUpdates } from './lib/firebaseUpdater';
import { BuildHubPanel } from './components/BuildHubPanel';
import { ExportModal } from './components/ExportModal';
import { NewProjectModal } from './components/NewProjectModal';
import { MaterialsDrawer } from './components/MaterialsDrawer';
import { ReferenceWindow } from './components/ReferenceWindow';
import { ColorWheelSheet } from './components/ColorWheelSheet';
import { BrushLibrarySheet } from './components/BrushLibrarySheet';
import { LayerSheet } from './components/LayerSheet';
import { AutoColorModal, AutoColorScope } from './components/AutoColorModal';
import { AnatomyPoseModal } from './components/AnatomyPoseModal';
import { propagateColorsOffline } from './lib/offlineAutoColor';
import { computeOfflineFrameGuess, FrameGuessResult } from './lib/offlineFrameGuess';
import { AssistantMessage, AssistantSheet } from './components/AssistantSheet';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BoxSelect,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Cpu,
  Download,
  Droplet,
  Eraser,
  Eye,
  Film,
  FlipHorizontal2,
  FolderOpen,
  Frame,
  GitBranch,
  Grid3x3,
  Hand,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Lasso,
  Layers,
  LayoutGrid,
  Users,
  Link2,
  Loader2,
  Minus,
  MoreHorizontal,
  Move,
  Music,
  PaintBucket,
  Palette,
  Pause,
  PenTool,
  PersonStanding,
  Pipette,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  Ruler,
  Settings,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Square,
  SquareMinus,
  SquarePlus,
  Trash2,
  Type,
  Undo2,
  Wand2,
  Wind,
  X,
} from 'lucide-react';

const PROJECTS_STORAGE_KEY = 'komaflow_projects_v1';

const DEFAULT_PROJECT: ProjectRecord = {
  id: 'proj-default',
  name: 'Untitled1',
  width: 960,
  height: 640,
  fps: 12,
  targetFrameCount: 12,
  paperColor: '#FFFFFF',
  updatedAt: new Date().toISOString(),
};

const INITIAL_PRINCIPLES: ActivePrinciple[] = [
  { id: 'squash_stretch', weight: 0.78 },
  { id: 'anticipation', weight: 0.65 },
  { id: 'arcs', weight: 0.85 },
  { id: 'slow_in_out', weight: 0.82 },
];

const ENGINE_MODE_STORAGE_KEY = 'komaflow_engine_mode_v1';
const ONLINE_PROVIDER_STORAGE_KEY = 'komaflow_online_provider_v1';
const OFFLINE_PACKS_STORAGE_KEY = 'komaflow_offline_packs_v1';
const ACTIVE_OFFLINE_MODEL_STORAGE_KEY = 'komaflow_active_offline_model_v1';
const AUTO_PRINCIPLES_STORAGE_KEY = 'komaflow_auto_principles_v1';
const DRAW_STYLE_STORAGE_KEY = 'komaflow_draw_style_v1';
const DEFAULT_BRIDGE_STORAGE_KEY = 'komaflow_default_bridge_v1';
const PENCIL_STYLE_STORAGE_KEY = 'komaflow_pencil_style_v1';
const INBETWEEN_RENDER_MODE_STORAGE_KEY = 'komaflow_inbetween_render_mode_v1';
const START_BLANK_STORAGE_KEY = 'komaflow_start_blank_v1';

type FloatingSheet =
  | 'none'
  | 'tools'
  | 'brushes'
  | 'color'
  | 'layers'
  | 'text'
  | 'ruler'
  | 'stabilizer'
  | 'shape'
  | 'view'
  | 'assistant'
  | 'menu';

const TOOL_GRID: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  brush?: BrushKind;
  action?: 'fx' | 'canvas' | 'vector' | 'photo';
}> = [
  { id: 'transform', label: 'Transform', icon: Move, brush: 'transform' },
  { id: 'wand', label: 'Magic wand', icon: Wand2, brush: 'wand' },
  { id: 'lasso', label: 'Lasso', icon: Lasso, brush: 'lasso' },
  { id: 'filter', label: 'Filter', icon: Sparkles, action: 'fx' },
  { id: 'brush', label: 'Brush', icon: PenTool, brush: 'pen' },
  { id: 'eraser', label: 'Eraser', icon: Eraser, brush: 'eraser' },
  { id: 'smudge', label: 'Smudge', icon: Wind, brush: 'smudge' },
  { id: 'blur', label: 'Blur', icon: Droplet, brush: 'blur' },
  { id: 'special', label: 'Special Pen', icon: Sparkles, brush: 'special' },
  { id: 'fill', label: 'Bucket', icon: PaintBucket, brush: 'fill' },
  { id: 'vector', label: 'Vector', icon: Shapes, action: 'vector' },
  { id: 'text', label: 'Text', icon: Type, brush: 'text' },
  { id: 'frame', label: 'Frame Divider', icon: Frame, brush: 'frame' },
  { id: 'eyedropper', label: 'Eyedropper', icon: Pipette, brush: 'eyedropper' },
  { id: 'photo', label: 'Import Photo', icon: ImagePlus, action: 'photo' },
  { id: 'canvas', label: 'Canvas', icon: FolderOpen, action: 'canvas' },
];

const SHAPE_OPTIONS: Array<{ id: ShapeDrawMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'line', label: 'Line' },
  { id: 'rect', label: 'Rect' },
  { id: 'circle', label: 'Circle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'polygon', label: 'Polygon' },
  { id: 'zigzag', label: 'Zigzag' },
  { id: 'bubble', label: 'Bubble' },
];

const RULER_OPTIONS: Array<{ id: RulerMode; label: string }> = [
  { id: 'off', label: 'OFF' },
  { id: 'straight', label: 'Line' },
  { id: 'circle', label: 'Circle' },
  { id: 'ellipse', label: 'Oval' },
  { id: 'radial', label: 'Radial' },
];

const SYMMETRY_OPTIONS: Array<{ id: SymmetryMode; label: string }> = [
  { id: 'off', label: 'OFF' },
  { id: 'mirrorX', label: 'Mirror X' },
  { id: 'mirrorY', label: 'Mirror Y' },
  { id: 'radial4', label: '4-Way' },
  { id: 'radial8', label: '8-Way' },
  { id: 'kaleidoscope', label: 'Kaleido' },
];

export default function App() {
  const canvasRef = useRef<StudioCanvasHandle | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const [mode, setMode] = useState<AppMode>('studio');
  const [activeSheet, setActiveSheet] = useState<FloatingSheet>('none');
  const [showSliders, setShowSliders] = useState(true);
  const [showTimelineDrawer, setShowTimelineDrawer] = useState(true);
  const [timelineMode, setTimelineMode] = useState<'animation' | 'track'>('animation');

  const [showExport, setShowExport] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [showMaterials, setShowMaterials] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);
  const [localBackupEnabled, setLocalBackupEnabled] = useState(true);

  const [startBlankOnLaunch, setStartBlankOnLaunch] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(START_BLANK_STORAGE_KEY);
      return v === null ? true : v === 'true';
    } catch {
      return true;
    }
  });

  const [savedProjects, setSavedProjects] = useState<ProjectRecord[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as ProjectRecord[];
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [currentProject, setCurrentProject] = useState<ProjectRecord>(
    () => savedProjects[0] ?? DEFAULT_PROJECT
  );

  // Independent per-frame layer state: each frame owns its own completely separate layers
  const [frameLayerMap, setFrameLayerMap] = useState<
    Record<string, { layers: LayerItem[]; activeLayerId: string }>
  >({});
  const [showAutoColor, setShowAutoColor] = useState(false);
  const [showAnatomy3d, setShowAnatomy3d] = useState(false);
  const [refOverrideUrl, setRefOverrideUrl] = useState<string>('');
  const [autoColorRunning, setAutoColorRunning] = useState(false);
  const [autoColorProgress, setAutoColorProgress] = useState<{
    done: number;
    total: number;
    frameIdx: number;
  } | null>(null);

  const [brush, setBrush] = useState<BrushSettings>({
    kind: 'pen',
    color: '#000000',
    size: 14,
    opacity: 1,
    hardness: 0.9,
    stabilizer: 6,
    taper: true,
    mirrorX: false,
  });

  const [fillMode, setFillMode] = useState<FillMode>('fill');
  const [fillTolerance, setFillTolerance] = useState(36);
  const [gapRecognition, setGapRecognition] = useState(true);
  const [showTolerancePop, setShowTolerancePop] = useState(false);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('replace');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [transformRepeat, setTransformRepeat] = useState(false);
  const [transformX, setTransformX] = useState(0);
  const [transformY, setTransformY] = useState(0);

  const [shapeMode, setShapeMode] = useState<ShapeDrawMode>('off');
  const [rulerSettings, setRulerSettings] = useState<RulerSettings>({
    ruler: 'off',
    symmetry: 'off',
    color: '#2B7FF7',
  });
  const [stabilizerSettings, setStabilizerSettings] = useState<StabilizerSettings>({
    method: 'realtime',
    constant: 6,
    fastStrokes: 4,
    forceFade: false,
    startLength: 30,
    endLength: 30,
    fadeShape: 'round',
  });
  const [viewSettings, setViewSettings] = useState<ViewSettings>({
    showReference: false,
    showGrid: false,
    gridSpacing: 48,
    showMangaBorder: false,
    displayMode: 'smooth',
    layerBg: 'dark-checker',
  });

  const [smartText, setSmartText] = useState<SmartTextSettings>({ ...DEFAULT_SMART_TEXT });
  const [flipViewX, setFlipViewX] = useState(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showOnionSkin, setShowOnionSkin] = useState(false);
  const [smartGuessEnabled, setSmartGuessEnabled] = useState(true);
  const [frameGuess, setFrameGuess] = useState<FrameGuessResult | null>(null);
  const [showMotionArc, setShowMotionArc] = useState(false);
  const [showPaperBg, setShowPaperBg] = useState(true);

  const [grade, setGrade] = useState<ColorGradeSettings>({ ...DEFAULT_GRADE });

  // Animation frames state
  const [firstFrameUrl, setFirstFrameUrl] = useState<string>('');
  const [lastFrameUrl, setLastFrameUrl] = useState<string>('');
  const [firstDuration, setFirstDuration] = useState(1);
  const [lastDuration, setLastDuration] = useState(1);
  const [inBetweens, setInBetweens] = useState<TimelineFrame[]>([]);
  const [targetFrameCount, setTargetFrameCount] = useState(12);
  const [fps, setFps] = useState(12);
  const [principles, setPrinciples] = useState<ActivePrinciple[]>(INITIAL_PRINCIPLES);
  const [plan, setPlan] = useState<InBetweenPlan | null>(null);
  const [firstCentroid, setFirstCentroid] = useState<{ x: number; y: number } | null>(null);
  const [lastCentroid, setLastCentroid] = useState<{ x: number; y: number } | null>(null);

  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [audioTrack, setAudioTrack] = useState<AudioTrackInfo | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [frameRevision, setFrameRevision] = useState(0);

  const [runningModel, setRunningModel] = useState(false);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [engineMode, setEngineMode] = useState<EngineMode>(() => {
    try {
      const v = localStorage.getItem(ENGINE_MODE_STORAGE_KEY);
      return v === 'offline' || v === 'online' ? v : 'online';
    } catch {
      return 'online';
    }
  });
  const [onlineProvider, setOnlineProvider] = useState<OnlineProvider>(() => {
    try {
      const v = localStorage.getItem(ONLINE_PROVIDER_STORAGE_KEY);
      return v === 'openai' || v === 'gemini' || v === 'claude' || v === 'custom' ? v : 'gemini';
    } catch {
      return 'gemini';
    }
  });
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [routingMode, setRoutingMode] = useState<ApiRoutingMode>(() => loadApiRoutingMode());
  const [directConfig, setDirectConfig] = useState<DirectVaultConfig | null>(() => loadOpenDirectConfig());
  const [directPasscode, setDirectPasscode] = useState<string | null>('open-byok');
  const [availableUpdate, setAvailableUpdate] = useState<RemoteUpdateManifest | null>(null);
  const [livePushStatus, setLivePushStatus] = useState<'connecting' | 'live' | 'error'>('connecting');
  const [latestRemoteUpdate, setLatestRemoteUpdate] = useState<RemoteUpdateManifest | null>(null);
  const [showPermissionsModal, setShowPermissionsModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !loadPermissionPromptSeen();
  });
  const notifiedVersionRef = useRef<string>('');
  useEffect(() => {
    let active = true;
    loadOpenDirectConfigAsync()
      .then((hydrated) => {
        if (!active) return;
        setDirectConfig(hydrated);
        if (hasAnyDirectApiKey(hydrated)) {
          setOnlineProvider(hydrated.activeProvider);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    saveApiRoutingMode(routingMode);
  }, [routingMode]);
  useEffect(() => {
    const unsubscribe = subscribeToLiveAppUpdates(
      (manifest, hasUpdate) => {
        setLatestRemoteUpdate(manifest);
        if (!hasUpdate) return;
        if (loadDismissedVersion() === manifest.version && !manifest.mandatory) return;
        setAvailableUpdate(manifest);
        if (
          (loadNotifyEnabled() || getNotificationPermissionState() === 'granted') &&
          notifiedVersionRef.current !== manifest.version
        ) {
          notifiedVersionRef.current = manifest.version;
          triggerUpdateNotification(manifest);
        }
      },
      (status) => setLivePushStatus(status)
    );
    return unsubscribe;
  }, []);
  useEffect(() => {
    if (!loadAutoCheckEnabled()) return;
    let active = true;
    checkForAppUpdate()
      .then((res) => {
        if (!active || !res.hasUpdate) return;
        if (loadDismissedVersion() === res.manifest.version && !res.manifest.mandatory) return;
        setAvailableUpdate(res.manifest);
        if (loadNotifyEnabled() && notifiedVersionRef.current !== res.manifest.version) {
          notifiedVersionRef.current = res.manifest.version;
          triggerUpdateNotification(res.manifest);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [offlinePacks, setOfflinePacks] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_PACKS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // Ignore parse errors
    }
    return {
      'gemma-4bit': true,
      'anime-pose-pack': true,
      'rife-interp': true,
      'whisper-base': true,
    };
  });
  const [activeOfflineModel, setActiveOfflineModel] = useState<string>(() => {
    try {
      const v = localStorage.getItem(ACTIVE_OFFLINE_MODEL_STORAGE_KEY);
      return v || 'gemma-4bit';
    } catch {
      return 'gemma-4bit';
    }
  });

  const [autoPrinciples, setAutoPrinciples] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(AUTO_PRINCIPLES_STORAGE_KEY);
      return v === null ? true : v === 'true';
    } catch {
      return true;
    }
  });
  const [drawStyle, setDrawStyle] = useState<DrawStyle>(() => {
    try {
      const v = localStorage.getItem(DRAW_STYLE_STORAGE_KEY);
      return v === 'clean-ink' || v === 'sketch' ? v : 'cel-shaded';
    } catch {
      return 'cel-shaded';
    }
  });
  const [defaultBridgeCount, setDefaultBridgeCount] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem(DEFAULT_BRIDGE_STORAGE_KEY));
      return Number.isFinite(n) && n >= 1 && n <= 12 ? Math.round(n) : 4;
    } catch {
      return 4;
    }
  });
  const [pencilStyle, setPencilStyle] = useState<AnimePencilStyle>(() => {
    try {
      const v = localStorage.getItem(PENCIL_STYLE_STORAGE_KEY);
      return v === 'douga' || v === 'rough-pencil' ? v : 'genga';
    } catch {
      return 'genga';
    }
  });
  const [inbetweenRenderMode, setInbetweenRenderMode] = useState<InBetweenRenderMode>(() => {
    try {
      const v = localStorage.getItem(INBETWEEN_RENDER_MODE_STORAGE_KEY);
      return v === 'sdf-morph' ? 'sdf-morph' : 'anime-pencil';
    } catch {
      return 'anime-pencil';
    }
  });

  // Continuous Pair-to-Pair Frame Bridging (hold / long-press OR tap any 2 frames!)
  const [pairSelectMode, setPairSelectMode] = useState(false);
  const [pairA, setPairA] = useState<number | null>(null);
  const [pairB, setPairB] = useState<number | null>(null);
  const [bridgeCount, setBridgeCount] = useState<number>(defaultBridgeCount);
  const [bridgingPair, setBridgingPair] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  useEffect(() => {
    setBridgeCount(defaultBridgeCount);
  }, [defaultBridgeCount]);

  useEffect(() => {
    try {
      localStorage.setItem(ENGINE_MODE_STORAGE_KEY, engineMode);
      localStorage.setItem(ONLINE_PROVIDER_STORAGE_KEY, onlineProvider);
      localStorage.setItem(OFFLINE_PACKS_STORAGE_KEY, JSON.stringify(offlinePacks));
      localStorage.setItem(ACTIVE_OFFLINE_MODEL_STORAGE_KEY, activeOfflineModel);
      localStorage.setItem(AUTO_PRINCIPLES_STORAGE_KEY, String(autoPrinciples));
      localStorage.setItem(DRAW_STYLE_STORAGE_KEY, drawStyle);
      localStorage.setItem(DEFAULT_BRIDGE_STORAGE_KEY, String(defaultBridgeCount));
      localStorage.setItem(PENCIL_STYLE_STORAGE_KEY, pencilStyle);
      localStorage.setItem(INBETWEEN_RENDER_MODE_STORAGE_KEY, inbetweenRenderMode);
      localStorage.setItem(START_BLANK_STORAGE_KEY, String(startBlankOnLaunch));
    } catch {
      // Ignore storage errors
    }
  }, [
    activeOfflineModel,
    autoPrinciples,
    defaultBridgeCount,
    drawStyle,
    engineMode,
    inbetweenRenderMode,
    offlinePacks,
    onlineProvider,
    pencilStyle,
    startBlankOnLaunch,
  ]);

  const toggleSheet = (sheet: FloatingSheet) => {
    setActiveSheet((cur) => (cur === sheet ? 'none' : sheet));
  };

  useEffect(() => {
    if (!localBackupEnabled) return;
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(savedProjects.slice(0, 20)));
    } catch {
      // Ignore quota errors
    }
  }, [localBackupEnabled, savedProjects]);

  const showToast = useCallback((text: string, type: 'ok' | 'error' = 'ok') => {
    setNotice({ type, text });
    if (type === 'ok') {
      window.setTimeout(() => setNotice(null), 3200);
    }
  }, []);

  const handleDownloadOfflinePack = useCallback(
    (id: string, payload: OfflineModelPackMeta['cachePayload']) => {
      try {
        localStorage.setItem(
          `komaflow_pack_${id}`,
          JSON.stringify({ ...payload, cachedAt: new Date().toISOString() })
        );
      } catch {
        // Ignore storage quota errors
      }
      setOfflinePacks((prev) => ({ ...prev, [id]: true }));
      const meta = OFFLINE_MODEL_PACKS.find((p) => p.id === id);
      if (meta?.best || !offlinePacks[activeOfflineModel]) {
        setActiveOfflineModel(id);
      }
      showToast(
        meta?.category === 'openweight'
          ? `${meta.title} প্রোফাইল ও মডেল ID সেভ করা হয়েছে`
          : `${meta ? meta.title : id} ডাউনলোড ও ক্যাশ করা হয়েছে`
      );
    },
    [activeOfflineModel, offlinePacks, showToast]
  );

  const handleDeleteOfflinePack = useCallback(
    (id: string) => {
      try {
        localStorage.removeItem(`komaflow_pack_${id}`);
      } catch {
        // Ignore storage errors
      }
      const nextPacks = { ...offlinePacks, [id]: false };
      setOfflinePacks(nextPacks);
      if (activeOfflineModel === id) {
        const fallback = OFFLINE_MODEL_PACKS.find((p) => p.id !== id && nextPacks[p.id]);
        setActiveOfflineModel(fallback ? fallback.id : '');
      }
      const meta = OFFLINE_MODEL_PACKS.find((p) => p.id === id);
      showToast(`${meta ? meta.title : id} ডিলিট করা হয়েছে`);
    },
    [activeOfflineModel, offlinePacks, showToast]
  );

  const handleClearAllOfflinePacks = useCallback(() => {
    const emptyState: Record<string, boolean> = {};
    for (const pack of OFFLINE_MODEL_PACKS) {
      emptyState[pack.id] = false;
      try {
        localStorage.removeItem(`komaflow_pack_${pack.id}`);
      } catch {
        // Ignore storage errors
      }
    }
    setOfflinePacks(emptyState);
    setActiveOfflineModel('');
    showToast('সব অফলাইন মডেল ডিলিট করা হয়েছে');
  }, [showToast]);

  const handleSelectActiveOfflineModel = useCallback(
    (id: string) => {
      setActiveOfflineModel(id);
      const meta = OFFLINE_MODEL_PACKS.find((p) => p.id === id);
      showToast(`Active offline model: ${meta ? meta.title : id}`);
    },
    [showToast]
  );

  const loadRigPreset = useCallback(
    async (preset: RigPresetId) => {
      const rig = generateRigDataUrls(preset);
      setFirstFrameUrl(rig.firstFrame);
      setLastFrameUrl(rig.lastFrame);
      setFirstDuration(1);
      setLastDuration(1);
      setActiveFrameIdx(0);
      setFrameRevision((r) => r + 1);

      if (preset === 'blank') {
        setInBetweens([]);
        setPlan(null);
        setFirstCentroid(null);
        setLastCentroid(null);
        return;
      }

      const [c1, c2] = await Promise.all([
        measureDataUrlCentroid(rig.firstFrame),
        measureDataUrlCentroid(rig.lastFrame),
      ]);
      setFirstCentroid(c1);
      setLastCentroid(c2);

      const initialPlan = buildLocalInBetweenPlan(targetFrameCount, principles, true);
      const rendered = await renderInBetweenFrames(
        rig.firstFrame,
        rig.lastFrame,
        initialPlan,
        true
      );
      setPlan(initialPlan);
      setInBetweens(
        rendered.map((url, idx) => ({
          id: `init-${preset}-${idx + 1}`,
          role: 'inbetween',
          label: `F${String(idx + 2).padStart(2, '0')}`,
          dataUrl: url,
          duration: 1,
          param: initialPlan.frames[idx],
        }))
      );
    },
    [principles, targetFrameCount]
  );

  useEffect(() => {
    void loadRigPreset('blank');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRunModelQuick = useCallback(
    async (engine: 'gemini' | 'local' = 'gemini') => {
      if (!firstFrameUrl || !lastFrameUrl) {
        showToast('Draw or upload both Key A and Key B first.', 'error');
        return;
      }
      setRunningModel(true);
      setNotice(null);
      setIsPlaying(false);
      setActiveSheet('none');

      try {
        let computedPlan: InBetweenPlan;
        if (engine === 'gemini' && navigator.onLine) {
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
                preserveShape: true,
                principles,
              }),
            });
            const data = await safeParseJsonResponse<InBetweenPlan & { error?: string }>(res);
            if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
            computedPlan = data as InBetweenPlan;
          } catch {
            computedPlan = buildLocalInBetweenPlan(targetFrameCount, principles, true);
          }
        } else {
          computedPlan = buildLocalInBetweenPlan(targetFrameCount, principles, true);
        }

        const rendered = await renderInBetweenFrames(
          firstFrameUrl,
          lastFrameUrl,
          computedPlan,
          true
        );

        const nextFrames: TimelineFrame[] = rendered.map((url, idx) => ({
          id: `run-${Date.now()}-${idx + 1}`,
          role: 'inbetween',
          label: `F${String(idx + 2).padStart(2, '0')}`,
          dataUrl: url,
          duration: 1,
          param: computedPlan.frames[idx],
        }));

        setPlan(computedPlan);
        setInBetweens(nextFrames);
        setActiveFrameIdx(0);
        setFrameRevision((r) => r + 1);
        setIsPlaying(true);
        showToast(
          computedPlan.engine === 'gemini-helium'
            ? `Gemini generated ${nextFrames.length} frames.`
            : `Local engine generated ${nextFrames.length} frames.`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Model run failed.', 'error');
      } finally {
        setRunningModel(false);
      }
    },
    [firstFrameUrl, fps, lastFrameUrl, principles, showToast, targetFrameCount]
  );

  const handleCreateProject = useCallback(
    (project: ProjectRecord, rigPreset: RigPresetId) => {
      setSavedProjects((prev) => [project, ...prev]);
      setCurrentProject(project);
      setFps(project.fps);
      setTargetFrameCount(project.targetFrameCount);
      setShowPaperBg(project.paperColor !== 'transparent');
      setGrade({ ...DEFAULT_GRADE });
      setIsPlaying(false);
      setActiveSheet('none');
      setMode('studio');
      showToast(`Created ${project.name}`);
      void loadRigPreset(rigPreset);
    },
    [loadRigPreset, showToast]
  );

  const handleSelectProject = useCallback((project: ProjectRecord, autoPlay = false) => {
    setCurrentProject(project);
    setFps(project.fps);
    setTargetFrameCount(project.targetFrameCount);
    setShowPaperBg(project.paperColor !== 'transparent');
    setFrameRevision((r) => r + 1);
    setActiveSheet('none');
    setMode('studio');
    setIsPlaying(autoPlay);
  }, []);

  const handleDuplicateProject = useCallback(
    (project: ProjectRecord) => {
      const copy: ProjectRecord = {
        ...project,
        id: `proj-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        name: `${project.name} Copy`,
        updatedAt: new Date().toISOString(),
        thumbnailUrl: project.id === currentProject.id ? firstFrameUrl : project.thumbnailUrl,
      };
      setSavedProjects((prev) => [copy, ...prev]);
      showToast(`Duplicated ${project.name}`);
    },
    [currentProject.id, firstFrameUrl, showToast]
  );

  const handleCreateBlankFile = useCallback(
    (customName?: string) => {
      const nextNum = savedProjects.length + 1;
      const blankProj: ProjectRecord = {
        id: `proj-${Date.now()}`,
        name: customName?.trim() || `Blank File ${nextNum}`,
        width: 960,
        height: 640,
        fps: 12,
        targetFrameCount: 12,
        paperColor: '#FFFFFF',
        updatedAt: new Date().toISOString(),
      };
      handleCreateProject(blankProj, 'blank');
    },
    [handleCreateProject, savedProjects.length]
  );

  const handleClearCurrentCanvas = useCallback(() => {
    setIsPlaying(false);
    setActiveSheet('none');
    void loadRigPreset('blank');
    showToast('ক্যানভাস পরিষ্কার করে ফাঁকা করা হয়েছে');
  }, [loadRigPreset, showToast]);

  const handleBatchDeleteProjects = useCallback(
    (ids: string[]) => {
      setSavedProjects((prev) => {
        const next = prev.filter((p) => !ids.includes(p.id));
        if (next.length === 0) {
          setCurrentProject(DEFAULT_PROJECT);
          void loadRigPreset('blank');
        } else if (ids.includes(currentProject.id)) {
          setCurrentProject(next[0]);
        }
        return next;
      });
      showToast('সিলেক্ট করা ফাইল ডিলিট করা হয়েছে');
    },
    [currentProject.id, loadRigPreset, showToast]
  );

  const handleDeleteAllProjects = useCallback(() => {
    setSavedProjects([]);
    setCurrentProject(DEFAULT_PROJECT);
    setIsPlaying(false);
    void loadRigPreset('blank');
    try {
      localStorage.removeItem(PROJECTS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showToast('সব প্রজেক্ট ও ফাইল ডিলিট করা হয়েছে');
  }, [loadRigPreset, showToast]);

  useEffect(() => {
    if (!firstFrameUrl || !lastFrameUrl) return;
    let active = true;
    Promise.all([
      measureDataUrlCentroid(firstFrameUrl),
      measureDataUrlCentroid(lastFrameUrl),
    ])
      .then(([c1, c2]) => {
        if (!active) return;
        setFirstCentroid(c1);
        setLastCentroid(c2);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [firstFrameUrl, lastFrameUrl]);

  const timelineFrames = useMemo<TimelineFrame[]>(() => {
    if (!firstFrameUrl && !lastFrameUrl) return [];
    return [
      { id: 'key-first', role: 'first', label: 'Key A', dataUrl: firstFrameUrl, duration: firstDuration },
      ...inBetweens,
      { id: 'key-last', role: 'last', label: 'Key B', dataUrl: lastFrameUrl, duration: lastDuration },
    ];
  }, [firstDuration, firstFrameUrl, inBetweens, lastDuration, lastFrameUrl]);

  const clampedIdx = Math.min(activeFrameIdx, Math.max(0, timelineFrames.length - 1));
  const activeFrame = timelineFrames[clampedIdx] ?? {
    id: 'empty',
    role: 'first' as const,
    label: 'Key A',
    dataUrl: '',
    duration: 1,
  };

  const activeFrameStorageKey = `${currentProject.id}::${activeFrame.id}`;
  const activeFrameStorageKeyRef = useRef(activeFrameStorageKey);
  activeFrameStorageKeyRef.current = activeFrameStorageKey;

  // Nearest drawn previous & next frames for 100% offline Smart Frame-Guess
  const guessNeighbors = useMemo(() => {
    if (timelineFrames.length < 3) return null;
    if (clampedIdx <= 0 || clampedIdx >= timelineFrames.length - 1) return null;

    let prevIdx = -1;
    for (let i = clampedIdx - 1; i >= 0; i--) {
      if (timelineFrames[i]?.dataUrl) {
        prevIdx = i;
        break;
      }
    }
    let nextIdx = -1;
    for (let i = clampedIdx + 1; i < timelineFrames.length; i++) {
      if (timelineFrames[i]?.dataUrl) {
        nextIdx = i;
        break;
      }
    }
    if (prevIdx < 0 || nextIdx <= prevIdx) return null;

    const prevFrame = timelineFrames[prevIdx];
    const nextFrame = timelineFrames[nextIdx];
    const t = (clampedIdx - prevIdx) / (nextIdx - prevIdx);
    return {
      prevUrl: prevFrame.dataUrl,
      nextUrl: nextFrame.dataUrl,
      prevLabel: prevFrame.label,
      nextLabel: nextFrame.label,
      t,
    };
  }, [clampedIdx, timelineFrames]);

  useEffect(() => {
    if (!smartGuessEnabled || isPlaying || !guessNeighbors) {
      setFrameGuess(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      computeOfflineFrameGuess({
        prevUrl: guessNeighbors.prevUrl,
        nextUrl: guessNeighbors.nextUrl,
        t: guessNeighbors.t,
        width: currentProject.width,
        height: currentProject.height,
        prevLabel: guessNeighbors.prevLabel,
        nextLabel: guessNeighbors.nextLabel,
      })
        .then((res) => {
          if (!cancelled) setFrameGuess(res);
        })
        .catch(() => {
          if (!cancelled) setFrameGuess(null);
        });
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    currentProject.height,
    currentProject.width,
    guessNeighbors,
    isPlaying,
    smartGuessEnabled,
  ]);

  const makeDefaultFrameLayers = useCallback((seed: string): { layers: LayerItem[]; activeLayerId: string } => {
    const safeSeed = seed.replace(/[^a-zA-Z0-9_-]/g, '_');
    const bgId = `l-${safeSeed}-1`;
    const inkId = `l-${safeSeed}-2`;
    return {
      layers: [
        {
          id: bgId,
          name: '1',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          clipBelow: false,
          alphaLock: false,
        },
        {
          id: inkId,
          name: '2',
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          clipBelow: false,
          alphaLock: false,
        },
      ],
      activeLayerId: inkId,
    };
  }, []);

  const currentFrameLayerState = useMemo(
    () => frameLayerMap[activeFrameStorageKey] ?? makeDefaultFrameLayers(activeFrame.id),
    [activeFrame.id, activeFrameStorageKey, frameLayerMap, makeDefaultFrameLayers]
  );
  const layers = currentFrameLayerState.layers;
  const activeLayerId = currentFrameLayerState.activeLayerId;

  const setLayers = useCallback(
    (updater: LayerItem[] | ((prev: LayerItem[]) => LayerItem[])) => {
      const key = activeFrameStorageKeyRef.current;
      const frameIdPart = key.split('::').slice(1).join('::') || 'empty';
      setFrameLayerMap((prev) => {
        const entry = prev[key] ?? makeDefaultFrameLayers(frameIdPart);
        const nextLayers =
          typeof updater === 'function' ? updater(entry.layers) : updater;
        const nextActive = nextLayers.some((l) => l.id === entry.activeLayerId)
          ? entry.activeLayerId
          : nextLayers[nextLayers.length - 1]?.id || entry.activeLayerId;
        return {
          ...prev,
          [key]: { layers: nextLayers, activeLayerId: nextActive },
        };
      });
    },
    [makeDefaultFrameLayers]
  );

  const setActiveLayerId = useCallback(
    (nextId: string) => {
      const key = activeFrameStorageKeyRef.current;
      const frameIdPart = key.split('::').slice(1).join('::') || 'empty';
      setFrameLayerMap((prev) => {
        const entry = prev[key] ?? makeDefaultFrameLayers(frameIdPart);
        return {
          ...prev,
          [key]: { ...entry, activeLayerId: nextId },
        };
      });
    },
    [makeDefaultFrameLayers]
  );

  const totalUnits = useMemo(
    () => timelineFrames.reduce((acc, f) => acc + Math.max(1, f.duration || 1), 0),
    [timelineFrames]
  );

  // Pre-decode timeline frames so playback stays crisp and stutter-free
  useEffect(() => {
    if (timelineFrames.length === 0) return;
    timelineFrames.forEach((frame) => {
      if (!frame.dataUrl) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = frame.dataUrl;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, [timelineFrames]);

  const timelineFramesRef = useRef(timelineFrames);
  timelineFramesRef.current = timelineFrames;
  const activeFrameIdxRef = useRef(clampedIdx);
  activeFrameIdxRef.current = clampedIdx;

  useEffect(() => {
    if (!isPlaying || timelineFrames.length < 2) return;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsedMs = 0;

    const tick = (now: number) => {
      const frames = timelineFramesRef.current;
      if (frames.length < 2) return;
      const dt = Math.min(200, Math.max(0, now - lastTime));
      lastTime = now;
      elapsedMs += dt;

      let idx = activeFrameIdxRef.current % frames.length;
      const baseFrameMs = 1000 / Math.max(1, fps);
      let frameDurationMs = Math.max(16, baseFrameMs * Math.max(1, frames[idx]?.duration || 1));

      let advanced = false;
      while (elapsedMs >= frameDurationMs) {
        elapsedMs -= frameDurationMs;
        idx = (idx + 1) % frames.length;
        frameDurationMs = Math.max(16, baseFrameMs * Math.max(1, frames[idx]?.duration || 1));
        advanced = true;
      }

      if (advanced) {
        activeFrameIdxRef.current = idx;
        setActiveFrameIdx(idx);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [fps, isPlaying, timelineFrames.length]);

  useEffect(() => {
    const el = audioElRef.current;
    if (!el || !audioTrack) return;
    if (isPlaying) el.play().catch(() => {});
    else el.pause();
  }, [audioTrack, isPlaying]);

  const handleCompositeChange = useCallback(
    (dataUrl: string) => {
      if (isPlaying) return;
      if (clampedIdx === 0) setFirstFrameUrl(dataUrl);
      else if (clampedIdx === timelineFrames.length - 1) setLastFrameUrl(dataUrl);
      else {
        setInBetweens((prev) =>
          prev.map((item, i) =>
            i === clampedIdx - 1 ? { ...item, dataUrl, edited: true } : item
          )
        );
      }
    },
    [clampedIdx, isPlaying, timelineFrames.length]
  );

  const addBlankFrame = () => {
    const newFrame: TimelineFrame = {
      id: `blank-${Date.now()}`,
      role: 'inbetween',
      label: `F${String(inBetweens.length + 2).padStart(2, '0')}`,
      dataUrl: '',
      duration: 1,
      edited: true,
    };
    const insertAt = Math.min(inBetweens.length, Math.max(0, clampedIdx));
    setInBetweens((prev) => {
      const next = [...prev];
      next.splice(insertAt, 0, newFrame);
      return next;
    });
    setActiveFrameIdx(insertAt + 1);
    setFrameRevision((r) => r + 1);
    setShowTimelineDrawer(true);
    showToast('New blank frame added');
  };

  const duplicateActiveFrame = () => {
    if (!activeFrame.dataUrl) {
      addBlankFrame();
      return;
    }
    const newId = `dup-${Date.now()}`;
    const copy: TimelineFrame = {
      id: newId,
      role: 'inbetween',
      label: `F${String(inBetweens.length + 2).padStart(2, '0')}`,
      dataUrl: activeFrame.dataUrl,
      duration: activeFrame.duration || 1,
      edited: true,
    };
    const srcStorageKey = activeFrameStorageKey;
    const destStorageKey = `${currentProject.id}::${newId}`;
    const srcEntry = frameLayerMap[srcStorageKey] ?? makeDefaultFrameLayers(activeFrame.id);
    const layerIdMap: Record<string, string> = {};
    const clonedLayers = srcEntry.layers.map((l, idx) => {
      const freshId = `l-${newId}-${idx + 1}`;
      layerIdMap[l.id] = freshId;
      return { ...l, id: freshId };
    });
    const clonedActiveId = layerIdMap[srcEntry.activeLayerId] || clonedLayers[clonedLayers.length - 1]?.id || '';
    canvasRef.current?.cloneFrameBuffer(srcStorageKey, destStorageKey, layerIdMap);
    setFrameLayerMap((prev) => ({
      ...prev,
      [destStorageKey]: { layers: clonedLayers, activeLayerId: clonedActiveId },
    }));

    const insertAt = Math.min(inBetweens.length, Math.max(0, clampedIdx));
    setInBetweens((prev) => {
      const next = [...prev];
      next.splice(insertAt, 0, copy);
      return next;
    });
    setActiveFrameIdx(insertAt + 1);
    setFrameRevision((r) => r + 1);
    setShowTimelineDrawer(true);
    showToast('Frame duplicated (with its own separate layers)');
  };

  const deleteActiveFrame = () => {
    if (activeFrame.role !== 'inbetween') {
      showToast('Key A and Key B stay locked. Select a middle frame to delete.', 'error');
      return;
    }
    const delStorageKey = activeFrameStorageKey;
    canvasRef.current?.dropFrameBuffer(delStorageKey);
    setFrameLayerMap((prev) => {
      if (!(delStorageKey in prev)) return prev;
      const next = { ...prev };
      delete next[delStorageKey];
      return next;
    });
    const removeIdx = clampedIdx - 1;
    setInBetweens((prev) => prev.filter((_, i) => i !== removeIdx));
    setActiveFrameIdx((prev) => Math.max(0, prev - 1));
    setFrameRevision((r) => r + 1);
    showToast('Frame deleted');
  };

  const handleRunAutoColor = async (opts: {
    referenceIndex: number;
    scope: AutoColorScope;
    lineThreshold: number;
    bleedPx: number;
    skipAlreadyColored: boolean;
    separateColorLayer: boolean;
  }) => {
    const framesSnapshot = [...timelineFrames];
    const targetIndices = framesSnapshot
      .map((f, idx) => ({ f, idx }))
      .filter(({ f, idx }) => {
        if (idx === opts.referenceIndex || !f.dataUrl) return false;
        if (opts.scope === 'forward') return idx > opts.referenceIndex;
        if (opts.scope === 'backward') return idx < opts.referenceIndex;
        return true;
      })
      .map(({ idx }) => idx);

    if (targetIndices.length === 0) {
      showToast('কোনো খালি টার্গেট ফ্রেম পাওয়া যায়নি।', 'error');
      return;
    }

    setAutoColorRunning(true);
    setAutoColorProgress({ done: 0, total: targetIndices.length, frameIdx: targetIndices[0] });
    setIsPlaying(false);

    try {
      const results = await propagateColorsOffline(
        framesSnapshot.map((f) => f.dataUrl || ''),
        opts.referenceIndex,
        targetIndices,
        currentProject.width,
        currentProject.height,
        {
          lineThreshold: opts.lineThreshold,
          bleedPx: opts.bleedPx,
          skipAlreadyColored: opts.skipAlreadyColored,
          progress: (done, total, frameIdx) => {
            setAutoColorProgress({ done, total, frameIdx });
          },
        }
      );

      let nextFirstUrl = firstFrameUrl;
      let nextLastUrl = lastFrameUrl;
      const nextInBetweens = [...inBetweens];
      const layerUpdates: Record<string, { layers: LayerItem[]; activeLayerId: string }> = {};

      for (const res of results) {
        const frameObj = framesSnapshot[res.frameIndex];
        if (!frameObj) continue;

        if (res.frameIndex === 0) nextFirstUrl = res.coloredDataUrl;
        else if (res.frameIndex === framesSnapshot.length - 1) nextLastUrl = res.coloredDataUrl;
        else {
          const midIdx = res.frameIndex - 1;
          if (nextInBetweens[midIdx]) {
            nextInBetweens[midIdx] = {
              ...nextInBetweens[midIdx],
              dataUrl: res.coloredDataUrl,
              edited: true,
            };
          }
        }

        if (opts.separateColorLayer) {
          const sKey = `${currentProject.id}::${frameObj.id}`;
          const existing =
            layerUpdates[sKey] ??
            frameLayerMap[sKey] ??
            makeDefaultFrameLayers(frameObj.id);
          let colorLayerId = existing.layers.find((l) => l.name === 'Auto Color')?.id;
          let updatedLayers = existing.layers;
          if (!colorLayerId) {
            colorLayerId = `l-autocolor-${frameObj.id.replace(/[^a-zA-Z0-9_-]/g, '_')}-${Date.now()}-${res.frameIndex}`;
            const newLayer: LayerItem = {
              id: colorLayerId,
              name: 'Auto Color',
              visible: true,
              locked: false,
              opacity: 1,
              blendMode: 'source-over',
              clipBelow: false,
              alphaLock: false,
            };
            // Place Auto Color underneath the top line-art layer of this specific frame
            updatedLayers = [newLayer, ...existing.layers];
          }
          layerUpdates[sKey] = {
            layers: updatedLayers,
            activeLayerId: existing.activeLayerId,
          };
          if (frameObj.dataUrl && !frameLayerMap[sKey] && sKey !== activeFrameStorageKey) {
            await canvasRef.current?.applyLayerImageToFrame(
              sKey,
              existing.activeLayerId,
              frameObj.dataUrl
            );
          }
          await canvasRef.current?.applyLayerImageToFrame(
            sKey,
            colorLayerId,
            res.colorLayerDataUrl
          );
        }
      }

      if (Object.keys(layerUpdates).length > 0) {
        setFrameLayerMap((prev) => ({ ...prev, ...layerUpdates }));
      }
      if (nextFirstUrl !== firstFrameUrl) setFirstFrameUrl(nextFirstUrl);
      if (nextLastUrl !== lastFrameUrl) setLastFrameUrl(nextLastUrl);
      setInBetweens(nextInBetweens);
      if (!opts.separateColorLayer) {
        setFrameRevision((r) => r + 1);
      }
      setShowAutoColor(false);
      showToast(`অফলাইনে ${results.length}টি ফ্রেম অটো-কালার হয়ে গেছে!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'অটো-কালার করা যায়নি।',
        'error'
      );
    } finally {
      setAutoColorRunning(false);
      setAutoColorProgress(null);
    }
  };

  const setActiveFrameDuration = (duration: number) => {
    const clamped = Math.max(1, Math.min(12, Math.round(duration)));
    if (clampedIdx === 0) setFirstDuration(clamped);
    else if (clampedIdx === timelineFrames.length - 1) setLastDuration(clamped);
    else {
      setInBetweens((prev) =>
        prev.map((f, i) => (i === clampedIdx - 1 ? { ...f, duration: clamped } : f))
      );
    }
  };

  const renderBlockedPoseDataUrl = async (
    baseUrl: string,
    width: number,
    height: number,
    step: DirectorBlockStep
  ): Promise<string> => {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d')!;
    if (step.clear || !baseUrl) return c.toDataURL('image/png');
    try {
      const img = await loadImage(baseUrl);
      const dxPx = Math.max(-0.5, Math.min(0.5, Number(step.dx ?? 0))) * width;
      const dyPx = Math.max(-0.5, Math.min(0.5, Number(step.dy ?? 0))) * height;
      const scale = Math.max(0.45, Math.min(1.85, Number(step.scale ?? 1)));
      const flipX = step.flipX ? -1 : 1;
      ctx.save();
      ctx.translate(width / 2 + dxPx, height / 2 + dyPx);
      ctx.scale(scale * flipX, scale);
      ctx.drawImage(img, -width / 2, -height / 2, width, height);
      ctx.restore();
    } catch {
      // Keep blank frame on load failure
    }
    return c.toDataURL('image/png');
  };

  const handleSelectPairFrame = (idx: number) => {
    setPairSelectMode(true);
    if (pairA === null || (pairA !== null && pairB !== null)) {
      setPairA(idx);
      setPairB(null);
      return;
    }
    if (idx === pairA) {
      setPairA(null);
      return;
    }
    setPairB(idx);
  };

  const handleBridgePair = async () => {
    if (pairA === null || pairB === null || pairA === pairB) {
      showToast('যেকোনো ২টি ভিন্ন ফ্রেম সিলেক্ট করুন (A এবং B)', 'error');
      return;
    }
    const lo = Math.min(pairA, pairB);
    const hi = Math.max(pairA, pairB);
    const frameA = timelineFrames[lo];
    const frameB = timelineFrames[hi];
    if (!frameA || !frameB) return;

    const urlA = frameA.dataUrl || firstFrameUrl;
    const urlB = frameB.dataUrl || lastFrameUrl;
    if (!urlA || !urlB) {
      showToast('সিলেক্ট করা ২টি ফ্রেমেই ড্রয়িং বা ছবি থাকতে হবে', 'error');
      return;
    }

    setBridgingPair(true);
    setIsPlaying(false);
    try {
      const count = Math.max(1, Math.min(10, Math.round(bridgeCount)));
      let usedPrinciples = principles;
      let computedPlan: InBetweenPlan;
      let insertedFrames: TimelineFrame[];

      if (inbetweenRenderMode === 'anime-pencil') {
        let animePlan: AnimePencilPlan;
        if (engineMode === 'online' && navigator.onLine && (onlineProvider === 'gemini' || routingMode !== 'direct')) {
          try {
            const res = await fetch('/api/inbetween/anime-pencil', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                provider: onlineProvider,
                firstFrame: urlA,
                lastFrame: urlB,
                frameCount: count,
                pencilStyle,
                principles,
                mode: 'inbetween',
              }),
            });
            const data = await safeParseJsonResponse<AnimePencilPlan & { error?: string }>(res);
            if (!res.ok) {
              throw new Error(data.error || `Server error ${res.status}`);
            }
            animePlan = data as AnimePencilPlan;
            if (animePlan.recommendedPrinciples && animePlan.recommendedPrinciples.length > 0) {
              usedPrinciples = animePlan.recommendedPrinciples;
              setPrinciples(usedPrinciples);
            }
          } catch {
            if (autoPrinciples) {
              const analyzed = await analyzeFramePairForPrinciples(urlA, urlB);
              usedPrinciples = analyzed.principles;
              setPrinciples(usedPrinciples);
            }
            animePlan = await buildLocalAnimeInBetweenPlan(
              urlA,
              urlB,
              count,
              usedPrinciples,
              pencilStyle
            );
          }
        } else {
          if (autoPrinciples) {
            const analyzed = await analyzeFramePairForPrinciples(urlA, urlB);
            usedPrinciples = analyzed.principles;
            setPrinciples(usedPrinciples);
          }
          animePlan = await buildLocalAnimeInBetweenPlan(
            urlA,
            urlB,
            count,
            usedPrinciples,
            pencilStyle
          );
        }

        insertedFrames = animePlan.frames.map((af, idx) => ({
          id: `br-ap-${Date.now()}-${idx}`,
          role: 'inbetween',
          label: `P${idx + 1}`,
          dataUrl: renderAnimePencilFrameToDataUrl(
            af,
            currentProject.width,
            currentProject.height,
            pencilStyle,
            false
          ),
          duration: 1,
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
          edited: true,
        }));

        computedPlan = {
          engine: animePlan.engine,
          summary: animePlan.summary,
          detectedMotion: `Anime Pencil (${pencilStyle})`,
          arcControlPoint: { x: 0, y: -0.08 },
          frames: insertedFrames.map((f) => f.param!),
          principleBreakdown: [],
          recommendedPrinciples: animePlan.recommendedPrinciples,
        };
      } else {
        if (engineMode === 'online' && navigator.onLine) {
          try {
            const res = await fetch('/api/inbetween/generate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                provider: onlineProvider,
                firstFrame: urlA,
                lastFrame: urlB,
                frameCount: count,
                fps,
                preserveShape: true,
                autoAnalyzePrinciples: autoPrinciples,
                principles,
              }),
            });
            const data = await safeParseJsonResponse<InBetweenPlan & { error?: string }>(res);
            if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
            computedPlan = data as InBetweenPlan;
            if (computedPlan.recommendedPrinciples && computedPlan.recommendedPrinciples.length > 0) {
              usedPrinciples = computedPlan.recommendedPrinciples;
              setPrinciples(usedPrinciples);
            }
          } catch {
            // Smart on-device fallback if server key isn't set or offline
            if (autoPrinciples) {
              const analyzed = await analyzeFramePairForPrinciples(urlA, urlB);
              usedPrinciples = analyzed.principles;
              setPrinciples(usedPrinciples);
            }
            computedPlan = buildLocalInBetweenPlan(count, usedPrinciples, true);
          }
        } else {
          if (autoPrinciples) {
            const analyzed = await analyzeFramePairForPrinciples(urlA, urlB);
            usedPrinciples = analyzed.principles;
            setPrinciples(usedPrinciples);
          }
          computedPlan = buildLocalInBetweenPlan(count, usedPrinciples, true);
        }

        const rendered = await renderInBetweenFrames(urlA, urlB, computedPlan, true);
        insertedFrames = rendered.map((url, idx) => ({
          id: `br-${Date.now()}-${idx}`,
          role: 'inbetween',
          label: `B${idx + 1}`,
          dataUrl: url,
          duration: 1,
          param: computedPlan.frames[idx],
          edited: true,
        }));
      }

      // Insert strictly BETWEEN lo and hi — preserving ALL other frames before & after!
      const merged: TimelineFrame[] = [
        ...timelineFrames.slice(0, lo + 1),
        ...insertedFrames,
        ...timelineFrames.slice(hi),
      ];

      if (merged.length >= 2) {
        setFirstFrameUrl(merged[0].dataUrl);
        setFirstDuration(merged[0].duration ?? 1);
        setLastFrameUrl(merged[merged.length - 1].dataUrl);
        setLastDuration(merged[merged.length - 1].duration ?? 1);
        setInBetweens(
          merged.slice(1, -1).map((f, i) => ({
            ...f,
            role: 'inbetween' as const,
            label: `F${String(i + 2).padStart(2, '0')}`,
          }))
        );
      }

      // Advance pairA to old B's new index so the animator can immediately bridge the NEXT pair continuously!
      const nextA = lo + insertedFrames.length + 1;
      setPlan(computedPlan);
      setActiveFrameIdx(lo + 1);
      setFrameRevision((r) => r + 1);
      setPairA(nextA);
      setPairB(null);
      showToast(
        `F${lo + 1}↔F${hi + 1} এর মাঝখানে ${insertedFrames.length}টি ফ্রেম তৈরি হয়েছে! পরের ফ্রেম সিলেক্ট করুন।`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pair bridge failed', 'error');
    } finally {
      setBridgingPair(false);
    }
  };

  const executeDirectorActions = async (actions: DirectorAction[]) => {
    // Draw commands always target a brand-new dedicated AI layer so existing user layers remain untouched.
    const drawActions = actions.filter(
      (a) => a.type === 'draw_shape' || a.type === 'draw_vector' || a.type === 'draw_text'
    );
    const otherActions = actions.filter(
      (a) => a.type !== 'draw_shape' && a.type !== 'draw_vector' && a.type !== 'draw_text'
    );

    let aiLayerId: string | undefined;
    if (drawActions.length > 0) {
      aiLayerId = `layer-ai-${Date.now()}`;
      const frameTag = `AI F${clampedIdx + 1}`;
      setLayers((prev) => [
        ...prev,
        {
          id: aiLayerId!,
          name: frameTag,
          visible: true,
          locked: false,
          opacity: 1,
          blendMode: 'source-over',
          clipBelow: false,
          alphaLock: false,
        },
      ]);
      setActiveLayerId(aiLayerId);
    }

    const SHAPE_DEFAULTS: Record<string, { color: string; size: number }> = {
      sun: { color: '#FACC15', size: 0.22 },
      cloud: { color: '#FFFFFF', size: 0.28 },
      ground: { color: '#22C55E', size: 0.34 },
      tree: { color: '#16A34A', size: 0.38 },
      house: { color: '#F97316', size: 0.42 },
      cat: { color: '#F59E0B', size: 0.36 },
      dog: { color: '#D97706', size: 0.38 },
      bird: { color: '#38BDF8', size: 0.26 },
      car: { color: '#EF4444', size: 0.42 },
      character: { color: '#3B82F6', size: 0.44 },
      circle: { color: '#EF4444', size: 0.22 },
      heart: { color: '#EC4899', size: 0.24 },
      star: { color: '#FACC15', size: 0.2 },
      rect: { color: '#6366F1', size: 0.24 },
      triangle: { color: '#8B5CF6', size: 0.22 },
      arrow: { color: '#2B7FF7', size: 0.26 },
      line: { color: '#18181B', size: 0.35 },
    };

    for (const a of drawActions) {
      if (a.type === 'draw_shape' && a.shape) {
        const def = SHAPE_DEFAULTS[a.shape] ?? { color: brush.color, size: 0.24 };
        canvasRef.current?.drawAssistantShape(
          a.shape,
          a.x ?? 0.5,
          a.y ?? 0.5,
          typeof a.size === 'number' ? a.size : def.size,
          a.color || def.color,
          a.fill ?? true,
          aiLayerId,
          drawStyle
        );
      } else if (a.type === 'draw_vector' && Array.isArray(a.paths) && a.paths.length > 0) {
        canvasRef.current?.drawAssistantVectorPaths(a.paths, aiLayerId, drawStyle);
      } else if (a.type === 'draw_text' && a.text) {
        canvasRef.current?.commitSmartText(
          {
            ...smartText,
            content: a.text,
            bubbleStyle: a.bubbleStyle ?? 'speech',
            x: a.x ?? 0.5,
            y: a.y ?? 0.28,
            color: a.color ?? '#111827',
            fontSize: Math.max(20, Math.min(120, Number(a.size ?? 44))),
          },
          aiLayerId
        );
      }
    }

    // Grab snapshot of ONLY the dedicated AI layer when shapes/text were just drawn,
    // so frame-by-frame blocking animates the new AI element without flattening existing user layers.
    let aiLayerSnapshot = '';
    if (aiLayerId) {
      const layerCanvas = canvasRef.current?.getLayerCanvasMap()[aiLayerId];
      if (layerCanvas) {
        aiLayerSnapshot = layerCanvas.toDataURL('image/png');
      }
    }
    const liveSnapshot =
      aiLayerSnapshot ||
      (drawActions.length > 0 ? canvasRef.current?.exportCompositeDataUrl(true) : '') ||
      activeFrame.dataUrl ||
      firstFrameUrl;

    for (const a of otherActions) {
      if (a.type === 'block_poses' && Array.isArray(a.steps) && a.steps.length > 0) {
        const sorted = [...a.steps].sort((x, y) => x.frameIndex - y.frameIndex);
        const rendered: TimelineFrame[] = [];
        for (let i = 0; i < sorted.length; i++) {
          const st = sorted[i];
          const url = await renderBlockedPoseDataUrl(
            liveSnapshot,
            currentProject.width,
            currentProject.height,
            st
          );
          rendered.push({
            id: `blk-${Date.now()}-${i}`,
            role: i === 0 ? 'first' : i === sorted.length - 1 ? 'last' : 'inbetween',
            label: `F${st.frameIndex || i + 1}`,
            dataUrl: url,
            duration: Math.max(1, Math.min(6, Math.round(st.duration ?? 1))),
            edited: true,
          });
        }
        if (rendered.length >= 2) {
          setFirstFrameUrl(rendered[0].dataUrl);
          setFirstDuration(rendered[0].duration ?? 1);
          setLastFrameUrl(rendered[rendered.length - 1].dataUrl);
          setLastDuration(rendered[rendered.length - 1].duration ?? 1);
          setInBetweens(
            rendered.slice(1, -1).map((f) => ({ ...f, role: 'inbetween' as const }))
          );
          setActiveFrameIdx(0);
          setFrameRevision((r) => r + 1);
          setShowTimelineDrawer(true);
        }
      } else if (a.type === 'draw_anime_sequence') {
        const seqCount = Math.max(4, Math.min(10, Math.round(a.count ?? 7)));
        const styleToUse: AnimePencilStyle =
          a.pencilStyle === 'douga' || a.pencilStyle === 'rough-pencil'
            ? a.pencilStyle
            : pencilStyle;
        const allowedMotions: LocalAnimeActionKind[] = [
          'wave_turn',
          'head_turn',
          'wrist_bend',
          'punch',
          'jump',
          'walk',
          'dance',
        ];
        const motionKind: LocalAnimeActionKind = allowedMotions.includes(
          a.animeMotion as LocalAnimeActionKind
        )
          ? (a.animeMotion as LocalAnimeActionKind)
          : 'wave_turn';

        let animePlan: AnimePencilPlan;
        if (Array.isArray(a.animeFrames) && a.animeFrames.length >= 2) {
          animePlan = {
            engine: 'gemini-helium',
            style: styleToUse,
            summary: 'Hand-drawn anime pencil frames',
            frames: a.animeFrames,
          };
        } else {
          animePlan = buildLocalAnimePoseSequence(motionKind, seqCount, principles, styleToUse);
        }

        const rendered: TimelineFrame[] = animePlan.frames.map((af, i) => ({
          id: `anime-${Date.now()}-${i}`,
          role: i === 0 ? 'first' : i === animePlan.frames.length - 1 ? 'last' : 'inbetween',
          label: `F${String(i + 1).padStart(2, '0')}`,
          dataUrl: renderAnimePencilFrameToDataUrl(
            af,
            currentProject.width,
            currentProject.height,
            styleToUse,
            false
          ),
          duration: i === 0 || i === animePlan.frames.length - 1 ? 2 : 1,
          edited: true,
        }));

        // Dedicated AI Pencil layer label so user knows existing layers are separate
        const pencilLayerId = `layer-ai-pencil-${Date.now()}`;
        setLayers((prev) => [
          ...prev,
          {
            id: pencilLayerId,
            name: `AI Pencil (${styleToUse})`,
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            clipBelow: false,
            alphaLock: false,
          },
        ]);
        setActiveLayerId(pencilLayerId);

        if (rendered.length >= 2) {
          setFirstFrameUrl(rendered[0].dataUrl);
          setFirstDuration(rendered[0].duration ?? 2);
          setLastFrameUrl(rendered[rendered.length - 1].dataUrl);
          setLastDuration(rendered[rendered.length - 1].duration ?? 2);
          setInBetweens(rendered.slice(1, -1));
          setActiveFrameIdx(0);
          setFrameRevision((r) => r + 1);
          setShowTimelineDrawer(true);
          showToast(animePlan.summary);
        }
      } else if (a.type === 'add_frames') {
        const count = Math.max(1, Math.min(12, Math.round(a.count ?? 1)));
        const blanks: TimelineFrame[] = Array.from({ length: count }, (_, i) => ({
          id: `blank-${Date.now()}-${i}`,
          role: 'inbetween' as const,
          label: `F${inBetweens.length + i + 2}`,
          dataUrl: '',
          duration: 1,
          edited: true,
        }));
        setInBetweens((prev) => [...prev, ...blanks]);
        setShowTimelineDrawer(true);
      } else if (a.type === 'duplicate_frame') {
        duplicateActiveFrame();
      } else if (a.type === 'delete_frame') {
        deleteActiveFrame();
      } else if (a.type === 'goto_frame' && typeof a.frameIndex === 'number') {
        setIsPlaying(false);
        setActiveFrameIdx(Math.max(0, Math.min(Math.max(0, timelineFrames.length - 1), a.frameIndex - 1)));
      } else if (a.type === 'set_frame_duration' && typeof a.duration === 'number') {
        setActiveFrameDuration(a.duration);
      } else if (a.type === 'set_fps' && typeof a.fps === 'number') {
        setFps(Math.max(4, Math.min(30, Math.round(a.fps))));
      } else if (a.type === 'play_animation') {
        setIsPlaying(Boolean(a.playing));
      } else if (a.type === 'toggle_onion_skin') {
        setShowOnionSkin(Boolean(a.enabled));
      } else if (a.type === 'toggle_motion_arc') {
        setShowMotionArc(Boolean(a.enabled));
      } else if (a.type === 'generate_inbetweens') {
        if (typeof a.count === 'number') {
          setTargetFrameCount(Math.max(2, Math.min(16, Math.round(a.count))));
        }
        void handleRunModelQuick(engineMode === 'offline' ? 'local' : 'gemini');
      } else if (a.type === 'set_brush') {
        setBrush((b) => ({
          ...b,
          kind: a.brushKind ?? b.kind,
          color: typeof a.color === 'string' && a.color.startsWith('#') ? a.color : b.color,
          size: typeof a.size === 'number' ? Math.max(1, Math.min(120, a.size)) : b.size,
          opacity: typeof a.opacity === 'number' ? Math.max(0.05, Math.min(1, a.opacity)) : b.opacity,
          stabilizer:
            typeof a.stabilizer === 'number' ? Math.max(0, Math.min(10, a.stabilizer)) : b.stabilizer,
        }));
      } else if (a.type === 'set_paper_color' && a.color) {
        setCurrentProject((p) => ({ ...p, paperColor: a.color! }));
        setShowPaperBg(true);
      } else if (a.type === 'add_layer') {
        addLayer();
      } else if (a.type === 'clear_layer') {
        canvasRef.current?.clearActiveLayer();
      } else if (a.type === 'flip_layer_x') {
        canvasRef.current?.flipLayerX();
      } else if (a.type === 'flip_layer_y') {
        canvasRef.current?.flipLayerY();
      } else if (a.type === 'invert_layer') {
        canvasRef.current?.invertLayerColors();
      } else if (a.type === 'transform_layer') {
        canvasRef.current?.previewLayerTransform(a.dx ?? 0, a.dy ?? 0, false);
        canvasRef.current?.commitLayerTransform();
      } else if (a.type === 'open_mode' && a.mode) {
        setActiveSheet('none');
        setMode(a.mode);
      } else if (a.type === 'export_modal') {
        setShowExport(Boolean(a.enabled ?? true));
      } else if (a.type === 'set_color_grade' && a.gradePreset) {
        const p = a.gradePreset;
        if (p === 'reset') setGrade({ ...DEFAULT_GRADE });
        else if (p === 'warm') setGrade({ ...DEFAULT_GRADE, temperature: 32, contrast: 14, saturation: 18 });
        else if (p === 'cool') setGrade({ ...DEFAULT_GRADE, temperature: -30, tint: 8, contrast: 12 });
        else if (p === 'noir') setGrade({ ...DEFAULT_GRADE, saturation: -100, contrast: 45, vignette: 40 });
        else if (p === 'cinematic') setGrade({ ...DEFAULT_GRADE, contrast: 24, shadows: -18, highlights: -10, temperature: 12, vignette: 26 });
        else if (p === 'vivid') setGrade({ ...DEFAULT_GRADE, saturation: 38, vibrance: 34, contrast: 16 });
      }
    }
  };

  const handleDirectorCommand = async (prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setAssistantMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
    ]);
    setAssistantBusy(true);
    try {
      // Offline mode: use real loaded WebGPU model if available + local drawing/animation actions
      if (engineMode === 'offline' || !navigator.onLine) {
        const offlineRes = runOfflineDirector(trimmed, principles, autoPrinciples);
        if (offlineRes.recommendedPrinciples && offlineRes.recommendedPrinciples.length > 0) {
          setPrinciples(offlineRes.recommendedPrinciples);
        }
        if (offlineRes.actions.length > 0) {
          await executeDirectorActions(offlineRes.actions);
        }
        let replyText = offlineRes.reply;
        const loadedWebLlm = getLoadedWebLlmModelId();
        if (loadedWebLlm) {
          try {
            const llmReply = await runRealWebLlmChat(trimmed);
            replyText = `${llmReply}\n\n[WebGPU: ${loadedWebLlm}]`;
          } catch {
            replyText = offlineRes.reply;
          }
        }
        setAssistantMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: replyText,
            actions: offlineRes.actions,
          },
        ]);
        return;
      }

      const currentSnap = canvasRef.current?.exportCompositeDataUrl(false);
      const safeSnap = currentSnap && currentSnap.length < 2_500_000 ? currentSnap : undefined;
      const runDirectDirector = async () => {
        if (!directConfig || !isDirectProviderReady(directConfig, onlineProvider)) {
          throw new Error('Direct API key not unlocked or configured. Open Settings → Admin Panel (Direct).');
        }
        const sysPrompt = `You are KomaFlow AI Director — a master 2D animator and vector illustrator inside a drawing studio canvas.
The user writes or speaks in Bengali (বাংলা), Banglish, or English. Reply concisely in the SAME language.
CRITICAL: NEVER refuse a creative request or return empty actions! For ANY subject or action the user asks for, ALWAYS invent custom multi-layered artwork and animate it immediately on the timeline!

Return strict JSON:
{
  "reply": string,
  "principleReason"?: string,
  "recommendedPrinciples"?: Array<{ "id": string, "weight": number }>,
  "actions": Array<{ "type": string, ... }>
}

Action formats:
- "draw_vector": { "paths": [{ "points": [[x,y], ...], "fill"?: "#hex", "stroke"?: "#hex", "width"?: 2..8, "closed"?: true, "smooth"?: true }] }  (normalized 0..1 coordinates, multi-layer shading & outlines!)
- "draw_shape": { "shape": "circle"|"rect"|"triangle"|"star"|"line"|"heart"|"arrow"|"cloud"|"ground"|"sun"|"tree"|"house"|"cat"|"dog"|"bird"|"car"|"character", "x": 0..1, "y": 0..1, "size": 0.14..0.52, "color": "#hex", "fill": true }
- "draw_anime_sequence": { "animeMotion": "wave_turn"|"head_turn"|"wrist_bend"|"punch"|"jump"|"walk"|"dance", "count": 4..10, "pencilStyle": "genga"|"douga"|"rough-pencil" }
- "draw_text": { "text": string, "bubbleStyle": "none"|"speech"|"thought"|"burst"|"banner", "x": 0..1, "y": 0..1, "color": "#hex", "size": 24..100 }
- "block_poses": { "steps": [{ "frameIndex": 1..N, "note": string, "duration": 1..4, "dx": -0.4..0.4, "dy": -0.4..0.4, "scale": 0.7..1.4, "flipX"?: boolean }] }  (create 6-8 smooth keyframes with anticipation, curved arcs, squash/stretch, slow-in/out!)
- "add_frames": { "count": 1..12 }, "set_fps": { "fps": 4..30 }, "play_animation": { "playing": true }, "toggle_onion_skin": { "enabled": true }, "set_color_grade": { "gradePreset": "warm"|"cool"|"noir"|"cinematic"|"vivid"|"reset" }, "set_paper_color": { "color": "#hex" }.

Preferred art style: ${drawStyle}.`;
        const directRes = await callDirectProvider({
          config: directConfig,
          provider: onlineProvider,
          systemInstruction: sysPrompt,
          promptText: `State: ${timelineFrames.length} frames, active ${clampedIdx + 1}, ${fps}fps, canvas ${currentProject.width}x${currentProject.height}, brush ${brush.kind} ${brush.color}, playing=${isPlaying}.\nUser Direction:\n${trimmed}`,
          imageDataUrls: safeSnap ? [safeSnap] : [],
        });
        return JSON.parse(directRes.text) as DirectorResponse;
      };

      let data: DirectorResponse & { error?: string };
      if (routingMode === 'direct' && onlineProvider !== 'gemini') {
        data = await runDirectDirector();
      } else {
        try {
          const res = await fetch('/api/assistant/direct', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              prompt: trimmed,
              provider: onlineProvider,
              principles,
              autoPrinciples,
              drawStyle,
              currentFrame: safeSnap,
              state: {
                frameCount: timelineFrames.length,
                activeFrameIndex: clampedIdx,
                fps,
                canvasWidth: currentProject.width,
                canvasHeight: currentProject.height,
                brushKind: brush.kind,
                brushColor: brush.color,
                brushSize: brush.size,
                layersCount: layers.length,
                isPlaying,
                showOnionSkin,
              },
            }),
          });
          const serverData = await safeParseJsonResponse<DirectorResponse & { error?: string }>(res);
          if (!res.ok) {
            throw new Error(serverData.error || 'Assistant request failed');
          }
          data = serverData;
        } catch (serverErr) {
          if (routingMode === 'auto' && isDirectProviderReady(directConfig, onlineProvider)) {
            data = await runDirectDirector();
          } else {
            throw serverErr;
          }
        }
      }
      if (Array.isArray(data.recommendedPrinciples) && data.recommendedPrinciples.length > 0) {
        setPrinciples(data.recommendedPrinciples);
      }
      if (Array.isArray(data.actions) && data.actions.length > 0) {
        await executeDirectorActions(data.actions);
      }
      setAssistantMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.principleReason
            ? `${data.reply || 'Done.'}\n(${data.principleReason})`
            : data.reply || 'Done.',
          actions: data.actions || [],
        },
      ]);
    } catch {
      // Seamless automatic fallback to on-device Offline Engine if cloud AI has no credits/key/network
      const offlineRes = runOfflineDirector(trimmed, principles, autoPrinciples);
      if (offlineRes.recommendedPrinciples && offlineRes.recommendedPrinciples.length > 0) {
        setPrinciples(offlineRes.recommendedPrinciples);
      }
      if (offlineRes.actions.length > 0) {
        await executeDirectorActions(offlineRes.actions);
      }
      setAssistantMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `অফলাইন ইঞ্জিন অটো-চালু হয়েছে (অনলাইন API ব্যস্ত বা ক্রেডিট নেই):\n${offlineRes.reply}`,
          actions: offlineRes.actions,
        },
      ]);
    } finally {
      setAssistantBusy(false);
    }
  };

  const handleAudioUpload = async (file: File) => {
    const url = URL.createObjectURL(file);
    let durationSec = 5;
    let peaks: number[] = Array.from({ length: 64 }, () => 0.2);
    try {
      const arr = await file.arrayBuffer();
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(arr);
      durationSec = decoded.duration;
      const ch = decoded.getChannelData(0);
      const bars = 72;
      const step = Math.max(1, Math.floor(ch.length / bars));
      peaks = [];
      for (let i = 0; i < bars; i++) {
        let max = 0;
        for (let j = 0; j < step; j++) {
          const v = Math.abs(ch[i * step + j] || 0);
          if (v > max) max = v;
        }
        peaks.push(Math.max(0.08, max));
      }
      await ctx.close();
    } catch {
      // Fallback bars
    }
    setAudioTrack({ name: file.name, url, durationSec, peaks });
    setTimelineMode('track');
    setShowTimelineDrawer(true);
    showToast(`Audio attached: ${file.name}`);
  };

  const handlePhotoImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        const newId = `layer-img-${Date.now()}`;
        setLayers((prev) => [
          ...prev,
          {
            id: newId,
            name: String(prev.length + 1),
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'source-over',
            clipBelow: false,
            alphaLock: false,
          },
        ]);
        setActiveLayerId(newId);
        window.requestAnimationFrame(() => {
          void canvasRef.current?.stampDataUrl(dataUrl, newId);
        });
        showToast('Photo added');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyMaterial = async (asset: MaterialAsset) => {
    const dataUrl = renderMaterialToDataUrl(asset, currentProject.width, currentProject.height);
    const newId = `layer-mat-${Date.now()}`;
    setLayers((prev) => [
      ...prev,
      {
        id: newId,
        name: asset.title,
        visible: true,
        locked: false,
        opacity: asset.category === 'Tracing Sketches' ? 0.6 : 0.9,
        blendMode: 'multiply',
        clipBelow: false,
        alphaLock: false,
      },
    ]);
    setActiveLayerId(newId);
    setShowMaterials(false);
    window.requestAnimationFrame(() => {
      void canvasRef.current?.stampDataUrl(dataUrl, newId);
    });
    showToast(`Stamped: ${asset.title}`);
  };

  // Layer ops
  const addLayer = () => {
    const id = `layer-${Date.now()}`;
    setLayers((prev) => [
      ...prev,
      {
        id,
        name: String(prev.length + 1),
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        clipBelow: false,
        alphaLock: false,
      },
    ]);
    setActiveLayerId(id);
  };

  const duplicateLayer = (id: string) => {
    const src = layers.find((l) => l.id === id);
    if (!src) return;
    const newId = `layer-${Date.now()}`;
    const idx = layers.findIndex((l) => l.id === id);
    setLayers((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, { ...src, id: newId, name: `${src.name} copy` });
      return next;
    });
    const map = canvasRef.current?.getLayerCanvasMap();
    if (map && map[id]) {
      window.requestAnimationFrame(() => {
        const dest = canvasRef.current?.getLayerCanvasMap()[newId];
        if (dest && map[id]) dest.getContext('2d')?.drawImage(map[id], 0, 0);
      });
    }
    setActiveLayerId(newId);
  };

  const deleteLayer = (id: string) => {
    if (layers.length <= 1) return;
    const next = layers.filter((l) => l.id !== id);
    setLayers(next);
    if (activeLayerId === id) setActiveLayerId(next[next.length - 1].id);
  };

  const mergeActiveLayerDown = () => {
    const idx = layers.findIndex((l) => l.id === activeLayerId);
    if (idx <= 0) return;
    const belowId = layers[idx - 1].id;
    canvasRef.current?.mergeLayerDown(belowId);
    setLayers((prev) => prev.filter((l) => l.id !== activeLayerId));
    setActiveLayerId(belowId);
  };

  const moveLayer = (id: string, dir: 'up' | 'down') => {
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const updateLayer = (id: string, patch: Partial<LayerItem>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (mode !== 'studio') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) canvasRef.current?.redo();
        else canvasRef.current?.undo();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === '[') {
        setBrush((b) => ({ ...b, size: Math.max(1, b.size - 2) }));
      } else if (e.key === ']') {
        setBrush((b) => ({ ...b, size: Math.min(120, b.size + 2) }));
      } else if (e.key === 'Escape') {
        setActiveSheet('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  const formatTimecode = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const cs = Math.floor((sec % 1) * 100);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(cs).padStart(2, '0')}`;
  };

  const activeToolIcon =
    brush.kind === 'eraser'
      ? Eraser
      : brush.kind === 'smudge'
        ? Wind
        : brush.kind === 'blur'
          ? Droplet
          : brush.kind === 'fill'
            ? PaintBucket
            : brush.kind === 'text'
              ? Type
              : brush.kind === 'eyedropper'
                ? Pipette
                : brush.kind === 'transform'
                  ? Move
                  : brush.kind === 'lasso'
                    ? Lasso
                    : brush.kind === 'wand'
                      ? Wand2
                      : brush.kind === 'frame'
                        ? Frame
                        : PenTool;
  const ActiveToolIcon = activeToolIcon;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#B8B8B8] text-[#18181B]">
      {/* First-launch Notification & APK Install Permissions Modal */}
      {showPermissionsModal && (
        <AppPermissionsModal onClose={() => setShowPermissionsModal(false)} />
      )}
      {/* Prominent In-App Live Update Popup Modal */}
      {availableUpdate && (
        <UpdateAvailableModal
          manifest={availableUpdate}
          onDismiss={() => {
            saveDismissedVersion(availableUpdate.version);
            setAvailableUpdate(null);
          }}
        />
      )}
      {/* Hidden File Inputs & Synced Audio */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handlePhotoImport(f);
          e.target.value = '';
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleAudioUpload(f);
          e.target.value = '';
        }}
      />
      {audioTrack && <audio ref={audioElRef} src={audioTrack.url} loop className="hidden" />}

      {/* GALLERY MODE — Exact light My Gallery screen from video */}
      {mode === 'gallery' && (
        <GalleryView
          projects={savedProjects}
          currentProjectId={currentProject.id}
          currentThumbnailUrl={firstFrameUrl}
          currentFrameCount={timelineFrames.length || targetFrameCount}
          localBackupEnabled={localBackupEnabled}
          onToggleLocalBackup={() => setLocalBackupEnabled((v) => !v)}
          onOpenProject={handleSelectProject}
          onNewCanvas={() => setShowNewProject(true)}
          onNewBlankFile={() => handleCreateBlankFile()}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProjects={handleBatchDeleteProjects}
          onExportProject={(p) => {
            if (p.id !== currentProject.id) setCurrentProject(p);
            setShowExport(true);
          }}
          onBack={() => setMode('studio')}
        />
      )}

      {/* SUB-PANELS (In-Between, 12 Principles, Color Grade, Engine Models, Admin Panel, GitHub & Build) */}
      {(mode === 'inbetween' ||
        mode === 'agents' ||
        mode === 'principles' ||
        mode === 'grade' ||
        mode === 'engine' ||
        mode === 'admin' ||
        mode === 'build') && (
        <div className="flex-1 min-h-0 flex flex-col bg-[#141519] text-white overflow-hidden">
          <header className="h-[48px] shrink-0 px-3 bg-[#1C1E24] border-b border-[#2A2D36] flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMode('studio')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#60A5FA] hover:text-white"
            >
              <ChevronLeft className="w-4 h-4" />
              Back to Canvas
            </button>
            <span className="text-sm font-semibold">
              {mode === 'inbetween'
                ? 'AI In-Between Studio'
                : mode === 'agents'
                  ? '12-Agent Frame Studio'
                  : mode === 'principles'
                    ? '12 Principles of Animation'
                    : mode === 'grade'
                      ? 'Color Grade / FX'
                      : mode === 'engine'
                        ? 'Settings & Studio Admin'
                        : mode === 'admin'
                          ? 'API & Model Admin Panel'
                          : 'GitHub & Build Files'}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowExport(true)}
                className="px-3 py-1 text-xs font-medium rounded-md bg-[#2B7FF7] text-white"
              >
                Export
              </button>
            </div>
          </header>

          <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {mode === 'inbetween' && (
              <InBetweenPanel
                firstFrameUrl={firstFrameUrl}
                lastFrameUrl={lastFrameUrl}
                onChangeFirstFrame={(url) => {
                  setFirstFrameUrl(url);
                  setFrameRevision((r) => r + 1);
                }}
                onChangeLastFrame={(url) => {
                  setLastFrameUrl(url);
                  setFrameRevision((r) => r + 1);
                }}
                onCaptureCurrentToSlot={(slot) => {
                  const url = activeFrame.dataUrl;
                  if (!url) return;
                  if (slot === 'first') setFirstFrameUrl(url);
                  else setLastFrameUrl(url);
                }}
                onEditSlotInStudio={(slot) => {
                  setActiveFrameIdx(slot === 'first' ? 0 : Math.max(0, timelineFrames.length - 1));
                  setMode('studio');
                }}
                onLoadRigPreset={(preset) => void loadRigPreset(preset)}
                targetFrameCount={targetFrameCount}
                onChangeFrameCount={setTargetFrameCount}
                fps={fps}
                onChangeFps={setFps}
                principles={principles}
                onChangePrinciples={setPrinciples}
                plan={plan}
                onlineProvider={onlineProvider}
                onApplyGeneratedSequence={(nextPlan, nextFrames) => {
                  setPlan(nextPlan);
                  setInBetweens(nextFrames.map((f) => ({ ...f, duration: 1 })));
                  setActiveFrameIdx(0);
                  setFrameRevision((r) => r + 1);
                }}
              />
            )}

            {mode === 'agents' && (
              <MultiAgentPanel
                existingCanvasUrl={activeFrame.dataUrl || ''}
                canvasWidth={currentProject.width}
                canvasHeight={currentProject.height}
                fps={fps}
                onlineProvider={onlineProvider}
                routingMode={routingMode}
                directConfig={directConfig}
                principles={principles}
                onApplyFramesToTimeline={(generated, summary) => {
                  if (generated.length < 2) return;
                  const first = generated[0];
                  const last = generated[generated.length - 1];
                  const mids = generated.slice(1, -1);
                  setFirstFrameUrl(first.dataUrl);
                  setLastFrameUrl(last.dataUrl);
                  setInBetweens(mids.map((f) => ({ ...f, duration: 1 })));
                  setActiveFrameIdx(0);
                  setFrameRevision((r) => r + 1);
                  setMode('studio');
                  setIsPlaying(true);
                  showToast(`${generated.length} hand-drawn frames added! (${summary.slice(0, 28)})`);
                }}
              />
            )}

            {mode === 'principles' && (
              <PrinciplesPanel
                selected={principles}
                onChangeSelected={setPrinciples}
                onApplyAndGoStudio={() => {
                  setMode('studio');
                  showToast(`${principles.length} Principles active`);
                }}
              />
            )}

            {mode === 'grade' && (
              <ColorGradePanel
                frameDataUrl={activeFrame.dataUrl || firstFrameUrl}
                frameLabel={activeFrame.label}
                grade={grade}
                onChangeGrade={setGrade}
              />
            )}

            {mode === 'engine' && (
              <EnginePanel
                engineMode={engineMode}
                onlineProvider={onlineProvider}
                offlinePacks={offlinePacks}
                activeOfflineModel={activeOfflineModel}
                autoPrinciples={autoPrinciples}
                drawStyle={drawStyle}
                pencilStyle={pencilStyle}
                inbetweenRenderMode={inbetweenRenderMode}
                defaultBridgeCount={defaultBridgeCount}
                projects={savedProjects}
                currentProjectId={currentProject.id}
                startBlankOnLaunch={startBlankOnLaunch}
                onChangeStartBlankOnLaunch={setStartBlankOnLaunch}
                onOpenNewProjectModal={() => setShowNewProject(true)}
                onCreateBlankFile={handleCreateBlankFile}
                onOpenGallery={() => setMode('gallery')}
                onOpenProject={(proj) => handleSelectProject(proj, false)}
                onDeleteProject={(id) => handleBatchDeleteProjects([id])}
                onDeleteAllProjects={handleDeleteAllProjects}
                onClearCurrentCanvas={handleClearCurrentCanvas}
                onChangeEngineMode={setEngineMode}
                onChangeOnlineProvider={setOnlineProvider}
                onDownloadOfflinePack={handleDownloadOfflinePack}
                onDeleteOfflinePack={handleDeleteOfflinePack}
                onClearAllOfflinePacks={handleClearAllOfflinePacks}
                onSelectActiveOfflineModel={handleSelectActiveOfflineModel}
                onChangeAutoPrinciples={setAutoPrinciples}
                onChangeDrawStyle={setDrawStyle}
                onChangePencilStyle={setPencilStyle}
                onChangeInbetweenRenderMode={setInbetweenRenderMode}
                onChangeDefaultBridgeCount={setDefaultBridgeCount}
                onOpenAdminPanel={() => setMode('admin')}
                routingMode={routingMode}
                onChangeRoutingMode={setRoutingMode}
                adminToken={adminToken}
                onChangeAdminToken={setAdminToken}
                directConfig={directConfig}
                directPasscode={directPasscode}
                onDirectUnlocked={(cfg, pass) => {
                  setDirectConfig(cfg);
                  setDirectPasscode(pass);
                }}
                onDirectLocked={() => {
                  setDirectConfig(null);
                  setDirectPasscode(null);
                }}
                onUpdateFound={(manifest) => setAvailableUpdate(manifest)}
                livePushStatus={livePushStatus}
                latestRemoteUpdate={latestRemoteUpdate}
              />
            )}

            {mode === 'admin' && (
              <AdminPanel
                routingMode={routingMode}
                onChangeRoutingMode={setRoutingMode}
                token={adminToken}
                onChangeToken={setAdminToken}
                directConfig={directConfig}
                directPasscode={directPasscode}
                onDirectUnlocked={(cfg, pass) => {
                  setDirectConfig(cfg);
                  setDirectPasscode(pass);
                }}
                onDirectLocked={() => {
                  setDirectConfig(null);
                  setDirectPasscode(null);
                }}
                onHealthUpdated={(health: StudioHealthInfo) => {
                  if (health.activeProvider) {
                    setOnlineProvider(health.activeProvider);
                  }
                }}
                onSelectActiveProvider={(provider) => {
                  setOnlineProvider(provider);
                  setEngineMode('online');
                  showToast(`Active AI provider: ${provider.toUpperCase()}`);
                }}
              />
            )}

            {mode === 'build' && <BuildHubPanel />}
          </main>
        </div>
      )}

      {/* MAIN STUDIO CANVAS — Exact match to video 00:04–00:45 */}
      {mode === 'studio' && (
        <div
          className="flex-1 min-h-0 flex flex-col relative overflow-hidden"
          onClick={() => {
            if (activeSheet !== 'none') setActiveSheet('none');
          }}
        >
          {/* Top Translucent Gray Toolbar matching video 00:21–00:45 */}
          <header
            className="h-[46px] shrink-0 px-2.5 bg-[#E0E0E2]/95 border-b border-[#C2C2C6] flex items-center justify-between gap-2 z-30"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left: Circular Undo / Redo */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => canvasRef.current?.undo()}
                disabled={!canUndo}
                aria-label="Undo"
                className="btn-premium w-8 h-8 rounded-full bg-[#A1A1A6]/70 hover:bg-[#8E8E93] disabled:opacity-40 text-white flex items-center justify-center"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => canvasRef.current?.redo()}
                disabled={!canRedo}
                aria-label="Redo"
                className="btn-premium w-8 h-8 rounded-full bg-[#A1A1A6]/70 hover:bg-[#8E8E93] disabled:opacity-40 text-white flex items-center justify-center"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>

            {/* Center/Right: Circular Utility Buttons */}
            <div className="flex items-center gap-2 overflow-x-auto touch-manipulation">
              <button
                type="button"
                onClick={() => setBrush((b) => ({ ...b, kind: 'lasso' }))}
                title="Lasso Select"
                aria-label="Lasso Select"
                className={`btn-premium w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 ${
                  brush.kind === 'lasso' || hasSelection ? 'bg-[#2B7FF7]' : 'bg-[#A1A1A6]/80 hover:bg-[#71717A]'
                }`}
              >
                <BoxSelect className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => toggleSheet('stabilizer')}
                title="Stabilizer & Force Fade"
                aria-label="Stabilizer"
                className={`btn-premium w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 ${
                  activeSheet === 'stabilizer' || stabilizerSettings.forceFade
                    ? 'bg-[#2B7FF7]'
                    : 'bg-[#A1A1A6]/80 hover:bg-[#71717A]'
                }`}
              >
                <Hand className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => toggleSheet('shape')}
                title="Drawing Tools / Shapes"
                aria-label="Shape Tool"
                className={`btn-premium w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 ${
                  activeSheet === 'shape' || shapeMode !== 'off'
                    ? 'bg-[#2B7FF7]'
                    : 'bg-[#A1A1A6]/80 hover:bg-[#71717A]'
                }`}
              >
                <Shapes className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => toggleSheet('ruler')}
                title="Ruler & Symmetry Ruler"
                aria-label="Ruler"
                className={`btn-premium w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 ${
                  activeSheet === 'ruler' ||
                  rulerSettings.ruler !== 'off' ||
                  rulerSettings.symmetry !== 'off'
                    ? 'bg-[#2B7FF7]'
                    : 'bg-[#A1A1A6]/80 hover:bg-[#71717A]'
                }`}
              >
                <Ruler className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  setIsPlaying(false);
                  setShowAnatomy3d(true);
                }}
                title="3D Human Character Studio"
                aria-label="3D Human Character Studio"
                className="btn-premium w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-[#181A22] flex items-center justify-center shrink-0 shadow-sm"
              >
                <PersonStanding className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Center Gray Studio Mat + Canvas */}
          <div className="flex-1 min-h-0 flex relative">
            <StudioCanvas
              ref={canvasRef}
              canvasWidth={currentProject.width}
              canvasHeight={currentProject.height}
              paperColor={currentProject.paperColor}
              layers={layers}
              activeLayerId={activeLayerId}
              brush={brush}
              fillMode={fillMode}
              fillTolerance={fillTolerance}
              gapRecognition={gapRecognition}
              selectionMode={selectionMode}
              shapeMode={shapeMode}
              rulerSettings={rulerSettings}
              stabilizerSettings={stabilizerSettings}
              viewSettings={viewSettings}
              guideMode="none"
              flipViewX={flipViewX}
              smartText={smartText}
              onMoveSmartText={(x, y) => setSmartText((t) => ({ ...t, x, y }))}
              onHasSelectionChange={setHasSelection}
              onionPrevUrl={clampedIdx > 0 ? timelineFrames[clampedIdx - 1]?.dataUrl : null}
              onionNextUrl={
                clampedIdx < timelineFrames.length - 1
                  ? timelineFrames[clampedIdx + 1]?.dataUrl
                  : null
              }
              showOnionSkin={showOnionSkin && !isPlaying}
              frameGuess={frameGuess}
              showFrameGuess={smartGuessEnabled && !isPlaying}
              showMotionArc={showMotionArc && !isPlaying}
              plan={plan}
              firstCentroid={firstCentroid}
              lastCentroid={lastCentroid}
              showPaperBg={showPaperBg}
              onColorPicked={(hex) => setBrush((b) => ({ ...b, color: hex, kind: 'pen' }))}
              onCompositeChange={handleCompositeChange}
              onHistoryChange={(u, r) => {
                setCanUndo(u);
                setCanRedo(r);
              }}
              initialActiveImage={activeFrame.dataUrl || null}
              activeFrameKey={`${currentProject.id}-${activeFrame.id}-${frameRevision}`}
              frameStorageKey={activeFrameStorageKey}
            />

            {/* Floating Offline Smart Frame-Guess Yellow Chip */}
            {smartGuessEnabled && !isPlaying && frameGuess && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 rounded-full bg-amber-400/95 text-[#1C1606] pl-2.5 pr-1.5 py-1 text-[10px] font-semibold shadow-lg ring-1 ring-amber-600/40 backdrop-blur-sm max-w-[90vw]"
              >
                <Sparkles className="w-3 h-3 text-amber-900 shrink-0" />
                <span className="truncate">
                  {Math.round(frameGuess.easedT * 100)}% · {frameGuess.summary}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!canvasRef.current) return;
                    void canvasRef.current.stampDataUrl(frameGuess.guideDataUrl).then(() => {
                      showToast('Yellow guide stamped onto active layer');
                    });
                  }}
                  title="Stamp yellow guide onto active layer to trace"
                  className="px-2 py-0.5 rounded-full bg-[#1C1606] text-amber-300 hover:bg-black text-[10px] font-bold shrink-0"
                >
                  Stamp
                </button>
                <button
                  type="button"
                  onClick={() => setSmartGuessEnabled(false)}
                  aria-label="Hide Frame Guess"
                  title="Hide Smart Guess guide"
                  className="w-4 h-4 rounded-full bg-amber-900/15 hover:bg-amber-900/25 flex items-center justify-center shrink-0"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            )}

            {/* Toast Notice */}
            {notice && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute top-12 right-3 z-40 flex items-center gap-2 px-3 py-2 rounded-xl text-xs shadow-xl ibis-sheet ${
                  notice.type === 'ok' ? 'text-white' : 'text-rose-200'
                }`}
              >
                {notice.type === 'error' && <AlertCircle className="w-3.5 h-3.5 text-rose-400" />}
                <span>{notice.text}</span>
                {notice.type === 'error' && (
                  <button
                    type="button"
                    onClick={() => void handleRunModelQuick('local')}
                    className="underline text-[#60A5FA]"
                  >
                    Local
                  </button>
                )}
                <button type="button" onClick={() => setNotice(null)}>
                  <X className="w-3.5 h-3.5 text-white/60" />
                </button>
              </div>
            )}

            {/* Top-Right Floating Popovers: Ruler (00:24) | Stabilizer (00:34) | Shape | View (00:36) */}
            {(activeSheet === 'ruler' ||
              activeSheet === 'stabilizer' ||
              activeSheet === 'shape' ||
              activeSheet === 'view') && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="ibis-sheet absolute top-2 right-2 z-40 w-[290px] max-w-[94vw] rounded-2xl p-3.5 text-white space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-semibold">
                    {activeSheet === 'ruler'
                      ? 'Ruler'
                      : activeSheet === 'stabilizer'
                        ? 'Stabilizer'
                        : activeSheet === 'shape'
                          ? 'Drawing Tool'
                          : 'View Settings'}
                  </span>
                  <button type="button" onClick={() => setActiveSheet('none')}>
                    <X className="w-4 h-4 text-white/70" />
                  </button>
                </div>

                {activeSheet === 'ruler' && (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <span className="text-[11px] text-white/75">Ruler</span>
                      <div className="grid grid-cols-5 gap-1">
                        {RULER_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setRulerSettings((r) => ({ ...r, ruler: opt.id }))}
                            className={`py-1.5 text-[10px] rounded font-medium ${
                              rulerSettings.ruler === opt.id
                                ? 'bg-[#2B7FF7] text-white'
                                : 'bg-white/10 text-white/80 hover:bg-white/20'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-[11px] text-white/75">Symmetry Ruler</span>
                      <div className="grid grid-cols-3 gap-1">
                        {SYMMETRY_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setRulerSettings((r) => ({ ...r, symmetry: opt.id }))}
                            className={`py-1.5 text-[10px] rounded font-medium ${
                              rulerSettings.symmetry === opt.id
                                ? 'bg-[#2B7FF7] text-white'
                                : 'bg-white/10 text-white/80 hover:bg-white/20'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5 pt-1 border-t border-white/10">
                      <span className="text-[11px] text-white/75">Ruler Color</span>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: 'Red Ruler', color: '#EF4444' },
                          { label: 'Blue Symmetry', color: '#2B7FF7' },
                        ].map((preset) => (
                          <button
                            key={preset.color}
                            type="button"
                            onClick={() =>
                              setRulerSettings((r) => ({ ...r, color: preset.color }))
                            }
                            className={`h-7 rounded border-2 ${
                              rulerSettings.color === preset.color
                                ? 'border-white'
                                : 'border-white/25'
                            }`}
                            style={{ backgroundColor: preset.color }}
                            title={preset.label}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeSheet === 'stabilizer' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['realtime', 'after'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setStabilizerSettings((s) => ({ ...s, method: m }))}
                          className={`py-1.5 text-[11px] rounded font-medium ${
                            stabilizerSettings.method === m
                              ? 'bg-[#2B7FF7] text-white'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {m === 'realtime' ? 'Real Time' : 'After'}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>Constant</span>
                        <span className="font-mono tabular-nums">{stabilizerSettings.constant}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        value={stabilizerSettings.constant}
                        onChange={(e) =>
                          setStabilizerSettings((s) => ({ ...s, constant: Number(e.target.value) }))
                        }
                        className="ibis-slider w-full"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/10">
                      <span>Force Fade</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStabilizerSettings((s) => ({ ...s, forceFade: !s.forceFade }))
                        }
                        className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                          stabilizerSettings.forceFade ? 'bg-[#34C759]' : 'bg-white/25'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white transition-transform ${
                            stabilizerSettings.forceFade ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] text-white/70">Start {stabilizerSettings.startLength}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={stabilizerSettings.startLength}
                          onChange={(e) =>
                            setStabilizerSettings((s) => ({ ...s, startLength: Number(e.target.value) }))
                          }
                          className="ibis-slider w-full"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-white/70">End {stabilizerSettings.endLength}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={stabilizerSettings.endLength}
                          onChange={(e) =>
                            setStabilizerSettings((s) => ({ ...s, endLength: Number(e.target.value) }))
                          }
                          className="ibis-slider w-full"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['sharp', 'round'] as const).map((sh) => (
                        <button
                          key={sh}
                          type="button"
                          onClick={() => setStabilizerSettings((s) => ({ ...s, fadeShape: sh }))}
                          className={`py-1 rounded text-[10px] capitalize ${
                            stabilizerSettings.fadeShape === sh
                              ? 'bg-[#2B7FF7] text-white'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {sh} Fade
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeSheet === 'shape' && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setShapeMode(opt.id);
                          if (opt.id !== 'off') setBrush((b) => ({ ...b, kind: 'pen' }));
                        }}
                        className={`py-2 text-[10px] rounded font-medium ${
                          shapeMode === opt.id
                            ? 'bg-[#2B7FF7] text-white'
                            : 'bg-white/10 text-white/85 hover:bg-white/20'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {activeSheet === 'view' && (
                  <div className="space-y-3">
                    {[
                      {
                        label: 'Reference Window',
                        on: viewSettings.showReference,
                        toggle: () =>
                          setViewSettings((v) => ({ ...v, showReference: !v.showReference })),
                      },
                      {
                        label: 'Grid',
                        on: viewSettings.showGrid,
                        toggle: () => setViewSettings((v) => ({ ...v, showGrid: !v.showGrid })),
                      },
                      {
                        label: 'Manga Manuscript',
                        on: viewSettings.showMangaBorder,
                        toggle: () =>
                          setViewSettings((v) => ({ ...v, showMangaBorder: !v.showMangaBorder })),
                      },
                      {
                        label: 'Flip View X',
                        on: flipViewX,
                        toggle: () => setFlipViewX((f) => !f),
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between">
                        <span>{row.label}</span>
                        <button
                          type="button"
                          onClick={row.toggle}
                          className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                            row.on ? 'bg-[#34C759]' : 'bg-white/25'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white transition-transform ${
                              row.on ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                    {viewSettings.showGrid && (
                      <div className="space-y-1">
                        <span className="text-[10px] text-white/75">
                          Grid Spacing: {viewSettings.gridSpacing}px
                        </span>
                        <input
                          type="range"
                          min={20}
                          max={120}
                          value={viewSettings.gridSpacing}
                          onChange={(e) =>
                            setViewSettings((v) => ({ ...v, gridSpacing: Number(e.target.value) }))
                          }
                          className="ibis-slider w-full"
                        />
                      </div>
                    )}
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <span className="text-[11px] text-white/75">Display When Zoomed</span>
                      <div className="grid grid-cols-2 rounded-lg overflow-hidden border border-white/20">
                        {(['smooth', 'pixelated'] as const).map((dm) => (
                          <button
                            key={dm}
                            type="button"
                            onClick={() => setViewSettings((v) => ({ ...v, displayMode: dm }))}
                            className={`py-1.5 text-[11px] capitalize font-medium ${
                              viewSettings.displayMode === dm
                                ? 'bg-white text-[#111827]'
                                : 'bg-black/30 text-white/75'
                            }`}
                          >
                            {dm}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Floating Bottom-Anchored Sheets: Icon-Only 4-col Tool Grid | Brush | Color | Layers | Smart Text | Menu */}
            {activeSheet === 'tools' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="ibis-sheet absolute bottom-2 left-2 z-40 rounded-2xl p-2 grid grid-cols-4 gap-1.5 text-white"
              >
                {TOOL_GRID.map((t) => {
                  const Icon = t.icon;
                  const active = t.brush && brush.kind === t.brush;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.label}
                      aria-label={t.label}
                      onClick={() => {
                        if (t.action === 'fx') {
                          setActiveSheet('none');
                          setMode('grade');
                        } else if (t.action === 'canvas') {
                          setActiveSheet('none');
                          setShowNewProject(true);
                        } else if (t.action === 'photo') {
                          setActiveSheet('none');
                          photoInputRef.current?.click();
                        } else if (t.action === 'vector') {
                          setActiveSheet('shape');
                        } else if (t.brush) {
                          setBrush((b) => ({ ...b, kind: t.brush! }));
                          if (t.brush === 'text') setActiveSheet('text');
                          else setActiveSheet('none');
                        }
                      }}
                      className={`w-12 h-12 flex items-center justify-center rounded-xl transition-colors ${
                        active ? 'bg-[#2B7FF7] text-white' : 'bg-white/10 hover:bg-white/20 text-white/95'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </button>
                  );
                })}
              </div>
            )}

            {activeSheet === 'brushes' && (
              <div className="absolute bottom-2 left-2 sm:left-6 z-40">
                <BrushLibrarySheet
                  brush={brush}
                  onSelectPreset={(patch) => setBrush((b) => ({ ...b, ...patch }))}
                  onClose={() => setActiveSheet('none')}
                />
              </div>
            )}

            {activeSheet === 'color' && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-24 z-40">
                <ColorWheelSheet
                  color={brush.color}
                  opacity={brush.opacity}
                  onChangeColor={(hex) => setBrush((b) => ({ ...b, color: hex }))}
                  onChangeOpacity={(op) => setBrush((b) => ({ ...b, opacity: op }))}
                  onClose={() => setActiveSheet('none')}
                />
              </div>
            )}

            {activeSheet === 'assistant' && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-4 z-40">
                <AssistantSheet
                  messages={assistantMessages}
                  busy={assistantBusy}
                  engineMode={engineMode}
                  onlineProvider={onlineProvider}
                  principlesCount={principles.length}
                  onToggleEngineMode={() => {
                    if (engineMode === 'online' && onlineProvider === 'gemini') {
                      setOnlineProvider('claude');
                    } else if (engineMode === 'online' && onlineProvider === 'claude') {
                      setOnlineProvider('openai');
                    } else if (engineMode === 'online' && onlineProvider === 'openai') {
                      setOnlineProvider('custom');
                    } else if (engineMode === 'online' && onlineProvider === 'custom') {
                      setEngineMode('offline');
                    } else {
                      setEngineMode('online');
                      setOnlineProvider('gemini');
                    }
                  }}
                  onOpenPrinciples={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('principles');
                  }}
                  onOpenEngine={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('engine');
                  }}
                  onSendCommand={(text) => void handleDirectorCommand(text)}
                  onClose={() => setActiveSheet('none')}
                />
              </div>
            )}

            {activeSheet === 'layers' && (
              <div className="absolute bottom-2 right-2 z-40">
                <LayerSheet
                  layers={layers}
                  activeLayerId={activeLayerId}
                  frameLabel={`F${clampedIdx + 1}`}
                  hasSelection={hasSelection}
                  showPaperBg={showPaperBg}
                  layerBg={viewSettings.layerBg}
                  onSelectLayer={setActiveLayerId}
                  onAddLayer={addLayer}
                  onDuplicateLayer={duplicateLayer}
                  onDeleteLayer={deleteLayer}
                  onMergeDown={mergeActiveLayerDown}
                  onMoveLayer={moveLayer}
                  onUpdateLayer={updateLayer}
                  onImportPhoto={() => photoInputRef.current?.click()}
                  onFlipX={() => canvasRef.current?.flipLayerX()}
                  onFlipY={() => canvasRef.current?.flipLayerY()}
                  onInvert={() => canvasRef.current?.invertLayerColors()}
                  onClearLayer={() => canvasRef.current?.clearActiveLayer()}
                  onOpenFx={() => {
                    setActiveSheet('none');
                    setMode('grade');
                  }}
                  onSelectTransformTool={() => {
                    setBrush((b) => ({ ...b, kind: 'transform' }));
                    setActiveSheet('none');
                  }}
                  onSelectAll={() => canvasRef.current?.selectAll()}
                  onInvertSelection={() => canvasRef.current?.invertSelection()}
                  onClearSelection={() => canvasRef.current?.clearSelection()}
                  onChangeBg={(bg) => {
                    setShowPaperBg(bg === 'white');
                    setViewSettings((v) => ({ ...v, layerBg: bg }));
                  }}
                  onClose={() => setActiveSheet('none')}
                />
              </div>
            )}

            {activeSheet === 'text' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="ibis-sheet absolute bottom-2 left-1/2 -translate-x-1/2 z-40 w-[310px] max-w-[95vw] rounded-2xl p-3.5 text-white space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-semibold">Smart Text &amp; Bubbles</span>
                  <button type="button" onClick={() => setActiveSheet('none')}>
                    <X className="w-4 h-4 text-white/70" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={smartText.content}
                  onChange={(e) => setSmartText((t) => ({ ...t, content: e.target.value }))}
                  placeholder="Type text… drag on canvas to place"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-white text-xs resize-none"
                />
                <div className="grid grid-cols-5 gap-1">
                  {TEXT_BUBBLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSmartText((t) => ({ ...t, bubbleStyle: opt.id }))}
                      className={`py-1 rounded text-[10px] ${
                        smartText.bubbleStyle === opt.id ? 'bg-[#2B7FF7] text-white' : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={smartText.fontFamily}
                    onChange={(e) => setSmartText((t) => ({ ...t, fontFamily: e.target.value }))}
                    className="flex-1 bg-black/40 border border-white/15 rounded px-2 py-1 text-xs"
                  >
                    {SMART_TEXT_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>
                  <input
                    type="color"
                    value={smartText.color}
                    onChange={(e) => setSmartText((t) => ({ ...t, color: e.target.value }))}
                    className="w-7 h-6 rounded border border-white/20 bg-transparent"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-white/70">Size {smartText.fontSize}px</span>
                    <input
                      type="range"
                      min={20}
                      max={140}
                      value={smartText.fontSize}
                      onChange={(e) => setSmartText((t) => ({ ...t, fontSize: Number(e.target.value) }))}
                      className="ibis-slider w-full"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-white/70">Curve {smartText.curveAmount}</span>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={smartText.curveAmount}
                      onChange={(e) => setSmartText((t) => ({ ...t, curveAmount: Number(e.target.value) }))}
                      className="ibis-slider w-full"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    canvasRef.current?.commitSmartText(smartText);
                    setBrush((b) => ({ ...b, kind: 'pen' }));
                    setActiveSheet('none');
                  }}
                  className="w-full py-2 rounded-lg bg-[#2B7FF7] font-semibold text-white"
                >
                  Stamp Text onto Layer
                </button>
              </div>
            )}

            {/* Back / More Menu Popover matching video 00:06 & 00:38 */}
            {activeSheet === 'menu' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="ibis-sheet absolute bottom-2 right-2 z-40 w-[264px] rounded-2xl overflow-hidden text-white text-[13px]"
              >
                <button
                  type="button"
                  onClick={() => void handleRunModelQuick(engineMode === 'offline' ? 'local' : 'gemini')}
                  disabled={runningModel}
                  className="w-full px-4 py-3 flex items-center gap-3 bg-[#2B7FF7]/25 hover:bg-[#2B7FF7]/40 border-b border-white/10 text-left font-medium"
                >
                  {runningModel ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#60A5FA]" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#FACC15]" />
                  )}
                  <span>{runningModel ? 'Running Gemini…' : 'Run Gemini Model (AI Tween)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('agents');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <Users className="w-4 h-4 text-sky-300" />
                  <span>12-Agent Frame Studio (Hand-Drawn)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('inbetween');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <Layers className="w-4 h-4 text-white/80" />
                  <span>AI In-Between Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('principles');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <LayoutGrid className="w-4 h-4 text-[#60A5FA]" />
                  <span>12 Principles ({principles.length} Active)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('engine');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <Cpu className="w-4 h-4 text-emerald-400" />
                  <span>Offline / Online Models</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('admin');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <KeyRound className="w-4 h-4 text-amber-300" />
                  <span>API Admin Panel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('grade');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <Palette className="w-4 h-4 text-white/80" />
                  <span>Color Grade / FX</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setShowExport(true);
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <Download className="w-4 h-4 text-white/80" />
                  <span>Save Image / Animated Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('build');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 border-b border-white/10 text-left"
                >
                  <GitBranch className="w-4 h-4 text-white/80" />
                  <span>GitHub &amp; Build Files</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSheet('none');
                    setIsPlaying(false);
                    setMode('gallery');
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 text-left font-medium"
                >
                  <ChevronLeft className="w-4 h-4 text-white/80" />
                  <span>Back to My Gallery</span>
                </button>
              </div>
            )}
            {/* Contextual Dark Icon-Only Sub-Bars for Bucket / Magic Wand / Lasso / Transform */}
            {(brush.kind === 'fill' || brush.kind === 'wand' || brush.kind === 'lasso') &&
              activeSheet === 'none' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="ibis-sheet absolute bottom-2 left-1/2 -translate-x-1/2 z-30 rounded-full px-2 py-1.5 flex items-center gap-1.5 text-white"
                >
                  {brush.kind === 'fill' && (
                    <>
                      {(
                        [
                          { id: 'fill', icon: PaintBucket, label: 'Fill' },
                          { id: 'erase', icon: Eraser, label: 'Erase Fill' },
                          { id: 'solid', icon: Square, label: 'Solid Fill' },
                          { id: 'pattern', icon: Grid3x3, label: 'Pattern Fill' },
                        ] as const
                      ).map((opt) => {
                        const Ico = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.label}
                            aria-label={opt.label}
                            onClick={() => setFillMode(opt.id)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                              fillMode === opt.id ? 'bg-[#2B7FF7] text-white' : 'hover:bg-white/15 text-white/85'
                            }`}
                          >
                            <Ico className="w-4 h-4" />
                          </button>
                        );
                      })}
                      <div className="w-px h-5 bg-white/20 mx-0.5" />
                      <button
                        type="button"
                        title="Gap Recognition"
                        aria-label="Gap Recognition"
                        onClick={() => setGapRecognition((g) => !g)}
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                          gapRecognition ? 'bg-[#34C759]' : 'bg-white/25'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white transition-transform ${
                            gapRecognition ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        title="Tolerance"
                        aria-label="Tolerance"
                        onClick={() => setShowTolerancePop((v) => !v)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          showTolerancePop ? 'bg-[#2B7FF7]' : 'hover:bg-white/15'
                        }`}
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {(brush.kind === 'wand' || brush.kind === 'lasso') && (
                    <>
                      {(
                        [
                          { id: 'replace', icon: Square, label: 'Replace' },
                          { id: 'add', icon: SquarePlus, label: 'Add' },
                          { id: 'subtract', icon: SquareMinus, label: 'Subtract' },
                          { id: 'intersect', icon: Layers, label: 'Intersect' },
                        ] as const
                      ).map((opt) => {
                        const Ico = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.label}
                            aria-label={opt.label}
                            onClick={() => setSelectionMode(opt.id)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                              selectionMode === opt.id ? 'bg-[#2B7FF7] text-white' : 'hover:bg-white/15 text-white/85'
                            }`}
                          >
                            <Ico className="w-4 h-4" />
                          </button>
                        );
                      })}
                      <div className="w-px h-5 bg-white/20 mx-0.5" />
                      {brush.kind === 'wand' ? (
                        <>
                          <button
                            type="button"
                            title="Gap Recognition"
                            aria-label="Gap Recognition"
                            onClick={() => setGapRecognition((g) => !g)}
                            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                              gapRecognition ? 'bg-[#34C759]' : 'bg-white/25'
                            }`}
                          >
                            <div
                              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                                gapRecognition ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            title="Tolerance"
                            aria-label="Tolerance"
                            onClick={() => setShowTolerancePop((v) => !v)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              showTolerancePop ? 'bg-[#2B7FF7]' : 'hover:bg-white/15'
                            }`}
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            title="Transform Selection"
                            aria-label="Transform Selection"
                            onClick={() => setBrush((b) => ({ ...b, kind: 'transform' }))}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15"
                          >
                            <Move className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Clear Inside"
                            aria-label="Clear Inside"
                            onClick={() => canvasRef.current?.clearInsideSelection()}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15"
                          >
                            <Trash2 className="w-4 h-4 text-rose-300" />
                          </button>
                          <button
                            type="button"
                            title="Invert Selection"
                            aria-label="Invert Selection"
                            onClick={() => canvasRef.current?.invertSelection()}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15"
                          >
                            <FlipHorizontal2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Deselect"
                            aria-label="Deselect"
                            onClick={() => canvasRef.current?.clearSelection()}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </>
                  )}

                  {showTolerancePop && (brush.kind === 'fill' || brush.kind === 'wand') && (
                    <div className="ibis-sheet absolute bottom-12 right-0 rounded-xl px-3 py-2 flex items-center gap-2 w-48">
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={fillTolerance}
                        onChange={(e) => setFillTolerance(Number(e.target.value))}
                        style={{
                          background: `linear-gradient(90deg, ${brush.color.toLowerCase() === '#000000' ? '#2B7FF7' : brush.color} ${((fillTolerance - 5) / 95) * 100}%, #737373 ${((fillTolerance - 5) / 95) * 100}%)`,
                        }}
                        className="ibis-slider flex-1"
                      />
                      <span className="text-[10px] font-mono tabular-nums w-6 text-right">
                        {fillTolerance}
                      </span>
                    </div>
                  )}
                </div>
              )}

            {brush.kind === 'transform' && activeSheet === 'none' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="ibis-sheet absolute bottom-2 left-1/2 -translate-x-1/2 z-30 rounded-2xl p-2.5 text-white w-[300px] max-w-[94vw] space-y-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'translate', icon: Move, label: 'Translate / Scale' },
                        { id: 'perspective', icon: BoxSelect, label: 'Perspective' },
                        { id: 'mesh', icon: Grid3x3, label: 'Mesh' },
                      ] as const
                    ).map((m) => {
                      const Ico = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          title={m.label}
                          aria-label={m.label}
                          onClick={() => setTransformMode(m.id)}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            transformMode === m.id ? 'bg-[#2B7FF7] text-white' : 'bg-white/10 hover:bg-white/20'
                          }`}
                        >
                          <Ico className="w-4 h-4" />
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      title="Repeat Tile"
                      aria-label="Repeat Tile"
                      onClick={() => {
                        const next = !transformRepeat;
                        setTransformRepeat(next);
                        canvasRef.current?.previewLayerTransform(transformX, transformY, next);
                      }}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        transformRepeat ? 'bg-[#34C759] text-white' : 'bg-white/10 hover:bg-white/20'
                      }`}
                    >
                      <Repeat className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Reset Offset"
                      aria-label="Reset Offset"
                      onClick={() => {
                        setTransformX(0);
                        setTransformY(0);
                        canvasRef.current?.previewLayerTransform(0, 0, transformRepeat);
                      }}
                      className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Cancel"
                      aria-label="Cancel Transform"
                      onClick={() => {
                        canvasRef.current?.cancelLayerTransform();
                        setTransformX(0);
                        setTransformY(0);
                        setBrush((b) => ({ ...b, kind: 'pen' }));
                      }}
                      className="w-8 h-8 rounded-lg bg-rose-500/30 hover:bg-rose-500/50 text-rose-200 flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Apply"
                      aria-label="Apply Transform"
                      onClick={() => {
                        canvasRef.current?.commitLayerTransform();
                        setTransformX(0);
                        setTransformY(0);
                        setBrush((b) => ({ ...b, kind: 'pen' }));
                      }}
                      className="w-8 h-8 rounded-lg bg-[#2B7FF7] hover:bg-[#1D6FE0] text-white flex items-center justify-center"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-white/75 w-4">X</span>
                  <input
                    type="range"
                    min={-400}
                    max={400}
                    value={transformX}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTransformX(val);
                      canvasRef.current?.previewLayerTransform(val, transformY, transformRepeat);
                    }}
                    className="ibis-slider flex-1"
                  />
                  <span className="text-[10px] font-mono tabular-nums w-8 text-right">{transformX}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-white/75 w-4">Y</span>
                  <input
                    type="range"
                    min={-400}
                    max={400}
                    value={transformY}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTransformY(val);
                      canvasRef.current?.previewLayerTransform(transformX, val, transformRepeat);
                    }}
                    className="ibis-slider flex-1"
                  />
                  <span className="text-[10px] font-mono tabular-nums w-8 text-right">{transformY}</span>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible Animation / Video+Audio Track Drawer — Icon-Only Action Bar */}
          {showTimelineDrawer && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 bg-[#2C2C2E] text-white border-t border-black/40 px-3 py-2 space-y-2 z-20"
            >
              <div className="flex items-center justify-between gap-1.5 flex-nowrap overflow-x-auto studio-scroll pb-0.5">
                <div className="flex items-center gap-1 shrink-0">
                  <div className="flex rounded-lg overflow-hidden border border-white/20">
                    <button
                      type="button"
                      title="Frames"
                      aria-label="Frames"
                      onClick={() => setTimelineMode('animation')}
                      className={`w-7 h-7 flex items-center justify-center ${timelineMode === 'animation' ? 'bg-[#2B7FF7] text-white' : 'bg-black/30 text-white/75'}`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Audio Track"
                      aria-label="Audio Track"
                      onClick={() => setTimelineMode('track')}
                      className={`w-7 h-7 flex items-center justify-center ${timelineMode === 'track' ? 'bg-[#2B7FF7] text-white' : 'bg-black/30 text-white/75'}`}
                    >
                      <Film className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <select
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    aria-label="FPS"
                    className="bg-black/40 border border-white/20 rounded-lg px-1.5 h-7 text-[11px] font-mono"
                  >
                    {[6, 8, 12, 15, 24, 30].map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    title="Onion Skin"
                    aria-label="Onion Skin"
                    onClick={() => setShowOnionSkin((v) => !v)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-transform active:scale-95 touch-manipulation ${
                      showOnionSkin ? 'border-[#2B7FF7] bg-[#2B7FF7]/35 text-white' : 'border-white/20 text-white/70'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Smart Frame Guess (12 Principles · Offline)"
                    aria-label="Smart Frame Guess"
                    onClick={() => setSmartGuessEnabled((v) => !v)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-transform active:scale-95 touch-manipulation ${
                      smartGuessEnabled
                        ? 'border-amber-400 bg-amber-400/30 text-amber-200'
                        : 'border-white/20 text-white/70'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Motion Arc"
                    aria-label="Motion Arc"
                    onClick={() => setShowMotionArc((v) => !v)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-transform active:scale-95 touch-manipulation ${
                      showMotionArc ? 'border-[#34C759] bg-[#34C759]/30 text-white' : 'border-white/20 text-white/70'
                    }`}
                  >
                    <Spline className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 touch-manipulation">
                  <button
                    type="button"
                    onClick={addBlankFrame}
                    title="Add Frame"
                    aria-label="Add Frame"
                    className="w-8 h-8 rounded-lg bg-[#2B7FF7] hover:bg-[#1D6FE0] text-white flex items-center justify-center transition-transform active:scale-95 touch-manipulation"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateActiveFrame}
                    title="Duplicate Frame"
                    aria-label="Duplicate Frame"
                    className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-transform active:scale-95 touch-manipulation"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteActiveFrame}
                    disabled={activeFrame.role !== 'inbetween'}
                    title="Delete Frame"
                    aria-label="Delete Frame"
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/35 text-rose-300 disabled:opacity-35 flex items-center justify-center transition-transform active:scale-95 touch-manipulation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    title="Import Photo"
                    aria-label="Import Photo"
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-sky-300 flex items-center justify-center transition-transform active:scale-95 touch-manipulation"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => audioInputRef.current?.click()}
                    title="Audio"
                    aria-label="Audio"
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-transform active:scale-95 touch-manipulation"
                  >
                    <Music className="w-3.5 h-3.5 text-amber-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTimelineDrawer(false)}
                    aria-label="Collapse frames bar"
                    title="Close"
                    className="w-8 h-8 rounded-lg hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-transform active:scale-95 touch-manipulation"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Continuous Pair-Bridge (A↔B) Control Strip — works for ANY 2 frames repeatedly */}
              {timelineMode === 'animation' && (pairSelectMode || pairA !== null) && (
                <div className="flex items-center justify-between gap-2 flex-wrap px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-sky-500/20 border border-amber-400/40 text-[11px]">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black font-bold">
                      A: {pairA !== null ? `F${pairA + 1}` : '?'}
                    </span>
                    <span className="text-white/70">↔</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-bold">
                      B: {pairB !== null ? `F${pairB + 1}` : '?'}
                    </span>
                    {autoPrinciples && (
                      <span className="text-[10px] text-violet-200 bg-violet-500/25 px-1.5 py-0.5 rounded border border-violet-400/30">
                        Auto-P
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setInbetweenRenderMode((m) =>
                          m === 'anime-pencil' ? 'sdf-morph' : 'anime-pencil'
                        )
                      }
                      title="Toggle Anime Pencil vs SDF Morph"
                      className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${
                        inbetweenRenderMode === 'anime-pencil'
                          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40'
                          : 'bg-sky-500/25 text-sky-200 border-sky-400/40'
                      }`}
                    >
                      {inbetweenRenderMode === 'anime-pencil' ? 'Pencil' : 'Morph'}
                    </button>
                    {inbetweenRenderMode === 'anime-pencil' && (
                      <button
                        type="button"
                        onClick={() =>
                          setPencilStyle((s) =>
                            s === 'genga' ? 'douga' : s === 'douga' ? 'rough-pencil' : 'genga'
                          )
                        }
                        title="Switch pencil finish: Genga / Douga / Rough"
                        className="text-[10px] px-1.5 py-0.5 rounded border border-white/20 bg-white/10 text-white/90"
                      >
                        {pencilStyle === 'genga' ? 'Genga' : pencilStyle === 'douga' ? 'Douga' : 'Rough'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center bg-black/40 rounded-lg border border-white/15 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setBridgeCount((c) => Math.max(1, c - 1))}
                        className="w-6 h-6 hover:bg-white/15 font-bold"
                        aria-label="Decrease bridge frames"
                      >
                        -
                      </button>
                      <span className="px-1.5 font-mono text-[11px]">+{bridgeCount}</span>
                      <button
                        type="button"
                        onClick={() => setBridgeCount((c) => Math.min(12, c + 1))}
                        className="w-6 h-6 hover:bg-white/15 font-bold"
                        aria-label="Increase bridge frames"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={pairA === null || pairB === null || bridgingPair}
                      onClick={() => void handleBridgePair()}
                      className="px-2.5 h-6 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      {bridgingPair ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      <span>{bridgingPair ? 'Bridging…' : 'Bridge A↔B'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPairSelectMode(false);
                        setPairA(null);
                        setPairB(null);
                      }}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
                      aria-label="Cancel pair select"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {timelineMode === 'animation' ? (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 studio-scroll">
                  {timelineFrames.map((f, idx) => {
                    const selected = idx === clampedIdx;
                    const isA = pairA === idx;
                    const isB = pairB === idx;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onPointerDown={() => {
                          longPressTriggeredRef.current = false;
                          if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
                          longPressTimerRef.current = window.setTimeout(() => {
                            longPressTriggeredRef.current = true;
                            handleSelectPairFrame(idx);
                            if (navigator.vibrate) navigator.vibrate(25);
                          }, 420);
                        }}
                        onPointerUp={() => {
                          if (longPressTimerRef.current) {
                            window.clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onPointerLeave={() => {
                          if (longPressTimerRef.current) {
                            window.clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          handleSelectPairFrame(idx);
                        }}
                        onClick={() => {
                          if (longPressTriggeredRef.current) {
                            longPressTriggeredRef.current = false;
                            return;
                          }
                          if (pairSelectMode) {
                            handleSelectPairFrame(idx);
                            return;
                          }
                          setIsPlaying(false);
                          setActiveFrameIdx(idx);
                        }}
                        aria-label={`Frame ${idx + 1} (Hold to select A/B bridge pair)`}
                        title={`F${idx + 1} — Hold / right-click to pair-bridge A↔B`}
                        className={`relative shrink-0 w-[62px] rounded-md overflow-hidden border transition-transform ${
                          isA
                            ? 'border-amber-400 ring-2 ring-amber-400 scale-[1.04]'
                            : isB
                              ? 'border-emerald-400 ring-2 ring-emerald-400 scale-[1.04]'
                              : selected
                                ? 'border-[#2B7FF7] ring-2 ring-[#2B7FF7]/60 scale-[1.03]'
                                : f.role === 'first'
                                  ? 'border-amber-400/70'
                                  : f.role === 'last'
                                    ? 'border-teal-400/70'
                                    : 'border-white/20'
                        }`}
                      >
                        {(isA || isB) && (
                          <span
                            className={`absolute top-0.5 left-0.5 z-10 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center shadow ${
                              isA ? 'bg-amber-400 text-black' : 'bg-emerald-400 text-black'
                            }`}
                          >
                            {isA ? 'A' : 'B'}
                          </span>
                        )}
                        <div className="aspect-[3/2] bg-white flex items-center justify-center">
                          {f.dataUrl ? (
                            <img src={f.dataUrl} alt={String(idx + 1)} className="w-full h-full object-contain pointer-events-none" />
                          ) : (
                            <span className="text-[10px] text-neutral-300">{idx + 1}</span>
                          )}
                        </div>
                        <div
                          className={`text-[9px] font-mono px-1.5 flex items-center justify-between ${
                            isA
                              ? 'bg-amber-500 text-black font-bold'
                              : isB
                                ? 'bg-emerald-500 text-black font-bold'
                                : selected
                                  ? 'bg-[#2B7FF7] text-white'
                                  : 'bg-black/65 text-white/85'
                          }`}
                        >
                          <span>{idx + 1}</span>
                          <span>{f.duration || 1}</span>
                        </div>
                      </button>
                    );
                  })}

                  {/* Trailing + Blank Frame Card */}
                  <button
                    type="button"
                    onClick={addBlankFrame}
                    title="Add blank frame"
                    aria-label="Add blank frame"
                    className="shrink-0 w-[62px] h-[54px] rounded-md border border-dashed border-[#60A5FA]/80 bg-[#2B7FF7]/15 hover:bg-[#2B7FF7]/30 text-[#93C5FD] flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5 overflow-x-auto studio-scroll">
                  <div className="flex justify-between text-[9px] font-mono text-white/55 px-1">
                    <span>{formatTimecode(0)}</span>
                    <span>{formatTimecode((totalUnits / fps) * 0.5)}</span>
                    <span>{formatTimecode(totalUnits / fps)}</span>
                  </div>
                  <div className="flex items-center gap-0.5 h-7 bg-black/45 rounded p-0.5 min-w-[360px]">
                    {timelineFrames.map((f, idx) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setActiveFrameIdx(idx);
                        }}
                        style={{ flexGrow: Math.max(1, f.duration || 1) }}
                        className={`h-full rounded-sm text-[9px] font-mono ${
                          idx === clampedIdx ? 'bg-[#2B7FF7] text-white' : 'bg-white/20 text-white/85'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="h-6 bg-black/45 rounded px-2 flex items-center gap-2 min-w-[360px]">
                    <Music className="w-3 h-3 text-amber-400 shrink-0" />
                    {audioTrack ? (
                      <>
                        <div className="flex-1 flex items-center gap-[2px] h-3.5 overflow-hidden">
                          {audioTrack.peaks.map((pk, i) => (
                            <div
                              key={i}
                              className="flex-1 bg-[#34C759]/80 rounded-full"
                              style={{ height: `${Math.max(15, Math.round(pk * 100))}%` }}
                            />
                          ))}
                        </div>
                        <button type="button" onClick={() => setAudioTrack(null)}>
                          <X className="w-3 h-3 text-white/60" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => audioInputRef.current?.click()}
                        className="text-[10px] text-white/70 hover:text-white"
                      >
                        Attach MP3 / WAV audio track
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline Translucent Thickness + Opacity Sliders matching video 00:21–00:45 */}
          {showSliders && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 bg-[#E5E5E7]/90 border-t border-white/60 px-2.5 pt-2 pb-1.5 flex items-center gap-2 z-20"
            >
              {/* Center: Live Brush Dot + Thickness & Opacity Blue Sliders */}
              <div className="flex-1 min-w-0 flex flex-col gap-1.5 max-w-xl mx-auto">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono tabular-nums text-[#18181B] w-8 text-right">
                    {brush.size.toFixed(1)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBrush((b) => ({ ...b, size: Math.max(1, b.size - 1) }))}
                    className="w-5 h-5 rounded-full bg-[#3F3F46] text-white flex items-center justify-center shrink-0"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={120}
                    value={brush.size}
                    onChange={(e) => setBrush((b) => ({ ...b, size: Number(e.target.value) }))}
                    style={{
                      background: `linear-gradient(90deg, ${brush.color.toLowerCase() === '#000000' ? '#2B7FF7' : brush.color} ${((brush.size - 1) / 119) * 100}%, #A1A1AA ${((brush.size - 1) / 119) * 100}%)`,
                    }}
                    className="ibis-slider flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => setBrush((b) => ({ ...b, size: Math.min(120, b.size + 1) }))}
                    className="w-5 h-5 rounded-full bg-[#3F3F46] text-white flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono tabular-nums text-[#18181B] w-8 text-right">
                    {Math.round(brush.opacity * 100)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBrush((b) => ({
                        ...b,
                        opacity: Math.max(0.05, Number((b.opacity - 0.05).toFixed(2))),
                      }))
                    }
                    className="w-5 h-5 rounded-full bg-[#3F3F46] text-white flex items-center justify-center shrink-0"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={Math.round(brush.opacity * 100)}
                    onChange={(e) =>
                      setBrush((b) => ({ ...b, opacity: Number(e.target.value) / 100 }))
                    }
                    style={{
                      backgroundImage: `linear-gradient(90deg, transparent 0%, ${brush.color.toLowerCase() === '#000000' ? '#2B7FF7' : brush.color} 100%), linear-gradient(45deg, #8e8e93 25%, transparent 25%), linear-gradient(-45deg, #8e8e93 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #8e8e93 75%), linear-gradient(-45deg, transparent 75%, #8e8e93 75%)`,
                      backgroundSize: '100% 100%, 8px 8px, 8px 8px, 8px 8px, 8px 8px',
                      backgroundPosition: '0 0, 0 0, 0 4px, 4px -4px, -4px 0',
                    }}
                    className="ibis-slider-opacity flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setBrush((b) => ({
                        ...b,
                        opacity: Math.min(1, Number((b.opacity + 0.05).toFixed(2))),
                      }))
                    }
                    className="w-5 h-5 rounded-full bg-[#3F3F46] text-white flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Right: Quick + (New Blank Frame) | Play | ••• (Toggle Frames Bar) */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={addBlankFrame}
                  title="Add new blank frame"
                  aria-label="Add new blank frame"
                  className="w-7 h-7 rounded-full bg-[#2B7FF7] text-white flex items-center justify-center hover:bg-[#1D6FE0]"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  title={isPlaying ? 'Pause' : 'Play'}
                  className="w-7 h-7 rounded-full bg-[#18181B] text-white flex items-center justify-center hover:bg-[#2B7FF7]"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTimelineDrawer((v) => !v)}
                  title="Timeline"
                  className="w-7 h-7 rounded-full bg-[#18181B] text-white flex items-center justify-center hover:bg-[#2B7FF7]"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* PURE BLACK BOTTOM DOCK BAR — Exact match to video 00:21–00:45 */}
          <footer
            onClick={(e) => e.stopPropagation()}
            className="h-[54px] shrink-0 bg-[#000000] text-white px-2 sm:px-6 flex items-center justify-around z-30 pb-safe"
          >
            {/* 1. Brush / Eraser Quick Switch */}
            <button
              type="button"
              onClick={() =>
                setBrush((b) => ({ ...b, kind: b.kind === 'eraser' ? 'pen' : 'eraser' }))
              }
              title="Swap Brush / Eraser"
              aria-label="Swap Brush or Eraser"
              className="btn-premium w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/15"
            >
              {brush.kind === 'eraser' ? (
                <PenTool className="w-5 h-5" />
              ) : (
                <Eraser className="w-5 h-5" />
              )}
            </button>

            {/* 2. Active Tool -> Opens 2-Column Tool Grid Picker */}
            <button
              type="button"
              onClick={() => toggleSheet('tools')}
              title="Tools"
              aria-label="Tools"
              className={`btn-premium w-10 h-10 flex items-center justify-center rounded-xl ${
                activeSheet === 'tools' ? 'bg-white/25' : 'hover:bg-white/15'
              }`}
            >
              <ActiveToolIcon className="w-5 h-5" />
            </button>

            {/* 3. Circular Brush Texture Preview -> Opens Brush Library Sheet */}
            <button
              type="button"
              onClick={() => toggleSheet('brushes')}
              title="Brush Library"
              aria-label="Brush Library"
              className={`btn-premium w-9 h-9 rounded-full border-2 flex items-center justify-center overflow-hidden ${
                activeSheet === 'brushes' ? 'border-[#2B7FF7]' : 'border-white/60'
              }`}
            >
              <div
                className="rounded-full"
                style={{
                  width: `${Math.max(8, Math.min(26, brush.size * 0.65))}px`,
                  height: `${Math.max(8, Math.min(26, brush.size * 0.65))}px`,
                  backgroundColor: '#FFFFFF',
                  opacity: Math.max(0.4, brush.opacity),
                  filter: brush.hardness < 0.45 ? 'blur(2px)' : undefined,
                }}
              />
            </button>

            {/* 4. Square Color Swatch + Rainbow Color Wheel Ring -> Opens Color Wheel Sheet */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleSheet('color')}
                title="Color Swatch"
                aria-label="Color Swatch"
                className={`w-7 h-7 rounded-[3px] border-2 transition-transform ${
                  activeSheet === 'color' ? 'border-[#2B7FF7] scale-110' : 'border-white'
                }`}
                style={{ backgroundColor: brush.color }}
              />
              <button
                type="button"
                onClick={() => toggleSheet('color')}
                title="Color Wheel"
                aria-label="Color Wheel"
                className="w-7 h-7 rounded-full p-[3px] transition-transform hover:scale-105"
                style={{
                  background:
                    'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
                }}
              >
                <div className="w-full h-full rounded-full bg-black" />
              </button>
            </div>

            {/* 5. Collapse / Expand Sliders Bar */}
            <button
              type="button"
              onClick={() => setShowSliders((v) => !v)}
              title={showSliders ? 'Hide sliders' : 'Show sliders'}
              aria-label={showSliders ? 'Hide sliders' : 'Show sliders'}
              className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/15"
            >
              {showSliders ? <ArrowDown className="w-5 h-5" /> : <ArrowUp className="w-5 h-5" />}
            </button>

            {/* 6. Layers Badge Button -> Opens Dark Translucent Layer Sheet */}
            <button
              type="button"
              onClick={() => toggleSheet('layers')}
              title="Layers"
              aria-label="Layers"
              className={`relative w-10 h-10 flex items-center justify-center rounded-lg ${
                activeSheet === 'layers' ? 'bg-white/25' : 'hover:bg-white/15'
              }`}
            >
              <div className="w-5 h-5 border-2 border-white rounded-[2px] flex items-center justify-center text-[10px] font-bold tabular-nums bg-black">
                {layers.length}
              </div>
              <div className="w-5 h-5 border border-white/60 rounded-[2px] absolute translate-x-1 translate-y-1 -z-0 pointer-events-none" />
            </button>

            {/* 7. Back / Menu Arrow -> Opens Menu Popover (Gemini AI, FX, Export, Build, Gallery) */}
            <button
              type="button"
              onClick={() => toggleSheet('menu')}
              title="Menu"
              aria-label="Menu"
              className={`w-10 h-10 flex items-center justify-center rounded-lg ${
                activeSheet === 'menu' ? 'bg-white/25' : 'hover:bg-white/15'
              }`}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </footer>
        </div>
      )}

      {/* Modals & Floating Windows */}
      {showMaterials && (
        <MaterialsDrawer
          onApplyMaterial={(asset) => void handleApplyMaterial(asset)}
          onClose={() => setShowMaterials(false)}
        />
      )}

      {viewSettings.showReference && mode === 'studio' && (
        <ReferenceWindow
          defaultImageUrl={refOverrideUrl || firstFrameUrl}
          onClose={() => setViewSettings((v) => ({ ...v, showReference: false }))}
        />
      )}

      {showNewProject && (
        <NewProjectModal
          currentProject={currentProject}
          savedProjects={savedProjects}
          onCreateProject={handleCreateProject}
          onSelectProject={handleSelectProject}
          onDeleteProject={(id) =>
            setSavedProjects((prev) => (prev.length > 1 ? prev.filter((p) => p.id !== id) : prev))
          }
          onClose={() => setShowNewProject(false)}
        />
      )}

      {showExport && (
        <ExportModal
          frames={timelineFrames}
          activeFrame={activeFrame}
          fps={fps}
          grade={grade}
          onClose={() => setShowExport(false)}
        />
      )}
      {showAutoColor && (
        <AutoColorModal
          frames={timelineFrames}
          activeFrameIdx={clampedIdx}
          running={autoColorRunning}
          progress={autoColorProgress}
          onRun={(opts) => void handleRunAutoColor(opts)}
          onClose={() => {
            if (!autoColorRunning) setShowAutoColor(false);
          }}
        />
      )}
      {showAnatomy3d && (
        <AnatomyPoseModal
          onClose={() => setShowAnatomy3d(false)}
          onStampToLayer={(dataUrl) => {
            if (!canvasRef.current) return;
            void canvasRef.current.stampDataUrl(dataUrl).then(() => {
              setShowAnatomy3d(false);
              showToast('3D anatomy pose inserted onto active layer');
            });
          }}
          onSendToReference={(dataUrl) => {
            setRefOverrideUrl(dataUrl);
            setViewSettings((v) => ({ ...v, showReference: true }));
            setShowAnatomy3d(false);
            showToast('3D pose opened in Reference Window');
          }}
        />
      )}
    </div>
  );
}
