import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  BrushSettings,
  DirectorShapeType,
  DirectorVectorPath,
  DrawStyle,
  FillMode,
  GuideMode,
  InBetweenPlan,
  LayerItem,
  RulerSettings,
  SelectionMode,
  ShapeDrawMode,
  SmartTextSettings,
  StabilizerSettings,
  ViewSettings,
} from '../types/studio';
import { computeArcPathPoints, loadImage } from '../lib/interpolation';
import { drawSmartText } from '../lib/smartText';
import { drawStyledShape, drawVectorPaths } from '../lib/studioArtRenderer';
import { Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';

export interface StudioCanvasHandle {
  exportCompositeDataUrl: (transparent?: boolean) => string;
  loadImageIntoActiveLayer: (dataUrl: string) => Promise<void>;
  stampDataUrl: (dataUrl: string, targetLayerId?: string) => Promise<void>;
  clearActiveLayer: () => void;
  clearInsideSelection: () => void;
  flipLayerX: () => void;
  flipLayerY: () => void;
  invertLayerColors: () => void;
  mergeLayerDown: (targetLayerId: string) => void;
  clearSelection: () => void;
  invertSelection: () => void;
  selectAll: () => void;
  previewLayerTransform: (dx: number, dy: number, repeat?: boolean) => void;
  commitLayerTransform: () => void;
  cancelLayerTransform: () => void;
  commitSmartText: (settings: SmartTextSettings, targetLayerId?: string) => void;
  drawAssistantShape: (
    shape: DirectorShapeType,
    xNorm?: number,
    yNorm?: number,
    sizeNorm?: number,
    color?: string,
    fill?: boolean,
    targetLayerId?: string,
    style?: DrawStyle
  ) => void;
  drawAssistantVectorPaths: (
    paths: DirectorVectorPath[],
    targetLayerId?: string,
    style?: DrawStyle
  ) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  resetView: () => void;
  getLayerCanvasMap: () => Record<string, HTMLCanvasElement>;
}

interface StudioCanvasProps {
  canvasWidth: number;
  canvasHeight: number;
  paperColor: string;
  layers: LayerItem[];
  activeLayerId: string;
  brush: BrushSettings;
  fillMode?: FillMode;
  fillTolerance?: number;
  gapRecognition?: boolean;
  selectionMode?: SelectionMode;
  shapeMode: ShapeDrawMode;
  rulerSettings: RulerSettings;
  stabilizerSettings: StabilizerSettings;
  viewSettings: ViewSettings;
  guideMode: GuideMode;
  flipViewX: boolean;
  smartText: SmartTextSettings;
  onMoveSmartText: (x: number, y: number) => void;
  onHasSelectionChange?: (has: boolean) => void;
  onionPrevUrl?: string | null;
  onionNextUrl?: string | null;
  showOnionSkin: boolean;
  showMotionArc: boolean;
  plan?: InBetweenPlan | null;
  firstCentroid?: { x: number; y: number } | null;
  lastCentroid?: { x: number; y: number } | null;
  showPaperBg: boolean;
  onColorPicked: (hex: string) => void;
  onCompositeChange?: (dataUrl: string) => void;
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  initialActiveImage?: string | null;
  activeFrameKey: string;
}

interface HistoryEntry {
  layerId: string;
  before: ImageData;
  after: ImageData;
}

interface SelectionState {
  type: 'rect' | 'lasso';
  points: Array<{ x: number; y: number }>;
  inverted?: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  hexColor: string,
  tolerance = 32,
  mode: FillMode = 'fill',
  gapRecognition = false
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;
  const startIdx = (sy * w + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb] = hexToRgb(hexColor);
  const fa = mode === 'erase' ? 0 : 255;

  if (
    mode !== 'pattern' &&
    Math.abs(sr - fr) < 4 &&
    Math.abs(sg - fg) < 4 &&
    Math.abs(sb - fb) < 4 &&
    Math.abs(sa - fa) < 4
  ) {
    return;
  }

  const stack: number[] = [sx, sy];
  const visited = new Uint8Array(w * h);

  const isWall = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return true;
    const i = (y * w + x) * 4;
    if (mode === 'solid') return data[i + 3] > 20;
    const dr = Math.abs(data[i] - sr);
    const dg = Math.abs(data[i + 1] - sg);
    const db = Math.abs(data[i + 2] - sb);
    const da = Math.abs(data[i + 3] - sa);
    return dr + dg + db + da > tolerance * 2.5;
  };

  // Optional 1-pixel gap closing prevents bleeding through tiny line gaps
  const hasGapWall = (x: number, y: number) => {
    if (!gapRecognition) return false;
    return (
      (isWall(x - 1, y) && isWall(x + 1, y)) ||
      (isWall(x, y - 1) && isWall(x, y + 1))
    );
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const p = y * w + x;
    if (visited[p]) continue;
    if (isWall(x, y) || (p !== sy * w + sx && hasGapWall(x, y))) continue;

    visited[p] = 1;
    const i = p * 4;
    if (mode === 'erase') {
      data[i + 3] = 0;
    } else if (mode === 'pattern') {
      const dot = (x % 8 < 3) && (y % 8 < 3);
      if (dot) {
        data[i] = fr;
        data[i + 1] = fg;
        data[i + 2] = fb;
        data[i + 3] = 220;
      }
    } else {
      data[i] = fr;
      data[i + 1] = fg;
      data[i + 2] = fb;
      data[i + 3] = fa;
    }

    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  ctx.putImageData(img, 0, 0);
}

function measureWandRegionBounds(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  tolerance = 36
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null;
  const data = ctx.getImageData(0, 0, w, h).data;
  const sIdx = (sy * w + sx) * 4;
  const sr = data[sIdx];
  const sg = data[sIdx + 1];
  const sb = data[sIdx + 2];
  const sa = data[sIdx + 3];

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  let count = 0;

  while (stack.length > 0 && count < 180000) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const p = y * w + x;
    if (visited[p]) continue;
    const i = p * 4;
    const diff =
      Math.abs(data[i] - sr) +
      Math.abs(data[i + 1] - sg) +
      Math.abs(data[i + 2] - sb) +
      Math.abs(data[i + 3] - sa);
    if (diff > tolerance * 2.5) continue;
    visited[p] = 1;
    count++;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    stack.push(x + 2, y, x - 2, y, x, y + 2, x, y - 2);
  }
  if (maxX - minX < 4 || maxY - minY < 4) return null;
  return { minX, minY, maxX, maxY };
}

function drawShapeGeometry(
  ctx: CanvasRenderingContext2D,
  mode: ShapeDrawMode | 'frame',
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  ctx.beginPath();
  if (mode === 'line') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  } else if (mode === 'rect' || mode === 'frame') {
    ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  } else if (mode === 'circle') {
    const rx = Math.abs(x2 - x1);
    const ry = Math.abs(y2 - y1);
    const r = Math.hypot(rx, ry);
    ctx.arc(x1, y1, r, 0, Math.PI * 2);
  } else if (mode === 'triangle') {
    const topX = (x1 + x2) / 2;
    const topY = Math.min(y1, y2);
    const botY = Math.max(y1, y2);
    ctx.moveTo(topX, topY);
    ctx.lineTo(Math.max(x1, x2), botY);
    ctx.lineTo(Math.min(x1, x2), botY);
    ctx.closePath();
  } else if (mode === 'polygon') {
    const r = Math.hypot(x2 - x1, y2 - y1);
    const sides = 6;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
      const px = x1 + Math.cos(a) * r;
      const py = y1 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (mode === 'zigzag') {
    const steps = 6;
    const dx = (x2 - x1) / steps;
    const dy = (y2 - y1) / steps;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    const amp = Math.min(40, Math.max(12, len * 0.1));
    ctx.moveTo(x1, y1);
    for (let i = 1; i < steps; i++) {
      const sign = i % 2 === 0 ? -1 : 1;
      ctx.lineTo(x1 + dx * i + nx * amp * sign, y1 + dy * i + ny * amp * sign);
    }
    ctx.lineTo(x2, y2);
  } else if (mode === 'bubble') {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.max(16, Math.abs(x2 - x1) / 2);
    const ry = Math.max(12, Math.abs(y2 - y1) / 2);
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
}

export const StudioCanvas = React.forwardRef<StudioCanvasHandle, StudioCanvasProps>(
  (
    {
      canvasWidth,
      canvasHeight,
      paperColor,
      layers,
      activeLayerId,
      brush,
      fillMode = 'fill',
      fillTolerance = 36,
      gapRecognition = false,
      selectionMode = 'replace',
      shapeMode,
      rulerSettings,
      stabilizerSettings,
      viewSettings,
      guideMode,
      flipViewX,
      smartText,
      onMoveSmartText,
      onHasSelectionChange,
      onionPrevUrl,
      onionNextUrl,
      showOnionSkin,
      showMotionArc,
      plan,
      firstCentroid,
      lastCentroid,
      showPaperBg,
      onColorPicked,
      onCompositeChange,
      onHistoryChange,
      initialActiveImage,
      activeFrameKey,
    },
    ref
  ) => {
    const displayRef = useRef<HTMLCanvasElement | null>(null);
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const layerCanvasesRef = useRef<Record<string, HTMLCanvasElement>>({});
    const onionPrevImgRef = useRef<HTMLImageElement | null>(null);
    const onionNextImgRef = useRef<HTMLImageElement | null>(null);

    const historyRef = useRef<HistoryEntry[]>([]);
    const redoRef = useRef<HistoryEntry[]>([]);
    const beforeStrokeRef = useRef<ImageData | null>(null);

    const isDrawingRef = useRef(false);
    const strokeStartRef = useRef<{ x: number; y: number } | null>(null);
    const lastSmoothRef = useRef<{ x: number; y: number } | null>(null);
    const lastDrawRef = useRef<{ x: number; y: number } | null>(null);
    const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
    const strokeDistanceRef = useRef(0);
    const lastSmudgeColorRef = useRef<[number, number, number, number] | null>(null);
    const previewShapeRef = useRef<{
      mode: ShapeDrawMode | 'frame';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    } | null>(null);

    // Transform drag buffer
    const transformSnapshotRef = useRef<HTMLCanvasElement | null>(null);
    const transformStartRef = useRef<{ x: number; y: number } | null>(null);
    const transformBeforeRef = useRef<ImageData | null>(null);

    // Selection overlay (lasso / wand / all)
    const selectionRef = useRef<SelectionState | null>(null);
    const lassoDraftRef = useRef<Array<{ x: number; y: number }>>([]);

    // Quadratic Bézier midpoint smoothing state
    const bezierMidRef = useRef<{ x: number; y: number } | null>(null);
    const strokePointsRef = useRef<Array<{ x: number; y: number; p: number }>>([]);

    // Two-finger pinch zoom & rotate state
    const pinchRef = useRef<{
      startDist: number;
      startAngle: number;
      startZoom: number;
      startRotate: number;
      startMidX: number;
      startMidY: number;
      startOx: number;
      startOy: number;
    } | null>(null);

    const isPanningRef = useRef(false);
    const panStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
    const loadedFrameKeyRef = useRef<string>('');

    const [zoom, setZoom] = useState(1);
    const [rotateDeg, setRotateDeg] = useState(0);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [isGesturing, setIsGesturing] = useState(false);
    const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

    const effectiveShapeMode: ShapeDrawMode | 'frame' =
      brush.kind === 'frame'
        ? 'frame'
        : brush.kind === 'line'
          ? 'line'
          : brush.kind === 'circle'
            ? 'circle'
            : shapeMode;

    const ensureLayerCanvas = useCallback(
      (layerId: string) => {
        let c = layerCanvasesRef.current[layerId];
        if (!c) {
          c = document.createElement('canvas');
          c.width = canvasWidth;
          c.height = canvasHeight;
          layerCanvasesRef.current[layerId] = c;
        } else if (c.width !== canvasWidth || c.height !== canvasHeight) {
          const prev = document.createElement('canvas');
          prev.width = c.width;
          prev.height = c.height;
          prev.getContext('2d')?.drawImage(c, 0, 0);
          c.width = canvasWidth;
          c.height = canvasHeight;
          c.getContext('2d')?.drawImage(prev, 0, 0, canvasWidth, canvasHeight);
        }
        return c;
      },
      [canvasHeight, canvasWidth]
    );

    const syncHistoryState = useCallback(() => {
      onHistoryChange?.(historyRef.current.length > 0, redoRef.current.length > 0);
    }, [onHistoryChange]);

    const pushHistory = useCallback(
      (layerId: string, before: ImageData, after: ImageData) => {
        historyRef.current.push({ layerId, before, after });
        if (historyRef.current.length > 30) historyRef.current.shift();
        redoRef.current = [];
        syncHistoryState();
      },
      [syncHistoryState]
    );

    const compositeToCanvas = useCallback(
      (target: HTMLCanvasElement, includeOverlays: boolean, transparent = false) => {
        const ctx = target.getContext('2d');
        if (!ctx) return;

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        if (!transparent && (showPaperBg || !includeOverlays) && paperColor !== 'transparent') {
          ctx.fillStyle = paperColor || '#FFFFFF';
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        }

        // Onion skinning (Previous in coral tint, Next in teal tint)
        if (includeOverlays && showOnionSkin) {
          const drawOnion = (img: HTMLImageElement | null, tint: string, alpha: number) => {
            if (!img) return;
            const tmp = document.createElement('canvas');
            tmp.width = canvasWidth;
            tmp.height = canvasHeight;
            const tCtx = tmp.getContext('2d')!;
            tCtx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
            tCtx.globalCompositeOperation = 'source-in';
            tCtx.fillStyle = tint;
            tCtx.fillRect(0, 0, canvasWidth, canvasHeight);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.drawImage(tmp, 0, 0);
            ctx.restore();
          };
          drawOnion(onionPrevImgRef.current, '#F43F5E', 0.28);
          drawOnion(onionNextImgRef.current, '#14B8A6', 0.28);
        }

        // Bottom-to-top layer compositing with blend modes, opacity, and clip-below
        let lastBaseCanvas: HTMLCanvasElement | null = null;
        for (const layer of layers) {
          const src = ensureLayerCanvas(layer.id);
          if (!layer.visible) continue;

          if (layer.clipBelow && lastBaseCanvas) {
            const clipTmp = document.createElement('canvas');
            clipTmp.width = canvasWidth;
            clipTmp.height = canvasHeight;
            const cCtx = clipTmp.getContext('2d')!;
            cCtx.drawImage(lastBaseCanvas, 0, 0);
            cCtx.globalCompositeOperation = 'source-in';
            cCtx.drawImage(src, 0, 0);
            ctx.save();
            ctx.globalAlpha = layer.opacity;
            ctx.globalCompositeOperation = layer.blendMode;
            ctx.drawImage(clipTmp, 0, 0);
            ctx.restore();
          } else {
            ctx.save();
            ctx.globalAlpha = layer.opacity;
            ctx.globalCompositeOperation = layer.blendMode;
            ctx.drawImage(src, 0, 0);
            ctx.restore();
            lastBaseCanvas = src;
          }
        }

        // Live shape / frame preview
        if (includeOverlays && previewShapeRef.current) {
          const { mode, x1, y1, x2, y2 } = previewShapeRef.current;
          ctx.save();
          ctx.strokeStyle = mode === 'frame' ? '#181A22' : brush.color;
          ctx.fillStyle = mode === 'bubble' ? 'rgba(255,255,255,0.75)' : 'transparent';
          ctx.globalAlpha = mode === 'frame' ? 0.95 : brush.opacity;
          ctx.lineWidth = mode === 'frame' ? Math.max(4, brush.size * 0.6) : brush.size;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          drawShapeGeometry(ctx, mode, x1, y1, x2, y2);
          if (mode === 'bubble') ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Motion arc & spacing chart overlay
        if (includeOverlays && showMotionArc && plan && firstCentroid && lastCentroid) {
          const pts = computeArcPathPoints(firstCentroid, lastCentroid, plan);
          ctx.save();
          ctx.strokeStyle = 'rgba(20, 184, 166, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(firstCentroid.x, firstCentroid.y);
          for (const p of pts) ctx.lineTo(p.x, p.y);
          ctx.lineTo(lastCentroid.x, lastCentroid.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(firstCentroid.x, firstCentroid.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(lastCentroid.x, lastCentroid.y, 6, 0, Math.PI * 2);
          ctx.fill();

          for (const p of pts) {
            ctx.fillStyle = '#14B8A6';
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        // View Settings Grid
        if (includeOverlays && viewSettings.showGrid) {
          const step = Math.max(16, viewSettings.gridSpacing || 48);
          ctx.save();
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.25)';
          ctx.lineWidth = 1;
          for (let x = step; x < canvasWidth; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvasHeight);
            ctx.stroke();
          }
          for (let y = step; y < canvasHeight; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvasWidth, y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Manga Manuscript Trim / Bleed Border Guide
        if (includeOverlays && viewSettings.showMangaBorder) {
          ctx.save();
          const padOuter = Math.round(Math.min(canvasWidth, canvasHeight) * 0.06);
          const padInner = Math.round(Math.min(canvasWidth, canvasHeight) * 0.11);
          ctx.strokeStyle = 'rgba(20, 184, 166, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(padOuter, padOuter, canvasWidth - padOuter * 2, canvasHeight - padOuter * 2);
          ctx.setLineDash([8, 5]);
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.65)';
          ctx.strokeRect(padInner, padInner, canvasWidth - padInner * 2, canvasHeight - padInner * 2);
          ctx.restore();
        }

        // Ruler & Symmetry Guides
        if (includeOverlays) {
          const cx = canvasWidth / 2;
          const cy = canvasHeight / 2;
          const rColor = rulerSettings.color || '#3B82F6';
          ctx.save();
          ctx.strokeStyle = rColor;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);

          if (rulerSettings.ruler === 'straight') {
            ctx.beginPath();
            ctx.moveTo(0, cy);
            ctx.lineTo(canvasWidth, cy);
            ctx.stroke();
          } else if (rulerSettings.ruler === 'circle') {
            ctx.beginPath();
            ctx.arc(cx, cy, Math.min(cx, cy) * 0.62, 0, Math.PI * 2);
            ctx.stroke();
          } else if (rulerSettings.ruler === 'ellipse') {
            ctx.beginPath();
            ctx.ellipse(cx, cy, cx * 0.68, cy * 0.48, 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (rulerSettings.ruler === 'radial') {
            for (let i = 0; i < 16; i++) {
              const a = (i / 16) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx + Math.cos(a) * canvasWidth, cy + Math.sin(a) * canvasWidth);
              ctx.stroke();
            }
          }

          const sym = brush.mirrorX && rulerSettings.symmetry === 'off' ? 'mirrorX' : rulerSettings.symmetry;
          if (sym === 'mirrorX') {
            ctx.beginPath();
            ctx.moveTo(cx, 0);
            ctx.lineTo(cx, canvasHeight);
            ctx.stroke();
          } else if (sym === 'mirrorY') {
            ctx.beginPath();
            ctx.moveTo(0, cy);
            ctx.lineTo(canvasWidth, cy);
            ctx.stroke();
          } else if (sym === 'radial4') {
            ctx.beginPath();
            ctx.moveTo(cx, 0);
            ctx.lineTo(cx, canvasHeight);
            ctx.moveTo(0, cy);
            ctx.lineTo(canvasWidth, cy);
            ctx.stroke();
          } else if (sym === 'radial8' || sym === 'kaleidoscope') {
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * Math.PI;
              ctx.beginPath();
              ctx.moveTo(cx - Math.cos(a) * canvasWidth, cy - Math.sin(a) * canvasWidth);
              ctx.lineTo(cx + Math.cos(a) * canvasWidth, cy + Math.sin(a) * canvasWidth);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Composition guides (Grid / Rule of Thirds / Perspective)
        if (includeOverlays && guideMode !== 'none') {
          ctx.save();
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
          ctx.lineWidth = 1;
          if (guideMode === 'grid') {
            const step = Math.max(40, Math.round(canvasWidth / 12));
            for (let x = step; x < canvasWidth; x += step) {
              ctx.beginPath();
              ctx.moveTo(x, 0);
              ctx.lineTo(x, canvasHeight);
              ctx.stroke();
            }
            for (let y = step; y < canvasHeight; y += step) {
              ctx.beginPath();
              ctx.moveTo(0, y);
              ctx.lineTo(canvasWidth, y);
              ctx.stroke();
            }
          } else if (guideMode === 'thirds') {
            for (const f of [1 / 3, 2 / 3]) {
              ctx.beginPath();
              ctx.moveTo(canvasWidth * f, 0);
              ctx.lineTo(canvasWidth * f, canvasHeight);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(0, canvasHeight * f);
              ctx.lineTo(canvasWidth, canvasHeight * f);
              ctx.stroke();
            }
          } else if (guideMode === 'perspective') {
            const vx = canvasWidth / 2;
            const vy = canvasHeight * 0.42;
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
            ctx.beginPath();
            ctx.moveTo(0, vy);
            ctx.lineTo(canvasWidth, vy);
            ctx.stroke();
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(vx, vy);
              ctx.lineTo(vx + Math.cos(a) * canvasWidth, vy + Math.sin(a) * canvasWidth);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Selection dashed outline (Lasso / Wand / All)
        const activeSel = lassoDraftRef.current.length > 2
          ? { type: 'lasso' as const, points: lassoDraftRef.current }
          : selectionRef.current;
        if (includeOverlays && activeSel && activeSel.points.length >= 2) {
          ctx.save();
          ctx.strokeStyle = '#3B82F6';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(activeSel.points[0].x, activeSel.points[0].y);
          for (let i = 1; i < activeSel.points.length; i++) {
            ctx.lineTo(activeSel.points[i].x, activeSel.points[i].y);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineDashOffset = 5;
          ctx.stroke();
          ctx.restore();
        }

        // Live Smart Text preview while Text tool is active
        if (includeOverlays && brush.kind === 'text' && smartText.content.trim()) {
          drawSmartText(ctx, smartText, canvasWidth, canvasHeight, true);
        }

        ctx.restore();
      },
      [
        brush.color,
        brush.kind,
        brush.mirrorX,
        brush.opacity,
        brush.size,
        canvasHeight,
        canvasWidth,
        ensureLayerCanvas,
        firstCentroid,
        guideMode,
        lastCentroid,
        layers,
        paperColor,
        plan,
        rulerSettings.color,
        rulerSettings.ruler,
        rulerSettings.symmetry,
        showMotionArc,
        showOnionSkin,
        showPaperBg,
        smartText,
        viewSettings.gridSpacing,
        viewSettings.showGrid,
        viewSettings.showMangaBorder,
      ]
    );

    const requestRedraw = useCallback(() => {
      if (displayRef.current) {
        compositeToCanvas(displayRef.current, true, !showPaperBg || paperColor === 'transparent');
      }
    }, [compositeToCanvas, paperColor, showPaperBg]);

    const exportCompositeDataUrl = useCallback(
      (transparent = false) => {
        const out = document.createElement('canvas');
        out.width = canvasWidth;
        out.height = canvasHeight;
        compositeToCanvas(out, false, transparent);
        return out.toDataURL('image/png');
      },
      [canvasHeight, canvasWidth, compositeToCanvas]
    );

    const emitCompositeUpdate = useCallback(() => {
      if (onCompositeChange) {
        onCompositeChange(exportCompositeDataUrl(true));
      }
    }, [exportCompositeDataUrl, onCompositeChange]);

    // Load onion skin images when URLs change
    useEffect(() => {
      let active = true;
      if (onionPrevUrl) {
        loadImage(onionPrevUrl)
          .then((img) => {
            if (!active) return;
            onionPrevImgRef.current = img;
            requestRedraw();
          })
          .catch(() => {
            onionPrevImgRef.current = null;
          });
      } else {
        onionPrevImgRef.current = null;
      }
      if (onionNextUrl) {
        loadImage(onionNextUrl)
          .then((img) => {
            if (!active) return;
            onionNextImgRef.current = img;
            requestRedraw();
          })
          .catch(() => {
            onionNextImgRef.current = null;
          });
      } else {
        onionNextImgRef.current = null;
      }
      return () => {
        active = false;
      };
    }, [onionNextUrl, onionPrevUrl, requestRedraw]);

    // Load active frame image into active layer when switching timeline frame
    useEffect(() => {
      if (loadedFrameKeyRef.current === activeFrameKey) return;
      loadedFrameKeyRef.current = activeFrameKey;
      const targetLayer = ensureLayerCanvas(activeLayerId);
      const ctx = targetLayer.getContext('2d')!;
      ctx.clearRect(0, 0, canvasWidth, canvasHeight);
      if (initialActiveImage) {
        loadImage(initialActiveImage)
          .then((img) => {
            ctx.clearRect(0, 0, canvasWidth, canvasHeight);
            ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
            requestRedraw();
          })
          .catch(() => requestRedraw());
      } else {
        requestRedraw();
      }
      historyRef.current = [];
      redoRef.current = [];
      syncHistoryState();
    }, [
      activeFrameKey,
      activeLayerId,
      canvasHeight,
      canvasWidth,
      ensureLayerCanvas,
      initialActiveImage,
      requestRedraw,
      syncHistoryState,
    ]);

    useEffect(() => {
      requestRedraw();
    }, [
      layers,
      showOnionSkin,
      showMotionArc,
      showPaperBg,
      paperColor,
      guideMode,
      rulerSettings,
      viewSettings,
      smartText,
      brush.kind,
      plan,
      brush.mirrorX,
      requestRedraw,
    ]);

    useImperativeHandle(
      ref,
      () => ({
        exportCompositeDataUrl,
        loadImageIntoActiveLayer: async (dataUrl: string) => {
          const img = await loadImage(dataUrl);
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          ctx.clearRect(0, 0, canvasWidth, canvasHeight);
          const ratio = Math.min(canvasWidth / img.width, canvasHeight / img.height);
          const dw = img.width * ratio;
          const dh = img.height * ratio;
          ctx.drawImage(img, (canvasWidth - dw) / 2, (canvasHeight - dh) / 2, dw, dh);
          pushHistory(activeLayerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        stampDataUrl: async (dataUrl: string, targetLayerId?: string) => {
          const img = await loadImage(dataUrl);
          const layerId = targetLayerId || activeLayerId;
          const canvas = ensureLayerCanvas(layerId);
          const ctx = canvas.getContext('2d')!;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          const ratio = Math.min(canvasWidth / img.width, canvasHeight / img.height);
          const dw = img.width * ratio;
          const dh = img.height * ratio;
          ctx.drawImage(img, (canvasWidth - dw) / 2, (canvasHeight - dh) / 2, dw, dh);
          pushHistory(layerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        clearActiveLayer: () => {
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          ctx.clearRect(0, 0, canvasWidth, canvasHeight);
          pushHistory(activeLayerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        clearInsideSelection: () => {
          const sel = selectionRef.current;
          if (!sel || sel.points.length < 3) return;
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(sel.points[0].x, sel.points[0].y);
          for (let i = 1; i < sel.points.length; i++) ctx.lineTo(sel.points[i].x, sel.points[i].y);
          ctx.closePath();
          ctx.clip();
          ctx.clearRect(0, 0, canvasWidth, canvasHeight);
          ctx.restore();
          pushHistory(activeLayerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        flipLayerX: () => {
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          const tmp = document.createElement('canvas');
          tmp.width = canvasWidth;
          tmp.height = canvasHeight;
          tmp.getContext('2d')!.drawImage(canvas, 0, 0);
          ctx.clearRect(0, 0, canvasWidth, canvasHeight);
          ctx.save();
          ctx.translate(canvasWidth, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(tmp, 0, 0);
          ctx.restore();
          pushHistory(activeLayerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        flipLayerY: () => {
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          const tmp = document.createElement('canvas');
          tmp.width = canvasWidth;
          tmp.height = canvasHeight;
          tmp.getContext('2d')!.drawImage(canvas, 0, 0);
          ctx.clearRect(0, 0, canvasWidth, canvasHeight);
          ctx.save();
          ctx.translate(0, canvasHeight);
          ctx.scale(1, -1);
          ctx.drawImage(tmp, 0, 0);
          ctx.restore();
          pushHistory(activeLayerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        invertLayerColors: () => {
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          const img = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          const d = img.data;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 0) {
              d[i] = 255 - d[i];
              d[i + 1] = 255 - d[i + 1];
              d[i + 2] = 255 - d[i + 2];
            }
          }
          ctx.putImageData(img, 0, 0);
          pushHistory(activeLayerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        mergeLayerDown: (targetLayerId: string) => {
          const idx = layers.findIndex((l) => l.id === activeLayerId);
          if (idx <= 0) return;
          const upper = layers[idx];
          const upperCanvas = ensureLayerCanvas(upper.id);
          const lowerCanvas = ensureLayerCanvas(targetLayerId);
          const lCtx = lowerCanvas.getContext('2d')!;
          const before = lCtx.getImageData(0, 0, canvasWidth, canvasHeight);
          lCtx.save();
          lCtx.globalAlpha = upper.opacity;
          lCtx.globalCompositeOperation = upper.blendMode;
          lCtx.drawImage(upperCanvas, 0, 0);
          lCtx.restore();
          upperCanvas.getContext('2d')!.clearRect(0, 0, canvasWidth, canvasHeight);
          pushHistory(targetLayerId, before, lCtx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        clearSelection: () => {
          selectionRef.current = null;
          lassoDraftRef.current = [];
          onHasSelectionChange?.(false);
          requestRedraw();
        },
        invertSelection: () => {
          if (!selectionRef.current) return;
          selectionRef.current = {
            ...selectionRef.current,
            inverted: !selectionRef.current.inverted,
          };
          requestRedraw();
        },
        selectAll: () => {
          selectionRef.current = {
            type: 'rect',
            points: [
              { x: 2, y: 2 },
              { x: canvasWidth - 2, y: 2 },
              { x: canvasWidth - 2, y: canvasHeight - 2 },
              { x: 2, y: canvasHeight - 2 },
            ],
          };
          onHasSelectionChange?.(true);
          requestRedraw();
        },
        previewLayerTransform: (dx: number, dy: number, repeat = false) => {
          const canvas = ensureLayerCanvas(activeLayerId);
          const ctx = canvas.getContext('2d')!;
          if (!transformSnapshotRef.current) {
            transformBeforeRef.current = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
            const snap = document.createElement('canvas');
            snap.width = canvasWidth;
            snap.height = canvasHeight;
            snap.getContext('2d')!.drawImage(canvas, 0, 0);
            transformSnapshotRef.current = snap;
          }
          ctx.clearRect(0, 0, canvasWidth, canvasHeight);
          const snap = transformSnapshotRef.current;
          if (repeat) {
            const wx = ((dx % canvasWidth) + canvasWidth) % canvasWidth;
            const wy = ((dy % canvasHeight) + canvasHeight) % canvasHeight;
            for (const ox of [wx - canvasWidth, wx]) {
              for (const oy of [wy - canvasHeight, wy]) {
                ctx.drawImage(snap, ox, oy);
              }
            }
          } else {
            ctx.drawImage(snap, dx, dy);
          }
          requestRedraw();
        },
        commitLayerTransform: () => {
          if (transformBeforeRef.current) {
            const canvas = ensureLayerCanvas(activeLayerId);
            const ctx = canvas.getContext('2d')!;
            pushHistory(activeLayerId, transformBeforeRef.current, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          }
          transformSnapshotRef.current = null;
          transformBeforeRef.current = null;
          transformStartRef.current = null;
          requestRedraw();
          emitCompositeUpdate();
        },
        cancelLayerTransform: () => {
          if (transformBeforeRef.current) {
            const canvas = ensureLayerCanvas(activeLayerId);
            canvas.getContext('2d')!.putImageData(transformBeforeRef.current, 0, 0);
          }
          transformSnapshotRef.current = null;
          transformBeforeRef.current = null;
          transformStartRef.current = null;
          requestRedraw();
        },
        commitSmartText: (settings: SmartTextSettings, targetLayerId?: string) => {
          if (!settings.content.trim()) return;
          const layerId = targetLayerId || activeLayerId;
          const canvas = ensureLayerCanvas(layerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          drawSmartText(ctx, settings, canvasWidth, canvasHeight, false);
          pushHistory(layerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        drawAssistantShape: (
          shape: DirectorShapeType,
          xNorm = 0.5,
          yNorm = 0.5,
          sizeNorm = 0.22,
          color = '#EF4444',
          fill = true,
          targetLayerId?: string,
          style: DrawStyle = 'cel-shaded'
        ) => {
          const layerId = targetLayerId || activeLayerId;
          const canvas = ensureLayerCanvas(layerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          drawStyledShape(
            ctx,
            shape,
            xNorm,
            yNorm,
            sizeNorm,
            color,
            fill,
            canvasWidth,
            canvasHeight,
            style
          );
          pushHistory(layerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        drawAssistantVectorPaths: (
          paths: DirectorVectorPath[],
          targetLayerId?: string,
          style: DrawStyle = 'cel-shaded'
        ) => {
          if (!Array.isArray(paths) || paths.length === 0) return;
          const layerId = targetLayerId || activeLayerId;
          const canvas = ensureLayerCanvas(layerId);
          const ctx = canvas.getContext('2d')!;
          const before = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
          drawVectorPaths(ctx, paths, canvasWidth, canvasHeight, style);
          pushHistory(layerId, before, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
          requestRedraw();
          emitCompositeUpdate();
        },
        undo: () => {
          const entry = historyRef.current.pop();
          if (!entry) return;
          const ctx = ensureLayerCanvas(entry.layerId).getContext('2d')!;
          ctx.putImageData(entry.before, 0, 0);
          redoRef.current.push(entry);
          syncHistoryState();
          requestRedraw();
          emitCompositeUpdate();
        },
        redo: () => {
          const entry = redoRef.current.pop();
          if (!entry) return;
          const ctx = ensureLayerCanvas(entry.layerId).getContext('2d')!;
          ctx.putImageData(entry.after, 0, 0);
          historyRef.current.push(entry);
          syncHistoryState();
          requestRedraw();
          emitCompositeUpdate();
        },
        canUndo: historyRef.current.length > 0,
        canRedo: redoRef.current.length > 0,
        resetView: () => {
          setZoom(1);
          setRotateDeg(0);
          setOffset({ x: 0, y: 0 });
        },
        getLayerCanvasMap: () => layerCanvasesRef.current,
      }),
      [
        activeLayerId,
        canvasHeight,
        canvasWidth,
        emitCompositeUpdate,
        ensureLayerCanvas,
        exportCompositeDataUrl,
        layers,
        onHasSelectionChange,
        pushHistory,
        requestRedraw,
        syncHistoryState,
      ]
    );

    const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
      // Invert transform matrix around the canvas container center so drawing is pixel-accurate at any zoom, pan, flip, or rotation angle
      const el = e.currentTarget;
      const w = el.offsetWidth || 1;
      const h = el.offsetHeight || 1;
      const parentRect = el.parentElement?.parentElement?.getBoundingClientRect();
      if (!parentRect) {
        const rect = el.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / rect.width) * canvasWidth,
          y: ((e.clientY - rect.top) / rect.height) * canvasHeight,
        };
      }
      const centerX = parentRect.left + parentRect.width / 2 + offset.x;
      const centerY = parentRect.top + parentRect.height / 2 + offset.y;
      let dx = e.clientX - centerX;
      let dy = e.clientY - centerY;
      // Undo rotation
      const rad = (-rotateDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = dx * cos - dy * sin;
      const ry = dx * sin + dy * cos;
      // Undo zoom and optional horizontal flip
      const sx = (rx / zoom) * (flipViewX ? -1 : 1);
      const sy = ry / zoom;
      const nx = sx / w + 0.5;
      const ny = sy / h + 0.5;
      return { x: nx * canvasWidth, y: ny * canvasHeight };
    };

    const snapPointToRuler = (pt: { x: number; y: number }): { x: number; y: number } => {
      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      if (rulerSettings.ruler === 'straight' && strokeStartRef.current) {
        return { x: pt.x, y: strokeStartRef.current.y };
      }
      if (rulerSettings.ruler === 'circle') {
        const r = Math.min(cx, cy) * 0.62;
        const angle = Math.atan2(pt.y - cy, pt.x - cx);
        return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
      }
      if (rulerSettings.ruler === 'ellipse') {
        const rx = cx * 0.68;
        const ry = cy * 0.48;
        const angle = Math.atan2((pt.y - cy) / ry, (pt.x - cx) / rx);
        return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
      }
      return pt;
    };

    const stampSingle = (
      ctx: CanvasRenderingContext2D,
      px: number,
      py: number,
      size: number,
      pressure: number
    ) => {
      if (brush.kind === 'blur') {
        const r = Math.max(8, Math.round(size));
        const x0 = Math.max(0, Math.floor(px - r));
        const y0 = Math.max(0, Math.floor(py - r));
        const w = Math.min(canvasWidth - x0, r * 2);
        const h = Math.min(canvasHeight - y0, r * 2);
        if (w <= 2 || h <= 2) return;
        const patch = document.createElement('canvas');
        patch.width = w;
        patch.height = h;
        const pCtx = patch.getContext('2d')!;
        pCtx.filter = 'blur(3px)';
        pCtx.drawImage(ctx.canvas, x0, y0, w, h, 0, 0, w, h);
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = Math.max(0.25, brush.opacity * 0.5);
        ctx.drawImage(patch, x0, y0);
        ctx.restore();
      } else if (brush.kind === 'special') {
        // Sparkle & multi-star burst stamp
        ctx.save();
        ctx.fillStyle = brush.color;
        ctx.globalAlpha = brush.opacity * pressure;
        const spikes = 4;
        const outer = Math.max(4, size * 0.75);
        const inner = outer * 0.28;
        const jitterX = (Math.random() - 0.5) * size * 1.4;
        const jitterY = (Math.random() - 0.5) * size * 1.4;
        const sx = px + jitterX;
        const sy = py + jitterY;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const rad = i % 2 === 0 ? outer : inner;
          const a = (i / (spikes * 2)) * Math.PI * 2;
          const x = sx + Math.cos(a) * rad;
          const y = sy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (brush.kind === 'airbrush' || brush.hardness < 0.8) {
        const r = Math.max(1, size / 2);
        const grad = ctx.createRadialGradient(
          px,
          py,
          r * Math.max(0.05, brush.hardness * 0.6),
          px,
          py,
          r
        );
        const [rr, gg, bb] = hexToRgb(brush.color);
        const baseAlpha = brush.kind === 'airbrush' ? 0.24 : brush.kind === 'pencil' ? 0.45 : 0.92;
        if (brush.kind === 'eraser') {
          grad.addColorStop(0, 'rgba(0,0,0,1)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
        } else {
          grad.addColorStop(0, `rgba(${rr},${gg},${bb},${baseAlpha * pressure})`);
          grad.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (brush.kind === 'smudge') {
        if (lastSmudgeColorRef.current) {
          const [sr, sg, sb, sa] = lastSmudgeColorRef.current;
          if (sa > 8) {
            ctx.fillStyle = `rgba(${sr},${sg},${sb},${(sa / 255) * 0.35})`;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1, size / 2), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        const sample = ctx.getImageData(
          Math.max(0, Math.min(canvasWidth - 1, Math.floor(px))),
          Math.max(0, Math.min(canvasHeight - 1, Math.floor(py))),
          1,
          1
        ).data;
        lastSmudgeColorRef.current = [sample[0], sample[1], sample[2], sample[3]];
      } else {
        ctx.fillStyle = brush.color;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.6, (size / 2) * pressure), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const stampBrushWithSymmetry = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      pressure: number
    ) => {
      const activeLayer = layers.find((l) => l.id === activeLayerId);
      const useAlphaLock = Boolean(activeLayer?.alphaLock);

      ctx.save();
      if (brush.kind === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = brush.opacity;
      } else if (useAlphaLock) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = brush.opacity;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = brush.opacity;
      }

      // Clip to active selection if present
      const sel = selectionRef.current;
      if (sel && sel.points.length >= 3 && !sel.inverted) {
        ctx.beginPath();
        ctx.moveTo(sel.points[0].x, sel.points[0].y);
        for (let i = 1; i < sel.points.length; i++) {
          ctx.lineTo(sel.points[i].x, sel.points[i].y);
        }
        ctx.closePath();
        ctx.clip();
      }

      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      const sym =
        brush.mirrorX && rulerSettings.symmetry === 'off' ? 'mirrorX' : rulerSettings.symmetry;

      stampSingle(ctx, x, y, size, pressure);

      if (sym === 'mirrorX') {
        stampSingle(ctx, canvasWidth - x, y, size, pressure);
      } else if (sym === 'mirrorY') {
        stampSingle(ctx, x, canvasHeight - y, size, pressure);
      } else if (sym === 'radial4' || sym === 'radial8' || sym === 'kaleidoscope') {
        const count = sym === 'radial4' ? 4 : 8;
        const dx = x - cx;
        const dy = y - cy;
        for (let i = 1; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const rx = cx + dx * Math.cos(a) - dy * Math.sin(a);
          const ry = cy + dx * Math.sin(a) + dy * Math.cos(a);
          stampSingle(ctx, rx, ry, size, pressure);
          if (sym === 'kaleidoscope') {
            stampSingle(ctx, canvasWidth - rx, ry, size, pressure);
          }
        }
      }

      ctx.restore();
    };

    const drawQuadraticCurve = (
      ctx: CanvasRenderingContext2D,
      p0: { x: number; y: number },
      cp: { x: number; y: number },
      p1: { x: number; y: number },
      pressure: number
    ) => {
      const estLen = Math.hypot(cp.x - p0.x, cp.y - p0.y) + Math.hypot(p1.x - cp.x, p1.y - cp.y);
      const spacing = Math.max(
        0.75,
        brush.size * (brush.kind === 'special' ? 1.05 : brush.kind === 'airbrush' ? 0.14 : 0.08)
      );
      const steps = Math.max(1, Math.ceil(estLen / spacing));

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const inv = 1 - t;
        const x = inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x;
        const y = inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y;
        const dNow = strokeDistanceRef.current + estLen * t;
        let taperFactor = 1;
        if (stabilizerSettings.forceFade || brush.taper) {
          const fadeDist = Math.max(14, (stabilizerSettings.startLength / 100) * 120);
          const raw = Math.min(1, dNow / fadeDist);
          taperFactor =
            stabilizerSettings.fadeShape === 'round'
              ? Math.sin((raw * Math.PI) / 2)
              : Math.max(0.18, raw);
        }
        stampBrushWithSymmetry(
          ctx,
          x,
          y,
          brush.size * (brush.kind === 'pencil' ? 0.85 : 1),
          pressure * taperFactor
        );
      }
      strokeDistanceRef.current += estLen;
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (pinchRef.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);

      if (e.button === 1 || e.altKey) {
        isPanningRef.current = true;
        panStartRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
        return;
      }

      const pt = getCanvasCoords(e);

      if (brush.kind === 'text') {
        isDrawingRef.current = true;
        onMoveSmartText(
          Math.max(0.05, Math.min(0.95, pt.x / canvasWidth)),
          Math.max(0.05, Math.min(0.95, pt.y / canvasHeight))
        );
        return;
      }

      const activeLayer = layers.find((l) => l.id === activeLayerId);
      if (!activeLayer || activeLayer.locked) return;

      if (brush.kind === 'eyedropper') {
        const sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = canvasWidth;
        sampleCanvas.height = canvasHeight;
        compositeToCanvas(sampleCanvas, false, false);
        const px = sampleCanvas
          .getContext('2d')!
          .getImageData(
            Math.max(0, Math.min(canvasWidth - 1, Math.floor(pt.x))),
            Math.max(0, Math.min(canvasHeight - 1, Math.floor(pt.y))),
            1,
            1
          ).data;
        onColorPicked(rgbToHex(px[0], px[1], px[2]));
        return;
      }

      if (brush.kind === 'lasso') {
        isDrawingRef.current = true;
        lassoDraftRef.current = [pt];
        requestRedraw();
        return;
      }

      const canvas = ensureLayerCanvas(activeLayerId);
      const ctx = canvas.getContext('2d')!;

      if (brush.kind === 'wand') {
        const bounds = measureWandRegionBounds(ctx, pt.x, pt.y, fillTolerance);
        if (bounds) {
          const rectPts = [
            { x: bounds.minX, y: bounds.minY },
            { x: bounds.maxX, y: bounds.minY },
            { x: bounds.maxX, y: bounds.maxY },
            { x: bounds.minX, y: bounds.maxY },
          ];
          selectionRef.current = {
            type: 'rect',
            points: rectPts,
            inverted: selectionMode === 'subtract',
          };
          onHasSelectionChange?.(true);
        } else if (selectionMode === 'replace') {
          selectionRef.current = null;
          onHasSelectionChange?.(false);
        }
        requestRedraw();
        return;
      }

      beforeStrokeRef.current = ctx.getImageData(0, 0, canvasWidth, canvasHeight);

      if (brush.kind === 'transform') {
        const snap = document.createElement('canvas');
        snap.width = canvasWidth;
        snap.height = canvasHeight;
        snap.getContext('2d')!.drawImage(canvas, 0, 0);
        transformSnapshotRef.current = snap;
        transformBeforeRef.current = beforeStrokeRef.current;
        transformStartRef.current = pt;
        isDrawingRef.current = true;
        return;
      }

      if (brush.kind === 'fill') {
        floodFillCanvas(ctx, pt.x, pt.y, brush.color, fillTolerance, fillMode, gapRecognition);
        pushHistory(activeLayerId, beforeStrokeRef.current, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
        beforeStrokeRef.current = null;
        requestRedraw();
        emitCompositeUpdate();
        return;
      }

      if (effectiveShapeMode !== 'off') {
        shapeStartRef.current = pt;
        previewShapeRef.current = {
          mode: effectiveShapeMode,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
        };
        isDrawingRef.current = true;
        return;
      }

      isDrawingRef.current = true;
      strokeStartRef.current = pt;
      const snapped = snapPointToRuler(pt);
      strokeDistanceRef.current = 0;
      lastSmoothRef.current = snapped;
      lastDrawRef.current = snapped;
      bezierMidRef.current = snapped;
      strokePointsRef.current = [{ x: snapped.x, y: snapped.y, p: e.pressure > 0 ? e.pressure : 0.85 }];
      lastSmudgeColorRef.current = null;
      const pressure = e.pressure > 0 ? e.pressure : 0.85;
      stampBrushWithSymmetry(
        ctx,
        snapped.x,
        snapped.y,
        brush.size,
        stabilizerSettings.forceFade || brush.taper ? pressure * 0.25 : pressure
      );
      requestRedraw();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (isPanningRef.current && panStartRef.current) {
        setOffset({
          x: panStartRef.current.ox + (e.clientX - panStartRef.current.x),
          y: panStartRef.current.oy + (e.clientY - panStartRef.current.y),
        });
        return;
      }

      const rawPt = getCanvasCoords(e);
      setCursorPos(rawPt);

      if (!isDrawingRef.current) return;

      if (brush.kind === 'text') {
        onMoveSmartText(
          Math.max(0.05, Math.min(0.95, rawPt.x / canvasWidth)),
          Math.max(0.05, Math.min(0.95, rawPt.y / canvasHeight))
        );
        return;
      }

      if (brush.kind === 'lasso') {
        lassoDraftRef.current.push(rawPt);
        requestRedraw();
        return;
      }

      const canvas = ensureLayerCanvas(activeLayerId);
      const ctx = canvas.getContext('2d')!;

      if (brush.kind === 'transform' && transformSnapshotRef.current && transformStartRef.current) {
        const dx = rawPt.x - transformStartRef.current.x;
        const dy = rawPt.y - transformStartRef.current.y;
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        ctx.drawImage(transformSnapshotRef.current, dx, dy);
        requestRedraw();
        return;
      }

      if (effectiveShapeMode !== 'off' && shapeStartRef.current) {
        previewShapeRef.current = {
          mode: effectiveShapeMode,
          x1: shapeStartRef.current.x,
          y1: shapeStartRef.current.y,
          x2: rawPt.x,
          y2: rawPt.y,
        };
        requestRedraw();
        return;
      }

      const snapped = snapPointToRuler(rawPt);
      const prevSmooth = lastSmoothRef.current ?? snapped;
      const stabVal = Math.max(brush.stabilizer, stabilizerSettings.constant);
      // Silky adaptive stabilizer: smooth curve lag without sluggishness
      const alpha = Math.max(0.08, 1 - stabVal * 0.085);
      const smoothPt = {
        x: prevSmooth.x + (snapped.x - prevSmooth.x) * alpha,
        y: prevSmooth.y + (snapped.y - prevSmooth.y) * alpha,
      };
      const pressure = e.pressure > 0 ? e.pressure : 0.85;
      const midPt = {
        x: (prevSmooth.x + smoothPt.x) * 0.5,
        y: (prevSmooth.y + smoothPt.y) * 0.5,
      };
      const prevMid = bezierMidRef.current ?? prevSmooth;
      drawQuadraticCurve(ctx, prevMid, prevSmooth, midPt, pressure);
      strokePointsRef.current.push({ x: smoothPt.x, y: smoothPt.y, p: pressure });
      bezierMidRef.current = midPt;
      lastSmoothRef.current = smoothPt;
      lastDrawRef.current = smoothPt;
      requestRedraw();
    };

    const finishStroke = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        panStartRef.current = null;
        return;
      }
      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;

      if (brush.kind === 'lasso') {
        if (lassoDraftRef.current.length >= 4) {
          selectionRef.current = { type: 'lasso', points: [...lassoDraftRef.current] };
          onHasSelectionChange?.(true);
        }
        lassoDraftRef.current = [];
        requestRedraw();
        return;
      }

      if (brush.kind === 'text') {
        return;
      }

      const canvas = ensureLayerCanvas(activeLayerId);
      const ctx = canvas.getContext('2d')!;

      if (brush.kind === 'transform') {
        transformSnapshotRef.current = null;
        transformStartRef.current = null;
      } else if (
        effectiveShapeMode === 'off' &&
        lastSmoothRef.current &&
        bezierMidRef.current &&
        strokePointsRef.current.length > 2
      ) {
        // Silky tapered tail finish to exact last smoothed point
        const endPt = lastSmoothRef.current;
        const startMid = bezierMidRef.current;
        const endP = strokePointsRef.current[strokePointsRef.current.length - 1].p;
        drawQuadraticCurve(
          ctx,
          startMid,
          { x: (startMid.x + endPt.x) * 0.5, y: (startMid.y + endPt.y) * 0.5 },
          endPt,
          brush.taper || stabilizerSettings.forceFade ? Math.max(0.12, endP * 0.25) : endP
        );
      }

      if (previewShapeRef.current) {
        const { mode, x1, y1, x2, y2 } = previewShapeRef.current;
        ctx.save();
        ctx.strokeStyle = mode === 'frame' ? '#181A22' : brush.color;
        ctx.fillStyle = mode === 'bubble' ? '#FFFFFF' : 'transparent';
        ctx.globalAlpha = mode === 'frame' ? 1 : brush.opacity;
        ctx.lineWidth = mode === 'frame' ? Math.max(4, brush.size * 0.6) : brush.size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawShapeGeometry(ctx, mode, x1, y1, x2, y2);
        if (mode === 'bubble') ctx.fill();
        ctx.stroke();

        if (brush.mirrorX || rulerSettings.symmetry === 'mirrorX') {
          drawShapeGeometry(ctx, mode, canvasWidth - x1, y1, canvasWidth - x2, y2);
          ctx.stroke();
        }
        ctx.restore();
        previewShapeRef.current = null;
        shapeStartRef.current = null;
      }

      if (beforeStrokeRef.current) {
        pushHistory(activeLayerId, beforeStrokeRef.current, ctx.getImageData(0, 0, canvasWidth, canvasHeight));
        beforeStrokeRef.current = null;
      }

      strokeStartRef.current = null;
      lastSmoothRef.current = null;
      lastDrawRef.current = null;
      bezierMidRef.current = null;
      strokePointsRef.current = [];
      requestRedraw();
      emitCompositeUpdate();
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      setZoom((z) => Math.max(0.4, Math.min(4, Number((z + delta).toFixed(2)))));
    };

    // Two-finger touch pinch-zoom, pan & free rotation
    const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 2) {
        isDrawingRef.current = false;
        const [t1, t2] = [e.touches[0], e.touches[1]];
        const dx = t2.clientX - t1.clientX;
        const dy = t2.clientY - t1.clientY;
        pinchRef.current = {
          startDist: Math.hypot(dx, dy) || 1,
          startAngle: (Math.atan2(dy, dx) * 180) / Math.PI,
          startZoom: zoom,
          startRotate: rotateDeg,
          startMidX: (t1.clientX + t2.clientX) * 0.5,
          startMidY: (t1.clientY + t2.clientY) * 0.5,
          startOx: offset.x,
          startOy: offset.y,
        };
        setIsGesturing(true);
      }
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const [t1, t2] = [e.touches[0], e.touches[1]];
        const dx = t2.clientX - t1.clientX;
        const dy = t2.clientY - t1.clientY;
        const dist = Math.hypot(dx, dy) || 1;
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        const midX = (t1.clientX + t2.clientX) * 0.5;
        const midY = (t1.clientY + t2.clientY) * 0.5;

        const nextZoom = Math.max(0.4, Math.min(4, pinchRef.current.startZoom * (dist / pinchRef.current.startDist)));
        const deltaDeg = angle - pinchRef.current.startAngle;
        let nextRot = pinchRef.current.startRotate + deltaDeg;
        // Soft snap to 0° when very close
        if (Math.abs(nextRot) < 3) nextRot = 0;

        setZoom(Number(nextZoom.toFixed(2)));
        setRotateDeg(Math.round(nextRot));
        setOffset({
          x: pinchRef.current.startOx + (midX - pinchRef.current.startMidX),
          y: pinchRef.current.startOy + (midY - pinchRef.current.startMidY),
        });
      }
    };

    const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length < 2 && pinchRef.current) {
        pinchRef.current = null;
        setIsGesturing(false);
      }
    };

    const bgClass =
      !showPaperBg || paperColor === 'transparent'
        ? viewSettings.layerBg === 'light-checker'
          ? 'canvas-checkerboard-light'
          : viewSettings.layerBg === 'white'
            ? 'bg-white'
            : 'canvas-checkerboard'
        : '';

    return (
      <div
        ref={wrapperRef}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center bg-[#B8B8B8] select-none touch-none"
      >
        <div
          className="relative shadow-[0_8px_28px_rgba(0,0,0,0.22)]"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${rotateDeg}deg) scale(${zoom}) scaleX(${flipViewX ? -1 : 1})`,
            transformOrigin: 'center center',
            transition:
              isPanningRef.current || isGesturing
                ? 'none'
                : 'transform 100ms cubic-bezier(0.16, 1, 0.3, 1)',
            width: 'min(94vw, 900px)',
            maxWidth: '94%',
            maxHeight: '92%',
            aspectRatio: `${canvasWidth} / ${canvasHeight}`,
          }}
        >
          <canvas
            ref={displayRef}
            width={canvasWidth}
            height={canvasHeight}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            onPointerLeave={() => {
              setCursorPos(null);
              finishStroke();
            }}
            style={{
              backgroundColor:
                showPaperBg && paperColor !== 'transparent' ? paperColor : undefined,
              imageRendering: viewSettings.displayMode === 'pixelated' ? 'pixelated' : 'auto',
            }}
            className={`w-full h-full block touch-none ${bgClass} ${
              brush.kind === 'text' || brush.kind === 'transform'
                ? 'cursor-move'
                : brush.kind === 'eyedropper' || brush.kind === 'lasso' || brush.kind === 'wand' || effectiveShapeMode !== 'off'
                  ? 'cursor-crosshair'
                  : 'cursor-none'
            }`}
          />

          {cursorPos &&
            brush.kind !== 'eyedropper' &&
            brush.kind !== 'text' &&
            brush.kind !== 'transform' &&
            brush.kind !== 'lasso' &&
            brush.kind !== 'wand' && (
              <div
                className="pointer-events-none absolute rounded-full border border-white/80 mix-blend-difference"
                style={{
                  left: `${(cursorPos.x / canvasWidth) * 100}%`,
                  top: `${(cursorPos.y / canvasHeight) * 100}%`,
                  width: `${Math.max(8, (brush.size / canvasWidth) * 100)}%`,
                  aspectRatio: '1 / 1',
                  transform: 'translate(-50%, -50%)',
                }}
              />
            )}
        </div>

        {/* Floating Dark Zoom & Rotate Pill (matching video 00:01–00:04, 01:17–01:27) */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-0.5 bg-black/55 backdrop-blur-md text-white rounded-full px-1.5 py-0.5 text-[11px] font-mono tabular-nums shadow">
          <button
            type="button"
            onClick={() => setRotateDeg((d) => d - 15)}
            aria-label="Rotate left"
            title="Rotate -15°"
            className="w-6 h-6 flex items-center justify-center hover:bg-white/15 rounded-full"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            title="Zoom out"
            className="w-6 h-6 flex items-center justify-center hover:bg-white/15 rounded-full"
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setRotateDeg(0);
              setOffset({ x: 0, y: 0 });
            }}
            aria-label="Reset view"
            title="Reset view"
            className="px-1.5 min-w-[48px] text-center hover:bg-white/15 rounded-full leading-6"
          >
            {(zoom * 100).toFixed(1)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            title="Zoom in"
            className="w-6 h-6 flex items-center justify-center hover:bg-white/15 rounded-full"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setRotateDeg((d) => d + 15)}
            aria-label="Rotate right"
            title="Rotate +15°"
            className="w-6 h-6 flex items-center justify-center hover:bg-white/15 rounded-full"
          >
            <RotateCw className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }
);

StudioCanvas.displayName = 'StudioCanvas';
