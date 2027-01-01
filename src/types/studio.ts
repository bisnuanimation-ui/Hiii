export type AppMode = 'gallery' | 'studio' | 'inbetween' | 'agents' | 'principles' | 'grade' | 'engine' | 'build' | 'admin';

export type EngineMode = 'offline' | 'online';
export type OnlineProvider = 'gemini' | 'claude' | 'openai' | 'custom';
export type DrawStyle = 'cel-shaded' | 'clean-ink' | 'sketch';
export type AnimePencilStyle = 'genga' | 'douga' | 'rough-pencil';
export type InBetweenRenderMode = 'anime-pencil' | 'sdf-morph';

export interface CustomModelPreset {
  id: string;
  label: string;
  provider: OnlineProvider;
  model: string;
}

export interface ProviderHealthStatus {
  configured: boolean;
  model: string;
  baseUrl?: string;
}

export interface StudioHealthInfo {
  ok: boolean;
  geminiConfigured: boolean;
  claudeConfigured: boolean;
  openaiConfigured: boolean;
  customConfigured: boolean;
  activeProvider: OnlineProvider;
  activeModel: string;
  providers: Record<OnlineProvider, ProviderHealthStatus>;
  presets: CustomModelPreset[];
  mode: string;
}

export type BrushKind =
  | 'pen'
  | 'pencil'
  | 'marker'
  | 'airbrush'
  | 'smudge'
  | 'blur'
  | 'special'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'line'
  | 'circle'
  | 'text'
  | 'transform'
  | 'lasso'
  | 'wand'
  | 'frame';

export type FillMode = 'fill' | 'erase' | 'solid' | 'pattern';
export type SelectionMode = 'replace' | 'add' | 'subtract' | 'intersect';
export type TransformMode = 'translate' | 'perspective' | 'mesh';

export type ShapeDrawMode =
  | 'off'
  | 'line'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'polygon'
  | 'zigzag'
  | 'bubble';

export type RulerMode = 'off' | 'straight' | 'circle' | 'ellipse' | 'radial';

export type SymmetryMode = 'off' | 'mirrorX' | 'mirrorY' | 'radial4' | 'radial8' | 'kaleidoscope';

export interface RulerSettings {
  ruler: RulerMode;
  symmetry: SymmetryMode;
  color: string;
}

export interface StabilizerSettings {
  method: 'realtime' | 'after';
  constant: number; // 0..10
  fastStrokes: number; // 0..10
  forceFade: boolean;
  startLength: number; // 0..100
  endLength: number; // 0..100
  fadeShape: 'sharp' | 'round';
}

export interface ViewSettings {
  showReference: boolean;
  showGrid: boolean;
  gridSpacing: number;
  showMangaBorder: boolean;
  displayMode: 'smooth' | 'pixelated';
  layerBg: 'white' | 'light-checker' | 'dark-checker';
}

export type GuideMode = 'none' | 'grid' | 'thirds' | 'perspective';

export type TextBubbleStyle = 'none' | 'speech' | 'thought' | 'burst' | 'banner';

export interface SmartTextSettings {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '600' | '700';
  color: string;
  strokeColor: string;
  strokeWidth: number;
  letterSpacing: number;
  curveAmount: number; // -100..100
  rotationDeg: number; // -45..45
  shadow: boolean;
  bubbleStyle: TextBubbleStyle;
  bubbleFill: string;
  bubbleStroke: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface ProjectRecord {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  targetFrameCount: number;
  paperColor: string; // hex or 'transparent'
  updatedAt: string;
  thumbnailUrl?: string;
  frameCount?: number;
}

export type BlendModeId =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

export interface LayerItem {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..1
  blendMode: BlendModeId;
  clipBelow: boolean;
  alphaLock: boolean;
}

export interface BrushSettings {
  kind: BrushKind;
  color: string;
  size: number; // 1..120
  opacity: number; // 0.05..1
  hardness: number; // 0.1..1
  stabilizer: number; // 0..10
  taper: boolean;
  mirrorX: boolean;
}

export interface PrincipleDef {
  id: string;
  number: string;
  label: string;
  bnLabel?: string;
  shortLabel: string;
  description: string;
  defaultWeight: number;
  sheetUrl?: string;
  quadPos?: string;
}

export interface ActivePrinciple {
  id: string;
  weight: number; // 0.1..1
}

export interface InBetweenFrameParam {
  index: number;
  t: number;
  morphWeight: number;
  arcOffsetX: number;
  arcOffsetY: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  skewX: number;
  smear: number;
  secondaryLag: number;
  note: string;
}

export interface InBetweenPlan {
  engine: 'gemini-helium' | 'local-offline';
  summary: string;
  detectedMotion: string;
  arcControlPoint: { x: number; y: number };
  frames: InBetweenFrameParam[];
  principleBreakdown: Array<{ id: string; application: string }>;
  recommendedPrinciples?: ActivePrinciple[];
}

export interface TimelineFrame {
  id: string;
  role: 'first' | 'inbetween' | 'last';
  label: string;
  dataUrl: string;
  duration?: number; // frame weight / hold exposure (1..24 frames)
  isKeyframe?: boolean; // explicit RoughAnimator-style keyframe marker
  param?: InBetweenFrameParam;
  edited?: boolean;
}

export type CameraEaseMode = 'easeInOut' | 'linear' | 'easeIn' | 'easeOut' | 'hold';

export interface CameraPose {
  zoom: number; // 0.25..4.0 (1 = 100%)
  panX: number; // -1..1 normalized canvas width offset
  panY: number; // -1..1 normalized canvas height offset
  angleDeg: number; // -180..180 camera tilt/rotation
}

export interface CameraKeyframe extends CameraPose {
  id: string;
  atUnit: number; // 0-based exposure timeline unit
  ease: CameraEaseMode;
}

export interface AudioTrackInfo {
  name: string;
  url: string;
  durationSec: number;
  peaks: number[];
}

export interface ColorGradeSettings {
  exposure: number; // -100..100
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  saturation: number; // -100..100
  vibrance: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  vignette: number; // 0..100
  glow: number; // 0..100
  sharpness: number; // 0..100
  hueShift: number; // -180..180
  lift: { x: number; y: number }; // -1..1 Shadows wheel
  gamma: { x: number; y: number }; // -1..1 Midtones wheel
  gain: { x: number; y: number }; // -1..1 Highlights wheel
}

export interface BuildFileItem {
  id: string;
  path: string;
  label: string;
  language: string;
  content: string;
}

export interface VersionInfo {
  appName: string;
  latestVersion: string;
  minimumSupportedVersion: string;
  releaseDate: string;
  channel: 'stable' | 'beta' | 'canary';
  selected: {
    version: string;
    rolloutPercent: number;
    minBuildNumber: number;
    notes: string;
    androidArtifact: string;
    iosArtifact: string;
  };
  updateAvailable: boolean;
}

export type DirectorShapeType =
  | 'circle'
  | 'rect'
  | 'triangle'
  | 'star'
  | 'line'
  | 'heart'
  | 'arrow'
  | 'cloud'
  | 'ground'
  | 'sun'
  | 'tree'
  | 'house'
  | 'cat'
  | 'dog'
  | 'bird'
  | 'car'
  | 'character';

export interface DirectorVectorPath {
  points: Array<[number, number]>; // normalized [x, y] in 0..1
  fill?: string;
  stroke?: string;
  width?: number; // px relative to 960 canvas width
  closed?: boolean;
  smooth?: boolean;
}

export interface DirectorBlockStep {
  frameIndex: number; // 1-based
  note: string;
  duration?: number; // 1..12
  dx?: number; // normalized -0.5..0.5
  dy?: number; // normalized -0.5..0.5
  scale?: number; // 0.5..1.8
  flipX?: boolean;
  clear?: boolean;
}

export interface AnimeHandPose {
  wristAngleDeg: number; // -95..95 bend relative to forearm
  fingerCurl: number; // 0 (open) .. 1 (fist/curled)
  spread: number; // 0..1 finger spread
  gesture: 'open' | 'fist' | 'point' | 'wave' | 'pinch' | 'bend_back';
}

export interface AnimeHeadPose {
  yaw: number; // -1 (left profile) .. 0 (front) .. +1 (right profile)
  pitch: number; // -1 (looking down) .. +1 (looking up)
  tiltDeg: number; // -35..35
  eyeOpen: number; // 0 (blink) .. 1 (wide open)
  lookX: number; // -1..1
  lookY: number; // -1..1
  mouthOpen: number; // 0..1
  expression: 'neutral' | 'happy' | 'determined' | 'surprised' | 'sad';
  hairLagX: number; // -0.08..0.08 normalized
  hairLagY: number; // -0.08..0.08 normalized
}

export type AnimeJoint2D = [number, number]; // normalized [x, y] in 0..1

export interface AnimeBodyPose {
  headCenter: AnimeJoint2D;
  headRadius: number; // fraction of canvas height (~0.06..0.16)
  head: AnimeHeadPose;
  neck: AnimeJoint2D;
  chest: AnimeJoint2D;
  pelvis: AnimeJoint2D;
  leftShoulder: AnimeJoint2D;
  leftElbow: AnimeJoint2D;
  leftWrist: AnimeJoint2D;
  leftHand: AnimeHandPose;
  rightShoulder: AnimeJoint2D;
  rightElbow: AnimeJoint2D;
  rightWrist: AnimeJoint2D;
  rightHand: AnimeHandPose;
  leftHip: AnimeJoint2D;
  leftKnee: AnimeJoint2D;
  leftAnkle: AnimeJoint2D;
  rightHip: AnimeJoint2D;
  rightKnee: AnimeJoint2D;
  rightAnkle: AnimeJoint2D;
  coatLagX?: number;
  coatLagY?: number;
  smearArcs?: Array<{ points: AnimeJoint2D[]; width?: number }>;
}

export type AnimePencilStrokeRole =
  | 'construction'
  | 'rough'
  | 'clean'
  | 'shade'
  | 'motion';

export interface AnimePencilStroke {
  points: AnimeJoint2D[]; // normalized 0..1
  role: AnimePencilStrokeRole;
  width?: number; // px at 960w
  closed?: boolean;
  color?: string;
}

export interface AnimePencilFrame {
  index: number;
  t: number;
  note: string;
  pose?: AnimeBodyPose;
  strokes?: AnimePencilStroke[];
}

export interface AnimePencilPlan {
  engine: 'gemini-helium' | 'local-offline';
  style: AnimePencilStyle;
  summary: string;
  frames: AnimePencilFrame[];
  recommendedPrinciples?: ActivePrinciple[];
}

export interface DirectorAction {
  type:
    | 'add_frames'
    | 'duplicate_frame'
    | 'delete_frame'
    | 'goto_frame'
    | 'set_frame_duration'
    | 'set_fps'
    | 'play_animation'
    | 'toggle_onion_skin'
    | 'toggle_motion_arc'
    | 'generate_inbetweens'
    | 'block_poses'
    | 'draw_anime_sequence'
    | 'set_brush'
    | 'add_layer'
    | 'clear_layer'
    | 'flip_layer_x'
    | 'flip_layer_y'
    | 'invert_layer'
    | 'draw_shape'
    | 'draw_vector'
    | 'draw_text'
    | 'set_paper_color'
    | 'transform_layer'
    | 'open_mode'
    | 'set_color_grade'
    | 'export_modal';
  count?: number;
  frameIndex?: number;
  duration?: number;
  fps?: number;
  playing?: boolean;
  enabled?: boolean;
  notes?: string;
  steps?: DirectorBlockStep[];
  brushKind?: BrushKind;
  color?: string;
  size?: number;
  opacity?: number;
  stabilizer?: number;
  shape?: DirectorShapeType;
  paths?: DirectorVectorPath[];
  x?: number; // normalized 0..1
  y?: number; // normalized 0..1
  fill?: boolean;
  text?: string;
  bubbleStyle?: TextBubbleStyle;
  dx?: number;
  dy?: number;
  mode?: AppMode;
  gradePreset?: 'warm' | 'cool' | 'noir' | 'cinematic' | 'vivid' | 'reset';
  animeFrames?: AnimePencilFrame[];
  pencilStyle?: AnimePencilStyle;
  animeMotion?: string;
}

export interface DirectorResponse {
  reply: string;
  actions: DirectorAction[];
  recommendedPrinciples?: ActivePrinciple[];
  principleReason?: string;
}

export type AgentStatus = 'idle' | 'working' | 'done' | 'error';

export interface AgentTaskCard {
  id: string;
  number: number; // 1..12
  name: string;
  roleBn: string;
  assignedFrames: string;
  status: AgentStatus;
  detail: string;
  previewUrl?: string;
}

export interface MultiAgentKeyframeSpec {
  role: 'keyA' | 'keyB' | 'keyC';
  note: string;
  pose: AnimeBodyPose;
  extraStrokes?: AnimePencilStroke[];
  smearIntensity?: number;
}

export interface MultiAgentPlan {
  engine: string;
  sceneSummary: string;
  detectedCanvasNote: string;
  characterNote: string;
  style: AnimePencilStyle;
  layoutStrokes: AnimePencilStroke[];
  keyframes: [MultiAgentKeyframeSpec, MultiAgentKeyframeSpec, MultiAgentKeyframeSpec];
  agentNotes: Record<string, string>;
}

export interface MultiAgentRunOptions {
  prompt: string;
  frameCount: number; // 7..12
  pencilStyle: AnimePencilStyle;
  lineBoil: number; // 0 (off) .. 2 (classic hand-drawn boil)
  inspectCanvas: boolean;
  existingCanvasUrl?: string;
  width: number;
  height: number;
  fps: number;
  engineMode: 'auto' | 'online' | 'offline';
  onlineProvider: OnlineProvider;
  routingMode: 'auto' | 'direct' | 'server';
  directConfig?: unknown;
  principles: ActivePrinciple[];
}
