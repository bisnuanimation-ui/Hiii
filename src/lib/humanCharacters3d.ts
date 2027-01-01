import * as THREE from 'three';

export type CharacterId = 'child' | 'teen' | 'male' | 'female' | 'elder';
export type CharacterFinishId = 'mannequin' | 'ecorche' | 'clay' | 'wireframe';
export type ExpressionId = 'neutral' | 'serious' | 'smile' | 'surprised';
export type FingerId = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
export type HandSide = 'left' | 'right';

export type BodyJointId =
  | 'pelvis'
  | 'waist'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'leftElbow'
  | 'leftWrist'
  | 'rightShoulder'
  | 'rightElbow'
  | 'rightWrist'
  | 'leftHip'
  | 'leftKnee'
  | 'leftAnkle'
  | 'rightHip'
  | 'rightKnee'
  | 'rightAnkle';

export interface BodyJointMeta {
  id: BodyJointId;
  shortLabel: string;
  minDeg: [number, number, number];
  maxDeg: [number, number, number];
}

export const BODY_JOINT_LIST: BodyJointMeta[] = [
  { id: 'head', shortLabel: 'Head', minDeg: [-45, -75, -35], maxDeg: [45, 75, 35] },
  { id: 'neck', shortLabel: 'Neck', minDeg: [-32, -45, -28], maxDeg: [32, 45, 28] },
  { id: 'chest', shortLabel: 'Ribcage', minDeg: [-40, -50, -35], maxDeg: [48, 50, 35] },
  { id: 'waist', shortLabel: 'Waist', minDeg: [-35, -45, -30], maxDeg: [45, 45, 30] },
  { id: 'pelvis', shortLabel: 'Pelvis', minDeg: [-70, -180, -45], maxDeg: [70, 180, 45] },
  { id: 'leftShoulder', shortLabel: 'L Shoulder', minDeg: [-165, -90, -55], maxDeg: [140, 90, 165] },
  { id: 'leftElbow', shortLabel: 'L Elbow', minDeg: [-148, -65, -25], maxDeg: [8, 65, 25] },
  { id: 'leftWrist', shortLabel: 'L Hand', minDeg: [-80, -90, -60], maxDeg: [80, 90, 60] },
  { id: 'rightShoulder', shortLabel: 'R Shoulder', minDeg: [-165, -90, -165], maxDeg: [140, 90, 55] },
  { id: 'rightElbow', shortLabel: 'R Elbow', minDeg: [-148, -65, -25], maxDeg: [8, 65, 25] },
  { id: 'rightWrist', shortLabel: 'R Hand', minDeg: [-80, -90, -60], maxDeg: [80, 90, 60] },
  { id: 'leftHip', shortLabel: 'L Hip', minDeg: [-128, -45, -25], maxDeg: [48, 45, 75] },
  { id: 'leftKnee', shortLabel: 'L Knee', minDeg: [-5, -15, -10], maxDeg: [145, 15, 10] },
  { id: 'leftAnkle', shortLabel: 'L Foot', minDeg: [-55, -35, -25], maxDeg: [55, 35, 25] },
  { id: 'rightHip', shortLabel: 'R Hip', minDeg: [-128, -45, -75], maxDeg: [48, 45, 25] },
  { id: 'rightKnee', shortLabel: 'R Knee', minDeg: [-5, -15, -10], maxDeg: [145, 15, 10] },
  { id: 'rightAnkle', shortLabel: 'R Foot', minDeg: [-55, -35, -25], maxDeg: [55, 35, 25] },
];

export type BodyPoseMap = Partial<Record<BodyJointId, [number, number, number]>>;

export type FingerSegmentId = 'base' | 'mid' | 'tip';

export interface FingerPose {
  curl: number;
  spread: number;
  baseCurl?: number;
  midCurl?: number;
  tipCurl?: number;
}

export type HandFingersPose = Record<FingerId, FingerPose>;

export interface CharacterAppearance {
  finish: CharacterFinishId;
  muscleHex: string;
  tendonHex: string;
  eyeHex: string;
  expression: ExpressionId;
  gazeX: number;
  gazeY: number;
}

export const CHARACTER_DEFAULTS: Record<
  CharacterId,
  {
    id: CharacterId;
    label: string;
    muscleHex: string;
    tendonHex: string;
    eyeHex: string;
    defaultPose: BodyPoseMap;
  }
> = {
  child: {
    id: 'child',
    label: 'Child',
    muscleHex: '#fbfcfe',
    tendonHex: '#ff7b67',
    eyeHex: '#232730',
    defaultPose: {
      leftShoulder: [2, 0, 9],
      rightShoulder: [2, 0, -9],
      leftElbow: [-10, 6, 0],
      rightElbow: [-10, -6, 0],
    },
  },
  teen: {
    id: 'teen',
    label: 'Teen',
    muscleHex: '#fbfcfe',
    tendonHex: '#ff7b67',
    eyeHex: '#232730',
    defaultPose: {
      leftShoulder: [2, 0, 8],
      rightShoulder: [2, 0, -8],
      leftElbow: [-10, 8, 0],
      rightElbow: [-10, -8, 0],
    },
  },
  male: {
    id: 'male',
    label: 'Male',
    muscleHex: '#fbfcfe',
    tendonHex: '#ff7b67',
    eyeHex: '#232730',
    defaultPose: {
      leftShoulder: [2, 0, 7],
      rightShoulder: [2, 0, -7],
      leftElbow: [-10, 8, 0],
      rightElbow: [-10, -8, 0],
    },
  },
  female: {
    id: 'female',
    label: 'Female',
    muscleHex: '#fbfcfe',
    tendonHex: '#ff7b67',
    eyeHex: '#232730',
    defaultPose: {
      leftShoulder: [2, 0, 8],
      rightShoulder: [2, 0, -8],
      leftElbow: [-10, 8, 0],
      rightElbow: [-10, -8, 0],
    },
  },
  elder: {
    id: 'elder',
    label: 'Elder',
    muscleHex: '#fbfcfe',
    tendonHex: '#ff7b67',
    eyeHex: '#232730',
    defaultPose: {
      waist: [4, 0, 0],
      chest: [6, 0, 0],
      neck: [5, 0, 0],
      leftShoulder: [4, 0, 7],
      rightShoulder: [4, 0, -7],
      leftElbow: [-16, 8, 0],
      rightElbow: [-16, -8, 0],
    },
  },
};

export const MUSCLE_SWATCHES = ['#fbfcfe', '#eceff6', '#d8dee9', '#c99778', '#b9bec7'];
export const TENDON_SWATCHES = ['#ff7b67', '#f43f5e', '#3b82f6', '#e6eaf8', '#8c94a0'];
export const EYE_SWATCHES = ['#232730', '#4d3629', '#2d587c', '#2b5e4b', '#d4d8df'];

export interface BodyPosePreset {
  id: string;
  label: string;
  joints: BodyPoseMap;
  liftY?: number;
}

export const BODY_POSE_PRESETS: BodyPosePreset[] = [
  {
    id: 'apose',
    label: 'Stand',
    joints: {
      leftShoulder: [2, 0, 7],
      rightShoulder: [2, 0, -7],
      leftElbow: [-10, 8, 0],
      rightElbow: [-10, -8, 0],
    },
  },
  {
    id: 'sit',
    label: 'Sit',
    liftY: -0.42,
    joints: {
      pelvis: [-8, 0, 0],
      waist: [6, 0, 0],
      chest: [6, 0, 0],
      head: [4, 4, 0],
      leftShoulder: [-14, 0, 8],
      leftElbow: [-48, 12, 0],
      leftWrist: [-8, 0, 0],
      rightShoulder: [-14, 0, -8],
      rightElbow: [-48, -12, 0],
      rightWrist: [-8, 0, 0],
      leftHip: [-84, 5, 6],
      leftKnee: [86, 0, 0],
      leftAnkle: [6, 0, 0],
      rightHip: [-84, -5, -6],
      rightKnee: [86, 0, 0],
      rightAnkle: [6, 0, 0],
    },
  },
  {
    id: 'contrapposto',
    label: 'Contrapposto',
    liftY: -0.015,
    joints: {
      pelvis: [2, -8, 6],
      waist: [-2, 6, -5],
      chest: [-2, 8, -5],
      neck: [1, -4, 2],
      head: [3, -10, 3],
      leftShoulder: [6, 0, 8],
      leftElbow: [-18, 8, 0],
      rightShoulder: [-8, 0, -9],
      rightElbow: [-28, -8, 0],
      leftHip: [4, 2, -6],
      leftKnee: [3, 0, 0],
      rightHip: [-16, -8, 4],
      rightKnee: [22, 0, 0],
      rightAnkle: [10, 0, 0],
    },
  },
  {
    id: 'walk',
    label: 'Walk',
    liftY: -0.025,
    joints: {
      pelvis: [4, 8, 0],
      waist: [2, -8, 0],
      chest: [3, -12, 0],
      head: [-3, 8, 0],
      leftShoulder: [24, 0, 6],
      leftElbow: [-24, 0, 0],
      rightShoulder: [-24, 0, -6],
      rightElbow: [-32, 0, 0],
      leftHip: [-26, 0, 2],
      leftKnee: [14, 0, 0],
      leftAnkle: [-8, 0, 0],
      rightHip: [22, 0, -2],
      rightKnee: [26, 0, 0],
      rightAnkle: [14, 0, 0],
    },
  },
  {
    id: 'flex',
    label: 'Action',
    liftY: -0.06,
    joints: {
      pelvis: [8, -16, 0],
      waist: [6, 12, 0],
      chest: [8, 16, -4],
      head: [-8, -14, 2],
      leftShoulder: [-42, 16, 26],
      leftElbow: [-88, 14, 0],
      rightShoulder: [24, -12, -22],
      rightElbow: [-64, -12, 0],
      leftHip: [-38, 6, 8],
      leftKnee: [46, 0, 0],
      leftAnkle: [10, 0, 0],
      rightHip: [24, -6, -8],
      rightKnee: [26, 0, 0],
      rightAnkle: [14, 0, 0],
    },
  },
  {
    id: 'tpose',
    label: 'T-Pose',
    joints: {
      leftShoulder: [0, 0, 84],
      rightShoulder: [0, 0, -84],
    },
  },
];

export function sampleRunningPose(phase: number): { joints: BodyPoseMap; liftY: number } {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const bounce = Math.abs(Math.sin(phase)) * 0.055 - 0.04;

  const lHipX = -18 + s * 46;
  const rHipX = -18 - s * 46;
  const lKnee = 52 + Math.max(0, -c) * 58 + Math.max(0, s) * 14;
  const rKnee = 52 + Math.max(0, c) * 58 + Math.max(0, -s) * 14;
  const lAnkle = -12 + c * 22;
  const rAnkle = -12 - c * 22;

  const lShX = -s * 48 + 4;
  const rShX = s * 48 + 4;
  const lElbX = -88 - Math.max(0, -s) * 24;
  const rElbX = -88 - Math.max(0, s) * 24;

  return {
    liftY: bounce,
    joints: {
      pelvis: [10, -s * 9, c * 3],
      waist: [6, s * 10, -c * 2],
      chest: [8, s * 14, -c * 2],
      neck: [-4, -s * 8, 0],
      head: [-8, -s * 6, 0],
      leftShoulder: [lShX, s * 6, 10],
      leftElbow: [lElbX, 8, 0],
      leftWrist: [0, 0, -8],
      rightShoulder: [rShX, s * 6, -10],
      rightElbow: [rElbX, -8, 0],
      rightWrist: [0, 0, 8],
      leftHip: [lHipX, 0, 3],
      leftKnee: [lKnee, 0, 0],
      leftAnkle: [lAnkle, 0, 0],
      rightHip: [rHipX, 0, -3],
      rightKnee: [rKnee, 0, 0],
      rightAnkle: [rAnkle, 0, 0],
    },
  };
}

export interface HandPosePreset {
  id: string;
  label: string;
  fingers: HandFingersPose;
}

export const HAND_POSE_PRESETS: HandPosePreset[] = [
  {
    id: 'relaxed',
    label: 'Relaxed',
    fingers: {
      thumb: { curl: 0.22, spread: 14 },
      index: { curl: 0.22, spread: 4 },
      middle: { curl: 0.30, spread: 0 },
      ring: { curl: 0.38, spread: -3 },
      pinky: { curl: 0.46, spread: -6 },
    },
  },
  {
    id: 'open',
    label: 'Open',
    fingers: {
      thumb: { curl: 0.04, spread: 24 },
      index: { curl: 0.03, spread: 11 },
      middle: { curl: 0.02, spread: 0 },
      ring: { curl: 0.03, spread: -9 },
      pinky: { curl: 0.04, spread: -16 },
    },
  },
  {
    id: 'fist',
    label: 'Fist',
    fingers: {
      thumb: { curl: 0.80, spread: -10 },
      index: { curl: 0.94, spread: 0 },
      middle: { curl: 0.96, spread: 0 },
      ring: { curl: 0.96, spread: 0 },
      pinky: { curl: 0.94, spread: 0 },
    },
  },
  {
    id: 'point',
    label: 'Point',
    fingers: {
      thumb: { curl: 0.56, spread: -6 },
      index: { curl: 0.04, spread: 4 },
      middle: { curl: 0.92, spread: 0 },
      ring: { curl: 0.94, spread: 0 },
      pinky: { curl: 0.94, spread: 0 },
    },
  },
  {
    id: 'peace',
    label: 'Peace',
    fingers: {
      thumb: { curl: 0.65, spread: -10 },
      index: { curl: 0.04, spread: 10 },
      middle: { curl: 0.04, spread: -8 },
      ring: { curl: 0.94, spread: 0 },
      pinky: { curl: 0.94, spread: 0 },
    },
  },
  {
    id: 'pinch',
    label: 'Hold',
    fingers: {
      thumb: { curl: 0.48, spread: 4 },
      index: { curl: 0.58, spread: 2 },
      middle: { curl: 0.62, spread: 0 },
      ring: { curl: 0.68, spread: -2 },
      pinky: { curl: 0.72, spread: -4 },
    },
  },
];

export function cloneHandFingers(p: HandFingersPose): HandFingersPose {
  return {
    thumb: { ...p.thumb },
    index: { ...p.index },
    middle: { ...p.middle },
    ring: { ...p.ring },
    pinky: { ...p.pinky },
  };
}

export function mirrorBodyPose(pose: BodyPoseMap): BodyPoseMap {
  const out: BodyPoseMap = {};
  const swap: Partial<Record<BodyJointId, BodyJointId>> = {
    leftShoulder: 'rightShoulder',
    rightShoulder: 'leftShoulder',
    leftElbow: 'rightElbow',
    rightElbow: 'leftElbow',
    leftWrist: 'rightWrist',
    rightWrist: 'leftWrist',
    leftHip: 'rightHip',
    rightHip: 'leftHip',
    leftKnee: 'rightKnee',
    rightKnee: 'leftKnee',
    leftAnkle: 'rightAnkle',
    rightAnkle: 'leftAnkle',
  };
  for (const [k, v] of Object.entries(pose)) {
    if (!v) continue;
    const id = k as BodyJointId;
    const target = swap[id] ?? id;
    out[target] = [v[0], -v[1], -v[2]];
  }
  return out;
}

export interface HumanCharacterRig {
  characterId: CharacterId;
  root: THREE.Group;
  bones: Record<BodyJointId, THREE.Bone>;
  skeleton: THREE.Skeleton;
  pickables: THREE.Mesh[];
  wireframeLines: THREE.LineSegments[];
  topoLoops: THREE.Line[];
  jointMarkers: Record<BodyJointId, THREE.Mesh>;
  setShowJointMarkers: (show: boolean) => void;
  setActiveJointMarker: (jointId: BodyJointId | null) => void;
  syncWireframes: () => void;
  applyAppearance: (app: CharacterAppearance) => void;
  applyHandFingers: (side: HandSide, pose: HandFingersPose) => void;
  dispose: () => void;
}

const BONE_ORDER: BodyJointId[] = [
  'pelvis',
  'waist',
  'chest',
  'neck',
  'head',
  'leftShoulder',
  'leftElbow',
  'leftWrist',
  'rightShoulder',
  'rightElbow',
  'rightWrist',
  'leftHip',
  'leftKnee',
  'leftAnkle',
  'rightHip',
  'rightKnee',
  'rightAnkle',
];

interface FigureSpec {
  // Vertical landmarks from ground y=0
  hipCenterY: number;
  pelvisBox: { w: number; h: number; d: number; taperTop: number };
  waistGap: number;
  chestBox: { wTop: number; wBot: number; h: number; dTop: number; dBot: number };
  neckGap: number;
  headBox: { w: number; h: number; d: number };
  shoulderR: number;
  shoulderOutX: number;
  upperArmLen: number;
  upperArmRTop: number;
  upperArmRBot: number;
  elbowGap: number;
  forearmLen: number;
  forearmRTop: number;
  forearmRBot: number;
  handScale: number;
  hipX: number;
  thighLen: number;
  thighRTop: number;
  thighRBot: number;
  kneeBox: { w: number; h: number; d: number };
  calfLen: number;
  calfRTop: number;
  calfRMid: number;
  calfRBot: number;
  footScale: number;
  footH: number;
  sitLiftY: number;
}

const FIGURE_SPECS: Record<CharacterId, FigureSpec> = {
  child: {
    hipCenterY: 0.64,
    pelvisBox: { w: 0.195, h: 0.125, d: 0.145, taperTop: 0.98 },
    waistGap: 0.052,
    chestBox: { wTop: 0.215, wBot: 0.195, h: 0.205, dTop: 0.148, dBot: 0.138 },
    neckGap: 0.046,
    headBox: { w: 0.160, h: 0.205, d: 0.172 },
    shoulderR: 0.041,
    shoulderOutX: 0.146,
    upperArmLen: 0.165,
    upperArmRTop: 0.038,
    upperArmRBot: 0.033,
    elbowGap: 0.016,
    forearmLen: 0.160,
    forearmRTop: 0.034,
    forearmRBot: 0.025,
    handScale: 0.78,
    hipX: 0.058,
    thighLen: 0.230,
    thighRTop: 0.056,
    thighRBot: 0.042,
    kneeBox: { w: 0.066, h: 0.052, d: 0.064 },
    calfLen: 0.220,
    calfRTop: 0.042,
    calfRMid: 0.045,
    calfRBot: 0.028,
    footScale: 0.76,
    footH: 0.060,
    sitLiftY: -0.27,
  },
  teen: {
    hipCenterY: 0.87,
    pelvisBox: { w: 0.232, h: 0.152, d: 0.162, taperTop: 0.94 },
    waistGap: 0.075,
    chestBox: { wTop: 0.268, wBot: 0.218, h: 0.268, dTop: 0.176, dBot: 0.154 },
    neckGap: 0.066,
    headBox: { w: 0.148, h: 0.204, d: 0.168 },
    shoulderR: 0.046,
    shoulderOutX: 0.176,
    upperArmLen: 0.226,
    upperArmRTop: 0.041,
    upperArmRBot: 0.035,
    elbowGap: 0.020,
    forearmLen: 0.222,
    forearmRTop: 0.036,
    forearmRBot: 0.026,
    handScale: 0.88,
    hipX: 0.072,
    thighLen: 0.335,
    thighRTop: 0.066,
    thighRBot: 0.047,
    kneeBox: { w: 0.076, h: 0.064, d: 0.074 },
    calfLen: 0.315,
    calfRTop: 0.046,
    calfRMid: 0.051,
    calfRBot: 0.029,
    footScale: 0.88,
    footH: 0.070,
    sitLiftY: -0.37,
  },
  male: {
    hipCenterY: 0.96,
    pelvisBox: { w: 0.275, h: 0.175, d: 0.185, taperTop: 0.96 },
    waistGap: 0.085,
    chestBox: { wTop: 0.325, wBot: 0.265, h: 0.305, dTop: 0.205, dBot: 0.178 },
    neckGap: 0.072,
    headBox: { w: 0.155, h: 0.215, d: 0.175 },
    shoulderR: 0.056,
    shoulderOutX: 0.212,
    upperArmLen: 0.255,
    upperArmRTop: 0.050,
    upperArmRBot: 0.043,
    elbowGap: 0.022,
    forearmLen: 0.255,
    forearmRTop: 0.044,
    forearmRBot: 0.030,
    handScale: 1.0,
    hipX: 0.084,
    thighLen: 0.370,
    thighRTop: 0.078,
    thighRBot: 0.054,
    kneeBox: { w: 0.088, h: 0.072, d: 0.084 },
    calfLen: 0.345,
    calfRTop: 0.052,
    calfRMid: 0.060,
    calfRBot: 0.034,
    footScale: 1.0,
    footH: 0.078,
    sitLiftY: -0.42,
  },
  female: {
    hipCenterY: 0.92,
    pelvisBox: { w: 0.278, h: 0.165, d: 0.180, taperTop: 0.88 },
    waistGap: 0.082,
    chestBox: { wTop: 0.258, wBot: 0.205, h: 0.278, dTop: 0.178, dBot: 0.152 },
    neckGap: 0.070,
    headBox: { w: 0.142, h: 0.202, d: 0.165 },
    shoulderR: 0.045,
    shoulderOutX: 0.172,
    upperArmLen: 0.238,
    upperArmRTop: 0.041,
    upperArmRBot: 0.035,
    elbowGap: 0.020,
    forearmLen: 0.232,
    forearmRTop: 0.036,
    forearmRBot: 0.025,
    handScale: 0.88,
    hipX: 0.080,
    thighLen: 0.355,
    thighRTop: 0.074,
    thighRBot: 0.048,
    kneeBox: { w: 0.076, h: 0.065, d: 0.074 },
    calfLen: 0.335,
    calfRTop: 0.046,
    calfRMid: 0.052,
    calfRBot: 0.029,
    footScale: 0.90,
    footH: 0.072,
    sitLiftY: -0.40,
  },
  elder: {
    hipCenterY: 0.90,
    pelvisBox: { w: 0.272, h: 0.170, d: 0.194, taperTop: 1.02 },
    waistGap: 0.076,
    chestBox: { wTop: 0.296, wBot: 0.272, h: 0.285, dTop: 0.202, dBot: 0.195 },
    neckGap: 0.062,
    headBox: { w: 0.152, h: 0.210, d: 0.172 },
    shoulderR: 0.050,
    shoulderOutX: 0.194,
    upperArmLen: 0.245,
    upperArmRTop: 0.046,
    upperArmRBot: 0.039,
    elbowGap: 0.020,
    forearmLen: 0.240,
    forearmRTop: 0.040,
    forearmRBot: 0.028,
    handScale: 0.96,
    hipX: 0.082,
    thighLen: 0.345,
    thighRTop: 0.072,
    thighRBot: 0.050,
    kneeBox: { w: 0.084, h: 0.068, d: 0.080 },
    calfLen: 0.325,
    calfRTop: 0.048,
    calfRMid: 0.053,
    calfRBot: 0.031,
    footScale: 0.96,
    footH: 0.074,
    sitLiftY: -0.39,
  },
};

/**
 * Generates crisp procedural white block-grid CanvasTexture with dark `+` crosshairs
 * on every face (matching the exact architectural figure block study).
 */
function createBlockCrosshairTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfdff';
  ctx.fillRect(0, 0, size, size);

  // Subtle geometric plane shading near border
  ctx.strokeStyle = 'rgba(35, 39, 48, 0.10)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  // Crisp center crosshairs (+)
  ctx.strokeStyle = 'rgba(35, 39, 48, 0.58)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates crisp cylindrical construction texture (vertical centerlines + mid horizontal ring)
 * matching the tapered arm/thigh/calf blocks in the reference drawing.
 */
function createCylinderCrosshairTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfdff';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(35, 39, 48, 0.56)';
  ctx.lineWidth = 2.4;

  // Horizontal mid-ring
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.stroke();

  // Front, back, left, right vertical construction lines
  for (const u of [0, 0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    ctx.moveTo(u * size, 0);
    ctx.lineTo(u * size, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Builds a clean tapered 3D box (narrower or wider at top vs bottom) with crisp edges */
function createTaperedBoxGeometry(
  wTop: number,
  wBot: number,
  h: number,
  dTop: number,
  dBot: number
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1, h, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const isTop = pos.getY(i) > 0;
    pos.setX(i, pos.getX(i) * (isTop ? wTop : wBot));
    pos.setZ(i, pos.getZ(i) * (isTop ? dTop : dBot));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a clean sculpted calf cylinder (slight anatomical gastrocnemius curve) */
function createCalfGeometry(rTop: number, rMid: number, rBot: number, h: number): THREE.BufferGeometry {
  const segsR = 16;
  const segsH = 5;
  const geo = new THREE.CylinderGeometry(1, 1, h, segsR, segsH, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = (h * 0.5 - y) / h; // 0 top (knee) -> 1 bottom (ankle)
    let r: number;
    if (t < 0.32) {
      const k = t / 0.32;
      r = rTop + (rMid - rTop) * Math.sin(k * Math.PI * 0.5);
    } else {
      const k = (t - 0.32) / 0.68;
      r = rMid + (rBot - rMid) * k;
    }
    const backSwelling = z < 0 ? 1 + 0.14 * Math.exp(-Math.pow((t - 0.32) / 0.22, 2)) : 1;
    pos.setX(i, x * r);
    pos.setZ(i, z * r * backSwelling);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface HandRigNodes {
  basePivot: THREE.Group;
  midPivot: THREE.Group;
  tipPivot: THREE.Group;
  markers: Record<FingerSegmentId, THREE.Mesh>;
}

export interface StructuralHandAssembly {
  side: HandSide;
  root: THREE.Group;
  fingers: Record<FingerId, HandRigNodes>;
  applyFingers: (pose: HandFingersPose) => void;
  setShowJointMarkers: (show: boolean) => void;
  setActiveFingerJoint: (fingerId: FingerId | null, seg: FingerSegmentId | null) => void;
  disposeMaterials: () => void;
}

export interface StandaloneHandRig {
  characterId: CharacterId;
  side: HandSide;
  root: THREE.Group;
  wristPivot: THREE.Group;
  wristMarker: THREE.Mesh;
  fingers: Record<FingerId, HandRigNodes>;
  pickables: THREE.Mesh[];
  applyFingers: (pose: HandFingersPose) => void;
  setShowJointMarkers: (show: boolean) => void;
  setActiveJoint: (fingerId: FingerId | null, seg: FingerSegmentId | null) => void;
  dispose: () => void;
}

interface HandProportionSpec {
  palmWTop: number;
  palmWBot: number;
  palmH: number;
  palmD: number;
  fingerLenScale: number;
  fingerThickScale: number;
  thumbLenScale: number;
}

const HAND_PROPORTION_SPECS: Record<CharacterId, HandProportionSpec> = {
  child: {
    palmWTop: 0.049,
    palmWBot: 0.066,
    palmH: 0.066,
    palmD: 0.026,
    fingerLenScale: 0.72,
    fingerThickScale: 0.98,
    thumbLenScale: 0.76,
  },
  teen: {
    palmWTop: 0.050,
    palmWBot: 0.069,
    palmH: 0.086,
    palmD: 0.023,
    fingerLenScale: 0.94,
    fingerThickScale: 0.88,
    thumbLenScale: 0.92,
  },
  male: {
    palmWTop: 0.056,
    palmWBot: 0.078,
    palmH: 0.094,
    palmD: 0.027,
    fingerLenScale: 1.0,
    fingerThickScale: 1.04,
    thumbLenScale: 1.0,
  },
  female: {
    palmWTop: 0.048,
    palmWBot: 0.067,
    palmH: 0.088,
    palmD: 0.022,
    fingerLenScale: 1.02,
    fingerThickScale: 0.84,
    thumbLenScale: 0.96,
  },
  elder: {
    palmWTop: 0.055,
    palmWBot: 0.076,
    palmH: 0.092,
    palmD: 0.026,
    fingerLenScale: 0.98,
    fingerThickScale: 0.96,
    thumbLenScale: 0.98,
  },
};

/**
 * Builds an articulated 3-plane structural drawing hand matching the color-coded reference:
 * - White wrist cuff (#fcfdff)
 * - Pastel Sky-Blue palm/metacarpals (#cfe0f2)
 * - Pastel Mint-Green thenar pad + 3-segment thumb (#c6dfa4)
 * - Pastel Cream-Yellow 3-segment articulated fingers (#f7e8a4)
 * All faceted with crisp dark charcoal outlines (#232730).
 */
export function buildStructuralHandAssembly(
  characterId: CharacterId,
  side: HandSide,
  edgeMat: THREE.LineBasicMaterial,
  pickables: THREE.Mesh[],
  wireframeLines: THREE.LineSegments[],
  jointTag: BodyJointId,
  includeForearmCuff: boolean
): StructuralHandAssembly {
  const m = side === 'left' ? 1 : -1;
  const hp = HAND_PROPORTION_SPECS[characterId] ?? HAND_PROPORTION_SPECS.male;
  const root = new THREE.Group();

  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xfcfdff, roughness: 0.78, metalness: 0.02 });
  const palmMat = new THREE.MeshStandardMaterial({ color: 0xcfe0f2, roughness: 0.72, metalness: 0.02 });
  const thumbMat = new THREE.MeshStandardMaterial({ color: 0xc6dfa4, roughness: 0.72, metalness: 0.02 });
  const fingerMat = new THREE.MeshStandardMaterial({ color: 0xf7e8a4, roughness: 0.72, metalness: 0.02 });

  const addPart = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    fingerId?: FingerId,
    fingerSeg?: FingerSegmentId
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.jointId = jointTag;
    if (fingerId) mesh.userData.fingerId = fingerId;
    if (fingerSeg) mesh.userData.fingerSeg = fingerSeg;
    parent.add(mesh);
    pickables.push(mesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 18), edgeMat);
    edges.position.copy(mesh.position);
    edges.renderOrder = 2;
    parent.add(edges);
    wireframeLines.push(edges);
    return mesh;
  };

  if (includeForearmCuff) {
    // Crisp white forearm wrist cuff rising above wrist joint (+Y)
    addPart(
      root,
      createTaperedBoxGeometry(hp.palmWTop * 1.04, hp.palmWTop * 0.94, 0.072, hp.palmD * 1.18, hp.palmD * 1.02),
      cuffMat,
      [0, 0.036, 0]
    );
  }

  // Main Sky-Blue Palm / Metacarpal Block (angled subtly at knuckle arch)
  addPart(
    root,
    createTaperedBoxGeometry(hp.palmWTop, hp.palmWBot, hp.palmH, hp.palmD, hp.palmD * 0.92),
    palmMat,
    [0, -hp.palmH * 0.5, 0]
  );

  // Pastel Mint-Green Thenar Muscle Wedge on thumb side of palm
  const thenarMesh = addPart(
    root,
    createTaperedBoxGeometry(hp.palmWBot * 0.28, hp.palmWBot * 0.42, hp.palmH * 0.62, hp.palmD * 0.92, hp.palmD * 1.16),
    thumbMat,
    [m * -hp.palmWBot * 0.36, -hp.palmH * 0.34, hp.palmD * 0.14],
    'thumb',
    'base'
  );
  thenarMesh.rotation.z = m * -0.14;

  const fl = hp.fingerLenScale;
  const ft = hp.fingerThickScale;
  const tl = hp.thumbLenScale;

  const fingerSpecs: Record<
    FingerId,
    {
      x: number;
      y: number;
      z: number;
      segs: [number, number, number];
      w: number;
      d: number;
      rotZ: number;
      mat: THREE.Material;
    }
  > = {
    thumb: {
      x: m * -(hp.palmWBot * 0.48),
      y: -hp.palmH * 0.36,
      z: hp.palmD * 0.32,
      segs: [0.028 * tl, 0.024 * tl, 0.020 * tl],
      w: 0.017 * ft,
      d: 0.016 * ft,
      rotZ: m * -0.44,
      mat: thumbMat,
    },
    index: {
      x: m * -(hp.palmWBot * 0.35),
      y: -hp.palmH,
      z: 0.002,
      segs: [0.034 * fl, 0.023 * fl, 0.018 * fl],
      w: 0.0155 * ft,
      d: 0.0145 * ft,
      rotZ: m * -0.04,
      mat: fingerMat,
    },
    middle: {
      x: m * -(hp.palmWBot * 0.11),
      y: -hp.palmH - 0.002,
      z: 0.001,
      segs: [0.038 * fl, 0.026 * fl, 0.020 * fl],
      w: 0.016 * ft,
      d: 0.015 * ft,
      rotZ: 0,
      mat: fingerMat,
    },
    ring: {
      x: m * (hp.palmWBot * 0.13),
      y: -hp.palmH,
      z: 0.0,
      segs: [0.035 * fl, 0.023 * fl, 0.018 * fl],
      w: 0.015 * ft,
      d: 0.014 * ft,
      rotZ: m * 0.03,
      mat: fingerMat,
    },
    pinky: {
      x: m * (hp.palmWBot * 0.36),
      y: -hp.palmH + 0.006,
      z: -0.002,
      segs: [0.026 * fl, 0.018 * fl, 0.015 * fl],
      w: 0.013 * ft,
      d: 0.0125 * ft,
      rotZ: m * 0.08,
      mat: fingerMat,
    },
  };

  const markerIdleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const markerActiveMat = new THREE.MeshBasicMaterial({
    color: 0x2b7ff7,
    depthTest: false,
  });
  const markerGeo = new THREE.SphereGeometry(0.0046, 10, 8);
  const allMarkers: THREE.Mesh[] = [];

  const mkMarker = (parent: THREE.Object3D, fid: FingerId, seg: FingerSegmentId) => {
    const dot = new THREE.Mesh(markerGeo, markerIdleMat);
    dot.renderOrder = 8;
    dot.visible = includeForearmCuff;
    dot.userData.jointId = jointTag;
    dot.userData.fingerId = fid;
    dot.userData.fingerSeg = seg;
    parent.add(dot);
    pickables.push(dot);
    allMarkers.push(dot);
    return dot;
  };

  const fingers = {} as Record<FingerId, HandRigNodes>;
  for (const fid of ['thumb', 'index', 'middle', 'ring', 'pinky'] as FingerId[]) {
    const sp = fingerSpecs[fid];
    const basePivot = new THREE.Group();
    basePivot.position.set(sp.x, sp.y, sp.z);
    basePivot.rotation.z = sp.rotZ;
    if (fid === 'thumb') basePivot.rotation.y = m * -0.58;
    root.add(basePivot);
    const baseMarker = mkMarker(basePivot, fid, 'base');

    addPart(
      basePivot,
      createTaperedBoxGeometry(sp.w, sp.w * 0.90, sp.segs[0], sp.d, sp.d * 0.90),
      sp.mat,
      [0, -sp.segs[0] * 0.5, 0],
      fid,
      'base'
    );

    const midPivot = new THREE.Group();
    midPivot.position.y = -sp.segs[0];
    basePivot.add(midPivot);
    const midMarker = mkMarker(midPivot, fid, 'mid');

    addPart(
      midPivot,
      createTaperedBoxGeometry(sp.w * 0.90, sp.w * 0.80, sp.segs[1], sp.d * 0.90, sp.d * 0.82),
      sp.mat,
      [0, -sp.segs[1] * 0.5, 0],
      fid,
      'mid'
    );

    const tipPivot = new THREE.Group();
    tipPivot.position.y = -sp.segs[1];
    midPivot.add(tipPivot);
    const tipMarker = mkMarker(tipPivot, fid, 'tip');

    addPart(
      tipPivot,
      createTaperedBoxGeometry(sp.w * 0.80, sp.w * 0.62, sp.segs[2], sp.d * 0.82, sp.d * 0.64),
      sp.mat,
      [0, -sp.segs[2] * 0.5, 0],
      fid,
      'tip'
    );

    fingers[fid] = {
      basePivot,
      midPivot,
      tipPivot,
      markers: { base: baseMarker, mid: midMarker, tip: tipMarker },
    };
  }

  const applyFingers = (pose: HandFingersPose) => {
    for (const fid of ['thumb', 'index', 'middle', 'ring', 'pinky'] as FingerId[]) {
      const f = fingers[fid];
      const fp = pose[fid];
      const bCurl = THREE.MathUtils.clamp(fp.baseCurl ?? fp.curl, 0, 1);
      const mCurl = THREE.MathUtils.clamp(fp.midCurl ?? fp.curl, 0, 1);
      const tCurl = THREE.MathUtils.clamp(fp.tipCurl ?? fp.curl, 0, 1);
      const spreadRad = THREE.MathUtils.degToRad(fp.spread);

      if (fid === 'thumb') {
        f.basePivot.rotation.x = -bCurl * 0.62;
        f.basePivot.rotation.z = m * (-0.44 - spreadRad * 0.68);
        f.midPivot.rotation.x = -mCurl * 0.78;
        f.tipPivot.rotation.x = -tCurl * 0.72;
      } else {
        f.basePivot.rotation.x = -bCurl * 1.38;
        f.basePivot.rotation.z = m * spreadRad * 0.82;
        f.midPivot.rotation.x = -mCurl * 1.62;
        f.tipPivot.rotation.x = -tCurl * 1.15;
      }
    }
  };

  const setShowJointMarkers = (show: boolean) => {
    for (const dot of allMarkers) dot.visible = show;
  };

  const setActiveFingerJoint = (fingerId: FingerId | null, seg: FingerSegmentId | null) => {
    for (const fid of ['thumb', 'index', 'middle', 'ring', 'pinky'] as FingerId[]) {
      for (const s of ['base', 'mid', 'tip'] as FingerSegmentId[]) {
        const dot = fingers[fid].markers[s];
        const isActive = fid === fingerId && s === seg;
        dot.material = isActive ? markerActiveMat : markerIdleMat;
        dot.scale.setScalar(isActive ? 1.45 : 1.0);
      }
    }
  };

  applyFingers(HAND_POSE_PRESETS[0].fingers);

  return {
    side,
    root,
    fingers,
    applyFingers,
    setShowJointMarkers,
    setActiveFingerJoint,
    disposeMaterials: () => {
      cuffMat.dispose();
      palmMat.dispose();
      thumbMat.dispose();
      fingerMat.dispose();
      markerIdleMat.dispose();
      markerActiveMat.dispose();
    },
  };
}

/**
 * Builds a dedicated zoomed-in 3D Structural Hand Rig for the Hand Studio view
 * (matching Male, Female, or Child hand proportions and Left/Right orientation).
 */
export function buildStandaloneHandRig(
  characterId: CharacterId,
  side: HandSide
): StandaloneHandRig {
  const root = new THREE.Group();
  const wristPivot = new THREE.Group();
  wristPivot.position.set(0, 1.02, 0);
  wristPivot.rotation.set(-0.10, side === 'left' ? -0.36 : 0.36, 0);
  root.add(wristPivot);

  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x232730,
    transparent: true,
    opacity: 0.92,
  });
  const pickables: THREE.Mesh[] = [];
  const wireframeLines: THREE.LineSegments[] = [];

  const assembly = buildStructuralHandAssembly(
    characterId,
    side,
    edgeMat,
    pickables,
    wireframeLines,
    side === 'left' ? 'leftWrist' : 'rightWrist',
    true
  );
  // Scale generously for comfortable close-up inspection & posing in the 3D viewport
  assembly.root.scale.setScalar(characterId === 'child' ? 5.2 : 4.6);
  wristPivot.add(assembly.root);

  const wristMarkerIdle = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const wristMarkerActive = new THREE.MeshBasicMaterial({
    color: 0x2b7ff7,
    depthTest: false,
  });
  const wristMarker = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), wristMarkerActive);
  wristMarker.renderOrder = 8;
  wristMarker.userData.jointId = side === 'left' ? 'leftWrist' : 'rightWrist';
  wristMarker.userData.isWristMarker = true;
  wristPivot.add(wristMarker);
  pickables.push(wristMarker);

  const setShowJointMarkers = (show: boolean) => {
    wristMarker.visible = show;
    assembly.setShowJointMarkers(show);
  };

  const setActiveJoint = (fingerId: FingerId | null, seg: FingerSegmentId | null) => {
    const isWrist = fingerId === null;
    wristMarker.material = isWrist ? wristMarkerActive : wristMarkerIdle;
    wristMarker.scale.setScalar(isWrist ? 1.35 : 0.95);
    assembly.setActiveFingerJoint(fingerId, seg);
  };

  const dispose = () => {
    const seen = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (!seen.has(obj.geometry)) {
          seen.add(obj.geometry);
          obj.geometry.dispose();
        }
      }
    });
    assembly.disposeMaterials();
    wristMarkerIdle.dispose();
    wristMarkerActive.dispose();
    edgeMat.dispose();
  };

  return {
    characterId,
    side,
    root,
    wristPivot,
    wristMarker,
    fingers: assembly.fingers,
    pickables,
    applyFingers: assembly.applyFingers,
    setShowJointMarkers,
    setActiveJoint,
    dispose,
  };
}

/**
 * Builds the exact Box & Cylinder Block Construction Anatomy Figure (Male, Female, or Child)
 * matching the reference diagram: rectangular head box with `+` crosshairs, tapered ribcage box,
 * coral shoulder spheres, pelvis box, tapered limb cylinders with mid-rings, articulated 3-plane
 * structural hands, knee blocks, and wedge drawing feet.
 */
export function buildHumanCharacterRig(
  characterId: CharacterId,
  _initialAppearance: CharacterAppearance
): HumanCharacterRig {
  const spec = FIGURE_SPECS[characterId] ?? FIGURE_SPECS.male;
  const root = new THREE.Group();

  const blockTex = createBlockCrosshairTexture();
  const cylTex = createCylinderCrosshairTexture();

  const blockMat = new THREE.MeshStandardMaterial({
    map: blockTex,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
  });

  const cylMat = new THREE.MeshStandardMaterial({
    map: cylTex,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
  });

  // Signature Coral-Salmon Shoulder Spheres from the reference image!
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0xff7b67,
    roughness: 0.52,
    metalness: 0.02,
  });

  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x232730,
    transparent: true,
    opacity: 0.9,
  });

  const pickables: THREE.Mesh[] = [];
  const wireframeLines: THREE.LineSegments[] = [];
  const topoLoops: THREE.Line[] = [];

  const addBlockMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    jointTag: BodyJointId,
    pos: [number, number, number] = [0, 0, 0],
    withEdges = true,
    edgeThreshold = 20
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.jointId = jointTag;
    parent.add(mesh);
    pickables.push(mesh);

    if (withEdges) {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeThreshold), edgeMat);
      edges.position.copy(mesh.position);
      edges.renderOrder = 2;
      parent.add(edges);
      wireframeLines.push(edges);
    }
    return mesh;
  };

  // --- Exact Bone Hierarchy ---
  const mkBone = (id: BodyJointId, x: number, y: number, z: number, parent?: THREE.Bone) => {
    const b = new THREE.Bone();
    b.name = id;
    b.position.set(x, y, z);
    b.rotation.order = 'YXZ';
    if (parent) parent.add(b);
    return b;
  };

  const pelvisTopRel = spec.pelvisBox.h * 0.5;
  const waistY = spec.hipCenterY + pelvisTopRel + spec.waistGap * 0.5;
  const chestBottomToPivot = spec.waistGap * 0.5;
  const chestCenterRel = chestBottomToPivot + spec.chestBox.h * 0.5;
  const chestTopRel = chestBottomToPivot + spec.chestBox.h;

  const pelvis = mkBone('pelvis', 0, spec.hipCenterY, 0);
  const waist = mkBone('waist', 0, pelvisTopRel + spec.waistGap * 0.5, 0, pelvis);
  const chest = mkBone('chest', 0, chestBottomToPivot, 0, waist);
  const neck = mkBone('neck', 0, spec.chestBox.h + spec.neckGap * 0.35, 0, chest);
  const head = mkBone('head', 0, spec.neckGap * 0.65, 0, neck);

  // Shoulders (Coral Spheres!) positioned cleanly at top-outer corners of Ribcage Box
  const shoulderYRel = spec.chestBox.h - spec.shoulderR * 0.62;
  const leftShoulder = mkBone('leftShoulder', spec.shoulderOutX, shoulderYRel, 0, chest);
  const leftElbow = mkBone('leftElbow', 0, -(spec.shoulderR * 0.55 + spec.upperArmLen + spec.elbowGap), 0, leftShoulder);
  const leftWrist = mkBone('leftWrist', 0, -spec.forearmLen, 0, leftElbow);

  const rightShoulder = mkBone('rightShoulder', -spec.shoulderOutX, shoulderYRel, 0, chest);
  const rightElbow = mkBone('rightElbow', 0, -(spec.shoulderR * 0.55 + spec.upperArmLen + spec.elbowGap), 0, rightShoulder);
  const rightWrist = mkBone('rightWrist', 0, -spec.forearmLen, 0, rightElbow);

  // Hips / Legs directly beneath Pelvis Box
  const hipPivotYRel = -(spec.pelvisBox.h * 0.5 + 0.01);
  const legStartWorldY = spec.hipCenterY + hipPivotYRel;
  const kneeCenterWorldY = spec.footH + spec.calfLen + spec.kneeBox.h * 0.5;
  const thighDrop = legStartWorldY - kneeCenterWorldY;
  const calfDrop = spec.kneeBox.h * 0.5 + spec.calfLen;

  const leftHip = mkBone('leftHip', spec.hipX, hipPivotYRel, 0, pelvis);
  const leftKnee = mkBone('leftKnee', 0, -thighDrop, 0, leftHip);
  const leftAnkle = mkBone('leftAnkle', 0, -calfDrop, 0, leftKnee);

  const rightHip = mkBone('rightHip', -spec.hipX, hipPivotYRel, 0, pelvis);
  const rightKnee = mkBone('rightKnee', 0, -thighDrop, 0, rightHip);
  const rightAnkle = mkBone('rightAnkle', 0, -calfDrop, 0, rightKnee);

  const bones: Record<BodyJointId, THREE.Bone> = {
    pelvis, waist, chest, neck, head,
    leftShoulder, leftElbow, leftWrist,
    rightShoulder, rightElbow, rightWrist,
    leftHip, leftKnee, leftAnkle,
    rightHip, rightKnee, rightAnkle,
  };

  root.add(pelvis);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(BONE_ORDER.map((id) => bones[id]));

  // Suppress unused warning for unused local helper calc
  void waistY;
  void chestCenterRel;
  void chestTopRel;

  // --- 1) HEAD BOX (Rectangular Prism with Crosshairs + Crisp Edges) ---
  addBlockMesh(
    head,
    createTaperedBoxGeometry(
      spec.headBox.w,
      spec.headBox.w * 0.90,
      spec.headBox.h,
      spec.headBox.d,
      spec.headBox.d * 0.92
    ),
    blockMat,
    'head',
    [0, spec.headBox.h * 0.5, 0]
  );

  // --- 2) RIBCAGE / CHEST BOX (Tapered Box with Crosshairs + Crisp Edges) ---
  addBlockMesh(
    chest,
    createTaperedBoxGeometry(
      spec.chestBox.wTop,
      spec.chestBox.wBot,
      spec.chestBox.h,
      spec.chestBox.dTop,
      spec.chestBox.dBot
    ),
    blockMat,
    'chest',
    [0, spec.chestBox.h * 0.5, 0]
  );

  // --- 3) PELVIS BOX (Clean Block with Crosshairs + Crisp Edges) ---
  addBlockMesh(
    pelvis,
    createTaperedBoxGeometry(
      spec.pelvisBox.w * spec.pelvisBox.taperTop,
      spec.pelvisBox.w,
      spec.pelvisBox.h,
      spec.pelvisBox.d * 0.96,
      spec.pelvisBox.d
    ),
    blockMat,
    'pelvis',
    [0, 0, 0]
  );

  // --- 4) ARMS (Coral Shoulder Sphere + Tapered Upper Arm + Tapered Forearm + Angular Block Hand) ---
  const buildBlockArm = (side: 1 | -1) => {
    const shBone = side === 1 ? leftShoulder : rightShoulder;
    const elBone = side === 1 ? leftElbow : rightElbow;
    const wrBone = side === 1 ? leftWrist : rightWrist;
    const shTag: BodyJointId = side === 1 ? 'leftShoulder' : 'rightShoulder';
    const elTag: BodyJointId = side === 1 ? 'leftElbow' : 'rightElbow';
    const wrTag: BodyJointId = side === 1 ? 'leftWrist' : 'rightWrist';

    // Signature Coral Shoulder Sphere
    addBlockMesh(
      shBone,
      new THREE.SphereGeometry(spec.shoulderR, 18, 14),
      shoulderMat,
      shTag,
      [0, 0, 0],
      false
    );

    // Tapered Upper Arm Cylinder (starts cleanly just below shoulder sphere center)
    addBlockMesh(
      shBone,
      new THREE.CylinderGeometry(spec.upperArmRTop, spec.upperArmRBot, spec.upperArmLen, 14, 1, false),
      cylMat,
      shTag,
      [0, -(spec.shoulderR * 0.55 + spec.upperArmLen * 0.5), 0],
      true,
      24
    );

    // Tapered Forearm Cylinder
    addBlockMesh(
      elBone,
      new THREE.CylinderGeometry(spec.forearmRTop, spec.forearmRBot, spec.forearmLen, 14, 1, false),
      cylMat,
      elTag,
      [0, -spec.forearmLen * 0.5, 0],
      true,
      24
    );

    // Articulated Color-Coded 3-Plane Structural Hand (Sky-blue palm, Mint-green thumb, Cream-yellow fingers)
    const handSide: HandSide = side === 1 ? 'left' : 'right';
    const handAssembly = buildStructuralHandAssembly(
      characterId,
      handSide,
      edgeMat,
      pickables,
      wireframeLines,
      wrTag,
      false
    );
    handAssembly.root.rotation.y = side * -Math.PI * 0.36;
    wrBone.add(handAssembly.root);
    handAssemblies[handSide] = handAssembly;
  };
  const handAssemblies: Partial<Record<HandSide, StructuralHandAssembly>> = {};
  buildBlockArm(1);
  buildBlockArm(-1);

  // --- 5) LEGS (Tapered Thigh Cylinder + Knee Box + Sculpted Calf Cylinder + Wedge Drawing Foot) ---
  const buildBlockLeg = (side: 1 | -1) => {
    const hipBone = side === 1 ? leftHip : rightHip;
    const kneeBone = side === 1 ? leftKnee : rightKnee;
    const ankleBone = side === 1 ? leftAnkle : rightAnkle;
    const hipTag: BodyJointId = side === 1 ? 'leftHip' : 'rightHip';
    const kneeTag: BodyJointId = side === 1 ? 'leftKnee' : 'rightKnee';
    const ankleTag: BodyJointId = side === 1 ? 'leftAnkle' : 'rightAnkle';

    // Thigh cylinder
    addBlockMesh(
      hipBone,
      new THREE.CylinderGeometry(spec.thighRTop, spec.thighRBot, spec.thighLen, 16, 1, false),
      cylMat,
      hipTag,
      [0, -spec.thighLen * 0.5, 0],
      true,
      24
    );

    // Knee block (Box with crosshairs!)
    addBlockMesh(
      kneeBone,
      createTaperedBoxGeometry(
        spec.kneeBox.w,
        spec.kneeBox.w * 0.88,
        spec.kneeBox.h,
        spec.kneeBox.d,
        spec.kneeBox.d * 0.90
      ),
      blockMat,
      kneeTag,
      [0, 0, 0.004]
    );

    // Sculpted Calf cylinder
    addBlockMesh(
      kneeBone,
      createCalfGeometry(spec.calfRTop, spec.calfRMid, spec.calfRBot, spec.calfLen),
      cylMat,
      kneeTag,
      [0, -(spec.kneeBox.h * 0.5 + spec.calfLen * 0.5), -0.004],
      true,
      24
    );

    // Wedge Drawing Foot (bottom touches y = -spec.footH exactly -> world y = 0.000!)
    const fs = spec.footScale;
    const footGroup = new THREE.Group();
    footGroup.scale.setScalar(fs);
    ankleBone.add(footGroup);

    // Heel / ankle block
    addBlockMesh(
      footGroup,
      createTaperedBoxGeometry(0.068, 0.076, 0.078, 0.078, 0.095),
      blockMat,
      ankleTag,
      [0, -0.039, 0.002]
    );
    // Sloped forefoot wedge resting flush on ground at y = -0.078
    addBlockMesh(
      footGroup,
      createTaperedBoxGeometry(0.076, 0.088, 0.044, 0.095, 0.115),
      blockMat,
      ankleTag,
      [0, -0.056, 0.082]
    );
    // Toe box cap
    addBlockMesh(
      footGroup,
      new THREE.BoxGeometry(0.086, 0.026, 0.055),
      blockMat,
      ankleTag,
      [0, -0.065, 0.155]
    );
  };
  buildBlockLeg(1);
  buildBlockLeg(-1);

  // --- 6) POINT-BY-POINT 3D JOINT CONTROL DOTS (all 17 joints selectable on click!) ---
  const jointMarkerGeo = new THREE.SphereGeometry(characterId === 'child' ? 0.015 : 0.018, 12, 10);
  const jointMarkerIdleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  const jointMarkerActiveMat = new THREE.MeshBasicMaterial({
    color: 0x2b7ff7,
    depthTest: false,
  });
  const jointMarkers = {} as Record<BodyJointId, THREE.Mesh>;

  for (const meta of BODY_JOINT_LIST) {
    const dot = new THREE.Mesh(jointMarkerGeo, jointMarkerIdleMat);
    dot.renderOrder = 8;
    dot.userData.jointId = meta.id;
    dot.userData.isJointMarker = true;
    const edgeRing = new THREE.LineSegments(new THREE.EdgesGeometry(jointMarkerGeo, 35), edgeMat);
    edgeRing.renderOrder = 9;
    dot.add(edgeRing);
    bones[meta.id].add(dot);
    pickables.push(dot);
    jointMarkers[meta.id] = dot;
  }

  const setShowJointMarkers = (show: boolean) => {
    for (const meta of BODY_JOINT_LIST) {
      jointMarkers[meta.id].visible = show;
    }
  };

  const setActiveJointMarker = (jointId: BodyJointId | null) => {
    for (const meta of BODY_JOINT_LIST) {
      const dot = jointMarkers[meta.id];
      const active = meta.id === jointId;
      dot.material = active ? jointMarkerActiveMat : jointMarkerIdleMat;
      dot.scale.setScalar(active ? 1.4 : 1.0);
    }
  };

  const syncWireframes = () => {
    // Hierarchical bone attachments update transforms automatically!
  };

  const applyAppearance = (_app: CharacterAppearance) => {
    // Keeps exact white-block & coral-shoulder construction aesthetic
  };

  const applyHandFingers = (side: HandSide, pose: HandFingersPose) => {
    handAssemblies[side]?.applyFingers(pose);
  };

  const dispose = () => {
    const seen = new Set<THREE.BufferGeometry>();
    const seenMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Line) {
        if (!seen.has(obj.geometry)) {
          seen.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mat = obj.material;
        if (mat instanceof THREE.Material && !seenMats.has(mat)) {
          seenMats.add(mat);
          mat.dispose();
        }
      }
    });
    skeleton.dispose();
    handAssemblies.left?.disposeMaterials();
    handAssemblies.right?.disposeMaterials();
    blockTex.dispose();
    cylTex.dispose();
    blockMat.dispose();
    cylMat.dispose();
    shoulderMat.dispose();
    edgeMat.dispose();
    jointMarkerIdleMat.dispose();
    jointMarkerActiveMat.dispose();
  };

  return {
    characterId,
    root,
    bones,
    skeleton,
    pickables,
    wireframeLines,
    topoLoops,
    jointMarkers,
    setShowJointMarkers,
    setActiveJointMarker,
    syncWireframes,
    applyAppearance,
    applyHandFingers,
    dispose,
  };
}
