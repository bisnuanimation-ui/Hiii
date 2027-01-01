import * as THREE from 'three';

export type AnatomyArchetypeId =
  | 'animeBase'
  | 'boy'
  | 'female'
  | 'male'
  | 'girl'
  | 'child'
  | 'elderly';

export type MannequinFinishId =
  | 'sketch'
  | 'clay'
  | 'porcelain'
  | 'topology'
  | 'wood'
  | 'loomis';

export type HairStyleId =
  | 'bald'
  | 'short'
  | 'curly'
  | 'bob'
  | 'long'
  | 'spiky'
  | 'ponytail'
  | 'twintails';

export type ExpressionId =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'wink'
  | 'sleepy'
  | 'angry'
  | 'shy'
  | 'focus';

export type HandPoseId = 'open' | 'relaxed' | 'fist' | 'point' | 'peace' | 'grab';

export interface BodyProportions {
  headScale: number;
  shoulderScale: number;
  buildScale: number;
  legScale: number;
  eyeScale: number;
}

export const DEFAULT_PROPORTIONS: BodyProportions = {
  headScale: 1.0,
  shoulderScale: 1.0,
  buildScale: 1.0,
  legScale: 1.0,
  eyeScale: 1.0,
};

export interface FaceCustomization {
  browTilt: number; // -1 (angry) to 1 (worried/soft)
  browHeight: number; // -1 (low) to 1 (raised)
  eyeOpen: number; // 0.12 to 1.25
  smile: number; // -1 (frown) to 1 (wide smile)
  gazeX: number; // -32 to 32 deg
  gazeY: number; // -24 to 24 deg
  winkRight: boolean;
}

export const DEFAULT_FACE_CUSTOM: FaceCustomization = {
  browTilt: 0,
  browHeight: 0,
  eyeOpen: 1.0,
  smile: 0,
  gazeX: 0,
  gazeY: 0,
  winkRight: false,
};

export const EXPRESSION_FACE_PRESETS: Record<ExpressionId, FaceCustomization> = {
  neutral: { browTilt: 0, browHeight: 0, eyeOpen: 1.0, smile: 0, gazeX: 0, gazeY: 0, winkRight: false },
  happy: { browTilt: 0.15, browHeight: 0.35, eyeOpen: 0.85, smile: 0.85, gazeX: 0, gazeY: -2, winkRight: false },
  surprised: { browTilt: 0.25, browHeight: 0.9, eyeOpen: 1.2, smile: -0.65, gazeX: 0, gazeY: -4, winkRight: false },
  wink: { browTilt: 0.1, browHeight: 0.15, eyeOpen: 1.0, smile: 0.72, gazeX: 0, gazeY: 0, winkRight: true },
  sleepy: { browTilt: -0.1, browHeight: -0.35, eyeOpen: 0.36, smile: -0.1, gazeX: 0, gazeY: 8, winkRight: false },
  angry: { browTilt: -0.88, browHeight: -0.45, eyeOpen: 0.78, smile: -0.82, gazeX: 0, gazeY: -4, winkRight: false },
  shy: { browTilt: 0.65, browHeight: 0.25, eyeOpen: 0.88, smile: 0.22, gazeX: 12, gazeY: 6, winkRight: false },
  focus: { browTilt: -0.45, browHeight: -0.48, eyeOpen: 0.72, smile: 0, gazeX: 0, gazeY: 0, winkRight: false },
};

export type JointId =
  | 'pelvis'
  | 'waist'
  | 'chest'
  | 'neck'
  | 'head'
  | 'jaw'
  | 'eyes'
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

export interface JointMeta {
  id: JointId;
  label: string;
  shortLabel: string;
  minDeg: [number, number, number];
  maxDeg: [number, number, number];
}

export const JOINT_LIST: JointMeta[] = [
  { id: 'pelvis', label: 'Hips / Pelvis', shortLabel: 'Hips', minDeg: [-60, -180, -45], maxDeg: [60, 180, 45] },
  { id: 'waist', label: 'Waist / Spine', shortLabel: 'Waist', minDeg: [-40, -50, -35], maxDeg: [45, 50, 35] },
  { id: 'chest', label: 'Chest / Ribcage', shortLabel: 'Chest', minDeg: [-35, -45, -30], maxDeg: [40, 45, 30] },
  { id: 'neck', label: 'Neck', shortLabel: 'Neck', minDeg: [-40, -55, -35], maxDeg: [45, 55, 35] },
  { id: 'head', label: 'Head', shortLabel: 'Head', minDeg: [-45, -75, -40], maxDeg: [50, 75, 40] },
  { id: 'eyes', label: 'Eyes (Gaze)', shortLabel: 'Eyes', minDeg: [-28, -36, 0], maxDeg: [28, 36, 0] },
  { id: 'jaw', label: 'Mouth / Jaw', shortLabel: 'Mouth', minDeg: [0, 0, 0], maxDeg: [32, 0, 0] },
  { id: 'leftShoulder', label: 'Left Shoulder', shortLabel: 'L Arm', minDeg: [-175, -80, -25], maxDeg: [75, 90, 175] },
  { id: 'leftElbow', label: 'Left Elbow', shortLabel: 'L Elb', minDeg: [-150, -90, -15], maxDeg: [5, 90, 15] },
  { id: 'leftWrist', label: 'Left Hand', shortLabel: 'L Hand', minDeg: [-75, -40, -55], maxDeg: [75, 40, 55] },
  { id: 'rightShoulder', label: 'Right Shoulder', shortLabel: 'R Arm', minDeg: [-175, -90, -175], maxDeg: [75, 80, 25] },
  { id: 'rightElbow', label: 'Right Elbow', shortLabel: 'R Elb', minDeg: [-150, -90, -15], maxDeg: [5, 90, 15] },
  { id: 'rightWrist', label: 'Right Hand', shortLabel: 'R Hand', minDeg: [-75, -40, -55], maxDeg: [75, 40, 55] },
  { id: 'leftHip', label: 'Left Thigh', shortLabel: 'L Leg', minDeg: [-130, -45, -20], maxDeg: [55, 50, 75] },
  { id: 'leftKnee', label: 'Left Knee', shortLabel: 'L Knee', minDeg: [-5, 0, 0], maxDeg: [148, 0, 0] },
  { id: 'leftAnkle', label: 'Left Foot', shortLabel: 'L Foot', minDeg: [-45, -30, -25], maxDeg: [55, 30, 25] },
  { id: 'rightHip', label: 'Right Thigh', shortLabel: 'R Leg', minDeg: [-130, -50, -75], maxDeg: [55, 45, 20] },
  { id: 'rightKnee', label: 'Right Knee', shortLabel: 'R Knee', minDeg: [-5, 0, 0], maxDeg: [148, 0, 0] },
  { id: 'rightAnkle', label: 'Right Foot', shortLabel: 'R Foot', minDeg: [-45, -30, -25], maxDeg: [55, 30, 25] },
];

export type PoseEulerMap = Partial<Record<JointId, [number, number, number]>>;

export interface ArchetypeSpec {
  id: AnatomyArchetypeId;
  label: string;
  ageTag: string;
  subtitle: string;
  heightScale: number;
  headScale: number;
  shoulderWidth: number;
  chestWidth: number;
  chestDepth: number;
  waistWidth: number;
  waistDepth: number;
  hipWidth: number;
  hipDepth: number;
  upperArmLen: number;
  forearmLen: number;
  armThickness: number;
  thighLen: number;
  shinLen: number;
  thighThickness: number;
  calfThickness: number;
  neckLen: number;
  torsoLen: number;
  chestContour: number;
  spineCurve: number;
  defaultHunchX: number;
  footLen: number;
  baseColor: number;
  hairColor: number;
  irisColor: number;
  defaultHair: HairStyleId;
  animeEyes: boolean;
  eyeRatio: number;
  accentSwatch: string;
  previewImg?: string;
}

export const ANATOMY_ARCHETYPES: Record<AnatomyArchetypeId, ArchetypeSpec> = {
  animeBase: {
    id: 'animeBase',
    label: 'Anime Base',
    ageTag: 'Drawing Doll',
    subtitle: 'Exact 4.5-Head',
    heightScale: 0.78,
    headScale: 1.36,
    shoulderWidth: 0.162,
    chestWidth: 0.122,
    chestDepth: 0.094,
    waistWidth: 0.092,
    waistDepth: 0.076,
    hipWidth: 0.132,
    hipDepth: 0.098,
    upperArmLen: 0.238,
    forearmLen: 0.222,
    armThickness: 0.032,
    thighLen: 0.348,
    shinLen: 0.342,
    thighThickness: 0.06,
    calfThickness: 0.044,
    neckLen: 0.066,
    torsoLen: 0.345,
    chestContour: 0.004,
    spineCurve: 0.022,
    defaultHunchX: 0,
    footLen: 0.172,
    baseColor: 0xf4dfd2,
    hairColor: 0x262933,
    irisColor: 0x16181f,
    defaultHair: 'bald',
    animeEyes: true,
    eyeRatio: 1.36,
    accentSwatch: '#64748b',
    previewImg: '/assets/aistudio/a56681fe33aca379d6bd569d19d1fe9f_5a2730e1.jpg',
  },
  boy: {
    id: 'boy',
    label: 'Boy',
    ageTag: 'Youth · 12y',
    subtitle: 'Stylized 5.5-Head',
    heightScale: 0.82,
    headScale: 1.18,
    shoulderWidth: 0.184,
    chestWidth: 0.148,
    chestDepth: 0.108,
    waistWidth: 0.13,
    waistDepth: 0.096,
    hipWidth: 0.144,
    hipDepth: 0.102,
    upperArmLen: 0.252,
    forearmLen: 0.226,
    armThickness: 0.04,
    thighLen: 0.348,
    shinLen: 0.338,
    thighThickness: 0.066,
    calfThickness: 0.05,
    neckLen: 0.082,
    torsoLen: 0.408,
    chestContour: 0.008,
    spineCurve: 0.014,
    defaultHunchX: 0,
    footLen: 0.194,
    baseColor: 0xe7c3a8,
    hairColor: 0x362216,
    irisColor: 0x5c4224,
    defaultHair: 'curly',
    animeEyes: true,
    eyeRatio: 1.24,
    accentSwatch: '#14b8a6',
    previewImg: '/assets/aistudio/51d24e16b97eb980f7cc10a1ee9d984e_8e4e6007.jpg',
  },
  female: {
    id: 'female',
    label: 'Woman',
    ageTag: 'Adult · 24y',
    subtitle: 'Smooth 7.5-Head',
    heightScale: 0.94,
    headScale: 1.0,
    shoulderWidth: 0.192,
    chestWidth: 0.156,
    chestDepth: 0.112,
    waistWidth: 0.108,
    waistDepth: 0.084,
    hipWidth: 0.184,
    hipDepth: 0.12,
    upperArmLen: 0.278,
    forearmLen: 0.242,
    armThickness: 0.039,
    thighLen: 0.425,
    shinLen: 0.41,
    thighThickness: 0.082,
    calfThickness: 0.054,
    neckLen: 0.102,
    torsoLen: 0.462,
    chestContour: 0.034,
    spineCurve: 0.02,
    defaultHunchX: 0,
    footLen: 0.206,
    baseColor: 0xedcbb5,
    hairColor: 0x352219,
    irisColor: 0x4f3524,
    defaultHair: 'long',
    animeEyes: false,
    eyeRatio: 1.06,
    accentSwatch: '#ec4899',
    previewImg: '/assets/aistudio/3ff8250a84fd0d8f9c3e7d449ac9214b_20faf17a.jpg',
  },
  male: {
    id: 'male',
    label: 'Man',
    ageTag: 'Adult · 25y',
    subtitle: 'Athletic 8-Head',
    heightScale: 1.0,
    headScale: 1.0,
    shoulderWidth: 0.24,
    chestWidth: 0.194,
    chestDepth: 0.124,
    waistWidth: 0.144,
    waistDepth: 0.1,
    hipWidth: 0.16,
    hipDepth: 0.11,
    upperArmLen: 0.298,
    forearmLen: 0.264,
    armThickness: 0.049,
    thighLen: 0.432,
    shinLen: 0.42,
    thighThickness: 0.085,
    calfThickness: 0.062,
    neckLen: 0.102,
    torsoLen: 0.49,
    chestContour: 0.018,
    spineCurve: 0.012,
    defaultHunchX: 0,
    footLen: 0.23,
    baseColor: 0xe3bfa2,
    hairColor: 0x241d18,
    irisColor: 0x334d61,
    defaultHair: 'short',
    animeEyes: false,
    eyeRatio: 1.0,
    accentSwatch: '#3b82f6',
  },
  girl: {
    id: 'girl',
    label: 'Young Girl',
    ageTag: 'Youth · 11y',
    subtitle: 'Stylized 5.2-Head',
    heightScale: 0.74,
    headScale: 1.24,
    shoulderWidth: 0.17,
    chestWidth: 0.136,
    chestDepth: 0.1,
    waistWidth: 0.12,
    waistDepth: 0.09,
    hipWidth: 0.146,
    hipDepth: 0.104,
    upperArmLen: 0.236,
    forearmLen: 0.212,
    armThickness: 0.036,
    thighLen: 0.325,
    shinLen: 0.315,
    thighThickness: 0.063,
    calfThickness: 0.047,
    neckLen: 0.078,
    torsoLen: 0.388,
    chestContour: 0.008,
    spineCurve: 0.018,
    defaultHunchX: 0,
    footLen: 0.184,
    baseColor: 0xf1d6c2,
    hairColor: 0x422a1e,
    irisColor: 0x3f2d20,
    defaultHair: 'bob',
    animeEyes: true,
    eyeRatio: 1.32,
    accentSwatch: '#f472b6',
    previewImg: '/assets/aistudio/65695f583e63aff3771243dd0c02558a_214d6ea6.jpg',
  },
  child: {
    id: 'child',
    label: 'Chibi Kid',
    ageTag: 'Chibi · 6y',
    subtitle: 'Cute 3.8-Head',
    heightScale: 0.64,
    headScale: 1.4,
    shoulderWidth: 0.166,
    chestWidth: 0.136,
    chestDepth: 0.104,
    waistWidth: 0.128,
    waistDepth: 0.102,
    hipWidth: 0.14,
    hipDepth: 0.104,
    upperArmLen: 0.214,
    forearmLen: 0.19,
    armThickness: 0.039,
    thighLen: 0.278,
    shinLen: 0.268,
    thighThickness: 0.065,
    calfThickness: 0.049,
    neckLen: 0.06,
    torsoLen: 0.344,
    chestContour: 0.004,
    spineCurve: 0.016,
    defaultHunchX: 0,
    footLen: 0.162,
    baseColor: 0xf0d2bc,
    hairColor: 0x2f2118,
    irisColor: 0x4e3522,
    defaultHair: 'bald',
    animeEyes: true,
    eyeRatio: 1.38,
    accentSwatch: '#f59e0b',
    previewImg: '/assets/aistudio/2fe683657125933e6d4afbdcb6eb46a5_648bcc91.jpg',
  },
  elderly: {
    id: 'elderly',
    label: 'Elder',
    ageTag: 'Senior · 68y',
    subtitle: 'Mature 7-Head',
    heightScale: 0.9,
    headScale: 1.03,
    shoulderWidth: 0.205,
    chestWidth: 0.175,
    chestDepth: 0.132,
    waistWidth: 0.16,
    waistDepth: 0.126,
    hipWidth: 0.168,
    hipDepth: 0.122,
    upperArmLen: 0.275,
    forearmLen: 0.244,
    armThickness: 0.044,
    thighLen: 0.388,
    shinLen: 0.378,
    thighThickness: 0.073,
    calfThickness: 0.053,
    neckLen: 0.09,
    torsoLen: 0.445,
    chestContour: 0.012,
    spineCurve: 0.012,
    defaultHunchX: 11,
    footLen: 0.215,
    baseColor: 0xdab8a0,
    hairColor: 0xc8ccd4,
    irisColor: 0x565f6b,
    defaultHair: 'short',
    animeEyes: false,
    eyeRatio: 0.96,
    accentSwatch: '#a8a29e',
  },
};

export interface PosePreset {
  id: string;
  label: string;
  joints: PoseEulerMap;
}

export const POSE_PRESETS: PosePreset[] = [
  {
    id: 'aPose',
    label: 'A-Pose (Ref)',
    joints: {
      pelvis: [0, 0, 0],
      waist: [0, 0, 0],
      chest: [0, 0, 0],
      neck: [0, 0, 0],
      head: [0, 0, 0],
      leftShoulder: [0, 0, 40],
      leftElbow: [-4, 0, 0],
      leftWrist: [0, 0, -4],
      rightShoulder: [0, 0, -40],
      rightElbow: [-4, 0, 0],
      rightWrist: [0, 0, 4],
      leftHip: [0, 0, 3],
      leftKnee: [2, 0, 0],
      rightHip: [0, 0, -3],
      rightKnee: [2, 0, 0],
    },
  },
  {
    id: 'tPose',
    label: 'T-Pose',
    joints: {
      pelvis: [0, 0, 0],
      waist: [0, 0, 0],
      chest: [0, 0, 0],
      neck: [0, 0, 0],
      head: [0, 0, 0],
      leftShoulder: [0, 0, 86],
      rightShoulder: [0, 0, -86],
      leftHip: [0, 0, 2],
      rightHip: [0, 0, -2],
    },
  },
  {
    id: 'neutral',
    label: 'Idle',
    joints: {
      pelvis: [0, 0, 0],
      waist: [0, 0, 0],
      chest: [0, 0, 0],
      neck: [0, 0, 0],
      head: [0, 0, 0],
      leftShoulder: [0, 0, 14],
      leftElbow: [-8, 0, 0],
      rightShoulder: [0, 0, -14],
      rightElbow: [-8, 0, 0],
      leftHip: [0, 0, 3],
      leftKnee: [2, 0, 0],
      rightHip: [0, 0, -3],
      rightKnee: [2, 0, 0],
    },
  },
  {
    id: 'contrapposto',
    label: 'Contrapposto',
    joints: {
      pelvis: [3, -10, -8],
      waist: [-3, 8, 9],
      chest: [-2, 10, 5],
      neck: [2, -8, -4],
      head: [3, -10, -4],
      eyes: [0, -10, 0],
      leftShoulder: [6, 0, 18],
      leftElbow: [-32, 12, 0],
      leftWrist: [10, 0, -10],
      rightShoulder: [-8, -10, -28],
      rightElbow: [-88, -16, 0],
      rightWrist: [-12, 15, 10],
      leftHip: [-4, 6, 8],
      leftKnee: [3, 0, 0],
      rightHip: [-24, -14, -10],
      rightKnee: [36, 0, 0],
      rightAnkle: [-12, 0, 0],
    },
  },
  {
    id: 'wave',
    label: 'Wave Hello',
    joints: {
      pelvis: [0, -8, -4],
      waist: [-2, 6, 6],
      chest: [-2, 8, 4],
      neck: [0, -6, -4],
      head: [-4, -8, 8],
      eyes: [-2, -6, 0],
      leftShoulder: [6, 0, 16],
      leftElbow: [-26, 0, 0],
      rightShoulder: [-128, -18, -32],
      rightElbow: [-66, -22, 0],
      rightWrist: [-10, 0, 22],
      leftHip: [-6, 0, 6],
      leftKnee: [6, 0, 0],
      rightHip: [4, 0, -6],
      rightKnee: [14, 0, 0],
    },
  },
  {
    id: 'glamour',
    label: 'S-Curve Pose',
    joints: {
      pelvis: [6, 20, 10],
      waist: [-8, -14, -9],
      chest: [-6, -14, -5],
      neck: [4, -16, 6],
      head: [-4, -16, 8],
      eyes: [2, -12, 0],
      leftShoulder: [-12, 12, 34],
      leftElbow: [-96, 18, 0],
      leftWrist: [-18, -10, 18],
      rightShoulder: [18, -16, -24],
      rightElbow: [-26, 0, 0],
      rightWrist: [16, 12, -10],
      leftHip: [-18, 12, 10],
      leftKnee: [28, 0, 0],
      leftAnkle: [16, 0, 0],
      rightHip: [8, -10, -10],
      rightKnee: [4, 0, 0],
    },
  },
  {
    id: 'hero',
    label: 'Action',
    joints: {
      pelvis: [10, -24, 0],
      waist: [8, 18, -5],
      chest: [6, 20, -4],
      neck: [-8, -12, 0],
      head: [-6, -16, 0],
      eyes: [-4, -8, 0],
      leftShoulder: [-42, 24, 38],
      leftElbow: [-64, 0, 0],
      rightShoulder: [22, -18, -56],
      rightElbow: [-110, 0, 0],
      leftHip: [-42, 18, 14],
      leftKnee: [62, 0, 0],
      leftAnkle: [-18, 0, 0],
      rightHip: [26, -12, -14],
      rightKnee: [14, 0, 0],
      rightAnkle: [14, 0, 0],
    },
  },
  {
    id: 'kick',
    label: 'Dynamic Kick',
    joints: {
      pelvis: [-12, 28, -16],
      waist: [-6, -18, 14],
      chest: [-8, -20, 10],
      neck: [6, 16, -6],
      head: [4, 18, -4],
      leftShoulder: [-38, 0, 48],
      leftElbow: [-42, 0, 0],
      rightShoulder: [18, 0, -42],
      rightElbow: [-88, 0, 0],
      leftHip: [-78, -10, 18],
      leftKnee: [18, 0, 0],
      rightHip: [12, 12, -8],
      rightKnee: [12, 0, 0],
    },
  },
  {
    id: 'walk',
    label: 'Walk Cycle',
    joints: {
      pelvis: [4, 10, -3],
      waist: [4, -10, 3],
      chest: [3, -12, 2],
      neck: [-4, 4, 0],
      head: [-2, 6, 0],
      leftShoulder: [28, 0, 12],
      leftElbow: [-28, 0, 0],
      rightShoulder: [-32, 0, -12],
      rightElbow: [-46, 0, 0],
      leftHip: [-30, 0, 3],
      leftKnee: [18, 0, 0],
      leftAnkle: [-8, 0, 0],
      rightHip: [22, 0, -3],
      rightKnee: [28, 0, 0],
      rightAnkle: [20, 0, 0],
    },
  },
  {
    id: 'run',
    label: 'Run Sprint',
    joints: {
      pelvis: [22, -16, 0],
      waist: [14, 18, -4],
      chest: [10, 20, -4],
      neck: [-18, -8, 0],
      head: [-14, -8, 0],
      leftShoulder: [-58, 0, 14],
      leftElbow: [-96, 0, 0],
      rightShoulder: [52, 0, -14],
      rightElbow: [-88, 0, 0],
      leftHip: [-56, 0, 4],
      leftKnee: [68, 0, 0],
      leftAnkle: [-10, 0, 0],
      rightHip: [42, 0, -4],
      rightKnee: [78, 0, 0],
      rightAnkle: [24, 0, 0],
    },
  },
  {
    id: 'jump',
    label: 'Happy Jump',
    joints: {
      pelvis: [-8, 0, 0],
      waist: [-10, 0, 0],
      chest: [-8, 0, 0],
      neck: [6, 0, 0],
      head: [-6, 0, 6],
      leftShoulder: [-135, 10, 38],
      leftElbow: [-35, 0, 0],
      rightShoulder: [-135, -10, -38],
      rightElbow: [-35, 0, 0],
      leftHip: [-38, 10, 12],
      leftKnee: [72, 0, 0],
      leftAnkle: [28, 0, 0],
      rightHip: [-24, -10, -10],
      rightKnee: [96, 0, 0],
      rightAnkle: [36, 0, 0],
    },
  },
  {
    id: 'sit',
    label: 'Sitting',
    joints: {
      pelvis: [0, 0, 0],
      waist: [16, 0, 0],
      chest: [12, 0, 0],
      neck: [10, 0, 0],
      head: [18, 10, -6],
      eyes: [8, 6, 0],
      leftShoulder: [-44, 18, 12],
      leftElbow: [-78, 22, 0],
      rightShoulder: [-72, -16, -8],
      rightElbow: [-118, -20, 0],
      rightWrist: [-18, 0, 0],
      leftHip: [-88, 10, 8],
      leftKnee: [92, 0, 0],
      rightHip: [-88, -10, -8],
      rightKnee: [92, 0, 0],
    },
  },
  {
    id: 'shy',
    label: 'Shy Pose',
    joints: {
      pelvis: [4, -12, 4],
      waist: [8, 10, -4],
      chest: [6, 8, -4],
      neck: [12, -8, 6],
      head: [14, -10, 8],
      eyes: [-6, 12, 0],
      leftShoulder: [-18, 22, 16],
      leftElbow: [-72, 12, 0],
      rightShoulder: [-18, -22, -16],
      rightElbow: [-72, -12, 0],
      leftHip: [-6, -12, 2],
      leftKnee: [14, 0, 0],
      rightHip: [-6, 12, -2],
      rightKnee: [14, 0, 0],
    },
  },
  {
    id: 'floatDrift',
    label: 'Floating',
    joints: {
      pelvis: [-12, -16, -8],
      waist: [-10, 12, 8],
      chest: [-10, 14, 6],
      neck: [6, -12, -4],
      head: [8, -14, -8],
      eyes: [4, -10, 0],
      leftShoulder: [-42, 16, 46],
      leftElbow: [-52, 10, 0],
      leftWrist: [-24, -12, 18],
      rightShoulder: [-12, -18, -54],
      rightElbow: [-32, -8, 0],
      rightWrist: [-16, 14, -16],
      leftHip: [-36, -14, 14],
      leftKnee: [54, 0, 0],
      leftAnkle: [38, 0, 0],
      rightHip: [12, 18, -12],
      rightKnee: [28, 0, 0],
      rightAnkle: [44, 0, 0],
    },
  },
  {
    id: 'zeroGCurl',
    label: 'Zero-G Curl',
    joints: {
      pelvis: [-28, 12, 0],
      waist: [24, -6, 0],
      chest: [22, -4, 0],
      neck: [18, 0, 0],
      head: [14, -12, 8],
      eyes: [-6, 0, 0],
      leftShoulder: [-54, 24, 18],
      leftElbow: [-112, 16, 0],
      leftWrist: [-18, 0, 12],
      rightShoulder: [-64, -22, -18],
      rightElbow: [-118, -14, 0],
      rightWrist: [-14, 0, -10],
      leftHip: [-94, 8, 12],
      leftKnee: [86, 0, 0],
      leftAnkle: [38, 0, 0],
      rightHip: [-78, -10, -10],
      rightKnee: [68, 0, 0],
      rightAnkle: [44, 0, 0],
    },
  },
  {
    id: 'celestialDance',
    label: 'Celestial Dance',
    joints: {
      pelvis: [8, 22, 12],
      waist: [-14, -16, -10],
      chest: [-12, -14, -6],
      neck: [8, -14, 10],
      head: [-6, -18, 10],
      eyes: [-2, -14, 0],
      leftShoulder: [-138, 18, 32],
      leftElbow: [-64, 14, 0],
      leftWrist: [-26, 12, 18],
      rightShoulder: [-18, -14, -68],
      rightElbow: [-42, -10, 0],
      rightWrist: [-22, -10, -18],
      leftHip: [-42, 14, 22],
      leftKnee: [74, 0, 0],
      leftAnkle: [42, 0, 0],
      rightHip: [22, -8, -14],
      rightKnee: [22, 0, 0],
      rightAnkle: [46, 0, 0],
    },
  },
  {
    id: 'reachUp',
    label: 'Reach Up',
    joints: {
      pelvis: [-14, -14, -6],
      waist: [-12, 12, 6],
      chest: [-14, 12, 4],
      neck: [-18, -8, -4],
      head: [-22, -8, 6],
      eyes: [-16, 0, 0],
      leftShoulder: [-156, 12, 18],
      leftElbow: [-18, 0, 0],
      leftWrist: [-12, 0, 0],
      rightShoulder: [-112, -22, -28],
      rightElbow: [-52, -12, 0],
      rightWrist: [-18, 8, -12],
      leftHip: [18, -6, 6],
      leftKnee: [32, 0, 0],
      leftAnkle: [42, 0, 0],
      rightHip: [-26, 10, -8],
      rightKnee: [58, 0, 0],
      rightAnkle: [40, 0, 0],
    },
  },
  {
    id: 'airTwist',
    label: 'Air Twist',
    joints: {
      pelvis: [14, -34, -12],
      waist: [-8, 28, 12],
      chest: [-10, 30, 8],
      neck: [6, 22, -6],
      head: [8, 26, -10],
      eyes: [0, 18, 0],
      leftShoulder: [-72, 12, 52],
      leftElbow: [-78, 0, 0],
      leftWrist: [-20, 0, 14],
      rightShoulder: [28, -18, -48],
      rightElbow: [-64, 0, 0],
      rightWrist: [-16, 0, -14],
      leftHip: [-52, -18, 16],
      leftKnee: [76, 0, 0],
      leftAnkle: [38, 0, 0],
      rightHip: [24, 14, -14],
      rightKnee: [44, 0, 0],
      rightAnkle: [42, 0, 0],
    },
  },
];

export const HAIR_OPTIONS: Array<{ id: HairStyleId; label: string }> = [
  { id: 'bald', label: 'Bald Base' },
  { id: 'short', label: 'Short' },
  { id: 'curly', label: 'Curly Boy' },
  { id: 'spiky', label: 'Anime Spiky' },
  { id: 'bob', label: 'Bob Cut' },
  { id: 'long', label: 'Long' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'twintails', label: 'Twin Tails' },
];

export const EXPRESSION_OPTIONS: Array<{ id: ExpressionId; label: string }> = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'happy', label: 'Happy' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'wink', label: 'Wink' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'angry', label: 'Angry' },
  { id: 'shy', label: 'Shy' },
  { id: 'focus', label: 'Focus' },
];

export const HAND_POSE_OPTIONS: Array<{ id: HandPoseId; label: string }> = [
  { id: 'open', label: 'Open' },
  { id: 'relaxed', label: 'Relax' },
  { id: 'fist', label: 'Fist' },
  { id: 'point', label: 'Point' },
  { id: 'peace', label: 'Peace' },
  { id: 'grab', label: 'Grab' },
];

interface FingerRig {
  pivots: THREE.Group[]; // [index, middle, ring, pinky, thumb]
  side: 1 | -1;
}

export interface MannequinRig {
  root: THREE.Group;
  joints: Record<JointId, THREE.Group>;
  eyeBalls: THREE.Object3D[];
  eyeSockets: THREE.Group[];
  brows: THREE.Mesh[];
  mouthGroup: THREE.Group;
  mouthNeutral: THREE.Mesh;
  mouthSmile: THREE.Mesh;
  mouthOpen: THREE.Mesh;
  blushMeshes: THREE.Mesh[];
  leftHand: FingerRig;
  rightHand: FingerRig;
  hairGroups: Record<HairStyleId, THREE.Group>;
  pickables: THREE.Mesh[];
  wireframeLines: THREE.LineSegments[];
  outlineMeshes: THREE.Mesh[];
  bodyMaterial: THREE.MeshStandardMaterial;
  jointMaterial: THREE.MeshStandardMaterial;
  hairMaterial: THREE.MeshStandardMaterial;
  wireMaterial: THREE.LineBasicMaterial;
  outlineMaterial: THREE.MeshBasicMaterial;
  blushMaterial: THREE.MeshBasicMaterial;
  textures: THREE.Texture[];
  archetype: ArchetypeSpec;
  basePelvisY: number;
  baseHeadScale: number;
  baseEyeScale: number;
  dispose: () => void;
}

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  flattenBack?: number;
}

function createLoftedGeometry(
  rings: LoftRing[],
  radialSegs = 20,
  wireMaterial?: THREE.LineBasicMaterial,
  closeTop = false,
  closeBottom = false
): { geometry: THREE.BufferGeometry; wire?: THREE.LineSegments } {
  const numRings = rings.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const linePositions: number[] = [];

  const getRingPt = (ri: number, si: number): [number, number, number] => {
    const r = rings[ri];
    const theta = (si / radialSegs) * Math.PI * 2;
    const x = Math.cos(theta) * r.rx;
    let z = Math.sin(theta) * r.rz;
    if (r.flattenBack && z < 0) z *= 1 - r.flattenBack;
    return [(r.cx ?? 0) + x, r.y, (r.cz ?? 0) + z];
  };

  for (let ri = 0; ri < numRings; ri++) {
    const v = numRings > 1 ? ri / (numRings - 1) : 0;
    for (let si = 0; si <= radialSegs; si++) {
      const u = si / radialSegs;
      const [x, y, z] = getRingPt(ri, si);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let ri = 0; ri < numRings - 1; ri++) {
    for (let si = 0; si < radialSegs; si++) {
      const a = ri * cols + si;
      const b = a + 1;
      const c = (ri + 1) * cols + si;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  if (wireMaterial) {
    const segStep = radialSegs >= 24 ? 2 : 1;
    for (let ri = 0; ri < numRings; ri++) {
      for (let si = 0; si < radialSegs; si++) {
        const [x0, y0, z0] = getRingPt(ri, si);
        const [x1, y1, z1] = getRingPt(ri, si + 1);
        linePositions.push(x0, y0, z0, x1, y1, z1);
      }
    }
    for (let si = 0; si < radialSegs; si += segStep) {
      for (let ri = 0; ri < numRings - 1; ri++) {
        const [x0, y0, z0] = getRingPt(ri, si);
        const [x1, y1, z1] = getRingPt(ri + 1, si);
        linePositions.push(x0, y0, z0, x1, y1, z1);
      }
    }
  }

  if (closeBottom) {
    const cIdx = positions.length / 3;
    const r0 = rings[0];
    positions.push(r0.cx ?? 0, r0.y, r0.cz ?? 0);
    uvs.push(0.5, 0);
    for (let si = 0; si < radialSegs; si++) {
      indices.push(cIdx, si, si + 1);
    }
  }
  if (closeTop) {
    const cIdx = positions.length / 3;
    const rn = rings[numRings - 1];
    const base = (numRings - 1) * cols;
    positions.push(rn.cx ?? 0, rn.y, rn.cz ?? 0);
    uvs.push(0.5, 1);
    for (let si = 0; si < radialSegs; si++) {
      indices.push(cIdx, base + si + 1, base + si);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  let wire: THREE.LineSegments | undefined;
  if (wireMaterial) {
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    wire = new THREE.LineSegments(lg, wireMaterial);
  }
  return { geometry, wire };
}

/** Creates an inflated BackSide copy of a geometry for crisp manga/sketch ink outlines */
function createOutlineGeometry(src: THREE.BufferGeometry, thickness = 0.0055): THREE.BufferGeometry {
  const geo = src.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  if (norm) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) + norm.getX(i) * thickness,
        pos.getY(i) + norm.getY(i) * thickness,
        pos.getZ(i) + norm.getZ(i) * thickness
      );
    }
    pos.needsUpdate = true;
  }
  return geo;
}

function createProceduralFinishTexture(
  finish: MannequinFinishId,
  baseHex: number,
  maxAniso: number
): THREE.CanvasTexture | null {
  if (finish === 'sketch' || finish === 'porcelain') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = finish === 'sketch' ? '#ffffff' : '#f7f4f0';
    ctx.fillRect(0, 0, 256, 256);
    if (finish === 'sketch') {
      // Very subtle paper grain
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.012)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  if (finish === 'topology') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#cdd1d8';
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  if (finish === 'clay') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = `#${base.getHexString()}`;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3600; i++) {
      const v = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},0.016)`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  if (finish === 'wood') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#c89b6e';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 2) {
      const wave = Math.sin(y * 0.045) * 14 + Math.sin(y * 0.17) * 5;
      const alpha = 0.06 + (Math.sin(y * 0.11 + wave * 0.03) * 0.5 + 0.5) * 0.12;
      ctx.fillStyle = `rgba(98, 56, 28, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, y, 512, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // Loomis construction lines
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(30, 64, 175, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBlushTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
  g.addColorStop(0, 'rgba(235, 118, 128, 0.52)');
  g.addColorStop(1, 'rgba(235, 118, 128, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function tagPickable(obj: THREE.Object3D, jointId: JointId, pickables: THREE.Mesh[]) {
  if (obj instanceof THREE.Mesh) {
    obj.userData.jointId = jointId;
    obj.castShadow = true;
    obj.receiveShadow = true;
    pickables.push(obj);
  }
}

export function buildAnatomyMannequin(
  archetypeId: AnatomyArchetypeId,
  finish: MannequinFinishId,
  maxAnisotropy = 4
): MannequinRig {
  const spec = ANATOMY_ARCHETYPES[archetypeId];
  const root = new THREE.Group();
  root.scale.setScalar(spec.heightScale);

  const pickables: THREE.Mesh[] = [];
  const eyeBalls: THREE.Object3D[] = [];
  const eyeSockets: THREE.Group[] = [];
  const brows: THREE.Mesh[] = [];
  const blushMeshes: THREE.Mesh[] = [];
  const wireframeLines: THREE.LineSegments[] = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const textures: THREE.Texture[] = [];

  const mainTex = createProceduralFinishTexture(finish, spec.baseColor, maxAnisotropy);
  if (mainTex) textures.push(mainTex);

  const isSketch = finish === 'sketch';
  const isWood = finish === 'wood';
  const isTopology = finish === 'topology';

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mainTex,
    roughness: isSketch ? 0.92 : isWood ? 0.56 : isTopology ? 0.72 : 0.64,
    metalness: 0.01,
  });

  const jointMaterial = isWood
    ? new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.52, metalness: 0.06 })
    : finish === 'loomis'
      ? new THREE.MeshStandardMaterial({ color: 0x3b6cc7, roughness: 0.48, metalness: 0.06 })
      : bodyMaterial;

  const hairMaterial = new THREE.MeshStandardMaterial({
    color: isSketch ? 0xf2f4f8 : isTopology ? 0x9aa2b0 : isWood ? 0x6e4526 : spec.hairColor,
    roughness: isSketch ? 0.9 : 0.68,
    metalness: 0.02,
  });

  const wireMaterial = new THREE.LineBasicMaterial({
    color: isTopology ? 0x1e293b : 0x2f3b52,
    transparent: true,
    opacity: isTopology ? 0.52 : 0.34,
  });

  const outlineMaterial = new THREE.MeshBasicMaterial({
    color: 0x1e2026,
    side: THREE.BackSide,
  });

  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshBasicMaterial({
    color: isSketch ? 0x181a20 : isTopology ? 0x475569 : spec.irisColor,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0c10 });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x15171d });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthMat = new THREE.MeshBasicMaterial({ color: isSketch ? 0x2b2d36 : 0x9c5a56 });

  const blushTex = createBlushTexture();
  textures.push(blushTex);
  const blushMaterial = new THREE.MeshBasicMaterial({
    map: blushTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const attachOutline = (mesh: THREE.Mesh, thickness = 0.0052) => {
    const outGeo = createOutlineGeometry(mesh.geometry, thickness);
    const outMesh = new THREE.Mesh(outGeo, outlineMaterial);
    outMesh.visible = isSketch;
    mesh.add(outMesh);
    outlineMeshes.push(outMesh);
  };

  const addLoftedMesh = (
    parent: THREE.Object3D,
    rings: LoftRing[],
    radialSegs: number,
    mat: THREE.Material,
    jointId: JointId,
    closeTop = false,
    closeBottom = false,
    outlineThick = 0.0052
  ): THREE.Mesh => {
    const { geometry, wire } = createLoftedGeometry(rings, radialSegs, wireMaterial, closeTop, closeBottom);
    const mesh = new THREE.Mesh(geometry, mat);
    parent.add(mesh);
    tagPickable(mesh, jointId, pickables);
    attachOutline(mesh, outlineThick);
    if (wire) {
      wire.visible = isTopology;
      mesh.add(wire);
      wireframeLines.push(wire);
    }
    return mesh;
  };

  const addSpherePart = (
    parent: THREE.Object3D,
    radius: number,
    mat: THREE.Material,
    jointId: JointId,
    segW = 16,
    segH = 14,
    outlineThick = 0.0046
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segW, segH), mat);
    parent.add(mesh);
    tagPickable(mesh, jointId, pickables);
    attachOutline(mesh, outlineThick);
    return mesh;
  };

  const joints = {} as Record<JointId, THREE.Group>;
  const makeJoint = (id: JointId): THREE.Group => {
    const g = new THREE.Group();
    g.name = `joint_${id}`;
    g.rotation.order = 'YXZ';
    joints[id] = g;
    return g;
  };

  // --- PELVIS / ROOT (smooth S-curve artist base matching attached sketch!) ---
  const footThickness = 0.056;
  const hipOffsetY = 0.052;
  const basePelvisY = spec.thighLen + spec.shinLen + footThickness + hipOffsetY;
  const pelvis = makeJoint('pelvis');
  pelvis.position.set(0, basePelvisY, 0);
  root.add(pelvis);

  const sc = spec.spineCurve;
  addLoftedMesh(
    pelvis,
    [
      { y: -0.068, rx: spec.hipWidth * 0.72, rz: spec.hipDepth * 0.78, cz: -sc * 0.8 },
      { y: -0.025, rx: spec.hipWidth * 0.98, rz: spec.hipDepth * 1.02, cz: -sc * 1.05 }, // soft rounded glutes in side profile!
      { y: 0.024, rx: spec.hipWidth * 1.0, rz: spec.hipDepth * 0.98, cz: -sc * 0.55 },
      { y: 0.072, rx: spec.hipWidth * 0.88, rz: spec.hipDepth * 0.86, cz: 0.004 },
      { y: 0.112, rx: spec.waistWidth * 0.94, rz: spec.waistDepth * 0.94, cz: sc * 0.55 },
    ],
    22,
    bodyMaterial,
    'pelvis',
    false,
    true,
    0.0056
  );

  // --- WAIST / ABDOMEN (graceful arched lower back curve) ---
  const waist = makeJoint('waist');
  waist.position.set(0, 0.102, sc * 0.5);
  pelvis.add(waist);

  const abdomenLen = spec.torsoLen * 0.36;
  addLoftedMesh(
    waist,
    [
      { y: -0.018, rx: spec.waistWidth * 0.96, rz: spec.waistDepth * 0.94, cz: 0.0 },
      { y: abdomenLen * 0.4, rx: spec.waistWidth * 0.9, rz: spec.waistDepth * 0.9, cz: sc * 0.55 },
      { y: abdomenLen * 0.78, rx: spec.waistWidth * 1.0, rz: spec.waistDepth * 0.96, cz: sc * 0.3 },
      { y: abdomenLen + 0.016, rx: spec.chestWidth * 0.88, rz: spec.chestDepth * 0.88, cz: -sc * 0.1 },
    ],
    22,
    bodyMaterial,
    'waist',
    false,
    false,
    0.0052
  );

  // --- CHEST / RIBCAGE ---
  const chest = makeJoint('chest');
  chest.position.set(0, abdomenLen, -sc * 0.12);
  chest.rotation.x = THREE.MathUtils.degToRad(spec.defaultHunchX);
  waist.add(chest);

  const ribH = spec.torsoLen * 0.65;
  addLoftedMesh(
    chest,
    [
      { y: -0.014, rx: spec.chestWidth * 0.88, rz: spec.chestDepth * 0.88, cz: 0.002 },
      { y: ribH * 0.28, rx: spec.chestWidth * 0.98, rz: spec.chestDepth * 0.96, cz: 0.006 },
      { y: ribH * 0.58, rx: spec.chestWidth * 1.06, rz: spec.chestDepth * 1.0 + spec.chestContour * 0.4, cz: 0.008, flattenBack: 0.12 },
      { y: ribH * 0.84, rx: spec.shoulderWidth * 0.94, rz: spec.chestDepth * 0.76, cz: -0.004, flattenBack: 0.08 },
      { y: ribH * 0.97, rx: spec.shoulderWidth * 0.52, rz: spec.chestDepth * 0.52, cz: -0.008 },
      { y: ribH * 1.03, rx: 0.044 * spec.headScale * 0.86, rz: 0.044 * spec.headScale * 0.86, cz: -0.008 },
    ],
    22,
    bodyMaterial,
    'chest',
    true,
    false,
    0.0054
  );

  if (spec.chestContour > 0.012) {
    for (const side of [-1, 1]) {
      const contour = addSpherePart(chest, 1, bodyMaterial, 'chest', 16, 12, 0.004);
      contour.scale.set(
        spec.chestWidth * (archetypeId === 'female' ? 0.45 : 0.43),
        spec.chestWidth * (archetypeId === 'female' ? 0.37 : 0.28),
        spec.chestDepth * 0.4 + spec.chestContour
      );
      contour.position.set(side * spec.chestWidth * 0.38, ribH * 0.58, spec.chestDepth * 0.52);
    }
  }

  // --- NECK & HEAD (exact cute rounded skull & side profile from attached sketch!) ---
  const neck = makeJoint('neck');
  neck.position.set(0, ribH * 0.99, -0.006);
  chest.add(neck);

  const hs = spec.headScale;
  const neckR = 0.036 * Math.max(0.95, hs * 0.88);
  addLoftedMesh(
    neck,
    [
      { y: -0.015, rx: neckR * 1.18, rz: neckR * 1.12, cz: 0 },
      { y: spec.neckLen * 0.5, rx: neckR, rz: neckR * 1.02, cz: 0.004 },
      { y: spec.neckLen * 1.12, rx: neckR * 1.04, rz: neckR * 1.06, cz: 0.008 },
    ],
    14,
    bodyMaterial,
    'neck',
    false,
    false,
    0.0042
  );

  const head = makeJoint('head');
  head.position.set(0, spec.neckLen * 0.9, 0.008);
  neck.add(head);

  // Build head geometry normalized at radius 1.0 so live headScale slider works cleanly!
  const headUnit = new THREE.Group();
  headUnit.scale.setScalar(hs);
  head.add(headUnit);
  // Store reference on head userData for live proportion scaling
  head.userData.headUnit = headUnit;

  // Rounded anime skull + soft tapered cheeks + cute chin
  addLoftedMesh(
    headUnit,
    [
      { y: 0.012, rx: 0.022, rz: 0.028, cz: 0.05 }, // delicate rounded chin
      { y: 0.036, rx: 0.06, rz: 0.072, cz: 0.026 }, // lower jaw
      { y: 0.078, rx: 0.095, rz: 0.098, cz: 0.01 }, // full soft cheeks
      { y: 0.128, rx: 0.104, rz: 0.109, cz: -0.004 }, // brow / temples
      { y: 0.178, rx: 0.102, rz: 0.107, cz: -0.012 }, // rounded forehead
      { y: 0.214, rx: 0.08, rz: 0.086, cz: -0.014 }, // crown curve
      { y: 0.236, rx: 0.038, rz: 0.044, cz: -0.014 }, // smooth apex
    ],
    24,
    bodyMaterial,
    'head',
    true,
    true,
    0.0046
  );

  // Cute tiny upturned anime button nose (distinct in side profile matching the sketch!)
  const nose = addSpherePart(headUnit, 0.012, bodyMaterial, 'head', 10, 8, 0.0028);
  nose.scale.set(0.85, 0.72, 1.35);
  nose.position.set(0, 0.078, 0.104);

  // Cute rounded low-mid ears matching sketch
  for (const side of [-1, 1]) {
    const ear = addSpherePart(headUnit, 0.026, bodyMaterial, 'head', 14, 12, 0.0038);
    ear.scale.set(0.46, 1.08, 0.78);
    ear.position.set(side * 0.102, 0.096, -0.008);
    ear.rotation.z = side * -0.16;
  }

  // Soft cheek blush planes (driven by expression presets!)
  for (const side of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.03), blushMaterial);
    blush.position.set(side * 0.056, 0.072, 0.088);
    blush.rotation.y = side * 0.56;
    blush.rotation.x = -0.08;
    headUnit.add(blush);
    blushMeshes.push(blush);
  }

  // --- EXPRESSIVE ANIME / STYLIZED EYES (matching attached sketch!) ---
  const eyesGroup = makeJoint('eyes');
  eyesGroup.position.set(0, 0.104, 0.084);
  headUnit.add(eyesGroup);
  const er = spec.eyeRatio;

  for (const side of [-1, 1]) {
    const socket = new THREE.Group();
    socket.position.set(side * 0.04, 0, 0.006);

    const eyeCore = new THREE.Group();
    if (spec.animeEyes) {
      // Flat curved oval anime eye + dark glossy iris + thick upper lash arc + white catchlights!
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.02 * er, 14, 12), eyeWhiteMat);
      sclera.scale.set(0.95, 1.18, 0.42);
      eyeCore.add(sclera);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0155 * er, 14, 12), irisMat);
      iris.scale.set(0.94, 1.18, 0.4);
      iris.position.set(0, -0.001, 0.005);
      eyeCore.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0085 * er, 10, 8), pupilMat);
      pupil.scale.set(0.95, 1.15, 0.4);
      pupil.position.set(0, -0.001, 0.004);
      iris.add(pupil);

      const glintTop = new THREE.Mesh(new THREE.SphereGeometry(0.0042 * er, 8, 6), catchlightMat);
      glintTop.position.set(-0.005 * er, 0.006 * er, 0.0052);
      iris.add(glintTop);

      const glintLow = new THREE.Mesh(new THREE.SphereGeometry(0.0022 * er, 6, 6), catchlightMat);
      glintLow.position.set(0.0048 * er, -0.006 * er, 0.005);
      iris.add(glintLow);

      // Thick curved upper lash line matching sketch
      const lash = new THREE.Mesh(
        new THREE.TorusGeometry(0.0185 * er, 0.0034 * er, 6, 16, Math.PI * 0.85),
        lashMat
      );
      lash.rotation.z = Math.PI * 0.08;
      lash.scale.set(1.06, 0.72, 0.65);
      lash.position.set(0, 0.01 * er, 0.009);
      eyeCore.add(lash);
    } else {
      const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0165 * er, 14, 12), eyeWhiteMat);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0105 * er, 12, 10), irisMat);
      iris.scale.set(1, 1, 0.45);
      iris.position.set(0, 0, 0.012 * er);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.006 * er, 10, 8), pupilMat);
      pupil.position.set(0, 0, 0.0036 * er);
      iris.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0028 * er, 8, 6), catchlightMat);
      glint.position.set(0.0036 * er, 0.0038 * er, 0.0045 * er);
      iris.add(glint);
      eyeball.add(iris);
      eyeCore.add(eyeball);
    }

    socket.add(eyeCore);
    socket.rotation.y = side * 0.24;
    eyesGroup.add(socket);
    eyeSockets.push(socket);
    eyeBalls.push(eyeCore);
    tagPickable(socket.children[0].children[0], 'eyes', pickables);
  }

  // Expressive eyebrows hovering gently above eyes
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.022, 4, 8), lashMat);
    brow.rotation.z = Math.PI / 2 + side * -0.06;
    brow.position.set(side * 0.04, 0.144, 0.095);
    brow.rotation.y = side * 0.22;
    headUnit.add(brow);
    brows.push(brow);
    tagPickable(brow, 'head', pickables);
  }

  // --- MOUTH / JAW (switchable expression shapes!) ---
  const jaw = makeJoint('jaw');
  jaw.position.set(0, 0.056, 0.088);
  headUnit.add(jaw);

  const mouthGroup = new THREE.Group();
  jaw.add(mouthGroup);

  const mouthNeutral = new THREE.Mesh(new THREE.CapsuleGeometry(0.0034, 0.012, 4, 8), mouthMat);
  mouthNeutral.rotation.z = Math.PI / 2;
  mouthGroup.add(mouthNeutral);
  tagPickable(mouthNeutral, 'jaw', pickables);

  const mouthSmile = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0032, 6, 16, Math.PI * 0.78), mouthMat);
  mouthSmile.rotation.z = Math.PI * 1.11;
  mouthSmile.position.set(0, 0.008, 0);
  mouthSmile.visible = false;
  mouthGroup.add(mouthSmile);

  const mouthOpen = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), mouthMat);
  mouthOpen.scale.set(1.05, 1.15, 0.35);
  mouthOpen.visible = false;
  mouthGroup.add(mouthOpen);

  // --- INTERCHANGEABLE SCULPTED HAIR STYLES ---
  const hairGroups = {} as Record<HairStyleId, THREE.Group>;
  const makeHairGroup = (id: HairStyleId): THREE.Group => {
    const g = new THREE.Group();
    g.visible = false;
    headUnit.add(g);
    hairGroups[id] = g;
    return g;
  };

  const addHairCap = (parent: THREE.Object3D) => {
    const cap = addSpherePart(parent, 0.114, hairMaterial, 'head', 22, 16, 0.0042);
    cap.scale.set(0.95, 1.05, 1.02);
    cap.position.set(0, 0.136, -0.012);
    return cap;
  };

  makeHairGroup('bald'); // Empty — exact clean bald anime base from sketch!

  const hShort = makeHairGroup('short');
  addHairCap(hShort);
  const sWave = addSpherePart(hShort, 0.06, hairMaterial, 'head', 14, 10, 0.004);
  sWave.scale.set(1.45, 0.55, 0.68);
  sWave.position.set(0.006, 0.2, 0.064);
  sWave.rotation.z = -0.14;
  const sNape = addSpherePart(hShort, 0.085, hairMaterial, 'head', 14, 10, 0.004);
  sNape.scale.set(1.02, 0.85, 0.72);
  sNape.position.set(0, 0.112, -0.062);

  const hCurly = makeHairGroup('curly');
  addHairCap(hCurly);
  const curls: Array<[number, number, number, number]> = [
    [0, 0.236, 0.02, 0.044], [-0.048, 0.228, 0.036, 0.04], [0.048, 0.226, 0.03, 0.042],
    [-0.076, 0.198, 0.016, 0.038], [0.078, 0.194, 0.016, 0.036],
    [0, 0.214, -0.056, 0.046], [-0.062, 0.186, -0.066, 0.042], [0.062, 0.186, -0.066, 0.042],
    [-0.08, 0.14, -0.074, 0.038], [0.08, 0.14, -0.074, 0.038],
    [0, 0.132, -0.088, 0.042], [-0.026, 0.206, 0.072, 0.034], [0.038, 0.21, 0.068, 0.032],
  ];
  for (const [cx, cy, cz, cr] of curls) {
    const c = addSpherePart(hCurly, cr, hairMaterial, 'head', 12, 10, 0.0036);
    c.position.set(cx, cy, cz);
  }

  const hSpiky = makeHairGroup('spiky');
  addHairCap(hSpiky);
  const spikes: Array<[number, number, number, number, number, number]> = [
    [0, 0.255, 0.035, 0.45, 0, 0],
    [-0.058, 0.238, 0.03, 0.35, 0, 0.55],
    [0.058, 0.238, 0.03, 0.35, 0, -0.55],
    [-0.082, 0.19, 0.005, 0.15, 0, 1.05],
    [0.082, 0.19, 0.005, 0.15, 0, -1.05],
    [0, 0.245, -0.055, -0.65, 0, 0],
    [-0.055, 0.22, -0.06, -0.55, 0, 0.55],
    [0.055, 0.22, -0.06, -0.55, 0, -0.55],
  ];
  for (const [sx, sy, sz, rx, ry, rz] of spikes) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.115, 8), hairMaterial);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(rx, ry, rz);
    hSpiky.add(sp);
    tagPickable(sp, 'head', pickables);
    attachOutline(sp, 0.0036);
  }

  const hBob = makeHairGroup('bob');
  addHairCap(hBob);
  addLoftedMesh(
    hBob,
    [
      { y: 0.04, rx: 0.132, rz: 0.104, cz: -0.034 },
      { y: 0.086, rx: 0.118, rz: 0.098, cz: -0.028 },
      { y: 0.15, rx: 0.112, rz: 0.096, cz: -0.022 },
      { y: 0.2, rx: 0.096, rz: 0.088, cz: -0.016 },
    ],
    20,
    hairMaterial,
    'head',
    true,
    true,
    0.0042
  );
  const bobBangs = addSpherePart(hBob, 0.072, hairMaterial, 'head', 16, 12, 0.004);
  bobBangs.scale.set(1.28, 0.48, 0.58);
  bobBangs.position.set(0, 0.184, 0.082);

  const hLong = makeHairGroup('long');
  addHairCap(hLong);
  addLoftedMesh(
    hLong,
    [
      { y: -0.16, rx: 0.125, rz: 0.068, cz: -0.066 },
      { y: -0.02, rx: 0.114, rz: 0.074, cz: -0.062 },
      { y: 0.09, rx: 0.108, rz: 0.078, cz: -0.048 },
      { y: 0.16, rx: 0.1, rz: 0.082, cz: -0.026 },
    ],
    18,
    hairMaterial,
    'head',
    true,
    true,
    0.0042
  );
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.21, 6, 10), hairMaterial);
    lock.position.set(side * 0.092, 0.036, 0.028);
    lock.rotation.z = side * -0.1;
    lock.rotation.x = 0.08;
    hLong.add(lock);
    tagPickable(lock, 'head', pickables);
    attachOutline(lock, 0.0038);
  }
  const lBang = addSpherePart(hLong, 0.066, hairMaterial, 'head', 14, 10, 0.0038);
  lBang.scale.set(1.3, 0.45, 0.55);
  lBang.position.set(-0.026, 0.186, 0.082);
  lBang.rotation.z = 0.22;

  const hPony = makeHairGroup('ponytail');
  addHairCap(hPony);
  const pBang = addSpherePart(hPony, 0.068, hairMaterial, 'head', 14, 10, 0.0038);
  pBang.scale.set(1.26, 0.46, 0.58);
  pBang.position.set(0, 0.186, 0.08);
  const pTail = new THREE.Mesh(
    createLoftedGeometry([
      { y: -0.22, rx: 0.022, rz: 0.022, cz: -0.165 },
      { y: -0.09, rx: 0.052, rz: 0.048, cz: -0.155 },
      { y: 0.04, rx: 0.046, rz: 0.042, cz: -0.132 },
      { y: 0.11, rx: 0.026, rz: 0.026, cz: -0.105 },
    ], 14, undefined, true, true).geometry,
    hairMaterial
  );
  pTail.position.set(0, 0.12, -0.01);
  hPony.add(pTail);
  tagPickable(pTail, 'head', pickables);
  attachOutline(pTail, 0.004);

  const hTwin = makeHairGroup('twintails');
  addHairCap(hTwin);
  const tBang = addSpherePart(hTwin, 0.068, hairMaterial, 'head', 14, 10, 0.0038);
  tBang.scale.set(1.26, 0.46, 0.58);
  tBang.position.set(0, 0.186, 0.08);
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(
      createLoftedGeometry([
        { y: -0.2, rx: 0.024, rz: 0.024, cx: side * 0.17 },
        { y: -0.07, rx: 0.046, rz: 0.042, cx: side * 0.155 },
        { y: 0.06, rx: 0.036, rz: 0.034, cx: side * 0.132 },
        { y: 0.12, rx: 0.022, rz: 0.022, cx: side * 0.105 },
      ], 12, undefined, true, true).geometry,
      hairMaterial
    );
    tail.position.set(0, 0.1, -0.02);
    hTwin.add(tail);
    tagPickable(tail, 'head', pickables);
    attachOutline(tail, 0.0038);
  }

  hairGroups[spec.defaultHair].visible = true;

  // --- SCULPTED SLENDER ARMS + ARTICULATED 5-FINGER HANDS (matching sketch!) ---
  const buildArm = (isLeft: boolean): FingerRig => {
    const side: 1 | -1 = isLeft ? 1 : -1;
    const sId: JointId = isLeft ? 'leftShoulder' : 'rightShoulder';
    const eId: JointId = isLeft ? 'leftElbow' : 'rightElbow';
    const wId: JointId = isLeft ? 'leftWrist' : 'rightWrist';

    const shoulder = makeJoint(sId);
    shoulder.position.set(side * spec.shoulderWidth, ribH * 0.85, -0.004);
    chest.add(shoulder);

    addSpherePart(shoulder, spec.armThickness * 1.05, bodyMaterial, sId, 16, 14, 0.0044);

    addLoftedMesh(
      shoulder,
      [
        { y: -spec.upperArmLen, rx: spec.armThickness * 0.74, rz: spec.armThickness * 0.72 },
        { y: -spec.upperArmLen * 0.72, rx: spec.armThickness * 0.86, rz: spec.armThickness * 0.84 },
        { y: -spec.upperArmLen * 0.34, rx: spec.armThickness * 0.96, rz: spec.armThickness * 0.96 },
        { y: -spec.upperArmLen * 0.08, rx: spec.armThickness * 1.02, rz: spec.armThickness * 0.98 },
        { y: 0.005, rx: spec.armThickness * 0.95, rz: spec.armThickness * 0.92 },
      ],
      16,
      bodyMaterial,
      sId,
      false,
      false,
      0.0046
    );

    const elbow = makeJoint(eId);
    elbow.position.set(0, -spec.upperArmLen, 0);
    shoulder.add(elbow);

    addSpherePart(elbow, spec.armThickness * 0.74, jointMaterial, eId, 14, 12, 0.0042);

    addLoftedMesh(
      elbow,
      [
        { y: -spec.forearmLen, rx: spec.armThickness * 0.54, rz: spec.armThickness * 0.48 },
        { y: -spec.forearmLen * 0.68, rx: spec.armThickness * 0.64, rz: spec.armThickness * 0.6 },
        { y: -spec.forearmLen * 0.28, rx: spec.armThickness * 0.84, rz: spec.armThickness * 0.82 },
        { y: -spec.forearmLen * 0.06, rx: spec.armThickness * 0.78, rz: spec.armThickness * 0.76 },
        { y: 0.005, rx: spec.armThickness * 0.72, rz: spec.armThickness * 0.7 },
      ],
      16,
      bodyMaterial,
      eId,
      false,
      false,
      0.0044
    );

    const wrist = makeJoint(wId);
    wrist.position.set(0, -spec.forearmLen, 0);
    elbow.add(wrist);

    addSpherePart(wrist, spec.armThickness * 0.48, jointMaterial, wId, 10, 10, 0.0036);

    const hsHand = Math.max(0.84, Math.min(1.06, spec.armThickness / 0.036));
    const pW = spec.armThickness * 0.78;
    addLoftedMesh(
      wrist,
      [
        { y: -0.072 * hsHand, rx: pW * 1.12, rz: pW * 0.3, cz: 0.002 * hsHand },
        { y: -0.04 * hsHand, rx: pW * 1.02, rz: pW * 0.36 },
        { y: 0, rx: pW * 0.7, rz: pW * 0.4 },
      ],
      12,
      bodyMaterial,
      wId,
      true,
      true,
      0.0036
    );

    // 4 articulated slender fingers + thumb pivot groups for live Hand Pose presets!
    const fingerSpecs: Array<[number, number, number, number]> = [
      [-side * 0.02, 0.056, 0.006, -0.1],
      [-side * 0.006, 0.064, 0.0062, -0.02],
      [side * 0.008, 0.058, 0.0058, 0.05],
      [side * 0.02, 0.046, 0.0052, 0.14],
    ];
    const pivots: THREE.Group[] = [];
    for (const [fx, fLen, fRad, spreadZ] of fingerSpecs) {
      const fp = new THREE.Group();
      fp.position.set(fx * hsHand, -0.072 * hsHand, 0.004 * hsHand);
      fp.rotation.z = side * spreadZ;
      wrist.add(fp);

      const fMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(fRad * hsHand, fLen * hsHand, 5, 8),
        bodyMaterial
      );
      fMesh.position.set(0, -fLen * 0.5 * hsHand, 0);
      fp.add(fMesh);
      tagPickable(fMesh, wId, pickables);
      attachOutline(fMesh, 0.0028);
      pivots.push(fp);
    }

    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.029 * hsHand, -0.036 * hsHand, 0.01 * hsHand);
    wrist.add(thumbPivot);
    const thumb = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0068 * hsHand, 0.042 * hsHand, 5, 8),
      bodyMaterial
    );
    thumb.position.set(-side * 0.008 * hsHand, -0.022 * hsHand, 0.004 * hsHand);
    thumb.rotation.z = side * -0.52;
    thumbPivot.add(thumb);
    tagPickable(thumb, wId, pickables);
    attachOutline(thumb, 0.0028);
    pivots.push(thumbPivot);

    return { pivots, side };
  };

  const leftHand = buildArm(true);
  const rightHand = buildArm(false);

  // --- SCULPTED SLENDER LEGS + NEAT GROUNDED FEET (matching sketch!) ---
  const buildLeg = (isLeft: boolean) => {
    const side = isLeft ? 1 : -1;
    const hId: JointId = isLeft ? 'leftHip' : 'rightHip';
    const kId: JointId = isLeft ? 'leftKnee' : 'rightKnee';
    const aId: JointId = isLeft ? 'leftAnkle' : 'rightAnkle';

    const hip = makeJoint(hId);
    hip.position.set(side * (spec.hipWidth * 0.54), -hipOffsetY, 0);
    pelvis.add(hip);

    addSpherePart(hip, spec.thighThickness * 0.94, bodyMaterial, hId, 16, 14, 0.0048);

    addLoftedMesh(
      hip,
      [
        { y: -spec.thighLen, rx: spec.thighThickness * 0.62, rz: spec.thighThickness * 0.64, cz: 0.004 },
        { y: -spec.thighLen * 0.72, rx: spec.thighThickness * 0.78, rz: spec.thighThickness * 0.8, cz: 0.006 },
        { y: -spec.thighLen * 0.34, rx: spec.thighThickness * 0.96, rz: spec.thighThickness * 0.98, cz: 0.004 },
        { y: -spec.thighLen * 0.08, rx: spec.thighThickness * 1.04, rz: spec.thighThickness * 1.06, cz: -0.006 },
        { y: 0.012, rx: spec.thighThickness * 0.94, rz: spec.thighThickness * 0.96, cz: -0.008 },
      ],
      18,
      bodyMaterial,
      hId,
      false,
      false,
      0.0052
    );

    const knee = makeJoint(kId);
    knee.position.set(0, -spec.thighLen, 0.004);
    hip.add(knee);

    addSpherePart(knee, spec.thighThickness * 0.62, jointMaterial, kId, 14, 12, 0.0044);

    addLoftedMesh(
      knee,
      [
        { y: -spec.shinLen, rx: spec.calfThickness * 0.54, rz: spec.calfThickness * 0.56, cz: -0.006 },
        { y: -spec.shinLen * 0.72, rx: spec.calfThickness * 0.72, rz: spec.calfThickness * 0.76, cz: -0.01 },
        { y: -spec.shinLen * 0.3, rx: spec.calfThickness * 1.02, rz: spec.calfThickness * 1.08, cz: -0.016 },
        { y: -spec.shinLen * 0.08, rx: spec.calfThickness * 0.96, rz: spec.calfThickness * 0.98, cz: -0.002 },
        { y: 0.006, rx: spec.calfThickness * 0.88, rz: spec.calfThickness * 0.9, cz: 0 },
      ],
      18,
      bodyMaterial,
      kId,
      false,
      false,
      0.005
    );

    const ankle = makeJoint(aId);
    ankle.position.set(0, -spec.shinLen, -0.006);
    knee.add(ankle);

    addSpherePart(ankle, spec.calfThickness * 0.52, jointMaterial, aId, 12, 10, 0.004);

    addLoftedMesh(
      ankle,
      [
        { y: -0.054, rx: 0.036, rz: 0.036, cz: 0.0 },
        { y: -0.032, rx: 0.038, rz: 0.04, cz: 0.016 },
        { y: -0.008, rx: 0.03, rz: 0.032, cz: 0.004 },
      ],
      14,
      bodyMaterial,
      aId,
      true,
      true,
      0.0042
    );

    addLoftedMesh(
      ankle,
      [
        { y: -0.056, rx: 0.039, rz: spec.footLen * 0.38, cz: spec.footLen * 0.42 },
        { y: -0.038, rx: 0.036, rz: spec.footLen * 0.34, cz: spec.footLen * 0.4 },
        { y: -0.02, rx: 0.028, rz: spec.footLen * 0.22, cz: spec.footLen * 0.28 },
      ],
      14,
      bodyMaterial,
      aId,
      true,
      true,
      0.0042
    );
  };

  buildLeg(true);
  buildLeg(false);

  const dispose = () => {
    const seenGeo = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (!seenGeo.has(obj.geometry)) {
          seenGeo.add(obj.geometry);
          obj.geometry.dispose();
        }
      }
    });
    bodyMaterial.dispose();
    if (jointMaterial !== bodyMaterial) jointMaterial.dispose();
    hairMaterial.dispose();
    wireMaterial.dispose();
    outlineMaterial.dispose();
    eyeWhiteMat.dispose();
    irisMat.dispose();
    pupilMat.dispose();
    lashMat.dispose();
    catchlightMat.dispose();
    mouthMat.dispose();
    blushMaterial.dispose();
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    joints,
    eyeBalls,
    eyeSockets,
    brows,
    mouthGroup,
    mouthNeutral,
    mouthSmile,
    mouthOpen,
    blushMeshes,
    leftHand,
    rightHand,
    hairGroups,
    pickables,
    wireframeLines,
    outlineMeshes,
    bodyMaterial,
    jointMaterial,
    hairMaterial,
    wireMaterial,
    outlineMaterial,
    blushMaterial,
    textures,
    archetype: spec,
    basePelvisY,
    baseHeadScale: spec.headScale,
    baseEyeScale: 1.0,
    dispose,
  };
}

export function setWireframeOverlay(rig: MannequinRig, visible: boolean) {
  for (const line of rig.wireframeLines) line.visible = visible;
}

export function setOutlineOverlay(rig: MannequinRig, visible: boolean) {
  for (const mesh of rig.outlineMeshes) mesh.visible = visible;
}

export function setHairStyle(rig: MannequinRig, style: HairStyleId) {
  for (const [id, grp] of Object.entries(rig.hairGroups)) {
    grp.visible = id === style;
  }
}

export function applyExpression(rig: MannequinRig, expr: ExpressionId) {
  // Reset defaults
  rig.eyeSockets.forEach((s) => s.scale.set(1, 1, 1));
  rig.brows.forEach((b, idx) => {
    const side = idx === 0 ? -1 : 1;
    b.position.y = 0.144;
    b.rotation.z = Math.PI / 2 + side * -0.06;
  });
  rig.mouthNeutral.visible = false;
  rig.mouthSmile.visible = false;
  rig.mouthOpen.visible = false;
  rig.mouthOpen.scale.set(1.05, 1.15, 0.35);
  rig.blushMaterial.opacity = 0;

  switch (expr) {
    case 'neutral':
      rig.mouthNeutral.visible = true;
      break;
    case 'happy':
      rig.mouthSmile.visible = true;
      rig.eyeSockets.forEach((s) => s.scale.set(1.02, 0.85, 1));
      rig.brows.forEach((b) => (b.position.y = 0.15));
      rig.blushMaterial.opacity = 0.65;
      break;
    case 'surprised':
      rig.mouthOpen.visible = true;
      rig.mouthOpen.scale.set(1.15, 1.45, 0.35);
      rig.eyeSockets.forEach((s) => s.scale.set(1.06, 1.14, 1));
      rig.brows.forEach((b) => (b.position.y = 0.158));
      break;
    case 'wink':
      rig.mouthSmile.visible = true;
      rig.eyeSockets[1].scale.set(1.08, 0.16, 1);
      rig.brows[1].position.y = 0.136;
      rig.blushMaterial.opacity = 0.55;
      break;
    case 'sleepy':
      rig.mouthNeutral.visible = true;
      rig.eyeSockets.forEach((s) => s.scale.set(1.04, 0.42, 1));
      rig.brows.forEach((b) => (b.position.y = 0.138));
      break;
    case 'angry':
      rig.mouthOpen.visible = true;
      rig.mouthOpen.scale.set(1.2, 0.52, 0.35);
      rig.eyeSockets.forEach((s) => s.scale.set(1.0, 0.8, 1));
      rig.brows.forEach((b, idx) => {
        const side = idx === 0 ? -1 : 1;
        b.position.y = 0.136;
        b.rotation.z = Math.PI / 2 + side * 0.28;
      });
      break;
    case 'shy':
      rig.mouthNeutral.visible = true;
      rig.eyeSockets.forEach((s) => s.scale.set(1.0, 0.9, 1));
      rig.brows.forEach((b, idx) => {
        const side = idx === 0 ? -1 : 1;
        b.position.y = 0.148;
        b.rotation.z = Math.PI / 2 + side * -0.22;
      });
      rig.blushMaterial.opacity = 0.95;
      break;
    case 'focus':
      rig.mouthNeutral.visible = true;
      rig.eyeSockets.forEach((s) => s.scale.set(1.02, 0.72, 1));
      rig.brows.forEach((b, idx) => {
        const side = idx === 0 ? -1 : 1;
        b.position.y = 0.135;
        b.rotation.z = Math.PI / 2 + side * 0.16;
      });
      break;
  }
}

export function applyFaceCustomization(rig: MannequinRig, fc: FaceCustomization) {
  const openL = THREE.MathUtils.clamp(fc.eyeOpen, 0.12, 1.28);
  const openR = fc.winkRight ? 0.14 : openL;
  if (rig.eyeSockets[0]) rig.eyeSockets[0].scale.set(1.0, openL, 1.0);
  if (rig.eyeSockets[1]) rig.eyeSockets[1].scale.set(1.0, openR, 1.0);

  rig.brows.forEach((b, idx) => {
    const side = idx === 0 ? -1 : 1;
    const winkDrop = fc.winkRight && idx === 1 ? -0.008 : 0;
    b.position.y = 0.144 + fc.browHeight * 0.014 + winkDrop;
    b.rotation.z = Math.PI / 2 + side * (-0.06 - fc.browTilt * 0.34);
  });

  // Mouth shape: positive smile shows smile arc, strong negative shows open surprised mouth
  rig.mouthNeutral.visible = false;
  rig.mouthSmile.visible = false;
  rig.mouthOpen.visible = false;
  if (fc.smile > 0.25) {
    rig.mouthSmile.visible = true;
    const s = 0.72 + fc.smile * 0.45;
    rig.mouthSmile.scale.set(s, 0.75 + fc.smile * 0.35, 1);
  } else if (fc.smile < -0.35) {
    rig.mouthOpen.visible = true;
    const k = Math.min(1, Math.abs(fc.smile));
    rig.mouthOpen.scale.set(0.95 + k * 0.35, 0.65 + k * 0.85, 0.35);
  } else {
    rig.mouthNeutral.visible = true;
    rig.mouthNeutral.scale.set(0.85 + Math.abs(fc.smile) * 0.3, 1, 1);
  }

  // Blush softly on strong smiles or shy brow tilt
  rig.blushMaterial.opacity =
    fc.smile > 0.55 ? 0.55 : fc.browTilt > 0.45 && fc.smile > 0.05 ? 0.85 : 0;

  // Eye gaze target rotation
  const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(fc.gazeY, -24, 24));
  const yaw = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(fc.gazeX, -32, 32));
  for (const eye of rig.eyeBalls) {
    eye.rotation.set(pitch, yaw, 0);
  }
}

export function applyHandPose(hand: FingerRig, pose: HandPoseId) {
  const [idx, mid, ring, pinky, thumb] = hand.pivots;
  const s = hand.side;
  // Local rotation X bends fingers inward toward palm
  const cfg: Record<HandPoseId, [number, number, number, number, number]> = {
    open: [0.05, 0.06, 0.06, 0.08, 0.08],
    relaxed: [0.22, 0.3, 0.38, 0.46, 0.22],
    fist: [1.35, 1.42, 1.45, 1.48, 0.75],
    point: [0.04, 1.38, 1.42, 1.45, 0.65],
    peace: [0.05, 0.05, 1.38, 1.42, 0.7],
    grab: [0.85, 0.92, 0.96, 1.0, 0.58],
  };
  const [a, b, c, d, t] = cfg[pose];
  idx.rotation.x = a;
  mid.rotation.x = b;
  ring.rotation.x = c;
  pinky.rotation.x = d;
  thumb.rotation.x = t;
  thumb.rotation.z = pose === 'fist' || pose === 'grab' ? s * 0.28 : 0;
}

export function applyBodyProportions(rig: MannequinRig, p: BodyProportions) {
  const headUnit = rig.joints.head.userData.headUnit as THREE.Group | undefined;
  if (headUnit) {
    headUnit.scale.setScalar(rig.baseHeadScale * p.headScale);
  }
  const spec = rig.archetype;
  rig.joints.leftShoulder.position.x = spec.shoulderWidth * p.shoulderScale;
  rig.joints.rightShoulder.position.x = -spec.shoulderWidth * p.shoulderScale;
  rig.joints.waist.scale.set(p.buildScale, 1, p.buildScale);
  rig.joints.leftHip.scale.set(p.buildScale, p.legScale, p.buildScale);
  rig.joints.rightHip.scale.set(p.buildScale, p.legScale, p.buildScale);
  // Keep feet planted cleanly on floor as legs stretch/shorten!
  const legHeight = spec.thighLen + spec.shinLen;
  rig.joints.pelvis.position.y = rig.basePelvisY + legHeight * (p.legScale - 1);
  rig.eyeBalls.forEach((eb) => eb.scale.setScalar(p.eyeScale));
}

export function applyPoseToRig(rig: MannequinRig, pose: PoseEulerMap) {
  for (const meta of JOINT_LIST) {
    const g = rig.joints[meta.id];
    if (!g) continue;
    const deg = pose[meta.id] ?? [0, 0, 0];
    let rx = deg[0];
    if (meta.id === 'chest') rx += rig.archetype.defaultHunchX;
    if (meta.id === 'eyes') {
      const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[0], -28, 28));
      const yaw = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[1], -36, 36));
      for (const eye of rig.eyeBalls) {
        eye.rotation.set(pitch, yaw, 0);
      }
    } else {
      g.rotation.set(
        THREE.MathUtils.degToRad(THREE.MathUtils.clamp(rx, meta.minDeg[0], meta.maxDeg[0])),
        THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[1], meta.minDeg[1], meta.maxDeg[1])),
        THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[2], meta.minDeg[2], meta.maxDeg[2]))
      );
    }
  }
}

export function mirrorPose(pose: PoseEulerMap): PoseEulerMap {
  const out: PoseEulerMap = {};
  const swapPairs: Array<[JointId, JointId]> = [
    ['leftShoulder', 'rightShoulder'],
    ['leftElbow', 'rightElbow'],
    ['leftWrist', 'rightWrist'],
    ['leftHip', 'rightHip'],
    ['leftKnee', 'rightKnee'],
    ['leftAnkle', 'rightAnkle'],
  ];
  const handled = new Set<JointId>();
  for (const [l, r] of swapPairs) {
    const lv = pose[l] ?? [0, 0, 0];
    const rv = pose[r] ?? [0, 0, 0];
    out[l] = [rv[0], -rv[1], -rv[2]];
    out[r] = [lv[0], -lv[1], -lv[2]];
    handled.add(l);
    handled.add(r);
  }
  for (const meta of JOINT_LIST) {
    if (handled.has(meta.id)) continue;
    const v = pose[meta.id] ?? [0, 0, 0];
    out[meta.id] = [v[0], -v[1], -v[2]];
  }
  return out;
}
