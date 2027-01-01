import * as THREE from 'three';

export type GarmentCategory =
  | 'featured'
  | 'tee'
  | 'shirt'
  | 'outer'
  | 'ethnic'
  | 'dress'
  | 'bottom'
  | 'hero';

export type GarmentSilhouette =
  | 'offShoulderHalter'
  | 'offShoulderSlouch'
  | 'batwing'
  | 'boleroSet'
  | 'asymHoodie'
  | 'ruchedDolman'
  | 'graphicDrop'
  | 'croppedBoxy'
  | 'tank'
  | 'tee'
  | 'dropShoulder'
  | 'shirt'
  | 'hoodie'
  | 'jacket'
  | 'coat'
  | 'robe'
  | 'saree'
  | 'dress'
  | 'skirt'
  | 'pants'
  | 'shorts';

export type GarmentFabric =
  | 'cotton'
  | 'ribbed'
  | 'denim'
  | 'silk'
  | 'leather'
  | 'wool'
  | 'linen'
  | 'nylon'
  | 'velvet'
  | 'fleece';

export type GarmentPattern =
  | 'solid'
  | 'stripes'
  | 'plaid'
  | 'gradient'
  | 'graphic'
  | 'rib'
  | 'embroidered'
  | 'colorblock';

export type CollarStyle =
  | 'crew'
  | 'vneck'
  | 'scoop'
  | 'polo'
  | 'hood'
  | 'mandarin'
  | 'lapel'
  | 'cape'
  | 'boat'
  | 'offShoulder';

export type GarmentDecalType = 'catPatch' | 'streetGraphic' | 'minimalBadge';

export interface GarmentDef {
  id: string;
  name: string;
  category: GarmentCategory;
  silhouette: GarmentSilhouette;
  fabric: GarmentFabric;
  pattern: GarmentPattern;
  collar: CollarStyle;
  primaryColor: string;
  secondaryColor: string;
  trimColor: string;
  /** 0 = sleeveless/tank, 0.35 = short, 0.68 = 3/4, 1.0 = long */
  sleeveLen: number;
  /** 0 = waist/crop, 0.25 = hip, 0.62 = knee, 1.0 = ankle */
  hemLen: number;
  /** How loosely the lower garment flares & hangs under gravity (0..1) */
  gravityDrape: number;
  /** Optional fitted bottom trousers color for full-outfit presets */
  bottomColor?: string;
  /** Optional skirt/dress bottom override */
  hasBottom?: boolean;
  /** Optional shoulder pad/drop volume factor */
  shoulderEase: number;
  /** Optional local reference thumbnail image */
  previewImg?: string;
  /** Whether highlighted in Featured section */
  featured?: boolean;
  /** Optional chest/collar decal artwork */
  decalType?: GarmentDecalType;
  /** Optional bottom style override for featured sets */
  bottomStyle?: 'pants' | 'skirt' | 'shorts';
}

export const GARMENT_CATEGORIES: Array<{ id: GarmentCategory | 'all'; label: string }> = [
  { id: 'featured', label: 'Featured' },
  { id: 'all', label: 'All' },
  { id: 'tee', label: 'Genji / Tee' },
  { id: 'shirt', label: 'Knit / Tops' },
  { id: 'outer', label: 'Hoodie / Jackets' },
  { id: 'ethnic', label: 'Robe / Ethnic' },
  { id: 'dress', label: 'Dresses' },
  { id: 'bottom', label: 'Bottoms' },
  { id: 'hero', label: 'Uniform / Hero' },
];

type SeedTuple = [
  string, // name
  GarmentSilhouette,
  GarmentFabric,
  GarmentPattern,
  CollarStyle,
  string, // primary
  string, // secondary
  string, // trim
  number, // sleeveLen
  number, // hemLen
  number, // gravityDrape
  number, // shoulderEase
  string?, // bottomColor
];

function buildCategory(category: GarmentCategory, items: SeedTuple[]): GarmentDef[] {
  return items.map((row, idx) => ({
    id: `${category}-${idx + 1}`,
    name: row[0],
    category,
    silhouette: row[1],
    fabric: row[2],
    pattern: row[3],
    collar: row[4],
    primaryColor: row[5],
    secondaryColor: row[6],
    trimColor: row[7],
    sleeveLen: row[8],
    hemLen: row[9],
    gravityDrape: row[10],
    shoulderEase: row[11],
    bottomColor: row[12],
    hasBottom: Boolean(row[12]),
  }));
}

// 8 signature featured reference styles (using exact attached local assets)
const FEATURED_SIGNATURES: GarmentDef[] = [
  {
    id: 'feat-1',
    name: 'Olive Off-Shoulder Halter',
    category: 'featured',
    silhouette: 'offShoulderHalter',
    fabric: 'ribbed',
    pattern: 'rib',
    collar: 'offShoulder',
    primaryColor: '#4a563c',
    secondaryColor: '#3a442e',
    trimColor: '#3f4a33',
    sleeveLen: 1.0,
    hemLen: 0.08,
    gravityDrape: 0.56,
    shoulderEase: 0.14,
    bottomColor: '#252930',
    hasBottom: true,
    bottomStyle: 'pants',
    featured: true,
    previewImg: '/assets/aistudio/32e43888c05a8e1c025e5bd6220bf034_188d8a78.jpg',
  },
  {
    id: 'feat-2',
    name: 'Cat Patch Slouch Sweater',
    category: 'featured',
    silhouette: 'offShoulderSlouch',
    fabric: 'ribbed',
    pattern: 'rib',
    collar: 'offShoulder',
    primaryColor: '#b7b9be',
    secondaryColor: '#9d9fa6',
    trimColor: '#a6a8ae',
    sleeveLen: 1.0,
    hemLen: 0.24,
    gravityDrape: 0.48,
    shoulderEase: 0.12,
    bottomColor: '#1f2329',
    hasBottom: true,
    bottomStyle: 'skirt',
    decalType: 'catPatch',
    featured: true,
    previewImg: '/assets/aistudio/d30eeb65c7f8099b1a6b906f4cd30aca_b4e46b32.jpg',
  },
  {
    id: 'feat-3',
    name: 'Cream Batwing Draped Top',
    category: 'featured',
    silhouette: 'batwing',
    fabric: 'linen',
    pattern: 'solid',
    collar: 'boat',
    primaryColor: '#ede8dc',
    secondaryColor: '#ddd4c3',
    trimColor: '#d3c9b7',
    sleeveLen: 0.72,
    hemLen: 0.08,
    gravityDrape: 0.85,
    shoulderEase: 0.18,
    bottomColor: '#3a4a63',
    hasBottom: true,
    bottomStyle: 'pants',
    featured: true,
    previewImg: '/assets/aistudio/7f2f9087365d36772de0471f1ff76064_2eb0e819.jpg',
  },
  {
    id: 'feat-4',
    name: 'Slate Ribbon Bolero Set',
    category: 'featured',
    silhouette: 'boleroSet',
    fabric: 'cotton',
    pattern: 'solid',
    collar: 'crew',
    primaryColor: '#4c6178',
    secondaryColor: '#f6f6f4',
    trimColor: '#ede7d5',
    sleeveLen: 1.0,
    hemLen: 0.06,
    gravityDrape: 0.62,
    shoulderEase: 0.08,
    bottomColor: '#1e2430',
    hasBottom: true,
    bottomStyle: 'skirt',
    featured: true,
    previewImg: '/assets/aistudio/cdf0b1e9b17e9585019a507e4547f026_ff60e555.jpg',
  },
  {
    id: 'feat-5',
    name: 'Noir Asym Snap Hoodie',
    category: 'featured',
    silhouette: 'asymHoodie',
    fabric: 'fleece',
    pattern: 'solid',
    collar: 'hood',
    primaryColor: '#17191d',
    secondaryColor: '#262a31',
    trimColor: '#d7dde8',
    sleeveLen: 1.0,
    hemLen: 0.34,
    gravityDrape: 0.42,
    shoulderEase: 0.15,
    bottomColor: '#252932',
    hasBottom: true,
    bottomStyle: 'pants',
    featured: true,
    previewImg: '/assets/aistudio/34b3aae008c4cdb92df857cb13673d94_9b26ebe6.jpg',
  },
  {
    id: 'feat-6',
    name: 'Ruched Dolman Noir Tee',
    category: 'featured',
    silhouette: 'ruchedDolman',
    fabric: 'cotton',
    pattern: 'solid',
    collar: 'crew',
    primaryColor: '#1b1c20',
    secondaryColor: '#2c2f36',
    trimColor: '#2a2d34',
    sleeveLen: 0.48,
    hemLen: 0.14,
    gravityDrape: 0.5,
    shoulderEase: 0.12,
    bottomColor: '#4c5a70',
    hasBottom: true,
    bottomStyle: 'pants',
    featured: true,
    previewImg: '/assets/aistudio/9927863029e4677312bf9eed6595d0d8_90def8e0.jpg',
  },
  {
    id: 'feat-7',
    name: 'Drop-Shoulder Graphic Tee',
    category: 'featured',
    silhouette: 'graphicDrop',
    fabric: 'cotton',
    pattern: 'solid',
    collar: 'crew',
    primaryColor: '#141518',
    secondaryColor: '#f59e0b',
    trimColor: '#f3f4f6',
    sleeveLen: 0.46,
    hemLen: 0.34,
    gravityDrape: 0.42,
    shoulderEase: 0.12,
    bottomColor: '#374151',
    hasBottom: true,
    bottomStyle: 'pants',
    decalType: 'streetGraphic',
    featured: true,
    previewImg: '/assets/aistudio/d592562f235f283db9011c2af7be5c1a_60155f2e.jpg',
  },
  {
    id: 'feat-8',
    name: 'Dusty Pink Boxy Crop',
    category: 'featured',
    silhouette: 'croppedBoxy',
    fabric: 'fleece',
    pattern: 'solid',
    collar: 'crew',
    primaryColor: '#e2aeb4',
    secondaryColor: '#c98e96',
    trimColor: '#d79da5',
    sleeveLen: 0.62,
    hemLen: 0.08,
    gravityDrape: 0.44,
    shoulderEase: 0.13,
    bottomColor: '#f2f0ec',
    hasBottom: true,
    bottomStyle: 'pants',
    featured: true,
    previewImg: '/assets/aistudio/381368035d006c78e6262cec04e23877_63e9d2c1.jpg',
  },
];

// Curated trendy colorway variations for the 8 new fashion silhouettes (40 more!)
const TRENDY_COLORWAYS: GarmentDef[] = [
  // Off-Shoulder Halter Knit colorways (5)
  { id: 'var-h-1', name: 'Oatmeal Halter Knit', category: 'shirt', silhouette: 'offShoulderHalter', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#d6c8b6', secondaryColor: '#bca991', trimColor: '#c4b39d', sleeveLen: 1.0, hemLen: 0.08, gravityDrape: 0.56, shoulderEase: 0.14, bottomColor: '#2d2b28', hasBottom: true },
  { id: 'var-h-2', name: 'Obsidian Halter Knit', category: 'shirt', silhouette: 'offShoulderHalter', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#1f2126', secondaryColor: '#14161a', trimColor: '#2b2f38', sleeveLen: 1.0, hemLen: 0.08, gravityDrape: 0.56, shoulderEase: 0.14, bottomColor: '#555c68', hasBottom: true },
  { id: 'var-h-3', name: 'Burgundy Halter Knit', category: 'shirt', silhouette: 'offShoulderHalter', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#662432', secondaryColor: '#4a1822', trimColor: '#551d28', sleeveLen: 1.0, hemLen: 0.08, gravityDrape: 0.56, shoulderEase: 0.14, bottomColor: '#1b1d22', hasBottom: true },
  { id: 'var-h-4', name: 'Espresso Halter Knit', category: 'shirt', silhouette: 'offShoulderHalter', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#4e392d', secondaryColor: '#372820', trimColor: '#412f25', sleeveLen: 1.0, hemLen: 0.08, gravityDrape: 0.56, shoulderEase: 0.14, bottomColor: '#e5ddd2', hasBottom: true },
  { id: 'var-h-5', name: 'Dusty Blue Halter Knit', category: 'shirt', silhouette: 'offShoulderHalter', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#5c7288', secondaryColor: '#455769', trimColor: '#4f6377', sleeveLen: 1.0, hemLen: 0.08, gravityDrape: 0.56, shoulderEase: 0.14, bottomColor: '#f1f0ec', hasBottom: true },

  // Cat Patch Slouch Sweater colorways (5)
  { id: 'var-c-1', name: 'Blush Slouch Knit', category: 'shirt', silhouette: 'offShoulderSlouch', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#e5c2c6', secondaryColor: '#cea6ab', trimColor: '#d7b1b6', sleeveLen: 1.0, hemLen: 0.24, gravityDrape: 0.48, shoulderEase: 0.12, bottomColor: '#252932', hasBottom: true, decalType: 'catPatch' },
  { id: 'var-c-2', name: 'Cream Slouch Knit', category: 'shirt', silhouette: 'offShoulderSlouch', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#eee8de', secondaryColor: '#d6cebf', trimColor: '#e0d9cc', sleeveLen: 1.0, hemLen: 0.24, gravityDrape: 0.48, shoulderEase: 0.12, bottomColor: '#2f3a4d', hasBottom: true, decalType: 'catPatch' },
  { id: 'var-c-3', name: 'Lavender Slouch Knit', category: 'shirt', silhouette: 'offShoulderSlouch', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#c6b8dd', secondaryColor: '#ab9ac8', trimColor: '#b9a9d3', sleeveLen: 1.0, hemLen: 0.24, gravityDrape: 0.48, shoulderEase: 0.12, bottomColor: '#1e2028', hasBottom: true, decalType: 'catPatch' },
  { id: 'var-c-4', name: 'Sage Slouch Knit', category: 'shirt', silhouette: 'offShoulderSlouch', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#9fb09c', secondaryColor: '#81937d', trimColor: '#8fa18b', sleeveLen: 1.0, hemLen: 0.24, gravityDrape: 0.48, shoulderEase: 0.12, bottomColor: '#2d2b28', hasBottom: true, decalType: 'catPatch' },
  { id: 'var-c-5', name: 'Charcoal Slouch Knit', category: 'shirt', silhouette: 'offShoulderSlouch', fabric: 'ribbed', pattern: 'rib', collar: 'offShoulder', primaryColor: '#3a3d45', secondaryColor: '#2a2d34', trimColor: '#474c56', sleeveLen: 1.0, hemLen: 0.24, gravityDrape: 0.48, shoulderEase: 0.12, bottomColor: '#d4d6dc', hasBottom: true },

  // Batwing Draped Top colorways (5)
  { id: 'var-b-1', name: 'Midnight Batwing Top', category: 'shirt', silhouette: 'batwing', fabric: 'linen', pattern: 'solid', collar: 'boat', primaryColor: '#20242c', secondaryColor: '#15181e', trimColor: '#313642', sleeveLen: 0.72, hemLen: 0.08, gravityDrape: 0.85, shoulderEase: 0.18, bottomColor: '#dfd7c8', hasBottom: true },
  { id: 'var-b-2', name: 'Mocha Batwing Top', category: 'shirt', silhouette: 'batwing', fabric: 'linen', pattern: 'solid', collar: 'boat', primaryColor: '#8a6f5c', secondaryColor: '#6d5545', trimColor: '#7a604e', sleeveLen: 0.72, hemLen: 0.08, gravityDrape: 0.85, shoulderEase: 0.18, bottomColor: '#20242b', hasBottom: true },
  { id: 'var-b-3', name: 'Rose Clay Batwing', category: 'shirt', silhouette: 'batwing', fabric: 'silk', pattern: 'solid', collar: 'boat', primaryColor: '#c9888b', secondaryColor: '#a8696c', trimColor: '#b9777a', sleeveLen: 0.72, hemLen: 0.08, gravityDrape: 0.88, shoulderEase: 0.18, bottomColor: '#f3f1ed', hasBottom: true },
  { id: 'var-b-4', name: 'Seafoam Batwing Top', category: 'shirt', silhouette: 'batwing', fabric: 'linen', pattern: 'solid', collar: 'boat', primaryColor: '#90b3ad', secondaryColor: '#71958f', trimColor: '#7fa49e', sleeveLen: 0.72, hemLen: 0.08, gravityDrape: 0.85, shoulderEase: 0.18, bottomColor: '#2b323d', hasBottom: true },
  { id: 'var-b-5', name: 'Butter Batwing Top', category: 'shirt', silhouette: 'batwing', fabric: 'silk', pattern: 'solid', collar: 'boat', primaryColor: '#efe1b4', secondaryColor: '#d9c68d', trimColor: '#e4d3a0', sleeveLen: 0.72, hemLen: 0.08, gravityDrape: 0.88, shoulderEase: 0.18, bottomColor: '#364152', hasBottom: true },

  // Bolero Set colorways (5)
  { id: 'var-bo-1', name: 'Noir Ribbon Bolero', category: 'shirt', silhouette: 'boleroSet', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#1f2229', secondaryColor: '#f7f7f5', trimColor: '#f0e7d8', sleeveLen: 1.0, hemLen: 0.06, gravityDrape: 0.62, shoulderEase: 0.08, bottomColor: '#2f3542', hasBottom: true, bottomStyle: 'skirt' },
  { id: 'var-bo-2', name: 'Ballet Pink Bolero', category: 'shirt', silhouette: 'boleroSet', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#deb0b9', secondaryColor: '#ffffff', trimColor: '#fff5f7', sleeveLen: 1.0, hemLen: 0.06, gravityDrape: 0.62, shoulderEase: 0.08, bottomColor: '#48566d', hasBottom: true, bottomStyle: 'skirt' },
  { id: 'var-bo-3', name: 'Cocoa Ribbon Bolero', category: 'shirt', silhouette: 'boleroSet', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#694e42', secondaryColor: '#f5f0e8', trimColor: '#e8dccb', sleeveLen: 1.0, hemLen: 0.06, gravityDrape: 0.62, shoulderEase: 0.08, bottomColor: '#1e1c1a', hasBottom: true, bottomStyle: 'skirt' },
  { id: 'var-bo-4', name: 'Olive Ribbon Bolero', category: 'shirt', silhouette: 'boleroSet', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#566347', secondaryColor: '#f6f5f0', trimColor: '#e9e4d3', sleeveLen: 1.0, hemLen: 0.06, gravityDrape: 0.62, shoulderEase: 0.08, bottomColor: '#20242c', hasBottom: true, bottomStyle: 'skirt' },
  { id: 'var-bo-5', name: 'Cherry Ribbon Bolero', category: 'shirt', silhouette: 'boleroSet', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#7a2231', secondaryColor: '#f8f6f2', trimColor: '#f2e4e4', sleeveLen: 1.0, hemLen: 0.06, gravityDrape: 0.62, shoulderEase: 0.08, bottomColor: '#1a1b20', hasBottom: true, bottomStyle: 'skirt' },

  // Asymmetric Snap Hoodie colorways (5)
  { id: 'var-ah-1', name: 'Stone Asym Hoodie', category: 'outer', silhouette: 'asymHoodie', fabric: 'fleece', pattern: 'solid', collar: 'hood', primaryColor: '#9ea3ad', secondaryColor: '#7d828d', trimColor: '#e2e8f0', sleeveLen: 1.0, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.15, bottomColor: '#1e2128', hasBottom: true },
  { id: 'var-ah-2', name: 'Forest Asym Hoodie', category: 'outer', silhouette: 'asymHoodie', fabric: 'fleece', pattern: 'solid', collar: 'hood', primaryColor: '#2c4138', secondaryColor: '#1e2e27', trimColor: '#d1d5db', sleeveLen: 1.0, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.15, bottomColor: '#181a1f', hasBottom: true },
  { id: 'var-ah-3', name: 'Navy Asym Hoodie', category: 'outer', silhouette: 'asymHoodie', fabric: 'fleece', pattern: 'solid', collar: 'hood', primaryColor: '#1e2c45', secondaryColor: '#131d2e', trimColor: '#cbd5e1', sleeveLen: 1.0, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.15, bottomColor: '#2f3542', hasBottom: true },
  { id: 'var-ah-4', name: 'Cream Asym Hoodie', category: 'outer', silhouette: 'asymHoodie', fabric: 'fleece', pattern: 'solid', collar: 'hood', primaryColor: '#ebe5d9', secondaryColor: '#d1c9ba', trimColor: '#475569', sleeveLen: 1.0, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.15, bottomColor: '#353942', hasBottom: true },
  { id: 'var-ah-5', name: 'Rust Asym Hoodie', category: 'outer', silhouette: 'asymHoodie', fabric: 'fleece', pattern: 'solid', collar: 'hood', primaryColor: '#8d3b2b', secondaryColor: '#66281c', trimColor: '#e5e7eb', sleeveLen: 1.0, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.15, bottomColor: '#1d1f24', hasBottom: true },

  // Ruched Dolman Tee colorways (5)
  { id: 'var-rd-1', name: 'Ivory Ruched Dolman', category: 'tee', silhouette: 'ruchedDolman', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#f2eee6', secondaryColor: '#dad3c6', trimColor: '#e4ded3', sleeveLen: 0.48, hemLen: 0.14, gravityDrape: 0.5, shoulderEase: 0.12, bottomColor: '#2f3a4d', hasBottom: true },
  { id: 'var-rd-2', name: 'Sage Ruched Dolman', category: 'tee', silhouette: 'ruchedDolman', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#7a8f7a', secondaryColor: '#5e725e', trimColor: '#6c806c', sleeveLen: 0.48, hemLen: 0.14, gravityDrape: 0.5, shoulderEase: 0.12, bottomColor: '#1f2329', hasBottom: true },
  { id: 'var-rd-3', name: 'Plum Ruched Dolman', category: 'tee', silhouette: 'ruchedDolman', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#58374b', secondaryColor: '#3f2535', trimColor: '#4c2e40', sleeveLen: 0.48, hemLen: 0.14, gravityDrape: 0.5, shoulderEase: 0.12, bottomColor: '#373e4c', hasBottom: true },
  { id: 'var-rd-4', name: 'Slate Ruched Dolman', category: 'tee', silhouette: 'ruchedDolman', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#4b5a6e', secondaryColor: '#364252', trimColor: '#404e60', sleeveLen: 0.48, hemLen: 0.14, gravityDrape: 0.5, shoulderEase: 0.12, bottomColor: '#edeae3', hasBottom: true },
  { id: 'var-rd-5', name: 'Terracotta Dolman', category: 'tee', silhouette: 'ruchedDolman', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#b5634b', secondaryColor: '#8f4a36', trimColor: '#a25640', sleeveLen: 0.48, hemLen: 0.14, gravityDrape: 0.5, shoulderEase: 0.12, bottomColor: '#242933', hasBottom: true },

  // Graphic Drop-Shoulder Tee colorways (5)
  { id: 'var-gd-1', name: 'Chalk Graphic Tee', category: 'tee', silhouette: 'graphicDrop', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#f1efe9', secondaryColor: '#d97706', trimColor: '#1e293b', sleeveLen: 0.46, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.12, bottomColor: '#1f2937', hasBottom: true, decalType: 'streetGraphic' },
  { id: 'var-gd-2', name: 'Washed Grey Graphic', category: 'tee', silhouette: 'graphicDrop', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#4b4f58', secondaryColor: '#facc15', trimColor: '#e5e7eb', sleeveLen: 0.46, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.12, bottomColor: '#17191d', hasBottom: true, decalType: 'streetGraphic' },
  { id: 'var-gd-3', name: 'Forest Graphic Tee', category: 'tee', silhouette: 'graphicDrop', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#203a32', secondaryColor: '#fbbf24', trimColor: '#f3f4f6', sleeveLen: 0.46, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.12, bottomColor: '#d6ccb8', hasBottom: true, decalType: 'streetGraphic' },
  { id: 'var-gd-4', name: 'Navy Graphic Tee', category: 'tee', silhouette: 'graphicDrop', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#1b2842', secondaryColor: '#38bdf8', trimColor: '#f8fafc', sleeveLen: 0.46, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.12, bottomColor: '#334155', hasBottom: true, decalType: 'streetGraphic' },
  { id: 'var-gd-5', name: 'Cocoa Graphic Tee', category: 'tee', silhouette: 'graphicDrop', fabric: 'cotton', pattern: 'solid', collar: 'crew', primaryColor: '#4b372e', secondaryColor: '#f59e0b', trimColor: '#f5eee3', sleeveLen: 0.46, hemLen: 0.34, gravityDrape: 0.42, shoulderEase: 0.12, bottomColor: '#1c1f24', hasBottom: true, decalType: 'streetGraphic' },

  // Cropped Boxy Sweatshirt colorways (5)
  { id: 'var-cb-1', name: 'Mint Boxy Crop', category: 'outer', silhouette: 'croppedBoxy', fabric: 'fleece', pattern: 'solid', collar: 'crew', primaryColor: '#a6cfc2', secondaryColor: '#83b2a3', trimColor: '#94c0b2', sleeveLen: 0.62, hemLen: 0.08, gravityDrape: 0.44, shoulderEase: 0.13, bottomColor: '#272c35', hasBottom: true },
  { id: 'var-cb-2', name: 'Cloud Grey Boxy Crop', category: 'outer', silhouette: 'croppedBoxy', fabric: 'fleece', pattern: 'solid', collar: 'crew', primaryColor: '#c9ccd3', secondaryColor: '#aeb2bc', trimColor: '#bcbfc7', sleeveLen: 0.62, hemLen: 0.08, gravityDrape: 0.44, shoulderEase: 0.13, bottomColor: '#1d2026', hasBottom: true },
  { id: 'var-cb-3', name: 'Lilac Boxy Crop', category: 'outer', silhouette: 'croppedBoxy', fabric: 'fleece', pattern: 'solid', collar: 'crew', primaryColor: '#c9b4de', secondaryColor: '#af95c8', trimColor: '#bda5d4', sleeveLen: 0.62, hemLen: 0.08, gravityDrape: 0.44, shoulderEase: 0.13, bottomColor: '#3a4557', hasBottom: true },
  { id: 'var-cb-4', name: 'Sky Blue Boxy Crop', category: 'outer', silhouette: 'croppedBoxy', fabric: 'fleece', pattern: 'solid', collar: 'crew', primaryColor: '#9bc2e6', secondaryColor: '#7ca7d1', trimColor: '#8cb5dc', sleeveLen: 0.62, hemLen: 0.08, gravityDrape: 0.44, shoulderEase: 0.13, bottomColor: '#f4f2ee', hasBottom: true },
  { id: 'var-cb-5', name: 'Charcoal Boxy Crop', category: 'outer', silhouette: 'croppedBoxy', fabric: 'fleece', pattern: 'solid', collar: 'crew', primaryColor: '#2c2f36', secondaryColor: '#1d1f24', trimColor: '#3a3f4a', sleeveLen: 0.62, hemLen: 0.08, gravityDrape: 0.44, shoulderEase: 0.13, bottomColor: '#e5e0d5', hasBottom: true },
];

// 156 unique procedural 3D garments across 8 categories
export const GARMENT_CATALOG: GarmentDef[] = [
  ...FEATURED_SIGNATURES,
  ...TRENDY_COLORWAYS,

  // 1) Genji / T-Shirts (16)
  ...buildCategory('tee', [
    ['Classic Ribbed Genji', 'tank', 'ribbed', 'rib', 'scoop', '#f4f4f2', '#e2e2dd', '#d4d4ce', 0, 0.24, 0.22, 0.0, '#2c3645'],
    ['Charcoal Fitted Genji', 'tank', 'ribbed', 'rib', 'crew', '#2f343d', '#1f2329', '#49515e', 0, 0.24, 0.22, 0.0, '#3a4659'],
    ['Athletic Stringer Tank', 'tank', 'cotton', 'solid', 'scoop', '#1d4ed8', '#1e3a8a', '#93c5fd', 0, 0.22, 0.2, 0.0, '#1e293b'],
    ['Crimson Sport Genji', 'tank', 'nylon', 'colorblock', 'scoop', '#b91c1c', '#1f2937', '#fca5a5', 0, 0.22, 0.2, 0.0, '#111827'],
    ['Ivory Cotton Crew Tee', 'tee', 'cotton', 'solid', 'crew', '#f8f6f0', '#e8e2d5', '#dcd6c8', 0.34, 0.25, 0.25, 0.03, '#334155'],
    ['Jet Black Core Tee', 'tee', 'cotton', 'solid', 'crew', '#1f2024', '#141518', '#33363e', 0.34, 0.25, 0.25, 0.03, '#475569'],
    ['Drop-Shoulder Boxy Tee', 'dropShoulder', 'cotton', 'solid', 'crew', '#d8cbb8', '#c3b29b', '#8d7b66', 0.44, 0.3, 0.38, 0.09, '#2b303a'],
    ['Washed Vintage Slate Tee', 'dropShoulder', 'cotton', 'gradient', 'crew', '#5b6778', '#3f4855', '#9aa5b5', 0.44, 0.3, 0.38, 0.08, '#1f242d'],
    ['Sailor Stripe Tee', 'tee', 'cotton', 'stripes', 'crew', '#f5f5f5', '#1d3557', '#e63946', 0.36, 0.26, 0.28, 0.03, '#263248'],
    ['Olive Henley Tee', 'tee', 'ribbed', 'rib', 'vneck', '#556147', '#3f4834', '#8f9a7c', 0.56, 0.28, 0.28, 0.03, '#2b2824'],
    ['Raglan Baseball Tee', 'tee', 'cotton', 'colorblock', 'crew', '#f4f4f6', '#7f1d1d', '#991b1b', 0.62, 0.27, 0.28, 0.04, '#1e3a5f'],
    ['Graphic Street Tee', 'dropShoulder', 'cotton', 'graphic', 'crew', '#18181b', '#f59e0b', '#fbbf24', 0.46, 0.32, 0.4, 0.1, '#374151'],
    ['Coral Cropped Tee', 'tee', 'cotton', 'solid', 'crew', '#e77d6b', '#d1614f', '#f4b0a4', 0.3, 0.06, 0.22, 0.02, '#354b6e'],
    ['Deep Teal V-Neck Tee', 'tee', 'cotton', 'solid', 'vneck', '#14606b', '#0d4047', '#5aa0aa', 0.34, 0.26, 0.25, 0.02, '#2d3138'],
    ['Striker Jersey #10', 'tee', 'nylon', 'stripes', 'vneck', '#1e40af', '#facc15', '#ffffff', 0.38, 0.28, 0.26, 0.05, '#172554'],
    ['Longline Curved Tee', 'dropShoulder', 'cotton', 'gradient', 'crew', '#e5e7eb', '#9ca3af', '#6b7280', 0.42, 0.42, 0.45, 0.08, '#1f2937'],
  ]),

  // 2) Shirts & Tops (16)
  ...buildCategory('shirt', [
    ['Crisp White Oxford', 'shirt', 'linen', 'solid', 'polo', '#fafafa', '#e6e8ec', '#cfd4dc', 0.96, 0.28, 0.28, 0.04, '#243044'],
    ['Sky Blue Dress Shirt', 'shirt', 'cotton', 'solid', 'polo', '#93c5fd', '#60a5fa', '#dbeafe', 0.96, 0.28, 0.28, 0.04, '#1e293b'],
    ['Red Flannel Check', 'shirt', 'cotton', 'plaid', 'polo', '#991b1b', '#1f2937', '#f3f4f6', 0.95, 0.32, 0.34, 0.05, '#2b323d'],
    ['Green Tartan Overshirt', 'shirt', 'wool', 'plaid', 'polo', '#166534', '#0f172a', '#d97706', 0.95, 0.34, 0.32, 0.06, '#3b3630'],
    ['Indigo Denim Shirt', 'shirt', 'denim', 'solid', 'polo', '#3a5f8a', '#284566', '#d9a441', 0.94, 0.3, 0.26, 0.05, '#262b33'],
    ['Sand Linen Resort Shirt', 'shirt', 'linen', 'solid', 'vneck', '#dfd3be', '#c7b89c', '#9c8b70', 0.4, 0.3, 0.42, 0.05, '#4b5563'],
    ['Forest Knit Polo', 'shirt', 'ribbed', 'rib', 'polo', '#245243', '#19392f', '#729c8e', 0.36, 0.25, 0.24, 0.03, '#d6c7ae'],
    ['Pearl Silk Blouse', 'shirt', 'silk', 'solid', 'vneck', '#f4ece3', '#e2d4c4', '#cbb7a0', 0.92, 0.26, 0.52, 0.03, '#2d313d'],
    ['Blush Satin Wrap Top', 'shirt', 'silk', 'gradient', 'vneck', '#dfa3a8', '#c88086', '#f2cfd2', 0.72, 0.22, 0.5, 0.03, '#3b3342'],
    ['Navy Pinstripe Shirt', 'shirt', 'cotton', 'stripes', 'polo', '#253554', '#172236', '#d1d5db', 0.96, 0.28, 0.28, 0.04, '#111827'],
    ['Mandarin Collar Linen', 'shirt', 'linen', 'solid', 'mandarin', '#eae6de', '#cfc8ba', '#9c927f', 0.94, 0.34, 0.36, 0.04, '#36393f'],
    ['Terracotta Camp Shirt', 'shirt', 'linen', 'solid', 'vneck', '#b85c38', '#8d4327', '#e5b19b', 0.38, 0.28, 0.4, 0.05, '#e8e0d5'],
    ['Lavender Puff Blouse', 'shirt', 'silk', 'solid', 'scoop', '#c3b1e1', '#9f87c7', '#e9e0f5', 0.54, 0.22, 0.48, 0.08, '#f1f0ec'],
    ['Mustard Corduroy Shirt', 'shirt', 'ribbed', 'rib', 'polo', '#c28b2c', '#976a1d', '#e4bf73', 0.95, 0.32, 0.26, 0.05, '#2f2c27'],
    ['Midnight Velvet Top', 'shirt', 'velvet', 'solid', 'scoop', '#2b1e40', '#1c132b', '#7b63a3', 0.88, 0.26, 0.44, 0.03, '#17171a'],
    ['Cream Lace Trim Shirt', 'shirt', 'linen', 'embroidered', 'crew', '#f5efe6', '#d6c2aa', '#a98967', 0.68, 0.27, 0.44, 0.04, '#4c5766'],
  ]),

  // 3) Hoodies, Jackets & Coats (16)
  ...buildCategory('outer', [
    ['Heather Gray Hoodie', 'hoodie', 'fleece', 'solid', 'hood', '#9ca3af', '#7f8794', '#d1d5db', 0.98, 0.32, 0.38, 0.09, '#1f2937'],
    ['Shadow Zip Hoodie', 'hoodie', 'fleece', 'colorblock', 'hood', '#22252c', '#3c4250', '#9ca3af', 0.98, 0.32, 0.36, 0.09, '#111827'],
    ['Amber Pullover Hoodie', 'hoodie', 'fleece', 'graphic', 'hood', '#d97706', '#92400e', '#fde68a', 0.98, 0.34, 0.4, 0.1, '#262b33'],
    ['Sage Oversized Hoodie', 'hoodie', 'fleece', 'solid', 'hood', '#7c907b', '#5d705c', '#c3d0c2', 0.98, 0.38, 0.42, 0.12, '#2d3138'],
    ['MA-1 Olive Bomber', 'jacket', 'nylon', 'solid', 'crew', '#49543e', '#323b2a', '#d97706', 0.96, 0.26, 0.22, 0.09, '#1c1f24'],
    ['Black Biker Leather', 'jacket', 'leather', 'solid', 'lapel', '#1b1d22', '#0f1014', '#c0c5cf', 0.96, 0.24, 0.16, 0.08, '#282d36'],
    ['Oxblood Leather Jacket', 'jacket', 'leather', 'solid', 'lapel', '#591c22', '#3a1115', '#d4b483', 0.96, 0.24, 0.16, 0.08, '#1e2026'],
    ['Classic Denim Trucker', 'jacket', 'denim', 'solid', 'polo', '#466a94', '#2e4a6b', '#d99b3d', 0.95, 0.26, 0.2, 0.07, '#272c35'],
    ['Varsity Letterman', 'jacket', 'wool', 'colorblock', 'crew', '#1f3a60', '#efeae1', '#d97706', 0.96, 0.28, 0.22, 0.1, '#374151'],
    ['Camel Wool Trench Coat', 'coat', 'wool', 'solid', 'lapel', '#b89468', '#8e6e48', '#4d3a24', 0.98, 0.84, 0.56, 0.09, '#24262c'],
    ['Noir Detective Trench', 'coat', 'wool', 'solid', 'lapel', '#23262e', '#15171c', '#525866', 0.98, 0.88, 0.6, 0.1, '#14151a'],
    ['Navy Tailored Blazer', 'jacket', 'wool', 'solid', 'lapel', '#1e2e4a', '#131f33', '#d4af37', 0.96, 0.34, 0.26, 0.07, '#1b2434'],
    ['Burgundy Double Blazer', 'jacket', 'wool', 'solid', 'lapel', '#5d202d', '#3e141e', '#d6b479', 0.96, 0.36, 0.26, 0.07, '#1f1d22'],
    ['Puffer Winter Parka', 'hoodie', 'nylon', 'solid', 'hood', '#374759', '#25313e', '#cbd5e1', 0.98, 0.42, 0.24, 0.13, '#1a2029'],
    ['Oatmeal Knit Cardigan', 'jacket', 'wool', 'rib', 'vneck', '#cbbba3', '#a8967c', '#6e5f4b', 0.96, 0.44, 0.46, 0.06, '#363a42'],
    ['Emerald Cropped Jacket', 'jacket', 'velvet', 'solid', 'mandarin', '#155e4c', '#0e4033', '#eab308', 0.94, 0.14, 0.18, 0.06, '#1f2329'],
  ]),

  // 4) Traditional, Robe & Ethnic (16)
  ...buildCategory('ethnic', [
    ['Ivory Silk Panjabi', 'robe', 'silk', 'embroidered', 'mandarin', '#f2ece1', '#d8b779', '#a67f3d', 0.96, 0.72, 0.62, 0.06, '#efe9de'],
    ['Royal Navy Panjabi', 'robe', 'silk', 'embroidered', 'mandarin', '#1e3152', '#c8a24f', '#f3e2b3', 0.96, 0.72, 0.62, 0.06, '#f2eee6'],
    ['Crimson Groom Sherwani', 'robe', 'velvet', 'embroidered', 'mandarin', '#6e1622', '#d4af37', '#f7e097', 0.98, 0.78, 0.54, 0.07, '#f2e8d5'],
    ['Emerald Kurta Pajama', 'robe', 'linen', 'solid', 'mandarin', '#1e5b48', '#143e31', '#cfa85c', 0.95, 0.7, 0.6, 0.05, '#efeae0'],
    ['Saffron Festive Kurta', 'robe', 'silk', 'gradient', 'mandarin', '#d97706', '#9a3412', '#fde68a', 0.95, 0.7, 0.6, 0.05, '#f6efe2'],
    ['Classic Red-Gold Saree', 'saree', 'silk', 'embroidered', 'scoop', '#9f1239', '#eab308', '#fde047', 0.28, 0.98, 0.88, 0.02],
    ['Royal Blue Silk Saree', 'saree', 'silk', 'embroidered', 'scoop', '#1d4ed8', '#d4af37', '#fef08a', 0.28, 0.98, 0.88, 0.02],
    ['Ivory Jamdani Saree', 'saree', 'linen', 'embroidered', 'scoop', '#f6f2e8', '#b91c1c', '#d4af37', 0.28, 0.98, 0.9, 0.02],
    ['Teal Anarkali Long', 'dress', 'silk', 'embroidered', 'scoop', '#0f5c63', '#d4af37', '#f5e2a4', 0.92, 0.98, 0.92, 0.04],
    ['Rose Salwar Kameez', 'robe', 'silk', 'embroidered', 'vneck', '#c06c84', '#f2d0a4', '#9e4762', 0.82, 0.76, 0.7, 0.04, '#f0d8df'],
    ['Indigo Kimono Robe', 'robe', 'silk', 'graphic', 'vneck', '#263859', '#d97706', '#e8d9c5', 0.86, 0.92, 0.82, 0.12],
    ['Sakura Yukata Robe', 'robe', 'cotton', 'embroidered', 'vneck', '#e7bac6', '#8d2f49', '#f7e5ea', 0.84, 0.92, 0.82, 0.11],
    ['Monk Saffron Robe', 'robe', 'linen', 'solid', 'vneck', '#c95c1c', '#963e0d', '#eab308', 0.9, 0.98, 0.88, 0.08],
    ['Velvet Royal Cloak', 'coat', 'velvet', 'embroidered', 'cape', '#4c1d45', '#d4af37', '#f3dca0', 0.92, 0.96, 0.88, 0.12],
    ['Scholar Long Tunic', 'robe', 'linen', 'solid', 'mandarin', '#5b5349', '#3d3730', '#a99e90', 0.96, 0.8, 0.66, 0.06, '#36332e'],
    ['Mint Eid Kurta', 'robe', 'cotton', 'stripes', 'mandarin', '#78a89a', '#537e71', '#e4efe9', 0.94, 0.68, 0.58, 0.05, '#f2f0ec'],
  ]),

  // 5) Modern Dresses & Gowns (16)
  ...buildCategory('dress', [
    ['Emerald A-Line Midi', 'dress', 'silk', 'solid', 'scoop', '#146356', '#0c4037', '#5eb0a1', 0.34, 0.72, 0.72, 0.03],
    ['Crimson Pleated Maxi', 'dress', 'silk', 'gradient', 'vneck', '#9b1c2c', '#58101a', '#e3808e', 0, 0.98, 0.9, 0.0],
    ['Blush Floral Sundress', 'dress', 'linen', 'embroidered', 'scoop', '#e8a598', '#d97b66', '#f7dfd9', 0.24, 0.66, 0.76, 0.02],
    ['Noir Evening Gown', 'dress', 'velvet', 'solid', 'scoop', '#191a20', '#0c0d11', '#d4af37', 0.22, 1.0, 0.92, 0.02],
    ['Sapphire Gala Gown', 'dress', 'silk', 'gradient', 'vneck', '#1d3c78', '#0f2247', '#93c5fd', 0.18, 1.0, 0.94, 0.02],
    ['Gold Cocktail Dress', 'dress', 'silk', 'solid', 'vneck', '#c89b3c', '#8c691f', '#fae1a2', 0, 0.56, 0.62, 0.0],
    ['Navy Wrap Dress', 'dress', 'cotton', 'solid', 'vneck', '#223354', '#162138', '#8aa1cc', 0.56, 0.68, 0.7, 0.03],
    ['Ivory Bridal Gown', 'dress', 'silk', 'embroidered', 'scoop', '#f8f5ef', '#dfd6c7', '#c8b698', 0.28, 1.0, 0.96, 0.04],
    ['Chalk Shirt Dress', 'dress', 'linen', 'solid', 'polo', '#ebe6db', '#d4ccb8', '#7d735e', 0.78, 0.7, 0.62, 0.05],
    ['Terracotta Tiered Dress', 'dress', 'linen', 'stripes', 'scoop', '#bc5f3e', '#8f442a', '#e9bba8', 0.34, 0.84, 0.84, 0.03],
    ['Lavender Tulle Dress', 'dress', 'silk', 'gradient', 'scoop', '#b7a6dc', '#8c76bf', '#e6dff5', 0.32, 0.76, 0.88, 0.04],
    ['Burgundy Blazer Dress', 'dress', 'wool', 'solid', 'lapel', '#591e2b', '#3a121b', '#d4af37', 0.96, 0.54, 0.38, 0.07],
    ['Sage Linen Slip Dress', 'dress', 'linen', 'solid', 'scoop', '#8da087', '#677862', '#cfdacb', 0, 0.78, 0.78, 0.0],
    ['Checkered Pinafore', 'dress', 'wool', 'plaid', 'vneck', '#4b5563', '#1f2937', '#f59e0b', 0.36, 0.64, 0.66, 0.04],
    ['Sunset Ombre Maxi', 'dress', 'silk', 'gradient', 'scoop', '#e76f51', '#2a9d8f', '#f4a261', 0, 0.96, 0.92, 0.0],
    ['Obsidian Cape Dress', 'dress', 'velvet', 'solid', 'cape', '#24222c', '#14131a', '#b89f6b', 0.72, 0.88, 0.82, 0.1],
  ]),

  // 6) Bottoms, Pants & Skirts (14)
  ...buildCategory('bottom', [
    ['Classic Indigo Jeans', 'pants', 'denim', 'solid', 'crew', '#304f78', '#203654', '#c9973e', 0, 0.98, 0.18, 0.0],
    ['Washed Black Jeans', 'pants', 'denim', 'solid', 'crew', '#26282e', '#16181c', '#525866', 0, 0.98, 0.18, 0.0],
    ['Light Vintage Denim', 'pants', 'denim', 'gradient', 'crew', '#7ba0c4', '#56799c', '#d1aa62', 0, 0.98, 0.2, 0.0],
    ['Olive Cargo Pants', 'pants', 'cotton', 'solid', 'crew', '#566048', '#3c4432', '#262922', 0, 0.96, 0.28, 0.0],
    ['Sand Chino Trousers', 'pants', 'linen', 'solid', 'crew', '#cbbba0', '#a9977a', '#635643', 0, 0.96, 0.24, 0.0],
    ['Charcoal Suit Pants', 'pants', 'wool', 'solid', 'crew', '#2f343d', '#1f2329', '#707787', 0, 0.98, 0.22, 0.0],
    ['Heather Fleece Joggers', 'pants', 'fleece', 'solid', 'crew', '#8e96a3', '#68707d', '#cfd4dc', 0, 0.94, 0.3, 0.0],
    ['Palazzo Wide Linen', 'pants', 'linen', 'solid', 'crew', '#e6dfd3', '#cbc0ad', '#9d907b', 0, 0.98, 0.62, 0.0],
    ['Athletic Track Shorts', 'shorts', 'nylon', 'colorblock', 'crew', '#1f2937', '#ef4444', '#ffffff', 0, 0.36, 0.22, 0.0],
    ['Denim Casual Shorts', 'shorts', 'denim', 'solid', 'crew', '#4c7199', '#314f70', '#d1a34b', 0, 0.38, 0.2, 0.0],
    ['Pleated Navy Skirt', 'skirt', 'wool', 'solid', 'crew', '#1f2f4d', '#131d30', '#cbd5e1', 0, 0.56, 0.72, 0.0],
    ['Tartan School Skirt', 'skirt', 'wool', 'plaid', 'crew', '#7f1d1d', '#1e293b', '#d97706', 0, 0.52, 0.72, 0.0],
    ['Ivory Flowy Maxi Skirt', 'skirt', 'silk', 'solid', 'crew', '#f2ece1', '#d8cebc', '#a69880', 0, 0.96, 0.88, 0.0],
    ['Black A-Line Skirt', 'skirt', 'cotton', 'solid', 'crew', '#1d1f24', '#101114', '#525866', 0, 0.58, 0.7, 0.0],
  ]),

  // 7) Uniforms, Anime & Hero Outfits (14)
  ...buildCategory('hero', [
    ['Navy School Blazer Set', 'jacket', 'wool', 'solid', 'lapel', '#1d2d4a', '#f1f5f9', '#b91c1c', 0.96, 0.3, 0.28, 0.07, '#334155'],
    ['Sailor Uniform Top', 'shirt', 'cotton', 'stripes', 'vneck', '#f4f5f7', '#1e3a5f', '#e11d48', 0.44, 0.24, 0.34, 0.04, '#1e3a5f'],
    ['Doctor White Lab Coat', 'coat', 'linen', 'solid', 'lapel', '#f7f8fa', '#dde2e9', '#9aa3b2', 0.98, 0.78, 0.48, 0.07, '#374151'],
    ['Chef Double-Breast Coat', 'jacket', 'cotton', 'solid', 'mandarin', '#fafafa', '#e5e7eb', '#1f2937', 0.96, 0.32, 0.24, 0.06, '#1f2937'],
    ['Ronin Indigo Haori', 'robe', 'linen', 'graphic', 'vneck', '#283652', '#172033', '#d4a373', 0.84, 0.62, 0.72, 0.14, '#1d2129'],
    ['Cyber Techwear Jacket', 'asymHoodie', 'nylon', 'colorblock', 'hood', '#161920', '#06b6d4', '#facc15', 0.98, 0.36, 0.28, 0.11, '#111318'],
    ['Anime Hero Tunic', 'coat', 'cotton', 'colorblock', 'mandarin', '#1d4ed8', '#f59e0b', '#e2e8f0', 0.92, 0.58, 0.52, 0.08, '#1e293b'],
    ['Arcane Mage Cloak', 'coat', 'velvet', 'embroidered', 'cape', '#312e81', '#eab308', '#c7d2fe', 0.94, 0.96, 0.88, 0.14, '#1e1b4b'],
    ['Knight Crimson Tabard', 'robe', 'wool', 'colorblock', 'crew', '#7f1d1d', '#cbd5e1', '#d4af37', 0.4, 0.74, 0.58, 0.1, '#475569'],
    ['Pilot Aviator Jacket', 'jacket', 'leather', 'solid', 'lapel', '#543825', '#362316', '#e6d8c5', 0.96, 0.26, 0.18, 0.09, '#3b4250'],
    ['Red Tracksuit Pro', 'hoodie', 'nylon', 'stripes', 'mandarin', '#b91c1c', '#f8fafc', '#18181b', 0.98, 0.28, 0.24, 0.06, '#991b1b'],
    ['Noir Tactical Vest', 'tank', 'nylon', 'solid', 'crew', '#252932', '#17191f', '#6b7280', 0, 0.26, 0.14, 0.05, '#2b3038'],
    ['Desert Nomad Wrap', 'robe', 'linen', 'gradient', 'hood', '#c9b393', '#8c7456', '#5e4b35', 0.88, 0.88, 0.76, 0.1, '#6b5a45'],
    ['Starlight Idol Capelet', 'dress', 'silk', 'colorblock', 'cape', '#4f46e5', '#f9fafb', '#facc15', 0.42, 0.62, 0.74, 0.08],
  ]),
];

// Procedural fabric albedo texture generator (zero 404s, SRGBColorSpace + anisotropy)
export function createGarmentTexture(
  garment: GarmentDef,
  tintOverrideHex: string | null,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const pColor = tintOverrideHex || garment.primaryColor;
  const sColor = garment.secondaryColor;
  const tColor = garment.trimColor;

  ctx.fillStyle = pColor;
  ctx.fillRect(0, 0, 512, 512);

  if (garment.pattern === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, pColor);
    g.addColorStop(1, sColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  } else if (garment.pattern === 'stripes') {
    ctx.fillStyle = sColor;
    for (let y = 0; y < 512; y += 44) {
      ctx.fillRect(0, y, 512, 16);
    }
  } else if (garment.pattern === 'plaid') {
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = sColor;
    for (let i = 0; i < 512; i += 64) {
      ctx.fillRect(i, 0, 26, 512);
      ctx.fillRect(0, i, 512, 26);
    }
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = tColor;
    for (let i = 32; i < 512; i += 64) {
      ctx.fillRect(i, 0, 4, 512);
      ctx.fillRect(0, i, 512, 4);
    }
    ctx.globalAlpha = 1;
  } else if (garment.pattern === 'colorblock') {
    ctx.fillStyle = sColor;
    ctx.fillRect(0, 320, 512, 192);
    ctx.fillStyle = tColor;
    ctx.fillRect(0, 312, 512, 10);
  } else if (garment.pattern === 'graphic') {
    ctx.fillStyle = sColor;
    ctx.beginPath();
    ctx.arc(256, 200, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = tColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(160, 110, 192, 180);
  } else if (garment.pattern === 'embroidered') {
    ctx.strokeStyle = sColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 444, 512, 18);
    ctx.fillStyle = tColor;
    for (let x = 16; x < 512; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 434);
      ctx.lineTo(x + 12, 420);
      ctx.lineTo(x + 24, 434);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Realistic fabric weave / ribbing micro-texture
  if (garment.fabric === 'ribbed' || garment.pattern === 'rib') {
    for (let x = 0; x < 512; x += 10) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 4, 512);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 4, 0, 3, 512);
    }
  } else if (garment.fabric === 'denim') {
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (let i = -512; i < 1024; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();
    }
  } else if (garment.fabric === 'cotton' || garment.fabric === 'linen' || garment.fabric === 'fleece') {
    const count = garment.fabric === 'fleece' ? 7000 : 4800;
    for (let i = 0; i < count; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (garment.fabric === 'leather') {
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, y, 3, 3);
    }
  }

  // Soft vertical fold shading bands for depth
  const foldGrad = ctx.createLinearGradient(0, 0, 512, 0);
  for (let i = 0; i <= 8; i++) {
    const pos = i / 8;
    const isRidge = i % 2 === 0;
    foldGrad.addColorStop(pos, isRidge ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.065)');
  }
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a linear-space procedural bumpMap (NoColorSpace) so fabrics catch
 * directional light realistically in ribbed knits, denim twill, and soft fleece.
 */
export function createGarmentBumpTexture(
  fabric: GarmentFabric,
  forceHeavyRib = false,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (fabric === 'ribbed' || forceHeavyRib) {
    const step = forceHeavyRib ? 8 : 6;
    for (let x = 0; x < 256; x += step) {
      const g = ctx.createLinearGradient(x, 0, x + step, 0);
      g.addColorStop(0, '#383838');
      g.addColorStop(0.5, '#dcdcdc');
      g.addColorStop(1, '#383838');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, step, 256);
    }
  } else if (fabric === 'denim') {
    ctx.strokeStyle = '#bcbcbc';
    ctx.lineWidth = 2;
    for (let i = -256; i < 512; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
  } else if (fabric === 'wool' || fabric === 'fleece') {
    for (let i = 0; i < 4800; i++) {
      const v = Math.floor(85 + Math.random() * 85);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  } else if (fabric === 'leather') {
    for (let i = 0; i < 1600; i++) {
      const v = Math.floor(70 + Math.random() * 110);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Subtle cross-weave linen/cotton/silk
    ctx.fillStyle = 'rgba(220,220,220,0.28)';
    for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);
    ctx.fillStyle = 'rgba(40,40,40,0.24)';
    for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 256);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates crisp original embroidery / chest graphic decal textures
 * (zero external assets, zero trademarked logos).
 */
export function createGarmentDecalTexture(
  decalType: GarmentDecalType,
  accentHex = '#f59e0b',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  if (decalType === 'catPatch') {
    // Cute embroidered black winking cat head patch
    ctx.save();
    ctx.translate(256, 200);
    ctx.fillStyle = '#181a20';
    ctx.strokeStyle = '#333640';
    ctx.lineWidth = 8;

    // Ears
    ctx.beginPath();
    ctx.moveTo(-110, -20);
    ctx.lineTo(-102, -135);
    ctx.lineTo(-22, -78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(110, -20);
    ctx.lineTo(102, -135);
    ctx.lineTo(22, -78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner ears
    ctx.fillStyle = '#d5d8de';
    ctx.beginPath();
    ctx.moveTo(-88, -36);
    ctx.lineTo(-84, -104);
    ctx.lineTo(-42, -70);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(88, -36);
    ctx.lineTo(84, -104);
    ctx.lineTo(42, -70);
    ctx.closePath();
    ctx.fill();

    // Rounded head
    ctx.fillStyle = '#181a20';
    ctx.beginPath();
    ctx.ellipse(0, 12, 124, 96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Forehead stripes
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const sx of [-18, 0, 18]) {
      ctx.beginPath();
      ctx.moveTo(sx, -56);
      ctx.lineTo(sx, -30);
      ctx.stroke();
    }

    // Wink + eye
    ctx.beginPath();
    ctx.moveTo(-58, 12);
    ctx.lineTo(-26, 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(58, 0);
    ctx.lineTo(28, 12);
    ctx.lineTo(58, 24);
    ctx.stroke();

    // Cute 'w' mouth
    ctx.beginPath();
    ctx.arc(-10, 38, 11, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, 38, 11, 0, Math.PI);
    ctx.stroke();

    // Whiskers
    ctx.lineWidth = 5;
    for (const wy of [8, 24, 40]) {
      ctx.beginPath();
      ctx.moveTo(-102, wy - 4);
      ctx.lineTo(-76, wy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(102, wy - 4);
      ctx.lineTo(76, wy);
      ctx.stroke();
    }
    ctx.restore();
  } else if (decalType === 'streetGraphic') {
    // Clean original stylized street-art poster card
    ctx.fillStyle = '#f8fafc';
    const pad = 42;
    ctx.beginPath();
    ctx.roundRect(pad, pad, 512 - pad * 2, 512 - pad * 2, 24);
    ctx.fill();

    // Subtle halftone manga speed lines inside card
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, pad, 512 - pad * 2, 512 - pad * 2, 24);
    ctx.clip();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 60, 260 + Math.sin(a) * 60);
      ctx.lineTo(256 + Math.cos(a) * 320, 260 + Math.sin(a) * 320);
      ctx.stroke();
    }

    // Dynamic accent sun disc
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(256, 265, 112, 0, Math.PI * 2);
    ctx.fill();

    // Bold stylized silhouette wave & mountain emblem (original art)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(pad, 360);
    ctx.quadraticCurveTo(155, 200, 255, 295);
    ctx.quadraticCurveTo(340, 355, 512 - pad, 230);
    ctx.lineTo(512 - pad, 512 - pad);
    ctx.lineTo(pad, 512 - pad);
    ctx.closePath();
    ctx.fill();

    // Crisp orbital ring
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(256, 260, 128, 38, -0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Minimal clean poster typography (original label)
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KOMA', 256, 122);
    ctx.font = '700 20px monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText('STUDIO · EDITION 07', 256, 152);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px monospace';
    ctx.fillText('FLOW // ARCHIVE', 256, 434);
    ctx.restore();
  } else {
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(256, 256, 80, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function getFabricMaterialProps(fabric: GarmentFabric): {
  roughness: number;
  metalness: number;
  sheen: number;
  sheenRoughness: number;
  bumpScale: number;
} {
  switch (fabric) {
    case 'silk':
      return { roughness: 0.34, metalness: 0.08, sheen: 0.75, sheenRoughness: 0.35, bumpScale: 0.002 };
    case 'velvet':
      return { roughness: 0.78, metalness: 0.02, sheen: 1.0, sheenRoughness: 0.42, bumpScale: 0.004 };
    case 'leather':
      return { roughness: 0.32, metalness: 0.14, sheen: 0.1, sheenRoughness: 0.6, bumpScale: 0.006 };
    case 'nylon':
      return { roughness: 0.4, metalness: 0.08, sheen: 0.25, sheenRoughness: 0.45, bumpScale: 0.002 };
    case 'denim':
      return { roughness: 0.86, metalness: 0.0, sheen: 0.15, sheenRoughness: 0.75, bumpScale: 0.009 };
    case 'wool':
      return { roughness: 0.92, metalness: 0.0, sheen: 0.4, sheenRoughness: 0.82, bumpScale: 0.008 };
    case 'fleece':
      return { roughness: 0.94, metalness: 0.0, sheen: 0.36, sheenRoughness: 0.84, bumpScale: 0.007 };
    case 'ribbed':
      return { roughness: 0.84, metalness: 0.0, sheen: 0.28, sheenRoughness: 0.72, bumpScale: 0.015 };
    case 'linen':
      return { roughness: 0.88, metalness: 0.0, sheen: 0.15, sheenRoughness: 0.8, bumpScale: 0.006 };
    default:
      return { roughness: 0.84, metalness: 0.0, sheen: 0.24, sheenRoughness: 0.76, bumpScale: 0.005 };
  }
}
