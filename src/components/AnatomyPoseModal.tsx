import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  Activity,
  Armchair,
  Baby,
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  FlipHorizontal2,
  Footprints,
  GraduationCap,
  Hand,
  Move,
  Pause,
  PersonStanding,
  Play,
  Rotate3d,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  User,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import {
  BODY_JOINT_LIST,
  BODY_POSE_PRESETS,
  BodyJointId,
  BodyPoseMap,
  buildHumanCharacterRig,
  buildStandaloneHandRig,
  CHARACTER_DEFAULTS,
  CharacterAppearance,
  CharacterId,
  cloneHandFingers,
  FingerId,
  FingerSegmentId,
  HAND_POSE_PRESETS,
  HandFingersPose,
  HandSide,
  HumanCharacterRig,
  mirrorBodyPose,
  sampleRunningPose,
  StandaloneHandRig,
} from '../lib/humanCharacters3d';

interface AnatomyPoseModalProps {
  onClose: () => void;
  onStampToLayer: (dataUrl: string) => void;
  onSendToReference: (dataUrl: string) => void;
}

type StudioSection = 'body' | 'hand';
type BodyDockTab = 'poses' | 'points' | 'hands';
type HandTargetScope = 'left' | 'right' | 'both';

const STUDIO_BG = 0xf5f6f9;
const STUDIO_FLOOR = 0xebedf3;

const FINGER_LABELS: Array<{ id: FingerId; short: string }> = [
  { id: 'thumb', short: 'Thumb' },
  { id: 'index', short: 'Index' },
  { id: 'middle', short: 'Middle' },
  { id: 'ring', short: 'Ring' },
  { id: 'pinky', short: 'Pinky' },
];

const FINGER_SEGMENTS: Array<{ id: FingerSegmentId; label: string }> = [
  { id: 'base', label: 'Base' },
  { id: 'mid', label: 'Mid' },
  { id: 'tip', label: 'Tip' },
];

const _vec3 = new THREE.Vector3();

function clonePose(p: BodyPoseMap): BodyPoseMap {
  const out: BodyPoseMap = {};
  for (const [k, v] of Object.entries(p)) {
    if (v) out[k as BodyJointId] = [v[0], v[1], v[2]];
  }
  return out;
}

/** Applies a unified finger-gap spread offset across all 5 fingers proportionally */
function applyGapToHand(base: HandFingersPose, gapAmount: number): HandFingersPose {
  const out = cloneHandFingers(base);
  out.thumb.spread = THREE.MathUtils.clamp(Math.round(12 + gapAmount * 1.15), -18, 36);
  out.index.spread = THREE.MathUtils.clamp(Math.round(gapAmount * 0.9), -12, 26);
  out.middle.spread = 0;
  out.ring.spread = THREE.MathUtils.clamp(Math.round(-gapAmount * 0.85), -26, 12);
  out.pinky.spread = THREE.MathUtils.clamp(Math.round(-gapAmount * 1.35), -32, 10);
  return out;
}

function estimateGapFromHand(pose: HandFingersPose): number {
  return Math.round((pose.index.spread - pose.pinky.spread) * 0.44);
}

function estimateCurlFromHand(pose: HandFingersPose): number {
  const avg =
    (pose.index.curl + pose.middle.curl + pose.ring.curl + pose.pinky.curl) * 0.25;
  return Math.round(avg * 100);
}

export const AnatomyPoseModal: React.FC<AnatomyPoseModalProps> = ({
  onClose,
  onStampToLayer,
  onSendToReference: _onSendToReference,
}) => {
  void _onSendToReference;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [section, setSection] = useState<StudioSection>('body');
  const [characterId, setCharacterId] = useState<CharacterId>('male');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [showPoints, setShowPoints] = useState<boolean>(true);

  // Body state
  const [bodyTab, setBodyTab] = useState<BodyDockTab>('poses');
  const [activePoseId, setActivePoseId] = useState<string>('apose');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedJoint, setSelectedJoint] = useState<BodyJointId>('rightShoulder');
  const [gizmoMode, setGizmoMode] = useState<'rotate' | 'translate'>('rotate');
  const [bodyPose, setBodyPose] = useState<BodyPoseMap>(() =>
    clonePose(CHARACTER_DEFAULTS.male.defaultPose)
  );
  const [bodyRootOffset, setBodyRootOffset] = useState<[number, number, number]>([0, 0, 0]);
  const [bodyHandScope, setBodyHandScope] = useState<HandTargetScope>('both');

  // Hand state (synced across Body & Hands)
  const [handSide, setHandSide] = useState<HandSide>('right');
  const [selectedFinger, setSelectedFinger] = useState<FingerId | null>('index');
  const [selectedSegment, setSelectedSegment] = useState<FingerSegmentId>('base');
  const [activeHandPresetId, setActiveHandPresetId] = useState<string>('relaxed');
  const [leftFingers, setLeftFingers] = useState<HandFingersPose>(() =>
    cloneHandFingers(HAND_POSE_PRESETS[0].fingers)
  );
  const [rightFingers, setRightFingers] = useState<HandFingersPose>(() =>
    cloneHandFingers(HAND_POSE_PRESETS[0].fingers)
  );

  const rigRef = useRef<HumanCharacterRig | null>(null);
  const handRigRef = useRef<StandaloneHandRig | null>(null);

  const sectionRef = useRef<StudioSection>(section);
  sectionRef.current = section;
  const characterIdRef = useRef<CharacterId>(characterId);
  characterIdRef.current = characterId;
  const handSideRef = useRef<HandSide>(handSide);
  handSideRef.current = handSide;
  const poseRef = useRef<BodyPoseMap>(bodyPose);
  poseRef.current = bodyPose;
  const rootOffsetRef = useRef<[number, number, number]>(bodyRootOffset);
  rootOffsetRef.current = bodyRootOffset;
  const leftFingersRef = useRef<HandFingersPose>(leftFingers);
  leftFingersRef.current = leftFingers;
  const rightFingersRef = useRef<HandFingersPose>(rightFingers);
  rightFingersRef.current = rightFingers;
  const showPointsRef = useRef<boolean>(showPoints);
  showPointsRef.current = showPoints;
  const selectedJointRef = useRef<BodyJointId>(selectedJoint);
  selectedJointRef.current = selectedJoint;
  const selectedFingerRef = useRef<FingerId | null>(selectedFinger);
  selectedFingerRef.current = selectedFinger;
  const selectedSegmentRef = useRef<FingerSegmentId>(selectedSegment);
  selectedSegmentRef.current = selectedSegment;
  const gizmoModeRef = useRef<'rotate' | 'translate'>(gizmoMode);
  gizmoModeRef.current = gizmoMode;
  const isRunningRef = useRef<boolean>(isRunning);
  isRunningRef.current = isRunning;
  const draggingGizmoRef = useRef<boolean>(false);
  const runPhaseRef = useRef<number>(0.4);

  const appearanceRef = useRef<CharacterAppearance>({
    finish: 'mannequin',
    muscleHex: CHARACTER_DEFAULTS.male.muscleHex,
    tendonHex: CHARACTER_DEFAULTS.male.tendonHex,
    eyeHex: CHARACTER_DEFAULTS.male.eyeHex,
    expression: 'neutral',
    gazeX: 0,
    gazeY: 0,
  });

  const sceneApiRef = useRef<{
    transformControls: TransformControls;
    transformHelper: THREE.Object3D;
    highlightRing: THREE.Mesh;
    requestRender: () => void;
    rebuildStage: (sec: StudioSection, id: CharacterId, side: HandSide) => void;
    capturePng: () => string;
    snapshotCurrentRigPose: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isSoftwareGl = false;
    try {
      const probe =
        document.createElement('canvas').getContext('webgl2') ||
        document.createElement('canvas').getContext('webgl');
      if (!probe) {
        setWebglError('WebGL is unavailable on this browser.');
        return;
      }
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setWebglError('Unable to initialize 3D WebGL viewport.');
      return;
    }

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(STUDIO_BG);
    scene.fog = new THREE.Fog(STUDIO_BG, 9, 22);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.25;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(33, width / height, 0.08, 60);
    camera.position.set(1.12, 1.06, 2.90);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.45;
    controls.maxDistance = 7.0;
    controls.maxPolarAngle = Math.PI * 0.65;
    controls.target.set(0, 0.90, 0);
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd2e1, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf4, 1.55);
    keyLight.position.set(2.4, 4.2, 3.3);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -1.7;
    keyLight.shadow.camera.right = 1.7;
    keyLight.shadow.camera.top = 2.2;
    keyLight.shadow.camera.bottom = -0.6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf1f5ff, 0.85);
    rimLight.position.set(-2.4, 2.4, -2.8);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const fillPanel = new THREE.RectAreaLight(0xffffff, 0.75, 2.4, 3.0);
      fillPanel.position.set(-2.1, 1.6, 2.0);
      fillPanel.lookAt(0, 0.85, 0);
      scene.add(fillPanel);
    }

    const floorGroup = new THREE.Group();
    const floorGeo = new THREE.CircleGeometry(6.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: STUDIO_FLOOR,
      roughness: 0.94,
      metalness: 0.01,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    floorGroup.add(floorMesh);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d')!;
    const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(35,39,48,0.22)');
    grad.addColorStop(0.55, 'rgba(35,39,48,0.08)');
    grad.addColorStop(1, 'rgba(35,39,48,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    floorGroup.add(contactShadow);
    scene.add(floorGroup);

    const ringGeo = new THREE.TorusGeometry(0.056, 0.0048, 8, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2b7ff7,
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
    const highlightRing = new THREE.Mesh(ringGeo, ringMat);
    highlightRing.visible = false;
    highlightRing.renderOrder = 10;
    scene.add(highlightRing);

    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setMode('rotate');
    transformControls.setSpace('local');
    transformControls.setSize(0.62);
    const transformHelper = transformControls.getHelper();
    transformHelper.visible = false;
    scene.add(transformHelper);

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let camGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, clock.getDelta()));
        let needsMore = false;

        if (camGoal) {
          const factor = 1 - Math.exp(-12 * dt);
          camera.position.lerp(camGoal.pos, factor);
          controls.target.lerp(camGoal.target, factor);
          if (
            camera.position.distanceTo(camGoal.pos) < 0.004 &&
            controls.target.distanceTo(camGoal.target) < 0.004
          ) {
            camera.position.copy(camGoal.pos);
            controls.target.copy(camGoal.target);
            camGoal = null;
          } else {
            needsMore = true;
          }
        }

        const rig = rigRef.current;
        if (sectionRef.current === 'body' && rig) {
          if (isRunningRef.current && !draggingGizmoRef.current) {
            runPhaseRef.current += dt * 7.8;
            const runSample = sampleRunningPose(runPhaseRef.current);
            const childScale = characterIdRef.current === 'child' ? 0.65 : 1.0;
            const targetLift = runSample.liftY * childScale;
            rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, targetLift, 16, dt);
            for (const meta of BODY_JOINT_LIST) {
              const b = rig.bones[meta.id];
              const deg = runSample.joints[meta.id] ?? [0, 0, 0];
              const tx = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[0], meta.minDeg[0], meta.maxDeg[0]));
              const ty = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[1], meta.minDeg[1], meta.maxDeg[1]));
              const tz = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[2], meta.minDeg[2], meta.maxDeg[2]));
              b.rotation.set(
                THREE.MathUtils.damp(b.rotation.x, tx, 18, dt),
                THREE.MathUtils.damp(b.rotation.y, ty, 18, dt),
                THREE.MathUtils.damp(b.rotation.z, tz, 18, dt)
              );
            }
            needsMore = true;
          } else if (!draggingGizmoRef.current) {
            const [ox, oy, oz] = rootOffsetRef.current;
            const nxRoot = THREE.MathUtils.damp(rig.root.position.x, ox, 14, dt);
            const nyRoot = THREE.MathUtils.damp(rig.root.position.y, oy, 14, dt);
            const nzRoot = THREE.MathUtils.damp(rig.root.position.z, oz, 14, dt);
            if (Math.abs(nxRoot - ox) > 0.001 || Math.abs(nyRoot - oy) > 0.001 || Math.abs(nzRoot - oz) > 0.001) {
              needsMore = true;
            }
            rig.root.position.set(nxRoot, nyRoot, nzRoot);

            const tgtPose = poseRef.current;
            for (const meta of BODY_JOINT_LIST) {
              const b = rig.bones[meta.id];
              const deg = tgtPose[meta.id] ?? [0, 0, 0];
              const tx = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[0], meta.minDeg[0], meta.maxDeg[0]));
              const ty = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[1], meta.minDeg[1], meta.maxDeg[1]));
              const tz = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(deg[2], meta.minDeg[2], meta.maxDeg[2]));
              const nx = THREE.MathUtils.damp(b.rotation.x, tx, 16, dt);
              const ny = THREE.MathUtils.damp(b.rotation.y, ty, 16, dt);
              const nz = THREE.MathUtils.damp(b.rotation.z, tz, 16, dt);
              if (Math.abs(nx - tx) > 0.001 || Math.abs(ny - ty) > 0.001 || Math.abs(nz - tz) > 0.001) {
                needsMore = true;
              }
              b.rotation.set(nx, ny, nz);
            }
          }
        }

        if (transformControls.object && highlightRing.visible) {
          transformControls.object.getWorldPosition(_vec3);
          highlightRing.position.copy(_vec3);
          highlightRing.quaternion.copy(camera.quaternion);
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const snapshotCurrentRigPose = () => {
      const rig = rigRef.current;
      if (!rig) return;
      const next: BodyPoseMap = {};
      for (const meta of BODY_JOINT_LIST) {
        const b = rig.bones[meta.id];
        next[meta.id] = [
          THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(b.rotation.x)), meta.minDeg[0], meta.maxDeg[0]),
          THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(b.rotation.y)), meta.minDeg[1], meta.maxDeg[1]),
          THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(b.rotation.z)), meta.minDeg[2], meta.maxDeg[2]),
        ];
      }
      poseRef.current = next;
      const nextOffset: [number, number, number] = [
        rig.root.position.x,
        rig.root.position.y,
        rig.root.position.z,
      ];
      rootOffsetRef.current = nextOffset;
      setBodyPose(next);
      setBodyRootOffset(nextOffset);
      setActivePoseId('custom');
    };

    const clearRigs = () => {
      transformControls.detach();
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      if (handRigRef.current) {
        scene.remove(handRigRef.current.root);
        handRigRef.current.dispose();
        handRigRef.current = null;
      }
    };

    const rebuildStage = (sec: StudioSection, id: CharacterId, side: HandSide) => {
      clearRigs();

      if (sec === 'hand') {
        floorGroup.visible = false;
        const hRig = buildStandaloneHandRig(id, side);
        hRig.applyFingers(side === 'left' ? leftFingersRef.current : rightFingersRef.current);
        hRig.setShowJointMarkers(showPointsRef.current);
        hRig.setActiveJoint(selectedFingerRef.current, selectedSegmentRef.current);
        scene.add(hRig.root);
        handRigRef.current = hRig;

        const targetObj =
          selectedFingerRef.current === null
            ? hRig.wristPivot
            : hRig.fingers[selectedFingerRef.current][`${selectedSegmentRef.current}Pivot`];
        transformControls.setMode('rotate');
        transformControls.setSize(selectedFingerRef.current === null ? 0.62 : 0.34);
        transformControls.attach(targetObj);
        transformHelper.visible = true;
        highlightRing.visible = true;
        camGoal = { pos: new THREE.Vector3(0.45, 0.88, 1.85), target: new THREE.Vector3(0, 0.68, 0) };
      } else {
        floorGroup.visible = true;
        const next = buildHumanCharacterRig(id, appearanceRef.current);
        next.root.position.set(...rootOffsetRef.current);
        const tgt = poseRef.current;
        for (const meta of BODY_JOINT_LIST) {
          const deg = tgt[meta.id] ?? [0, 0, 0];
          next.bones[meta.id].rotation.set(
            THREE.MathUtils.degToRad(deg[0]),
            THREE.MathUtils.degToRad(deg[1]),
            THREE.MathUtils.degToRad(deg[2])
          );
        }
        next.applyHandFingers('left', leftFingersRef.current);
        next.applyHandFingers('right', rightFingersRef.current);
        next.setShowJointMarkers(showPointsRef.current);
        next.setActiveJointMarker(selectedJointRef.current);
        scene.add(next.root);
        rigRef.current = next;

        if (id === 'child') {
          camGoal = { pos: new THREE.Vector3(0.84, 0.74, 2.15), target: new THREE.Vector3(0, 0.62, 0) };
        } else {
          camGoal = { pos: new THREE.Vector3(1.12, 1.06, 2.90), target: new THREE.Vector3(0, 0.90, 0) };
        }
      }
      requestRender();
    };

    transformControls.addEventListener('dragging-changed', (event: { value: unknown }) => {
      draggingGizmoRef.current = Boolean(event.value);
      controls.enabled = !draggingGizmoRef.current;
      if (draggingGizmoRef.current && sectionRef.current === 'body' && isRunningRef.current) {
        isRunningRef.current = false;
        setIsRunning(false);
        snapshotCurrentRigPose();
      }
      requestRender();
    });

    transformControls.addEventListener('objectChange', () => {
      const obj = transformControls.object;
      if (!obj) return;

      if (sectionRef.current === 'body' && rigRef.current) {
        if (gizmoModeRef.current === 'translate' && obj === rigRef.current.root) {
          const nextOffset: [number, number, number] = [
            THREE.MathUtils.clamp(obj.position.x, -1.5, 1.5),
            THREE.MathUtils.clamp(obj.position.y, -0.75, 1.2),
            THREE.MathUtils.clamp(obj.position.z, -1.5, 1.5),
          ];
          obj.position.set(...nextOffset);
          rootOffsetRef.current = nextOffset;
          setBodyRootOffset(nextOffset);
          setActivePoseId('custom');
        } else {
          for (const meta of BODY_JOINT_LIST) {
            if (rigRef.current.bones[meta.id] === obj) {
              const rx = THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(obj.rotation.x)), meta.minDeg[0], meta.maxDeg[0]);
              const ry = THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(obj.rotation.y)), meta.minDeg[1], meta.maxDeg[1]);
              const rz = THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(obj.rotation.z)), meta.minDeg[2], meta.maxDeg[2]);
              setActivePoseId('custom');
              setBodyPose((prev) => ({ ...prev, [meta.id]: [rx, ry, rz] }));
              break;
            }
          }
        }
      } else if (sectionRef.current === 'hand' && handRigRef.current) {
        const hRig = handRigRef.current;
        const m = hRig.side === 'left' ? 1 : -1;
        for (const fid of ['thumb', 'index', 'middle', 'ring', 'pinky'] as FingerId[]) {
          const nodes = hRig.fingers[fid];
          const setter = hRig.side === 'left' ? setLeftFingers : setRightFingers;
          if (nodes.basePivot === obj) {
            if (fid === 'thumb') {
              const bCurl = THREE.MathUtils.clamp(-obj.rotation.x / 0.62, 0, 1);
              const sp = THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg((-obj.rotation.z / m - 0.44) / 0.68)), -25, 35);
              setActiveHandPresetId('custom');
              setter((prev) => ({ ...prev, [fid]: { ...prev[fid], baseCurl: bCurl, spread: sp } }));
            } else {
              const bCurl = THREE.MathUtils.clamp(-obj.rotation.x / 1.38, 0, 1);
              const sp = THREE.MathUtils.clamp(Math.round(THREE.MathUtils.radToDeg(obj.rotation.z / (m * 0.82))), -25, 30);
              setActiveHandPresetId('custom');
              setter((prev) => ({ ...prev, [fid]: { ...prev[fid], baseCurl: bCurl, spread: sp } }));
            }
            break;
          } else if (nodes.midPivot === obj) {
            const div = fid === 'thumb' ? 0.78 : 1.62;
            const mCurl = THREE.MathUtils.clamp(-obj.rotation.x / div, 0, 1);
            setActiveHandPresetId('custom');
            setter((prev) => ({ ...prev, [fid]: { ...prev[fid], midCurl: mCurl } }));
            break;
          } else if (nodes.tipPivot === obj) {
            const div = fid === 'thumb' ? 0.72 : 1.15;
            const tCurl = THREE.MathUtils.clamp(-obj.rotation.x / div, 0, 1);
            setActiveHandPresetId('custom');
            setter((prev) => ({ ...prev, [fid]: { ...prev[fid], tipCurl: tCurl } }));
            break;
          }
        }
      }
      requestRender();
    });

    controls.addEventListener('start', () => {
      camGoal = null;
    });
    controls.addEventListener('change', requestRender);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (draggingGizmoRef.current) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (sectionRef.current === 'hand' && handRigRef.current) {
        const hits = raycaster.intersectObjects(handRigRef.current.pickables, false);
        if (hits.length > 0) {
          const hitData = hits[0].object.userData;
          if (hitData.isWristMarker) {
            setSelectedFinger(null);
            return;
          }
          const fId = hitData.fingerId as FingerId | undefined;
          const fSeg = hitData.fingerSeg as FingerSegmentId | undefined;
          if (fId) {
            setSelectedFinger(fId);
            if (fSeg) setSelectedSegment(fSeg);
          } else {
            setSelectedFinger(null);
          }
        }
        return;
      }

      const rig = rigRef.current;
      if (!rig) return;
      const hits = raycaster.intersectObjects(rig.pickables, false);
      if (hits.length > 0) {
        const jId = hits[0].object.userData.jointId as BodyJointId | undefined;
        if (!jId) return;
        if (isRunningRef.current) {
          isRunningRef.current = false;
          setIsRunning(false);
          snapshotCurrentRigPose();
        }
        setSelectedJoint(jId);
        if (gizmoModeRef.current === 'translate') {
          setGizmoMode('rotate');
        }
        requestRender();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const capturePng = (): string => {
      const prevBg = scene.background;
      const prevFog = scene.fog;
      const prevFloor = floorGroup.visible;
      const prevHelper = transformHelper.visible;
      const prevRing = highlightRing.visible;
      const prevAlpha = renderer.getClearAlpha();

      rigRef.current?.setShowJointMarkers(false);
      handRigRef.current?.setShowJointMarkers(false);
      scene.background = null;
      scene.fog = null;
      floorGroup.visible = false;
      transformHelper.visible = false;
      highlightRing.visible = false;
      renderer.setClearColor(0x000000, 0);
      renderer.render(scene, camera);

      const url = renderer.domElement.toDataURL('image/png');

      rigRef.current?.setShowJointMarkers(showPointsRef.current);
      handRigRef.current?.setShowJointMarkers(showPointsRef.current);
      scene.background = prevBg;
      scene.fog = prevFog;
      floorGroup.visible = prevFloor;
      transformHelper.visible = prevHelper;
      highlightRing.visible = prevRing;
      renderer.setClearColor(STUDIO_BG, prevAlpha);
      requestRender();
      return url;
    };

    const onResize = () => {
      if (!container || disposed) return;
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    sceneApiRef.current = {
      transformControls,
      transformHelper,
      highlightRing,
      requestRender,
      rebuildStage,
      capturePng,
      snapshotCurrentRigPose,
    };

    rebuildStage('body', 'male', 'right');

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      transformControls.dispose();
      clearRigs();
      floorGeo.dispose();
      floorMat.dispose();
      contactShadowMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      sceneApiRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.rebuildStage(section, characterId, handSide);
  }, [section, characterId, handSide]);

  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    if (section === 'hand') {
      const hRig = handRigRef.current;
      if (hRig) {
        hRig.setShowJointMarkers(showPoints);
        hRig.setActiveJoint(selectedFinger, selectedSegment);
        const targetObj =
          selectedFinger === null
            ? hRig.wristPivot
            : hRig.fingers[selectedFinger][`${selectedSegment}Pivot`];
        api.transformControls.setMode('rotate');
        api.transformControls.setSize(selectedFinger === null ? 0.62 : 0.34);
        api.transformControls.attach(targetObj);
        api.transformHelper.visible = true;
        api.highlightRing.visible = true;
      }
      api.requestRender();
      return;
    }

    const rig = rigRef.current;
    if (!rig) return;
    rig.setShowJointMarkers(showPoints);
    rig.setActiveJointMarker(selectedJoint);
    if (isRunning) {
      api.transformControls.detach();
      api.transformHelper.visible = false;
      api.highlightRing.visible = false;
    } else if (gizmoMode === 'translate') {
      api.transformControls.setMode('translate');
      api.transformControls.setSize(0.75);
      api.transformControls.attach(rig.root);
      api.transformHelper.visible = true;
      api.highlightRing.visible = true;
    } else {
      api.transformControls.setMode('rotate');
      api.transformControls.setSize(0.62);
      api.transformControls.attach(rig.bones[selectedJoint]);
      api.transformHelper.visible = true;
      api.highlightRing.visible = true;
    }
    api.requestRender();
  }, [selectedJoint, selectedFinger, selectedSegment, gizmoMode, showPoints, isRunning, characterId, section]);

  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.applyHandFingers('left', leftFingers);
      rigRef.current.applyHandFingers('right', rightFingers);
    }
    if (handRigRef.current && !draggingGizmoRef.current) {
      handRigRef.current.applyFingers(handSide === 'left' ? leftFingers : rightFingers);
    }
    sceneApiRef.current?.requestRender();
  }, [leftFingers, rightFingers, handSide]);

  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [bodyPose, bodyRootOffset, section]);

  const applyPreset = useCallback(
    (presetId: string) => {
      const preset = BODY_POSE_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setIsRunning(false);
      setActivePoseId(preset.id);
      const scale =
        characterId === 'child'
          ? 0.65
          : characterId === 'teen'
          ? 0.90
          : characterId === 'female' || characterId === 'elder'
          ? 0.95
          : 1.0;
      setBodyRootOffset([0, (preset.liftY ?? 0) * scale, 0]);
      setBodyPose(clonePose(preset.joints));
    },
    [characterId]
  );

  const handleToggleRun = useCallback(() => {
    if (isRunning) {
      sceneApiRef.current?.snapshotCurrentRigPose();
      setIsRunning(false);
    } else {
      setActivePoseId('run');
      setIsRunning(true);
    }
  }, [isRunning]);

  const handleMirrorBody = useCallback(() => {
    setIsRunning(false);
    setActivePoseId('custom');
    setBodyPose((prev) => mirrorBodyPose(prev));
  }, []);

  const handleReset = useCallback(() => {
    if (section === 'hand') {
      const base = cloneHandFingers(HAND_POSE_PRESETS[0].fingers);
      setActiveHandPresetId('relaxed');
      if (handSide === 'left') setLeftFingers(base);
      else setRightFingers(base);
      if (handRigRef.current) {
        handRigRef.current.wristPivot.rotation.set(-0.10, handSide === 'left' ? -0.36 : 0.36, 0);
      }
      sceneApiRef.current?.requestRender();
      return;
    }
    setIsRunning(false);
    setActivePoseId('apose');
    runPhaseRef.current = 0.4;
    setBodyRootOffset([0, 0, 0]);
    setBodyPose(clonePose(CHARACTER_DEFAULTS[characterId].defaultPose));
  }, [characterId, handSide, section]);

  const applyHandPreset = (presetId: string, fingers: HandFingersPose, scope: HandTargetScope = handSide) => {
    setActiveHandPresetId(presetId);
    if (scope === 'left' || scope === 'both') setLeftFingers(cloneHandFingers(fingers));
    if (scope === 'right' || scope === 'both') setRightFingers(cloneHandFingers(fingers));
  };

  const updateAllFingersGap = (gap: number, scope: HandTargetScope) => {
    setActiveHandPresetId('custom');
    if (scope === 'left' || scope === 'both') {
      setLeftFingers((prev) => applyGapToHand(prev, gap));
    }
    if (scope === 'right' || scope === 'both') {
      setRightFingers((prev) => applyGapToHand(prev, gap));
    }
  };

  const updateAllFingersCurl = (curlPct: number, scope: HandTargetScope) => {
    const curl = curlPct / 100;
    setActiveHandPresetId('custom');
    const mapAll = (prev: HandFingersPose): HandFingersPose => ({
      thumb: { spread: prev.thumb.spread, curl: curl * 0.72 },
      index: { spread: prev.index.spread, curl },
      middle: { spread: prev.middle.spread, curl },
      ring: { spread: prev.ring.spread, curl },
      pinky: { spread: prev.pinky.spread, curl },
    });
    if (scope === 'left' || scope === 'both') setLeftFingers(mapAll);
    if (scope === 'right' || scope === 'both') setRightFingers(mapAll);
  };

  const activeFingers = handSide === 'left' ? leftFingers : rightFingers;
  const setActiveFingers = handSide === 'left' ? setLeftFingers : setRightFingers;
  const activeFingerKey: FingerId = selectedFinger ?? 'index';
  const currentFingerPose = activeFingers[activeFingerKey];

  const bodyHandRefPose = bodyHandScope === 'left' ? leftFingers : rightFingers;
  const bodyHandGap = estimateGapFromHand(bodyHandRefPose);
  const bodyHandCurl = estimateCurlFromHand(bodyHandRefPose);

  const selectedJointMeta =
    BODY_JOINT_LIST.find((j) => j.id === selectedJoint) ?? BODY_JOINT_LIST[0];
  const selectedJointDeg = bodyPose[selectedJoint] ?? [0, 0, 0];

  const updateSelectedJointAxis = (axisIdx: 0 | 1 | 2, val: number) => {
    setIsRunning(false);
    setActivePoseId('custom');
    setBodyPose((prev) => {
      const cur: [number, number, number] = [...(prev[selectedJoint] ?? [0, 0, 0])] as [number, number, number];
      cur[axisIdx] = THREE.MathUtils.clamp(
        val,
        selectedJointMeta.minDeg[axisIdx],
        selectedJointMeta.maxDeg[axisIdx]
      );
      return { ...prev, [selectedJoint]: cur };
    });
  };

  const poseIconFor = (id: string) => {
    if (id === 'sit') return <Armchair className="w-4 h-4" />;
    if (id === 'contrapposto') return <Sparkles className="w-4 h-4" />;
    if (id === 'walk') return <Footprints className="w-4 h-4" />;
    if (id === 'flex') return <Activity className="w-4 h-4" />;
    return <PersonStanding className="w-4 h-4" />;
  };

  const ageStages: Array<{ id: CharacterId; label: string; icon: React.ReactNode }> = [
    { id: 'child', label: 'Child', icon: <Baby className="w-3.5 h-3.5" /> },
    { id: 'teen', label: 'Teen', icon: <GraduationCap className="w-3.5 h-3.5" /> },
    { id: 'male', label: 'Male', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'female', label: 'Female', icon: <UserRound className="w-3.5 h-3.5" /> },
    { id: 'elder', label: 'Elder', icon: <UserCheck className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#f5f6f9] flex flex-col select-none">
      {/* Top Bar: Child-to-Elder Stages + Body/Hands Switch + Points Toggle + Checkmark + Close */}
      <header className="shrink-0 px-3 py-2.5 flex items-center justify-between gap-2 z-20 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/95 border border-[#232730]/12 shadow-md overflow-x-auto no-scrollbar max-w-full">
            {ageStages.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setCharacterId(st.id)}
                title={st.label}
                aria-label={st.label}
                className={`btn-premium h-9 px-2.5 rounded-xl flex items-center gap-1 text-xs font-semibold shrink-0 transition ${
                  characterId === st.id
                    ? 'bg-[#232730] text-white shadow-sm'
                    : 'text-[#232730]/75 hover:bg-[#232730]/8'
                }`}
              >
                {st.icon}
                <span>{st.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/95 border border-[#232730]/12 shadow-md">
            <button
              type="button"
              onClick={() => setSection('body')}
              title="Body Pose"
              aria-label="Body Pose"
              className={`btn-premium h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition ${
                section === 'body'
                  ? 'bg-[#2B7FF7] text-white shadow-sm'
                  : 'text-[#232730]/75 hover:bg-[#232730]/8'
              }`}
            >
              <PersonStanding className="w-4 h-4" />
              <span>Body</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setSection('hand');
              }}
              title="Hand & Fingers Studio"
              aria-label="Hand & Fingers Studio"
              className={`btn-premium h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition ${
                section === 'hand'
                  ? 'bg-[#2B7FF7] text-white shadow-sm'
                  : 'text-[#232730]/75 hover:bg-[#232730]/8'
              }`}
            >
              <Hand className="w-4 h-4" />
              <span>Hands</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPoints((v) => !v)}
            title="Show/Hide Joint Control Points"
            aria-label="Toggle Joint Points"
            className={`btn-premium h-11 px-3 rounded-2xl border shadow-md flex items-center gap-1.5 text-xs font-semibold transition ${
              showPoints
                ? 'bg-[#2B7FF7] text-white border-[#2B7FF7]'
                : 'bg-white/95 text-[#232730]/80 border-[#232730]/12 hover:bg-white'
            }`}
          >
            <CircleDot className="w-4 h-4" />
            <span>Points</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const api = sceneApiRef.current;
              if (api) onStampToLayer(api.capturePng());
            }}
            aria-label="Select Anatomy Pose"
            title="Select Anatomy Pose"
            className="btn-premium w-12 h-11 rounded-2xl bg-[#2B7FF7] hover:bg-[#1D6FE0] text-white shadow-[0_6px_18px_rgba(43,127,247,0.4)] flex items-center justify-center transition"
          >
            <Check className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="btn-premium w-11 h-11 rounded-2xl bg-white/95 border border-[#232730]/12 text-[#232730] hover:bg-rose-50 hover:text-rose-600 shadow-md flex items-center justify-center transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main 3D Viewport */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        <div ref={mountRef} className="w-full h-full touch-none" />

        {webglError && (
          <div className="absolute inset-0 bg-[#f5f6f9]/95 flex items-center justify-center p-6 text-center z-30">
            <div className="max-w-xs space-y-3">
              <p className="text-sm text-rose-600 font-semibold">{webglError}</p>
              <button
                type="button"
                onClick={onClose}
                className="btn-premium w-11 h-11 rounded-full bg-[#232730]/10 text-[#232730] mx-auto flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5"
          style={{ bottom: '12px', width: 'min(580px, 95vw)' }}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="h-6 px-3 rounded-full bg-white/95 border border-[#232730]/12 shadow-sm text-[11px] font-semibold text-[#232730]/75 flex items-center gap-1 hover:bg-white transition"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? 'Controls' : 'Hide'}</span>
          </button>

          {!dockCollapsed && section === 'body' && (
            <div className="w-full rounded-3xl bg-white/95 border border-[#232730]/12 shadow-xl p-2 space-y-2 text-[#232730]">
              {/* Tab Strip + Gizmo Rotate/Move + Selected Point Label */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 bg-[#232730]/6 p-0.5 rounded-xl">
                  {(
                    [
                      { id: 'poses', label: 'Poses', icon: <PersonStanding className="w-3.5 h-3.5" /> },
                      { id: 'points', label: 'Points', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
                      { id: 'hands', label: 'Fingers', icon: <Hand className="w-3.5 h-3.5" /> },
                    ] as Array<{ id: BodyDockTab; label: string; icon: React.ReactNode }>
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBodyTab(t.id)}
                      className={`btn-premium h-7 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                        bodyTab === t.id
                          ? 'bg-[#2B7FF7] text-white shadow-sm'
                          : 'text-[#232730]/75 hover:bg-[#232730]/8'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setGizmoMode((m) => (m === 'rotate' ? 'translate' : 'rotate'))}
                    title={gizmoMode === 'rotate' ? 'Switch to Move Whole Body' : 'Switch to Rotate Joint'}
                    className={`btn-premium h-7 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition ${
                      gizmoMode === 'translate'
                        ? 'bg-[#ff7b67] text-white shadow-sm'
                        : 'bg-[#232730]/6 text-[#232730]/80 hover:bg-[#232730]/12'
                    }`}
                  >
                    {gizmoMode === 'translate' ? <Move className="w-3.5 h-3.5" /> : <Rotate3d className="w-3.5 h-3.5" />}
                    <span>{gizmoMode === 'translate' ? 'Move' : 'Rotate'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleMirrorBody}
                    title="Mirror Pose Left/Right"
                    className="btn-premium w-7 h-7 rounded-lg bg-[#232730]/6 hover:bg-[#232730]/12 flex items-center justify-center"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    title="Reset Body"
                    aria-label="Reset Body"
                    className="btn-premium w-7 h-7 rounded-lg bg-[#232730]/6 hover:bg-[#232730]/12 flex items-center justify-center"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tab 1: Quick Pose Presets + Run */}
              {bodyTab === 'poses' && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {BODY_POSE_PRESETS.map((p) => {
                    const active = !isRunning && activePoseId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        title={p.label}
                        className={`btn-premium flex-1 h-9 px-2 rounded-xl flex items-center justify-center gap-1 text-[11px] font-semibold shrink-0 transition ${
                          active
                            ? 'bg-[#2B7FF7] text-white shadow-sm'
                            : 'bg-[#232730]/6 text-[#232730]/80 hover:bg-[#232730]/12'
                        }`}
                      >
                        {poseIconFor(p.id)}
                        <span className="hidden sm:inline">{p.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleToggleRun}
                    title={isRunning ? 'Pause Run' : 'Run'}
                    className={`btn-premium h-9 px-2.5 rounded-xl flex items-center justify-center gap-1 text-[11px] font-semibold shrink-0 transition ${
                      isRunning
                        ? 'bg-[#ff7b67] text-white shadow-sm'
                        : 'bg-[#232730]/6 text-[#232730]/80 hover:bg-[#232730]/12'
                    }`}
                  >
                    {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>Run</span>
                  </button>
                </div>
              )}

              {/* Tab 2: Point-by-Point Joint Selector + Precision X/Y/Z Sliders */}
              {bodyTab === 'points' && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {BODY_JOINT_LIST.map((jm) => {
                      const active = selectedJoint === jm.id;
                      return (
                        <button
                          key={jm.id}
                          type="button"
                          onClick={() => {
                            setIsRunning(false);
                            setGizmoMode('rotate');
                            setSelectedJoint(jm.id);
                          }}
                          className={`btn-premium h-7 px-2 rounded-lg text-[11px] font-semibold shrink-0 transition ${
                            active
                              ? 'bg-[#2B7FF7] text-white shadow-sm'
                              : 'bg-[#232730]/6 text-[#232730]/75 hover:bg-[#232730]/12'
                          }`}
                        >
                          {jm.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 px-1">
                    {(['X', 'Y', 'Z'] as const).map((axis, idx) => {
                      const axIdx = idx as 0 | 1 | 2;
                      return (
                        <div key={axis} className="flex items-center gap-1.5 flex-1">
                          <span className="text-[10px] font-bold text-[#232730]/65 w-3">{axis}</span>
                          <input
                            type="range"
                            min={selectedJointMeta.minDeg[axIdx]}
                            max={selectedJointMeta.maxDeg[axIdx]}
                            value={selectedJointDeg[axIdx]}
                            onChange={(e) => updateSelectedJointAxis(axIdx, Number(e.target.value))}
                            className="flex-1 accent-[#2B7FF7]"
                          />
                          <span className="text-[10px] font-mono text-[#232730]/70 w-7 text-right">
                            {selectedJointDeg[axIdx]}°
                          </span>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setActivePoseId('custom');
                        setBodyPose((prev) => ({ ...prev, [selectedJoint]: [0, 0, 0] }));
                      }}
                      title="Zero Selected Point"
                      className="btn-premium h-6 px-2 rounded-md bg-[#232730]/8 hover:bg-[#232730]/15 text-[10px] font-semibold shrink-0"
                    >
                      0°
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 3: In-Body Hand Fingers & Finger Gap Controls */}
              {bodyTab === 'hands' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
                    <div className="flex items-center gap-0.5 bg-[#cfe0f2]/70 p-0.5 rounded-lg shrink-0">
                      {(['left', 'both', 'right'] as HandTargetScope[]).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setBodyHandScope(sc)}
                          className={`h-6 px-2 rounded-md text-[10px] font-bold uppercase transition ${
                            bodyHandScope === sc
                              ? 'bg-[#232730] text-white'
                              : 'text-[#232730]/75 hover:bg-white/60'
                          }`}
                        >
                          {sc === 'left' ? 'L' : sc === 'right' ? 'R' : 'L+R'}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      {HAND_POSE_PRESETS.map((hp) => (
                        <button
                          key={hp.id}
                          type="button"
                          onClick={() => applyHandPreset(hp.id, hp.fingers, bodyHandScope)}
                          className={`btn-premium h-7 px-2 rounded-lg text-[11px] font-semibold shrink-0 transition ${
                            activeHandPresetId === hp.id
                              ? 'bg-[#2B7FF7] text-white'
                              : 'bg-[#232730]/6 text-[#232730]/80 hover:bg-[#232730]/12'
                          }`}
                        >
                          {hp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 px-1">
                    <div className="flex items-center gap-2 flex-1">
                      <span className="text-[11px] font-semibold text-[#232730]/70 shrink-0">Finger Gap</span>
                      <input
                        type="range"
                        min={-8}
                        max={22}
                        value={bodyHandGap}
                        onChange={(e) => updateAllFingersGap(Number(e.target.value), bodyHandScope)}
                        className="flex-1 accent-[#2B7FF7]"
                      />
                    </div>
                    <div className="flex items-center gap-2 flex-1">
                      <span className="text-[11px] font-semibold text-[#232730]/70 shrink-0">Curl</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={bodyHandCurl}
                        onChange={(e) => updateAllFingersCurl(Number(e.target.value), bodyHandScope)}
                        className="flex-1 accent-[#2B7FF7]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {!dockCollapsed && section === 'hand' && (
            <div className="w-full rounded-3xl bg-white/95 border border-[#232730]/12 shadow-xl p-2.5 space-y-2 text-[#232730]">
              {/* Row 1: L/R + Presets + Reset */}
              <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setHandSide((s) => (s === 'left' ? 'right' : 'left'))}
                  title={`Switch Hand (${handSide === 'left' ? 'Left' : 'Right'})`}
                  className="btn-premium h-8 px-2.5 rounded-xl bg-[#cfe0f2] text-[#232730] text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  <span>{handSide === 'left' ? 'L' : 'R'}</span>
                </button>

                <div className="flex items-center gap-1">
                  {HAND_POSE_PRESETS.map((hp) => (
                    <button
                      key={hp.id}
                      type="button"
                      onClick={() => applyHandPreset(hp.id, hp.fingers, handSide)}
                      className={`btn-premium h-8 px-2.5 rounded-xl text-xs font-semibold shrink-0 transition ${
                        activeHandPresetId === hp.id
                          ? 'bg-[#2B7FF7] text-white shadow-sm'
                          : 'bg-[#232730]/6 text-[#232730]/80 hover:bg-[#232730]/12'
                      }`}
                    >
                      {hp.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset Hand"
                  aria-label="Reset Hand"
                  className="btn-premium w-8 h-8 rounded-xl bg-[#232730]/6 hover:bg-[#232730]/12 flex items-center justify-center shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Row 2: Wrist + 5 Fingers + Segment Joint Points (Base / Mid / Tip) */}
              <div className="flex items-center gap-1 justify-between overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedFinger(null)}
                  className={`btn-premium h-8 px-2.5 rounded-xl text-[11px] font-semibold shrink-0 transition ${
                    selectedFinger === null
                      ? 'bg-[#cfe0f2] text-[#232730] ring-2 ring-[#232730]'
                      : 'bg-[#232730]/6 text-[#232730]/75 hover:bg-[#232730]/12'
                  }`}
                >
                  Wrist
                </button>
                {FINGER_LABELS.map((f) => {
                  const active = selectedFinger === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFinger(f.id)}
                      className={`btn-premium flex-1 h-8 px-2 rounded-xl text-[11px] font-semibold shrink-0 transition ${
                        active
                          ? f.id === 'thumb'
                            ? 'bg-[#c6dfa4] text-[#232730] ring-2 ring-[#232730]'
                            : 'bg-[#f7e8a4] text-[#232730] ring-2 ring-[#232730]'
                          : 'bg-[#232730]/6 text-[#232730]/75 hover:bg-[#232730]/12'
                      }`}
                    >
                      {f.short}
                    </button>
                  );
                })}
              </div>

              {/* Row 3: All-Fingers Gap Slider + Selected Joint Point (Base / Mid / Tip) + Spread */}
              <div className="flex items-center gap-2 px-1 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-[140px] flex-1">
                  <span className="text-[11px] font-semibold text-[#232730]/75 shrink-0">All Gap</span>
                  <input
                    type="range"
                    min={-8}
                    max={22}
                    value={estimateGapFromHand(activeFingers)}
                    onChange={(e) => updateAllFingersGap(Number(e.target.value), handSide)}
                    className="flex-1 accent-[#2B7FF7]"
                  />
                </div>

                {selectedFinger !== null && (
                  <div className="flex items-center gap-1 bg-[#232730]/6 p-0.5 rounded-lg shrink-0">
                    {FINGER_SEGMENTS.map((seg) => (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => setSelectedSegment(seg.id)}
                        className={`h-6 px-2 rounded-md text-[10px] font-semibold transition ${
                          selectedSegment === seg.id
                            ? 'bg-[#2B7FF7] text-white'
                            : 'text-[#232730]/75 hover:bg-white/60'
                        }`}
                      >
                        {seg.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 min-w-[130px] flex-1">
                  <span className="text-[11px] font-semibold text-[#232730]/75 shrink-0">Spread</span>
                  <input
                    type="range"
                    min={-25}
                    max={30}
                    value={Math.round(currentFingerPose.spread)}
                    onChange={(e) => {
                      const spread = Number(e.target.value);
                      setActiveHandPresetId('custom');
                      setActiveFingers((prev) => ({
                        ...prev,
                        [activeFingerKey]: { ...prev[activeFingerKey], spread },
                      }));
                    }}
                    className="flex-1 accent-[#2B7FF7]"
                  />
                </div>
              </div>

              {/* Row 4: Per-Joint Point Bend Sliders (Base / Mid / Tip) */}
              {selectedFinger !== null && (
                <div className="flex items-center gap-2 px-1">
                  {(
                    [
                      { key: 'baseCurl', label: 'Base' },
                      { key: 'midCurl', label: 'Mid' },
                      { key: 'tipCurl', label: 'Tip' },
                    ] as const
                  ).map((item) => {
                    const val = Math.round((currentFingerPose[item.key] ?? currentFingerPose.curl) * 100);
                    return (
                      <div key={item.key} className="flex items-center gap-1.5 flex-1">
                        <span className="text-[10px] font-semibold text-[#232730]/70 shrink-0">{item.label}</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => {
                            const v = Number(e.target.value) / 100;
                            setActiveHandPresetId('custom');
                            setActiveFingers((prev) => {
                              const cur = prev[activeFingerKey];
                              return {
                                ...prev,
                                [activeFingerKey]: {
                                  ...cur,
                                  baseCurl: item.key === 'baseCurl' ? v : cur.baseCurl ?? cur.curl,
                                  midCurl: item.key === 'midCurl' ? v : cur.midCurl ?? cur.curl,
                                  tipCurl: item.key === 'tipCurl' ? v : cur.tipCurl ?? cur.curl,
                                },
                              };
                            });
                          }}
                          className="flex-1 accent-[#2B7FF7]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
