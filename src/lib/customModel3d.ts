import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

export type CustomSurfaceMode = 'original' | 'clay' | 'mannequin' | 'wireframe';

export interface DiscoveredBoneNode {
  id: string;
  label: string;
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
}

export interface LoadedCustomModel {
  fileName: string;
  root: THREE.Group;
  pickables: THREE.Mesh[];
  bones: DiscoveredBoneNode[];
  hasAnimations: boolean;
  setPlaying: (playing: boolean) => void;
  updateAnimation: (dt: number) => boolean;
  findNearestBoneIndex: (worldPoint: THREE.Vector3) => number;
  applySurfaceMode: (mode: CustomSurfaceMode) => void;
  resetBones: () => void;
  dispose: () => void;
}

function cleanBoneLabel(raw: string, fallbackIndex: number): string {
  const stripped = raw
    .replace(/^mixamorig[:_]?/i, '')
    .replace(/^Armature[|:/_]?/i, '')
    .replace(/^Bip01[_\s]?/i, '')
    .replace(/^DEF[-_]/i, '')
    .trim();
  if (!stripped) return `Bone ${fallbackIndex + 1}`;
  return stripped.length > 14 ? `${stripped.slice(0, 13)}…` : stripped;
}

export async function loadCustom3DModelFile(file: File): Promise<LoadedCustomModel> {
  const lower = file.name.toLowerCase();
  const ext = lower.split('.').pop() ?? '';
  if (!['glb', 'gltf', 'fbx', 'obj'].includes(ext)) {
    throw new Error('Unsupported format. Please upload .GLB, .GLTF, .FBX, or .OBJ.');
  }

  const blobUrl = URL.createObjectURL(file);

  try {
    let loadedObject: THREE.Object3D;
    let clips: THREE.AnimationClip[] = [];

    if (ext === 'glb' || ext === 'gltf') {
      const draco = new DRACOLoader();
      draco.setDecoderPath('/draco/');
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      try {
        const gltf = await loader.loadAsync(blobUrl);
        loadedObject = gltf.scene;
        clips = gltf.animations ?? [];
      } finally {
        draco.dispose();
      }
    } else if (ext === 'fbx') {
      const loader = new FBXLoader();
      const fbx = await loader.loadAsync(blobUrl);
      loadedObject = fbx;
      clips = fbx.animations ?? [];
    } else {
      const loader = new OBJLoader();
      loadedObject = await loader.loadAsync(blobUrl);
    }

    const root = new THREE.Group();
    root.add(loadedObject);
    root.updateMatrixWorld(true);

    // Auto-scale to 1.74m studio height & ground soles cleanly at y = 0.000
    const box = new THREE.Box3().setFromObject(loadedObject);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.y, size.x * 0.85, size.z * 0.85, 0.001);
    const targetHeight = size.y >= Math.max(size.x, size.z) * 0.6 ? 1.74 : 1.35;
    const scale = targetHeight / maxDim;

    loadedObject.scale.multiplyScalar(scale);
    loadedObject.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(loadedObject);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    loadedObject.position.x -= scaledCenter.x;
    loadedObject.position.z -= scaledCenter.z;
    loadedObject.position.y -= scaledBox.min.y;
    root.updateMatrixWorld(true);

    // Collect pickable meshes, original materials, and rigged skeleton bones
    const pickables: THREE.Mesh[] = [];
    const origMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    const bones: DiscoveredBoneNode[] = [];
    const seenBones = new Set<THREE.Object3D>();
    const wireOverlays: THREE.LineSegments[] = [];

    const clayMat = new THREE.MeshStandardMaterial({
      color: '#c49072',
      roughness: 0.66,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const mannequinMat = new THREE.MeshStandardMaterial({
      color: '#d8dce3',
      roughness: 0.36,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const wireLineMat = new THREE.LineBasicMaterial({
      color: 0x161b24,
      transparent: true,
      opacity: 0.62,
    });

    loadedObject.traverse((obj) => {
      if (obj instanceof THREE.Bone && !seenBones.has(obj)) {
        seenBones.add(obj);
        bones.push({
          id: obj.uuid,
          label: cleanBoneLabel(obj.name, bones.length),
          bone: obj,
          restQuat: obj.quaternion.clone(),
        });
      }
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.frustumCulled = false;
        pickables.push(obj);
        origMaterials.set(obj, obj.material);

        // Non-skinned static mesh edge overlay for clean wireframe inspection
        if (!(obj instanceof THREE.SkinnedMesh) && obj.geometry) {
          const edges = new THREE.EdgesGeometry(obj.geometry, 24);
          const line = new THREE.LineSegments(edges, wireLineMat);
          line.visible = false;
          obj.add(line);
          wireOverlays.push(line);
        }
      }
    });

    // If model has no skeleton bones (e.g., .OBJ or static sculpt), allow rotating the root pivot
    if (bones.length === 0) {
      bones.push({
        id: root.uuid,
        label: 'Model Root',
        bone: loadedObject,
        restQuat: loadedObject.quaternion.clone(),
      });
    }

    // Animation Mixer support for animated .GLB / .FBX characters
    const mixer = clips.length > 0 ? new THREE.AnimationMixer(loadedObject) : null;
    const action = mixer && clips[0] ? mixer.clipAction(clips[0]) : null;
    let isPlaying = Boolean(action);
    if (action) action.play();

    const setPlaying = (playing: boolean) => {
      isPlaying = playing && Boolean(action);
      if (action) {
        action.paused = !isPlaying;
      }
    };

    const updateAnimation = (dt: number): boolean => {
      if (mixer && isPlaying) {
        mixer.update(dt);
        return true;
      }
      return false;
    };

    const _bonePos = new THREE.Vector3();
    const findNearestBoneIndex = (worldPoint: THREE.Vector3): number => {
      if (bones.length <= 1) return 0;
      let bestIdx = 0;
      let bestDist = Infinity;
      root.updateMatrixWorld(true);
      for (let i = 0; i < bones.length; i++) {
        bones[i].bone.getWorldPosition(_bonePos);
        const d = _bonePos.distanceToSquared(worldPoint);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const setWireframeFlag = (mat: THREE.Material, wf: boolean) => {
      if ('wireframe' in mat) {
        (mat as THREE.MeshStandardMaterial).wireframe = wf;
      }
    };

    const applySurfaceMode = (mode: CustomSurfaceMode) => {
      for (const l of wireOverlays) l.visible = mode === 'wireframe';

      for (const mesh of pickables) {
        const orig = origMaterials.get(mesh);
        if (!orig) continue;

        if (mode === 'clay') {
          mesh.material = clayMat;
          setWireframeFlag(clayMat, false);
        } else if (mode === 'mannequin') {
          mesh.material = mannequinMat;
          setWireframeFlag(mannequinMat, false);
        } else if (mode === 'wireframe') {
          if (mesh instanceof THREE.SkinnedMesh) {
            mesh.material = mannequinMat;
            setWireframeFlag(mannequinMat, true);
          } else {
            mesh.material = clayMat;
            setWireframeFlag(clayMat, false);
          }
        } else {
          mesh.material = orig;
          if (Array.isArray(orig)) orig.forEach((m) => setWireframeFlag(m, false));
          else setWireframeFlag(orig, false);
        }
      }
    };

    const resetBones = () => {
      for (const b of bones) {
        b.bone.quaternion.copy(b.restQuat);
      }
    };

    const dispose = () => {
      if (mixer) mixer.stopAllAction();
      const seenGeo = new Set<THREE.BufferGeometry>();
      const seenMat = new Set<THREE.Material>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          if (obj.geometry && !seenGeo.has(obj.geometry)) {
            seenGeo.add(obj.geometry);
            obj.geometry.dispose();
          }
        }
      });
      for (const orig of origMaterials.values()) {
        const arr = Array.isArray(orig) ? orig : [orig];
        for (const m of arr) {
          if (!seenMat.has(m)) {
            seenMat.add(m);
            m.dispose();
          }
        }
      }
      clayMat.dispose();
      mannequinMat.dispose();
      wireLineMat.dispose();
    };

    return {
      fileName: file.name,
      root,
      pickables,
      bones,
      hasAnimations: clips.length > 0,
      setPlaying,
      updateAnimation,
      findNearestBoneIndex,
      applySurfaceMode,
      resetBones,
      dispose,
    };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
