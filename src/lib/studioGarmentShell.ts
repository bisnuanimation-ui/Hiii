import * as THREE from 'three';
import { ArchetypeSpec, MannequinRig } from './anatomyMannequin';

export type GarmentShellStyle = 'top' | 'dress' | 'wrap';

export interface GarmentConfig {
  visible: boolean;
  style: GarmentShellStyle;
  textureUrl: string | null;
  tint: string;
  fitScale: number; // 0.96 to 1.28
  lengthScale: number; // 0.72 to 1.35
  offsetY: number; // -0.10 to 0.10
  roughness: number; // 0.2 to 1.0
  opacity: number; // 0.25 to 1.0
}

export const DEFAULT_GARMENT_CONFIG: GarmentConfig = {
  visible: false,
  style: 'top',
  textureUrl: null,
  tint: '#d4d8e2',
  fitScale: 1.06,
  lengthScale: 1.0,
  offsetY: 0,
  roughness: 0.78,
  opacity: 0.96,
};

export interface FaceOverlayConfig {
  enabled: boolean;
  imageUrl: string | null;
  opacity: number; // 0 to 1
  scale: number; // 0.6 to 1.8
  offsetX: number; // -0.5 to 0.5
  offsetY: number; // -0.5 to 0.5
  lightMatch: number; // 0 (shaded) to 1 (bright/emissive balance)
  tintStrength: number; // 0 to 1 (skin-tone match on body)
}

export const DEFAULT_FACE_OVERLAY_CONFIG: FaceOverlayConfig = {
  enabled: false,
  imageUrl: null,
  opacity: 0.85,
  scale: 1.05,
  offsetX: 0,
  offsetY: 0,
  lightMatch: 0.35,
  tintStrength: 0.45,
};

interface GarmentRing {
  y: number;
  rx: number;
  rz: number;
  cz?: number;
}

function createGarmentLoft(rings: GarmentRing[], radialSegs = 28): THREE.BufferGeometry {
  const numRings = rings.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri < numRings; ri++) {
    const r = rings[ri];
    const v = numRings > 1 ? ri / (numRings - 1) : 0;
    for (let si = 0; si <= radialSegs; si++) {
      const u = si / radialSegs;
      // Rotate angle so seam sits at the back (-Z) and front (+Z) maps cleanly around u = 0.5
      const theta = u * Math.PI * 2 - Math.PI * 0.5;
      const x = Math.cos(theta) * r.rx;
      const z = Math.sin(theta) * r.rz + (r.cz ?? 0);
      positions.push(x, r.y, z);
      uvs.push(u, v);
    }
  }

  for (let ri = 0; ri < numRings - 1; ri++) {
    for (let si = 0; si < radialSegs; si++) {
      const a = ri * cols + si;
      const b = a + 1;
      const c = (ri + 1) * cols + si;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createDefaultFabricTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle woven knit pattern so default shells look like real fabric before upload
  ctx.strokeStyle = 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 256; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  for (let j = 0; j < 256; j += 8) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(256, j);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export interface AttachedGarmentHandle {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Attaches a procedural textured garment shell (Top / Hoodie, Dress / Skirt, or Full Wrap)
 * directly to the character's torso/pelvis joints so it follows poses smoothly.
 */
export function attachGarmentShell(
  rig: MannequinRig,
  config: GarmentConfig,
  maxAnisotropy = 4,
  onTextureReady?: () => void
): AttachedGarmentHandle | null {
  if (!config.visible) return null;

  const spec: ArchetypeSpec = rig.archetype;
  const group = new THREE.Group();
  const fit = config.fitScale;
  const len = config.lengthScale;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.tint),
    roughness: config.roughness,
    metalness: 0.02,
    transparent: config.opacity < 0.99,
    opacity: config.opacity,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  let activeTex: THREE.Texture | null = null;
  let disposed = false;

  if (config.textureUrl) {
    const loader = new THREE.TextureLoader();
    loader.load(
      config.textureUrl,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAnisotropy;
        mat.map = tex;
        mat.needsUpdate = true;
        activeTex = tex;
        onTextureReady?.();
      },
      undefined,
      () => {
        // Fallback to procedural fabric weave if uploaded texture fails to decode
        if (disposed) return;
        const fallback = createDefaultFabricTexture();
        mat.map = fallback;
        mat.needsUpdate = true;
        activeTex = fallback;
        onTextureReady?.();
      }
    );
  } else {
    activeTex = createDefaultFabricTexture();
    activeTex.anisotropy = maxAnisotropy;
    mat.map = activeTex;
  }

  const abdomenLen = spec.torsoLen * 0.36;
  const ribH = spec.torsoLen * 0.65;
  const bodyGeos: THREE.BufferGeometry[] = [];

  if (config.style === 'top') {
    const geo = createGarmentLoft([
      { y: -abdomenLen * 0.85 * len, rx: spec.waistWidth * 1.18 * fit, rz: spec.waistDepth * 1.18 * fit, cz: 0.008 },
      { y: -abdomenLen * 0.1 * len, rx: spec.waistWidth * 1.16 * fit, rz: spec.waistDepth * 1.14 * fit, cz: 0.01 },
      { y: ribH * 0.36, rx: spec.chestWidth * 1.18 * fit, rz: spec.chestDepth * 1.2 * fit + spec.chestContour * 0.65, cz: 0.014 },
      { y: ribH * 0.72, rx: spec.shoulderWidth * 1.04 * fit, rz: spec.chestDepth * 1.05 * fit + spec.chestContour * 0.5, cz: 0.008 },
      { y: ribH * 0.94, rx: spec.shoulderWidth * 0.72 * fit, rz: spec.chestDepth * 0.72 * fit, cz: -0.004 },
    ]);
    bodyGeos.push(geo);
    const torsoShell = new THREE.Mesh(geo, mat);
    torsoShell.castShadow = true;
    torsoShell.receiveShadow = true;
    group.add(torsoShell);

    // Subtle drop-shoulder sleeve cuffs
    for (const side of [-1, 1]) {
      const sleeveGeo = new THREE.CylinderGeometry(
        spec.armThickness * 1.55 * fit,
        spec.armThickness * 1.38 * fit,
        spec.upperArmLen * 0.58 * len,
        18,
        1,
        true
      );
      bodyGeos.push(sleeveGeo);
      const sleeve = new THREE.Mesh(sleeveGeo, mat);
      sleeve.position.set(side * spec.shoulderWidth * 1.08 * fit, ribH * 0.72, 0.002);
      sleeve.rotation.z = side * 0.52;
      sleeve.castShadow = true;
      group.add(sleeve);
    }
  } else if (config.style === 'dress') {
    const geo = createGarmentLoft([
      { y: -(abdomenLen + 0.38 * spec.thighLen * len), rx: spec.hipWidth * 1.85 * fit, rz: spec.hipDepth * 1.65 * fit, cz: -0.008 },
      { y: -(abdomenLen + 0.14 * spec.thighLen * len), rx: spec.hipWidth * 1.48 * fit, rz: spec.hipDepth * 1.36 * fit, cz: -0.004 },
      { y: -abdomenLen * 0.55, rx: spec.waistWidth * 1.12 * fit, rz: spec.waistDepth * 1.12 * fit, cz: 0.006 },
      { y: ribH * 0.32, rx: spec.chestWidth * 1.12 * fit, rz: spec.chestDepth * 1.14 * fit + spec.chestContour * 0.65, cz: 0.012 },
      { y: ribH * 0.76, rx: spec.shoulderWidth * 0.88 * fit, rz: spec.chestDepth * 0.94 * fit + spec.chestContour * 0.35, cz: 0.004 },
      { y: ribH * 0.92, rx: spec.shoulderWidth * 0.52 * fit, rz: spec.chestDepth * 0.62 * fit, cz: -0.004 },
    ]);
    bodyGeos.push(geo);
    const dressMesh = new THREE.Mesh(geo, mat);
    dressMesh.castShadow = true;
    dressMesh.receiveShadow = true;
    group.add(dressMesh);
  } else {
    // Full snug UV wrap layer over torso + hips
    const geo = createGarmentLoft([
      { y: -abdomenLen * 1.25 * len, rx: spec.hipWidth * 1.09 * fit, rz: spec.hipDepth * 1.12 * fit, cz: -0.008 },
      { y: -abdomenLen * 0.6, rx: spec.waistWidth * 1.08 * fit, rz: spec.waistDepth * 1.08 * fit, cz: 0.004 },
      { y: ribH * 0.3, rx: spec.chestWidth * 1.12 * fit, rz: spec.chestDepth * 1.12 * fit + spec.chestContour * 0.55, cz: 0.01 },
      { y: ribH * 0.76, rx: spec.shoulderWidth * 0.92 * fit, rz: spec.chestDepth * 0.88 * fit, cz: 0.0 },
      { y: ribH * 0.94, rx: spec.shoulderWidth * 0.52 * fit, rz: spec.chestDepth * 0.58 * fit, cz: -0.006 },
    ]);
    bodyGeos.push(geo);
    const wrapMesh = new THREE.Mesh(geo, mat);
    wrapMesh.castShadow = true;
    wrapMesh.receiveShadow = true;
    group.add(wrapMesh);
  }

  group.position.y = config.offsetY;
  rig.joints.chest.add(group);

  const dispose = () => {
    disposed = true;
    rig.joints.chest.remove(group);
    bodyGeos.forEach((g) => g.dispose());
    if (activeTex) activeTex.dispose();
    mat.dispose();
  };

  return { group, dispose };
}

export interface AttachedFaceOverlayHandle {
  mesh: THREE.Mesh;
  dispose: () => void;
}

/**
 * Projects an uploaded real portrait / reference photo gently over the character's face
 * with soft radial alpha falloff, alignment, opacity, and lighting balance controls.
 */
export function attachFaceOverlay(
  rig: MannequinRig,
  config: FaceOverlayConfig,
  maxAnisotropy = 4,
  onTextureReady?: () => void
): AttachedFaceOverlayHandle | null {
  if (!config.enabled || !config.imageUrl) return null;
  const headUnit = rig.joints.head.userData.headUnit as THREE.Group | undefined;
  if (!headUnit) return null;

  // Curved front-facing face patch hugging the sculpted skull (+Z side)
  const geo = new THREE.SphereGeometry(0.114, 28, 22, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.24, Math.PI * 0.54);
  geo.rotateY(Math.PI * 0.5);
  geo.scale(0.95, 1.04, 1.02);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
    transparent: true,
    opacity: config.opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: config.lightMatch * 0.42,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.112, 0.002);
  mesh.renderOrder = 10;
  headUnit.add(mesh);

  let disposed = false;
  let canvasTex: THREE.CanvasTexture | null = null;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (disposed) return;
    // Render photo onto a feathered radial mask canvas for seamless blending onto the 3D head
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    const drawAspect = img.width / Math.max(1, img.height);
    const drawW = drawAspect >= 1 ? size * drawAspect * config.scale : size * config.scale;
    const drawH = drawAspect >= 1 ? size * config.scale : (size / drawAspect) * config.scale;
    const dx = (size - drawW) * 0.5 + config.offsetX * size * 0.45;
    const dy = (size - drawH) * 0.5 + config.offsetY * size * 0.45;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    // Apply soft elliptical vignette alpha mask so edges blend seamlessly into the 3D head
    ctx.globalCompositeOperation = 'destination-in';
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.18, size * 0.5, size * 0.5, size * 0.47);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.68, 'rgba(0,0,0,0.88)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    mat.map = tex;
    mat.emissiveMap = tex;
    mat.needsUpdate = true;
    canvasTex = tex;
    onTextureReady?.();
  };
  img.src = config.imageUrl;

  const dispose = () => {
    disposed = true;
    headUnit.remove(mesh);
    geo.dispose();
    if (canvasTex) canvasTex.dispose();
    mat.dispose();
  };

  return { mesh, dispose };
}

/**
 * Samples an average warm skin-tone color from the center region of an uploaded portrait photo.
 */
export function sampleSkinToneFromDataUrl(dataUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0, 64, 64);
      const data = ctx.getImageData(20, 18, 24, 24).data;
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 120) continue;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
      if (!count) return resolve(null);
      const hex = new THREE.Color(r / (count * 255), g / (count * 255), b / (count * 255)).getHexString();
      resolve(`#${hex}`);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Generates a side-by-side PNG combining the rendered 3D pose and the uploaded reference image
 * for downstream AI image-to-image or 3D refinement workflows.
 */
export function composePoseReferenceSheet(
  poseDataUrl: string,
  refDataUrl: string | null,
  label: string
): Promise<string> {
  return new Promise((resolve) => {
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((res) => {
        const i = new Image();
        i.crossOrigin = 'anonymous';
        i.onload = () => res(i);
        i.onerror = () => res(null);
        i.src = src;
      });

    Promise.all([loadImg(poseDataUrl), refDataUrl ? loadImg(refDataUrl) : Promise.resolve(null)]).then(
      ([poseImg, refImg]) => {
        const w = refImg ? 1280 : 720;
        const h = 840;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#12141a';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 20px sans-serif';
        ctx.fillText(`Pose + Reference Sheet  ·  ${label}`, 28, 38);

        const drawFit = (img: HTMLImageElement, x: number, y: number, bw: number, bh: number, title: string) => {
          ctx.fillStyle = '#1b1e28';
          ctx.fillRect(x, y, bw, bh);
          const ratio = Math.min(bw / Math.max(1, img.width), bh / Math.max(1, img.height));
          const dw = img.width * ratio;
          const dh = img.height * ratio;
          ctx.drawImage(img, x + (bw - dw) * 0.5, y + (bh - dh) * 0.5, dw, dh);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(title, x + bw * 0.5, y + bh + 26);
          ctx.textAlign = 'left';
        };

        if (poseImg && refImg) {
          drawFit(poseImg, 28, 58, 598, 720, '3D POSE GUIDE');
          drawFit(refImg, 654, 58, 598, 720, 'REFERENCE PHOTO');
        } else if (poseImg) {
          drawFit(poseImg, 28, 58, 664, 720, '3D POSE GUIDE');
        }

        resolve(c.toDataURL('image/png'));
      }
    );
  });
}
