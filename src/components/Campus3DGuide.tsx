import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Layers,
  MapPin,
  Maximize2,
  Move,
  Palette,
  ParkingSquare,
  RotateCcw,
  RotateCw,
  Search,
  Sliders,
  Tag,
  Trees,
  Utensils,
  X,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import {
  PARKING_SPOTS,
  PUBLIC_FACILITIES,
  ROOM_CATEGORY_META,
  ZONE_CAMERA_PRESETS,
  type GuestRoom,
  type HighlightZoneId,
  type ParkingSpotId,
  type ParkingSpotInfo,
} from '../data/campusGuideData';
import {
  buildCampusTerrain,
  DEFAULT_TERRAIN_PALETTE,
  type TerrainSystem,
} from '../scene/campusTerrain';
import {
  addAlpineBroadleafTree,
  addAlpineCedarTree,
  addArchitecturalWindow,
  addDeckUmbrellaTable,
  addDescendingRetainingStairs,
  addDioramaBox,
  addForwardDescendingStairs,
  addHillsideSlopeSteps,
  addPitchedGableRoof,
  addRear3FPerpendicularStairs,
  addSkybridge,
  addSlidingGlassDoor,
  addSwitchbackStaircase,
  addTimberPatio,
  buildPyramidTentLocal,
  createAlpineSkyTexture,
  createArchRegistry,
  createCheckeredTileTexture,
  type ArchLayerTag,
} from '../scene/campusArchHelpers';

export interface CameraFocusRequest {
  pos: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

interface Campus3DGuideProps {
  rooms: GuestRoom[];
  selectedRoomId: string | null;
  selectedParkingId: ParkingSpotId | null;
  selectedFacilityId: string | null;
  hasSelectedSpot: boolean;
  activeZone: HighlightZoneId;
  focusRequest: CameraFocusRequest | null;
  allowEditor?: boolean;
  onSelectZone: (zone: HighlightZoneId) => void;
  onSelectRoom: (room: GuestRoom) => void;
  onSelectParking: (spot: ParkingSpotInfo) => void;
  onSelectFacility: (facilityId: string) => void;
  onClearSelection: () => void;
}

type TransformMode = 'translate' | 'rotate' | 'scale';
type EditorTab = 'transform' | 'appearance';

interface SavedTransform {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

interface AppearanceConfig {
  grassFlat: string;
  grassSlope: string;
  roadSurface: string;
  lodgeWallColor: string;
  cabinWallColor: string;
  roofColor: string;
  treeColor: string;
}

interface EditableObjectMeta {
  id: string;
  label: string;
  defaultTransform: SavedTransform;
}

const LAYOUT_STORAGE_KEY = 'youedd-guide-3d-layout-v3';
const APPEARANCE_STORAGE_KEY = 'youedd-guide-3d-appearance-v5';

const DEFAULT_APPEARANCE: AppearanceConfig = {
  grassFlat: DEFAULT_TERRAIN_PALETTE.grassFlat,
  grassSlope: DEFAULT_TERRAIN_PALETTE.grassSlope,
  roadSurface: DEFAULT_TERRAIN_PALETTE.roadSurface,
  lodgeWallColor: '#E5DAC9',
  cabinWallColor: '#D4A066',
  roofColor: '#617080',
  treeColor: '#567F4E',
};

const EDITABLE_CATALOG: Array<{ id: string; label: string }> = [
  { id: 'signboard', label: '入口招牌' },
  { id: 'dining-zone', label: '餐廳＋下方烹煮區' },
  { id: 'dining-stairs', label: '餐廳下方長緩樓梯' },
  { id: 'lodge', label: '侑德心悅（本館 1F-3F）' },
  { id: 'villa', label: '獨棟別墅' },
  { id: 'cabin', label: '獨棟木屋' },
  { id: 'deck-cabins', label: '大觀景平台＋下層木屋' },
  { id: 'deck-stairs', label: '大觀景台樓梯' },
  { id: 'side-deck', label: '右前方小觀景台' },
  { id: 'side-deck-stairs', label: '小觀景台右側樓梯' },
  { id: 'tent-cook', label: '右側尖頂帳棚烹煮區' },
  { id: 'hillside-steps', label: '本館右側山坡階梯' },
  { id: 'rear-bridges', label: '後方 2F/3F 空橋與 3F 鋼梯' },
  { id: 'parking-lower', label: '下層停車場（2車）' },
  { id: 'parking-rear', label: '後方高處停車場（2車）' },
  { id: 'trees-grove', label: '本館與餐廳間樹林' },
];

const SPOTLIGHT_AMBER_HEX = 0xf59e0b;
const SPOTLIGHT_RIM_HEX = 0xea580c;
const HOVER_AMBER_HEX = 0xfbbf24;

const MACRO_VIEW_SHORTCUTS: Array<{
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}> = [
  {
    id: 'lodge',
    label: '本館',
    pos: [-8.0, 22.5, 32.5],
    target: [4.4, 5.4, 0.2],
  },
  {
    id: 'cabins',
    label: '木屋區',
    pos: [-17.0, 21.0, 35.0],
    target: [-2.4, 2.8, 3.4],
  },
  {
    id: 'dining',
    label: '餐廳',
    pos: [7.5, 22.0, 34.5],
    target: [16.0, 3.0, -0.4],
  },
];

function loadSavedTransforms(): Record<string, SavedTransform> {
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SavedTransform>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveTransforms(map: Record<string, SavedTransform>) {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedAppearance(): AppearanceConfig {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<AppearanceConfig>;
    return { ...DEFAULT_APPEARANCE, ...parsed };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

function saveAppearance(cfg: AppearanceConfig) {
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const STANDARD_CODES = new Set([
  'E1',
  'E',
  'F',
  'C1',
  'D1',
  'C',
  'D',
  'A1',
  'B1',
  'A',
  'B',
  '獨棟別墅',
  '獨棟木屋',
  '景觀四人兩房木屋',
  '景觀四人木屋',
]);

interface Room3DEntry {
  code: string;
  zoneTag: HighlightZoneId;
  ownerLayer: ArchLayerTag;
  floorMat: THREE.MeshBasicMaterial;
  volumeMat: THREE.MeshBasicMaterial;
  wireMat: THREE.LineBasicMaterial;
  hitMesh: THREE.Mesh;
  anchorObj: THREE.Object3D;
  beaconAnchorObj: THREE.Object3D;
}

interface LandmarkEntry {
  id: string;
  label: string;
  zoneTag?: HighlightZoneId;
  anchorObj: THREE.Object3D;
}

/**
 * Interactive WebGL 3D Architectural Diorama Site Model:
 * - Continuous smooth Lalashan hillside terrain (Heightfield + SDF Cut-and-Fill, zero slab gaps)
 * - Lit sunlit diorama with soft shadows, serene alpine sky gradient & figure-ground material hierarchy
 * - Spotlight Warm Amber room highlighting + Smart Lodge Floor X-Ray + pulsing 3D beacon
 * - Decluttered floating controls with native popover layers & quick room/parking finder
 */
export function Campus3DGuide({
  rooms,
  selectedRoomId,
  selectedParkingId,
  selectedFacilityId,
  hasSelectedSpot,
  activeZone,
  focusRequest,
  allowEditor = false,
  onSelectZone,
  onSelectRoom,
  onSelectParking,
  onSelectFacility,
  onClearSelection,
}: Campus3DGuideProps) {
  const uid = useId().replace(/:/g, '');
  const layersPopoverId = `campus-layers-${uid}`;
  const finderPopoverId = `campus-finder-${uid}`;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const layersPopoverRef = useRef<HTMLDivElement | null>(null);
  const finderPopoverRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const landmarkRefs = useRef<Map<string, HTMLElement>>(new Map());
  const parkingRefs = useRef<Map<ParkingSpotId, HTMLButtonElement>>(new Map());

  const [showRoomLabels, setShowRoomLabels] = useState(true);
  const [showFacilityLabels, setShowFacilityLabels] = useState(true);
  const [showTrees, setShowTrees] = useState(true);
  const [hoveredRoomId, setHoveredRoomId] = useState<string | null>(null);
  const [activeMacroId, setActiveMacroId] = useState<string | null>(null);

  // Optional Admin 3D Editor (?edit=1)
  const [isEditMode, setIsEditMode] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('transform');
  const [selectedEditId, setSelectedEditId] = useState<string>('signboard');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [activeTransform, setActiveTransform] = useState<SavedTransform>({
    x: 0,
    y: 0,
    z: 0,
    rotY: 0,
    scale: 1,
  });
  const [appearance, setAppearance] = useState<AppearanceConfig>(() =>
    loadSavedAppearance()
  );
  const [copiedJson, setCopiedJson] = useState(false);

  const activeZoneRef = useRef<HighlightZoneId>(activeZone);
  const selectedRoomIdRef = useRef<string | null>(selectedRoomId);
  const selectedFacilityIdRef = useRef<string | null>(selectedFacilityId);
  const hoveredRoomIdRef = useRef<string | null>(hoveredRoomId);
  const isEditModeRef = useRef<boolean>(isEditMode);
  const showFacilityLabelsRef = useRef<boolean>(showFacilityLabels);
  const appearanceRef = useRef<AppearanceConfig>(appearance);

  const byCode = useMemo(
    () => new Map(rooms.map((room) => [room.code, room])),
    [rooms]
  );

  const selectedRoom = useMemo(
    () => (selectedRoomId ? rooms.find((r) => r.id === selectedRoomId) ?? null : null),
    [rooms, selectedRoomId]
  );

  const callbacksRef = useRef({
    rooms,
    byCode,
    onSelectRoom,
  });

  useEffect(() => {
    activeZoneRef.current = activeZone;
    selectedRoomIdRef.current = selectedRoomId;
    selectedFacilityIdRef.current = selectedFacilityId;
    hoveredRoomIdRef.current = hoveredRoomId;
    isEditModeRef.current = isEditMode;
    showFacilityLabelsRef.current = showFacilityLabels;
    appearanceRef.current = appearance;
    callbacksRef.current = {
      rooms,
      byCode,
      onSelectRoom,
    };
  }, [
    activeZone,
    selectedRoomId,
    selectedFacilityId,
    hoveredRoomId,
    isEditMode,
    showFacilityLabels,
    appearance,
    rooms,
    byCode,
    onSelectRoom,
  ]);

  const sceneApiRef = useRef<{
    roomEntries: Map<string, Room3DEntry>;
    focusCamera: (
      pos: [number, number, number],
      target: [number, number, number]
    ) => void;
    updateVisualHighlight: () => void;
    setTreesVisible: (visible: boolean) => void;
    applyAppearance: (cfg: AppearanceConfig) => void;
    setEditorAttached: (editOn: boolean, id: string | null) => void;
    setEditorMode: (mode: TransformMode) => void;
    applyNumericTransform: (id: string, next: SavedTransform) => void;
    resetEditableObject: (id: string) => void;
    resetAllEditableObjects: () => void;
    exportConfigJson: () => string;
  } | null>(null);

  const handleRoomTrigger = (room: GuestRoom) => {
    callbacksRef.current.onSelectRoom(room);
  };

  const closePopoverEl = (el: HTMLDivElement | null) => {
    if (!el) return;
    try {
      if (typeof el.hidePopover === 'function') {
        el.hidePopover();
      }
    } catch {
      // Ignore if popover is already closed
    }
  };

  /* Build & run Three.js WebGL Architectural Diorama Scene once on mount */
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const skyTexture = createAlpineSkyTexture();
    scene.background = skyTexture;
    scene.fog = new THREE.Fog('#edf2f0', 68, 148);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;
    const initAspect = width / height;
    const calcFov = (aspect: number) => (aspect < 0.85 ? 44 : aspect < 1.15 ? 38 : 33);

    const camera = new THREE.PerspectiveCamera(calcFov(initAspect), initAspect, 0.5, 260);
    const baseAllPos = new THREE.Vector3(...ZONE_CAMERA_PRESETS.all.pos);
    const baseAllTarget = new THREE.Vector3(...ZONE_CAMERA_PRESETS.all.target);
    if (initAspect < 0.85) {
      // Pull panoramic framing gracefully back on narrow mobile portrait screens
      const offset = baseAllPos.clone().sub(baseAllTarget).multiplyScalar(1.32);
      camera.position.copy(baseAllTarget).add(offset);
    } else {
      camera.position.copy(baseAllPos);
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.target.copy(baseAllTarget);
    controls.minDistance = 9;
    controls.maxDistance = 88;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.16;
    controls.update();

    /* ==================== 0. WARM NATURAL SUNLIGHT & SOFT SHADOWS ==================== */
    const hemiLight = new THREE.HemisphereLight(0xf6faff, 0xd4cebf, 1.15);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff8ee, 1.38);
    sunLight.position.set(-26, 36, 26);
    sunLight.castShadow = true;
    const shadowRes = width < 768 ? 1024 : 1536;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 120;
    sunLight.shadow.camera.left = -38;
    sunLight.shadow.camera.right = 40;
    sunLight.shadow.camera.top = 32;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);

    // Gentle sky fill from northeast so shaded building walls remain luminous and crisp
    const fillLight = new THREE.DirectionalLight(0xeaf2fb, 0.52);
    fillLight.position.set(28, 20, -22);
    scene.add(fillLight);

    const archRegistry = createArchRegistry();

    /* ==================== 1. CONTINUOUS SMOOTH HILLSIDE TERRAIN ==================== */
    const terrain: TerrainSystem = buildCampusTerrain({
      grassFlat: appearanceRef.current.grassFlat,
      grassSlope: appearanceRef.current.grassSlope,
      roadSurface: appearanceRef.current.roadSurface,
    });
    scene.add(terrain.group);

    /* ==================== EDITABLE OBJECT REGISTRY ==================== */
    const savedMap = loadSavedTransforms();
    const editableGroups = new Map<
      string,
      { group: THREE.Group; meta: EditableObjectMeta }
    >();
    const editablePickMeshes: THREE.Object3D[] = [];

    const createEditableGroup = (
      id: string,
      label: string,
      x: number,
      y: number,
      z: number,
      rotYDeg = 0,
      scale = 1
    ): THREE.Group => {
      const group = new THREE.Group();
      const defaultTransform: SavedTransform = {
        x: round2(x),
        y: round2(y),
        z: round2(z),
        rotY: round2(rotYDeg),
        scale: round2(scale),
      };
      const init = savedMap[id] ?? defaultTransform;
      group.position.set(init.x, init.y, init.z);
      group.rotation.y = THREE.MathUtils.degToRad(init.rotY);
      group.scale.setScalar(init.scale);
      group.userData.editableId = id;
      scene.add(group);
      editableGroups.set(id, {
        group,
        meta: { id, label, defaultTransform },
      });
      return group;
    };

    const readGroupTransform = (group: THREE.Group): SavedTransform => ({
      x: round2(group.position.x),
      y: round2(group.position.y),
      z: round2(group.position.z),
      rotY: round2(THREE.MathUtils.radToDeg(group.rotation.y)),
      scale: round2(group.scale.x),
    });

    const persistCurrentTransforms = () => {
      const out: Record<string, SavedTransform> = {};
      editableGroups.forEach(({ group, meta }, id) => {
        const cur = readGroupTransform(group);
        const def = meta.defaultTransform;
        if (
          cur.x !== def.x ||
          cur.y !== def.y ||
          cur.z !== def.z ||
          cur.rotY !== def.rotY ||
          cur.scale !== def.scale
        ) {
          out[id] = cur;
        }
      });
      saveTransforms(out);
      return out;
    };

    /* ==================== 2. LANDMARK, PARKING & ROOM REGISTRY HELPERS ==================== */
    const roomEntries = new Map<string, Room3DEntry>();
    const hitMeshes: THREE.Mesh[] = [];
    const landmarks: LandmarkEntry[] = [];
    const parkingAnchors = new Map<ParkingSpotId, THREE.Object3D>();

    const addLandmarkAnchor = (
      id: string,
      label: string,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = scene,
      zoneTag?: HighlightZoneId
    ) => {
      const a = new THREE.Object3D();
      a.position.set(x, y, z);
      parent.add(a);
      landmarks.push({ id, label, zoneTag, anchorObj: a });
    };

    const addParkingAnchor = (
      id: ParkingSpotId,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = scene
    ) => {
      const a = new THREE.Object3D();
      a.position.set(x, y, z);
      parent.add(a);
      parkingAnchors.set(id, a);
    };

    const registerInteractiveRoom = (
      parent: THREE.Object3D,
      code: string,
      zoneTag: HighlightZoneId,
      ownerLayer: ArchLayerTag,
      w: number,
      h: number,
      d: number,
      cx: number,
      baseY: number,
      cz: number,
      labelOffsetY = 0.58
    ) => {
      const floorGeo = new THREE.BoxGeometry(w - 0.14, 0.16, d - 0.14);
      const floorMat = new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_AMBER_HEX,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(cx, baseY + 0.1, cz);
      floorMesh.renderOrder = 4;
      parent.add(floorMesh);

      const volGeo = new THREE.BoxGeometry(w - 0.08, h - 0.08, d - 0.08);
      const volumeMat = new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_AMBER_HEX,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hitMesh = new THREE.Mesh(volGeo, volumeMat);
      hitMesh.position.set(cx, baseY + h / 2, cz);
      hitMesh.userData = { roomCode: code, zoneTag };
      hitMesh.renderOrder = 5;

      const wireMat = new THREE.LineBasicMaterial({
        color: SPOTLIGHT_RIM_HEX,
        transparent: true,
        opacity: 0,
      });
      const wireLines = new THREE.LineSegments(new THREE.EdgesGeometry(volGeo), wireMat);
      wireLines.renderOrder = 6;
      hitMesh.add(wireLines);
      parent.add(hitMesh);
      hitMeshes.push(hitMesh);

      const anchorObj = new THREE.Object3D();
      anchorObj.position.set(cx, baseY + h * labelOffsetY, cz);
      parent.add(anchorObj);

      const beaconAnchorObj = new THREE.Object3D();
      beaconAnchorObj.position.set(cx, baseY + h + 0.95, cz);
      parent.add(beaconAnchorObj);

      roomEntries.set(code, {
        code,
        zoneTag,
        ownerLayer,
        floorMat,
        volumeMat,
        wireMat,
        hitMesh,
        anchorObj,
        beaconAnchorObj,
      });
    };

    /* ==================== 2B. 3D PULSING SPOTLIGHT BEACON ==================== */
    const beaconGroup = new THREE.Group();
    beaconGroup.visible = false;
    const beaconCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.82, 4),
      new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_AMBER_HEX,
        transparent: true,
        opacity: 0.96,
      })
    );
    beaconCone.rotation.x = Math.PI; // points downward toward the selected room
    beaconCone.position.y = 0.48;
    beaconCone.renderOrder = 10;
    beaconGroup.add(beaconCone);

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.64, 28),
      new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_RIM_HEX,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.05;
    beaconRing.renderOrder = 9;
    beaconGroup.add(beaconRing);
    scene.add(beaconGroup);

    /* ==================== 3. ARCHITECTURAL DIORAMA OBJECTS ==================== */

    // 3.1 入口招牌 — grounded right at the lowest point beside the gently descending entrance road
    const signGroundY = terrain.getHeight(7.55, 11.15);
    const signboardGroup = createEditableGroup(
      'signboard',
      '入口招牌',
      7.55,
      signGroundY,
      11.15,
      -5
    );
    {
      // Grounded twin posts extending deep into the embankment so it never floats
      for (const px of [-0.92, 0.92]) {
        addDioramaBox(signboardGroup, 0.14, 1.35, 0.14, px, 0.22, 0, {
          fill: 0x7a5c44,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }
      addDioramaBox(signboardGroup, 2.55, 1.02, 0.16, 0, 0.92, 0, {
        fill: 0x9c724e,
        edgeColor: 0x694a30,
        edgeOpacity: 0.55,
        registry: archRegistry,
        layer: 'structures',
      });
      addDioramaBox(signboardGroup, 2.26, 0.76, 0.04, 0, 0.92, 0.09, {
        fill: 0xfcfaf5,
        edgeColor: 0xc9bba8,
        edgeOpacity: 0.52,
        registry: archRegistry,
        layer: 'structures',
      });
    }

    // 3.2 下層停車場（景觀四人兩房木屋前 — 前後停 2 台車標線！）
    const parkingLowerGroup = createEditableGroup(
      'parking-lower',
      '下層停車場（2車）',
      -11.0,
      0.0,
      7.2,
      0
    );
    {
      const bayMat = new THREE.LineBasicMaterial({
        color: 0x878073,
        transparent: true,
        opacity: 0.72,
      });
      // Two front-to-back tandem stalls along X (from driveway entry on left to stairs on right)
      parkingLowerGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-2.35, 0.055, -0.78),
            new THREE.Vector3(2.15, 0.055, -0.78),
            new THREE.Vector3(2.15, 0.055, 0.78),
            new THREE.Vector3(-2.35, 0.055, 0.78),
          ]),
          bayMat
        ),
        // Central transverse divider splitting Front car & Rear car (前後停!)
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-0.1, 0.055, -0.78),
            new THREE.Vector3(-0.1, 0.055, 0.78),
          ]),
          bayMat
        )
      );
      addParkingAnchor('parking-lower', -0.1, 0.95, 0.1, parkingLowerGroup);
    }

    // Main 10-car upper parking anchor
    addParkingAnchor('parking-main', -15.2, 3.8, -0.4, scene);

    // 3.3 後方高處小平台停車場（自然嵌入於 Y=8.25 山坡平台）
    const parkingRearGroup = createEditableGroup(
      'parking-rear',
      '後方高處停車場（2車）',
      16.8,
      8.25,
      -9.8,
      0
    );
    {
      for (const px of [-1.0, 1.0]) {
        parkingRearGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(px, 0.05, -1.35),
              new THREE.Vector3(px, 0.05, 0.75),
            ]),
            new THREE.LineBasicMaterial({ color: 0x878073, transparent: true, opacity: 0.68 })
          )
        );
      }
      addParkingAnchor('parking-rear', 0, 0.95, 0, parkingRearGroup);
    }

    // Checkered tile texture shared by Grand Deck & Side Deck
    const checkeredDeckTex = createCheckeredTileTexture();

    // 3.4 獨棟別墅 (8~10人) — Crisp Sunlit Warm Ivory-White (#FAF6EE) + Slate-Blue Roof (#627BA2) contrasting cool gray roads
    const villaGroup = createEditableGroup('villa', '獨棟別墅', -7.8, 3.0, -1.1, 0);
    {
      const vw = 5.4;
      const vd = 4.4;
      const vh = 2.45;
      addDioramaBox(villaGroup, vw + 0.24, 0.24, vd + 0.24, 0, 0.06, 0, {
        fill: 0xdcd3c3,
        noEdges: true,
        registry: archRegistry,
        layer: 'villa',
      });
      addDioramaBox(villaGroup, vw, vh, vd, 0, vh / 2 + 0.12, 0, {
        fill: 0xfaf6ee,
        edgeColor: 0x9b9282,
        edgeOpacity: 0.42,
        registry: archRegistry,
        layer: 'villa',
      });
      addPitchedGableRoof(villaGroup, vw + 0.56, vd + 0.56, 1.38, 0, vh + 0.12, 0, {
        roofColor: 0x627ba2,
        edgeColor: 0x3f5475,
        registry: archRegistry,
        layer: 'villa',
      });
      addArchitecturalWindow(villaGroup, 1.4, 1.0, -1.3, 1.4, vd / 2 + 0.02, 0, 2, archRegistry, 'villa');
      addArchitecturalWindow(villaGroup, 1.4, 1.0, 1.4, 1.4, vd / 2 + 0.02, 0, 2, archRegistry, 'villa');
      addTimberPatio(villaGroup, 0, 0, 3.25, vw - 0.2, 1.95, true, archRegistry, 0x3f8f5c);
      registerInteractiveRoom(
        villaGroup,
        '獨棟別墅',
        'upper-cabins',
        'villa',
        vw,
        vh,
        vd,
        0,
        0.12,
        0,
        0.65
      );
      addLandmarkAnchor('cook-villa', '烹煮區', 0, 1.05, 3.3, villaGroup, 'upper-cabins');
    }

    // 3.5 獨棟木屋 (2~4人) — Warm Honey-Cedar (#D4A066 matching Dining Hall) + Soft Charcoal-Slate Roof (#5E6B78)
    const cabinGroup = createEditableGroup('cabin', '獨棟木屋', -2.5, 3.0, -1.0, 0);
    {
      const cw = 3.4;
      const cd = 3.7;
      const ch = 2.3;
      addDioramaBox(cabinGroup, cw + 0.22, 0.24, cd + 0.22, 0, 0.06, 0, {
        fill: 0xd6cfc2,
        noEdges: true,
        registry: archRegistry,
        layer: 'cabin',
      });
      addDioramaBox(cabinGroup, cw, ch, cd, 0, ch / 2 + 0.12, 0, {
        fill: 0xd4a066,
        edgeColor: 0x8f663c,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'cabin',
        role: 'cabin',
      });
      addPitchedGableRoof(cabinGroup, cw + 0.5, cd + 0.9, 1.45, 0, ch + 0.12, 0.18, {
        roofColor: 0x5e6b78,
        edgeColor: 0x3e4752,
        registry: archRegistry,
        layer: 'cabin',
      });
      addArchitecturalWindow(cabinGroup, 1.25, 0.95, -0.5, 1.35, cd / 2 + 0.02, 0, 2, archRegistry, 'cabin');
      addTimberPatio(cabinGroup, 0, 0, 3.05, cw, 1.95, true, archRegistry, 0x3f8f5c);
      registerInteractiveRoom(
        cabinGroup,
        '獨棟木屋',
        'upper-cabins',
        'cabin',
        cw,
        ch,
        cd,
        0,
        0.12,
        0,
        0.68
      );
      addLandmarkAnchor('cook-cabin', '烹煮區', 0, 1.05, 3.1, cabinGroup, 'upper-cabins');
    }

    // 3.6 大觀景平台 + 下層兩棟連體景觀木屋（寬敞上層前庭步道空間＋明亮格紋平台＋淡暖蜂蜜木色木屋）
    const deckGroup = createEditableGroup(
      'deck-cabins',
      '大觀景平台＋下層木屋',
      0.4,
      0.0,
      7.15,
      0
    );
    {
      // Checkered tile grand viewing deck (ghosts transparently when inspecting lower cabins!)
      const deckSlab = addDioramaBox(deckGroup, 11.6, 0.24, 4.6, 0, 2.94, 0, {
        fill: 0xffffff,
        edgeColor: 0x996d43,
        edgeOpacity: 0.46,
        registry: archRegistry,
        layer: 'grand-deck-slab',
      });
      (deckSlab.material as THREE.MeshStandardMaterial).map = checkeredDeckTex;
      (deckSlab.material as THREE.MeshStandardMaterial).needsUpdate = true;

      // Warm teak perimeter railing
      const railY = 3.74;
      const woodRailMat = new THREE.LineBasicMaterial({
        color: 0x996d43,
        transparent: true,
        opacity: 0.88,
      });
      deckGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-5.75, railY, -2.2),
            new THREE.Vector3(-5.75, railY, 2.24),
            new THREE.Vector3(5.75, railY, 2.24),
            new THREE.Vector3(5.75, railY, -2.2),
          ]),
          woodRailMat
        )
      );
      for (const px of [-5.75, -2.85, 0, 2.9, 5.75]) {
        deckGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(px, 3.06, 2.24),
              new THREE.Vector3(px, railY, 2.24),
            ]),
            woodRailMat
          )
        );
      }
      // Outdoor tables with unified fresh-green umbrellas
      addDeckUmbrellaTable(deckGroup, -3.6, 3.06, 0.25, 0x3f8f5c, true, archRegistry, 'grand-deck-slab');
      addDeckUmbrellaTable(deckGroup, 0.0, 3.06, 0.25, 0x3f8f5c, true, archRegistry, 'grand-deck-slab');
      addDeckUmbrellaTable(deckGroup, 3.5, 3.06, 0.25, 0x3f8f5c, true, archRegistry, 'grand-deck-slab');

      // Lower twin view cabins body — bright warm honey-cedar matching Dining Hall (rooted -0.35 into lower terrace)
      addDioramaBox(deckGroup, 11.0, 3.17, 4.1, 0, 1.235, 0, {
        fill: 0xd4a066,
        edgeColor: 0x8f663c,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'lower-cabins',
        role: 'cabin',
      });
      addDioramaBox(deckGroup, 0.14, 2.78, 4.04, 0.6, 1.41, 0, {
        fill: 0xb8854f,
        noEdges: true,
        registry: archRegistry,
        layer: 'lower-cabins',
      });
      addArchitecturalWindow(deckGroup, 1.5, 1.15, -3.9, 1.5, 2.07, 0, 2, archRegistry, 'lower-cabins');
      addArchitecturalWindow(deckGroup, 1.5, 1.15, -0.9, 1.5, 2.07, 0, 2, archRegistry, 'lower-cabins');
      registerInteractiveRoom(
        deckGroup,
        '景觀四人兩房木屋',
        'lower-cabins',
        'lower-cabins',
        6.1,
        2.8,
        4.0,
        -2.45,
        0.0,
        0,
        0.54
      );

      addArchitecturalWindow(deckGroup, 2.2, 1.15, 3.05, 1.5, 2.07, 0, 2, archRegistry, 'lower-cabins');
      registerInteractiveRoom(
        deckGroup,
        '景觀四人木屋',
        'lower-cabins',
        'lower-cabins',
        4.9,
        2.8,
        4.0,
        3.05,
        0.0,
        0,
        0.54
      );

      addTimberPatio(deckGroup, -6.7, 0.0, 0.35, 2.0, 2.0, false, archRegistry, 0x3f8f5c);
      addTimberPatio(deckGroup, 6.85, 0.0, 0.35, 2.0, 2.0, false, archRegistry, 0x3f8f5c);
      addLandmarkAnchor('cook-lower-l', '烹煮區', -6.7, 1.45, 0.35, deckGroup, 'lower-cabins');
      addLandmarkAnchor('cook-lower-r', '烹煮區', 6.85, 1.45, 0.35, deckGroup, 'lower-cabins');
    }

    // 3.7 大觀景台樓梯（溫潤原木扶手階梯）
    const deckStairsGroup = createEditableGroup(
      'deck-stairs',
      '大觀景台樓梯',
      -7.15,
      0.0,
      5.35,
      0
    );
    addDescendingRetainingStairs(
      deckStairsGroup,
      1.75,
      -1.75,
      3.0,
      0.0,
      0,
      1.1,
      10,
      archRegistry,
      'wood'
    );

    // 3.8 本館右前方小觀景台（與上層平台 Y=3.0 草坡及下層地形直接無縫接合）
    const sideDeckGroup = createEditableGroup(
      'side-deck',
      '右前方小觀景台',
      11.15,
      0.0,
      6.2,
      21
    );
    {
      const sdw = 4.6;
      const sdd = 3.9;
      // Deck top flush with Grand Deck & Upper Terrace (Y = 2.94 -> top 3.05)
      const sideSlab = addDioramaBox(sideDeckGroup, sdw, 0.22, sdd, 0, 2.94, 0, {
        fill: 0xffffff,
        edgeColor: 0x996d43,
        edgeOpacity: 0.46,
        registry: archRegistry,
        layer: 'side-deck',
      });
      (sideSlab.material as THREE.MeshStandardMaterial).map = checkeredDeckTex;
      (sideSlab.material as THREE.MeshStandardMaterial).needsUpdate = true;

      const sdRailY = 3.7;
      sideDeckGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-sdw / 2 + 0.05, sdRailY, -sdd / 2 + 0.05),
            new THREE.Vector3(-sdw / 2 + 0.05, sdRailY, sdd / 2 - 0.05),
            new THREE.Vector3(sdw / 2 - 0.05, sdRailY, sdd / 2 - 0.05),
            new THREE.Vector3(sdw / 2 - 0.05, sdRailY, -sdd / 2 + 0.05),
          ]),
          new THREE.LineBasicMaterial({ color: 0x996d43, transparent: true, opacity: 0.85 })
        )
      );
      addDeckUmbrellaTable(sideDeckGroup, 0, 3.05, 0.15, 0x3f8f5c, true, archRegistry, 'side-deck');
      // Grounded warm honey-cedar lower body extending -0.65 deep into lower slope so it NEVER floats
      addDioramaBox(sideDeckGroup, sdw - 0.28, 3.48, sdd - 0.32, 0, 1.09, 0, {
        fill: 0xcf9c63,
        edgeColor: 0x8f663c,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'side-deck',
        role: 'cabin',
      });
      // Balanced twin windows so warm wood front wall reads clearly instead of a solid gray glass wall
      addArchitecturalWindow(
        sideDeckGroup,
        1.35,
        1.1,
        -1.05,
        1.48,
        (sdd - 0.32) / 2 + 0.02,
        0,
        2,
        archRegistry,
        'side-deck'
      );
      addArchitecturalWindow(
        sideDeckGroup,
        1.35,
        1.1,
        1.05,
        1.48,
        (sdd - 0.32) / 2 + 0.02,
        0,
        2,
        archRegistry,
        'side-deck'
      );
    }

    // 3.9 小觀景台右側樓梯（緊貼小觀景台東側外壁往下延伸，不與平台重疊）
    const sideDeckStairsGroup = createEditableGroup(
      'side-deck-stairs',
      '小觀景台右側樓梯',
      14.3,
      0.0,
      5.55,
      21
    );
    addForwardDescendingStairs(
      sideDeckStairsGroup,
      1.05,
      -1.25,
      1.75,
      2.94,
      0.0,
      10,
      archRegistry
    );

    // 3.10 本館右側山坡階梯
    const hillsideStepsGroup = createEditableGroup(
      'hillside-steps',
      '本館右側山坡階梯',
      12.4,
      3.0,
      -3.2,
      -20.6
    );
    addHillsideSlopeSteps(hillsideStepsGroup, 0, 1.0, 5.12, -5.12, 0, 5.25, 18, -3.4);

    // 3.11 本館右側藍白尖頂帳棚烹煮區（album_05.jpg）
    const tentCookGroup = createEditableGroup(
      'tent-cook',
      '右側尖頂帳棚烹煮區',
      13.15,
      3.0,
      0.85,
      0
    );
    buildPyramidTentLocal(tentCookGroup, 2.1, archRegistry);
    addLandmarkAnchor('cook-tent', '烹煮區', 0, 2.5, 0, tentCookGroup, 'dining-cook');

    // 3.12 後方 2F/3F 空橋與垂直 3F 鋼梯（樓梯順時鐘轉 90 度與天橋互相垂直，起點為後方車道旁搭建的小平台！）
    const rearBridgesGroup = createEditableGroup(
      'rear-bridges',
      '後方 2F/3F 空橋與 3F 鋼梯',
      5.6,
      5.65,
      -5.4,
      0
    );
    {
      // Two 2F skybridges connecting 2F rear walkway to Lodge 2F
      addSkybridge(rearBridgesGroup, -2.5, 0, -0.88, 1.0, 1.24, archRegistry);
      addSkybridge(rearBridgesGroup, 1.0, 0, -0.88, 1.0, 1.24, archRegistry);
      // 3F skybridge running North-South (z: -2.35 -> +1.0) into Main Lodge 3F
      addSkybridge(rearBridgesGroup, 2.6, 2.65, -2.35, 1.0, 1.24, archRegistry);
      // Perpendicular 3F steel stairs (rotated 90° clockwise: climbs East -> West)
      // starting from the small raised platform built right beside the rear driveway!
      addRear3FPerpendicularStairs(
        rearBridgesGroup,
        2.6, // landingX (world x = 8.2)
        -2.35, // landingZ (world z = -7.75, closer to rear driveway)
        5.1, // startX on East side (world x = 10.70, platform x = 10.70..12.25)
        2.02, // startY (world Y = 7.67, flush with rear driveway at Y ≈ 7.62 — zero terrain clipping!)
        2.65, // topY (world Y = 8.30, flush with 3F skybridge!)
        -3.65, // drivewayEdgeZ (world z = -9.05, overlapping flush onto rear driveway shoulder!)
        1.12,
        6,
        archRegistry
      );
    }

    // 3.13 侑德心悅（本館 1F / 2F / 3F + ROOF — Crisp Warm-White Modern Architecture）
    const lodgeGroup = createEditableGroup(
      'lodge',
      '侑德心悅（本館 1F-3F）',
      5.0,
      3.0,
      -1.0,
      0
    );
    {
      const lw = 8.8;
      const ld = 6.8;
      const lx0 = -lw / 2;
      const lx1 = lw / 2;
      const lz0 = -ld / 2;
      const lz1 = ld / 2;
      const floorH = 2.65;

      // Grounded stone plinth collar
      addDioramaBox(lodgeGroup, lw + 0.32, 0.24, ld + 0.32, 0, 0.04, 0, {
        fill: 0xc9c2b5,
        noEdges: true,
        registry: archRegistry,
        layer: 'lodge-1F',
      });
      // Unified stone front courtyard + warm wood outdoor tables
      const yardHalfW = lw / 2 + 0.55; // 4.95
      const yardFrontZ = lz1 + 1.26; // 4.66 (leaves clean 1.2m upper walkway before Grand Deck)
      addDioramaBox(lodgeGroup, yardHalfW * 2, 0.12, 1.32, 0, 0.05, lz1 + 0.64, {
        fill: 0xe5e1d8,
        edgeColor: 0xa8a193,
        edgeOpacity: 0.38,
        registry: archRegistry,
        layer: 'structures',
      });
      for (const bx of [-2.4, 2.4]) {
        addDioramaBox(lodgeGroup, 1.22, 0.42, 0.6, bx, 0.32, lz1 + 0.62, {
          fill: 0xa87449,
          edgeColor: 0x734c2c,
          edgeOpacity: 0.4,
          registry: archRegistry,
          layer: 'structures',
        });
      }

      // One continuous wooden front courtyard fence matching real photos (front patio ONLY, not wrapping around the building sides/back)
      const fenceH = 0.68;
      const fenceColor = 0x996d43;
      const fenceEdge = 0x6e4b2b;
      const patioDepth = yardFrontZ - lz1; // 1.26 (front patio depth only)
      const patioMidZ = (yardFrontZ + lz1) / 2;
      // Front & short patio-edge horizontal rails (top + mid)
      for (const railY of [fenceH, fenceH * 0.52]) {
        // Full continuous front rail spanning the entire Main Lodge front patio
        addDioramaBox(lodgeGroup, yardHalfW * 2 + 0.08, 0.065, 0.065, 0, railY, yardFrontZ, {
          fill: fenceColor,
          edgeColor: fenceEdge,
          edgeOpacity: 0.35,
          registry: archRegistry,
          layer: 'structures',
        });
        // Short West & East returns enclosing ONLY the front patio depth (stopping flush at Main Lodge front corners)
        for (const sx of [-yardHalfW, yardHalfW]) {
          addDioramaBox(lodgeGroup, 0.065, 0.065, patioDepth, sx, railY, patioMidZ, {
            fill: fenceColor,
            edgeColor: fenceEdge,
            edgeOpacity: 0.35,
            registry: archRegistry,
            layer: 'structures',
          });
        }
      }
      // Vertical wooden fence posts along the front fence & front patio corners
      for (let i = 0; i <= 6; i++) {
        const px = -yardHalfW + (yardHalfW * 2 * i) / 6;
        addDioramaBox(lodgeGroup, 0.085, fenceH + 0.08, 0.085, px, (fenceH + 0.08) / 2, yardFrontZ, {
          fill: fenceColor,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }
      for (const sx of [-yardHalfW, yardHalfW]) {
        addDioramaBox(lodgeGroup, 0.085, fenceH + 0.08, 0.085, sx, (fenceH + 0.08) / 2, lz1 + 0.06, {
          fill: fenceColor,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }

      const buildMainLodgeFloor = (
        floorIndex: 0 | 1 | 2,
        zoneTag: HighlightZoneId,
        layerTag: 'lodge-1F' | 'lodge-2F' | 'lodge-3F',
        floorKey: '1F' | '2F' | '3F',
        roomsSpec: {
          backFullCode?: string;
          backLeftCode?: string;
          backRightCode?: string;
          frontLeftCode: string;
          frontRightCode: string;
          hasStairsUp: boolean;
          has2FFrame?: boolean;
        }
      ) => {
        const g = new THREE.Group();
        g.position.y = floorIndex * floorH;
        lodgeGroup.add(g);

        // Clean architectural light concrete-gray floor slab band
        addDioramaBox(g, lw + 0.2, 0.18, ld + 0.2, 0, 0.09, 0, {
          fill: 0xd6dce1,
          edgeColor: 0x6b7480,
          edgeOpacity: 0.34,
          registry: archRegistry,
          layer: layerTag,
        });
        // Opaque warm sunlit cream-sandstone exterior shell
        addDioramaBox(g, lw, floorH - 0.18, ld, 0, floorH / 2 + 0.06, 0, {
          fill: 0xe5dac9,
          edgeColor: 0x82786c,
          edgeOpacity: 0.34,
          registry: archRegistry,
          layer: layerTag,
          role: 'lodge',
        });

        // Signature center honey-oak vertical accent column (1F & 2F)
        if (floorKey === '1F' || floorKey === '2F') {
          addDioramaBox(g, 0.42, floorH - 0.08, 0.18, 0.48, floorH / 2, lz1 + 0.06, {
            fill: 0xdfa86b,
            edgeColor: 0x996b3d,
            edgeOpacity: 0.38,
            registry: archRegistry,
            layer: layerTag,
          });
        }
        // Signature right-side vertical concrete-gray frame band
        addDioramaBox(g, 0.24, floorH, 0.22, lx1 - 0.04, floorH / 2, lz1 + 0.05, {
          fill: 0xd6dce1,
          edgeColor: 0x6e7782,
          edgeOpacity: 0.34,
          registry: archRegistry,
          layer: layerTag,
        });

        if (roomsSpec.hasStairsUp) {
          addSwitchbackStaircase(g, 0, 0.82, 0.16, floorH - 0.16, 3.25, 0.05, archRegistry, layerTag);
        }

        const slidingDoorH = floorH - 0.36;
        if (roomsSpec.backFullCode) {
          addSlidingGlassDoor(g, 3.4, slidingDoorH, -2.15, 0.18, lz0 - 0.02, 2, archRegistry, layerTag);
          addSlidingGlassDoor(g, 3.4, slidingDoorH, 2.15, 0.18, lz0 - 0.02, 2, archRegistry, layerTag);
          registerInteractiveRoom(
            g,
            roomsSpec.backFullCode,
            zoneTag,
            layerTag,
            lw - 0.24,
            floorH - 0.24,
            3.16,
            0,
            0.16,
            -1.74,
            0.55
          );
        } else {
          if (roomsSpec.backLeftCode) {
            addSlidingGlassDoor(g, 3.3, slidingDoorH, -2.2, 0.18, lz0 - 0.02, 2, archRegistry, layerTag);
            registerInteractiveRoom(
              g,
              roomsSpec.backLeftCode,
              zoneTag,
              layerTag,
              4.2,
              floorH - 0.24,
              3.16,
              -2.22,
              0.16,
              -1.74,
              0.55
            );
          }
          if (roomsSpec.backRightCode) {
            addSlidingGlassDoor(g, 3.3, slidingDoorH, 2.2, 0.18, lz0 - 0.02, 2, archRegistry, layerTag);
            registerInteractiveRoom(
              g,
              roomsSpec.backRightCode,
              zoneTag,
              layerTag,
              4.2,
              floorH - 0.24,
              3.16,
              2.22,
              0.16,
              -1.74,
              0.55
            );
          }
        }

        // Front panoramic mountain-view windows
        addArchitecturalWindow(g, 2.85, 1.38, -2.45, 1.46, lz1 + 0.02, 0, 3, archRegistry, layerTag);
        registerInteractiveRoom(
          g,
          roomsSpec.frontLeftCode,
          zoneTag,
          layerTag,
          3.84,
          floorH - 0.24,
          3.36,
          -2.42,
          0.16,
          1.64,
          0.55
        );

        addArchitecturalWindow(g, 2.85, 1.38, 2.45, 1.46, lz1 + 0.02, 0, 3, archRegistry, layerTag);
        registerInteractiveRoom(
          g,
          roomsSpec.frontRightCode,
          zoneTag,
          layerTag,
          3.84,
          floorH - 0.24,
          3.36,
          2.42,
          0.16,
          1.64,
          0.55
        );

        // Signature 2F projecting concrete-gray architectural frame
        if (roomsSpec.has2FFrame) {
          const frameDepth = 0.56;
          const frameColor = 0xd6dce1;
          addDioramaBox(g, 4.35, 0.24, frameDepth, -2.35, floorH - 0.05, lz1 + frameDepth / 2, {
            fill: frameColor,
            edgeColor: 0x6b7480,
            edgeOpacity: 0.36,
            registry: archRegistry,
            layer: layerTag,
          });
          addDioramaBox(g, 4.35, 0.24, frameDepth, -2.35, 0.12, lz1 + frameDepth / 2, {
            fill: frameColor,
            edgeColor: 0x6b7480,
            edgeOpacity: 0.36,
            registry: archRegistry,
            layer: layerTag,
          });
          addDioramaBox(g, 0.24, floorH, frameDepth, -4.42, floorH / 2, lz1 + frameDepth / 2, {
            fill: frameColor,
            edgeColor: 0x6b7480,
            edgeOpacity: 0.36,
            registry: archRegistry,
            layer: layerTag,
          });
          addDioramaBox(g, 0.24, floorH, frameDepth, -0.28, floorH / 2, lz1 + frameDepth / 2, {
            fill: frameColor,
            edgeColor: 0x6b7480,
            edgeOpacity: 0.36,
            registry: archRegistry,
            layer: layerTag,
          });
        }

        if (floorKey === '2F' || floorKey === '3F') {
          const bRailY = 0.94;
          const bRailZ = lz1 + 0.1;
          const rMat = new THREE.LineBasicMaterial({
            color: 0x45505c,
            transparent: true,
            opacity: 0.78,
          });
          g.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(lx0 + 0.25, bRailY, bRailZ),
                new THREE.Vector3(-0.55, bRailY, bRailZ),
              ]),
              rMat
            ),
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0.55, bRailY, bRailZ),
                new THREE.Vector3(lx1 - 0.25, bRailY, bRailZ),
              ]),
              rMat
            )
          );
        }

        // Warm medium-cedar wood vertical louvers on right edge
        for (let s = 0; s < 4; s++) {
          const sz = lz1 - 0.2 - s * 0.24;
          g.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(lx1 + 0.14, 0, sz),
                new THREE.Vector3(lx1 + 0.14, floorH, sz),
              ]),
              new THREE.LineBasicMaterial({ color: 0x9c6e4b, transparent: true, opacity: 0.85 })
            )
          );
        }
      };

      buildMainLodgeFloor(0, 'lodge-1F', 'lodge-1F', '1F', {
        backLeftCode: 'A1',
        backRightCode: 'B1',
        frontLeftCode: 'A',
        frontRightCode: 'B',
        hasStairsUp: true,
      });
      buildMainLodgeFloor(1, 'lodge-2F', 'lodge-2F', '2F', {
        backLeftCode: 'C1',
        backRightCode: 'D1',
        frontLeftCode: 'C',
        frontRightCode: 'D',
        hasStairsUp: true,
        has2FFrame: true,
      });
      buildMainLodgeFloor(2, 'lodge-3F', 'lodge-3F', '3F', {
        backFullCode: 'E1',
        frontLeftCode: 'E',
        frontRightCode: 'F',
        hasStairsUp: true,
      });

      const roofGroup = new THREE.Group();
      roofGroup.position.y = floorH * 3;
      lodgeGroup.add(roofGroup);
      // Light concrete-gray roof parapet + warm cedar louver band
      addDioramaBox(roofGroup, lw + 0.34, 0.28, ld + 0.34, 0, 0.14, 0, {
        fill: 0xc9cfd4,
        edgeColor: 0x6b7480,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'lodge-roof',
      });
      for (let i = 0; i <= 14; i++) {
        const sx = lx0 + (lw * i) / 14;
        roofGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(sx, 0.28, lz1 + 0.14),
              new THREE.Vector3(sx, 0.72, lz1 + 0.14),
            ]),
            new THREE.LineBasicMaterial({ color: 0x9c6e4b, transparent: true, opacity: 0.82 })
          )
        );
      }
      roofGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(lx0, 0.72, lz1 + 0.14),
            new THREE.Vector3(lx1, 0.72, lz1 + 0.14),
          ]),
          new THREE.LineBasicMaterial({ color: 0x8d959e, transparent: true, opacity: 0.8 })
        )
      );
      addDioramaBox(roofGroup, 2.2, 1.72, 2.4, 0, 0.28 + 0.86, -0.3, {
        fill: 0xe0d5c6,
        edgeColor: 0x7b7267,
        edgeOpacity: 0.38,
        registry: archRegistry,
        layer: 'lodge-roof',
        role: 'lodge',
      });
      addLandmarkAnchor('lodge', '侑德心悅（本館）', 0, 10.65, 0, lodgeGroup);
    }

    // 3.14 餐廳（早餐區）＋ 下方遮雨烹煮區（陽光暖木外牆＋清新藍灰斜屋頂）
    const rightRidgeGroup = createEditableGroup(
      'dining-zone',
      '餐廳＋下方烹煮區',
      23.8,
      0.0,
      -2.4,
      38
    );
    {
      addDioramaBox(rightRidgeGroup, 10.6, 3.62, 0.34, -1.7, 1.8, 0.62, {
        fill: 0xe2dbce,
        edgeColor: 0xa1998a,
        edgeOpacity: 0.34,
        registry: archRegistry,
        layer: 'dining',
      });

      // 餐廳（早餐區）at Y=3.6 — sunlit amber-cedar exterior + soft slate-blue roof
      addDioramaBox(rightRidgeGroup, 7.2, 2.38, 3.4, 0.2, 3.6 + 1.19, -1.0, {
        fill: 0xdba668,
        edgeColor: 0x8c6238,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'dining',
      });
      addPitchedGableRoof(rightRidgeGroup, 7.65, 3.95, 0.94, 0.2, 3.6 + 2.38, -1.0, {
        roofColor: 0x68798d,
        edgeColor: 0x455466,
        registry: archRegistry,
        layer: 'dining',
      });
      for (const wx of [-2.0, -0.5, 1.0, 2.5]) {
        addArchitecturalWindow(rightRidgeGroup, 1.22, 1.1, wx, 3.6 + 1.25, 0.72, 0, 2, archRegistry, 'dining');
      }

      // 下方遮雨烹煮區 pergola at Y=0.0
      const pergolaRoof = addDioramaBox(rightRidgeGroup, 7.4, 0.12, 2.7, 0.2, 2.75, 2.42, {
        fill: 0x798694,
        edgeColor: 0x525e6b,
        edgeOpacity: 0.42,
        registry: archRegistry,
        layer: 'dining',
      });
      pergolaRoof.rotation.x = 0.08;
      for (const px of [-3.2, -0.9, 1.4, 3.6]) {
        rightRidgeGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              new THREE.Vector3(px, 0.04, 3.62),
              new THREE.Vector3(px, 2.64, 3.62),
            ]),
            new THREE.LineBasicMaterial({ color: 0x7d5a3e, transparent: true, opacity: 0.82 })
          )
        );
      }
      for (const tx of [-2.2, -0.6, 1.0, 2.6]) {
        addDioramaBox(rightRidgeGroup, 1.1, 0.44, 0.68, tx, 0.28, 2.35, {
          fill: 0xa87449,
          edgeColor: 0x734c2c,
          edgeOpacity: 0.4,
          registry: archRegistry,
          layer: 'dining',
        });
      }
      addLandmarkAnchor('dining', '餐廳（早餐區）', 0.2, 7.3, -1.0, rightRidgeGroup, 'dining-cook');
      addLandmarkAnchor('cook-main', '烹煮區', 0.2, 3.35, 2.6, rightRidgeGroup, 'dining-cook');
    }

    // 3.15 餐廳下方長緩樓梯
    const diningStairsGroup = createEditableGroup(
      'dining-stairs',
      '餐廳下方長緩樓梯',
      19.94,
      0.0,
      2.08,
      38
    );
    addDescendingRetainingStairs(diningStairsGroup, -2.2, 2.2, 3.6, 0.0, 0, 1.0, 14, archRegistry);

    // 3.16 本館與餐廳間拉拉山柳杉林（陽光翠綠杉木）
    const groveTreesGroup = createEditableGroup(
      'trees-grove',
      '本館與餐廳間樹林',
      15.8,
      0.0,
      0.0,
      0
    );
    {
      const groveSpecs: Array<[number, number, number, number, 'cedar' | 'round']> = [
        [-0.2, -3.4, 6.8, 1.3, 'cedar'],
        [0.85, -1.5, 6.4, 1.35, 'cedar'],
        [-0.3, 1.9, 5.2, 1.22, 'cedar'],
        [1.1, 4.3, 4.4, 1.25, 'round'],
      ];
      groveSpecs.forEach(([lx, lz, h, r, kind]) => {
        const wy = terrain.getHeight(15.8 + lx, lz);
        if (kind === 'cedar') {
          addAlpineCedarTree(groveTreesGroup, lx, wy, lz, h, r, archRegistry, 0x4f7848);
        } else {
          addAlpineBroadleafTree(groveTreesGroup, lx, wy, lz, h, r, archRegistry, 0x699257);
        }
      });
    }

    // 3.17 拉拉山坡背景林木（清新多層次翠綠林相）
    const mountainForestGroup = new THREE.Group();
    scene.add(mountainForestGroup);
    {
      const ridgeTrees: Array<[number, number, number, number, 'cedar' | 'round', number]> = [
        [-22.5, -11.6, 6.2, 1.4, 'cedar', 0x4f7848],
        [-18.0, -11.8, 5.5, 1.3, 'round', 0x679055],
        [-13.2, -12.0, 6.6, 1.45, 'cedar', 0x4b7244],
        [-8.4, -11.9, 5.6, 1.3, 'cedar', 0x557f4d],
        [20.2, -11.9, 6.4, 1.4, 'cedar', 0x4f7748],
        [23.8, -11.6, 6.8, 1.45, 'cedar', 0x4c7445],
        [27.4, -11.0, 6.0, 1.35, 'round', 0x658e53],
        [30.2, -8.2, 6.5, 1.4, 'cedar', 0x537d4b],
        [30.6, -3.5, 5.4, 1.25, 'round', 0x6c955a],
        [-26.2, -8.5, 6.4, 1.4, 'cedar', 0x517a49],
        [-26.8, -2.5, 5.6, 1.3, 'round', 0x689156],
        [-25.8, 4.2, 6.0, 1.35, 'cedar', 0x557f4d],
        [-22.2, 9.6, 4.8, 1.2, 'round', 0x6d965b],
        [29.5, 3.8, 5.2, 1.25, 'cedar', 0x57814f],
        [24.2, 7.8, 4.4, 1.15, 'round', 0x6f985d],
        [33.8, -6.5, 6.2, 1.4, 'cedar', 0x4f7848],
        [35.4, -1.2, 5.4, 1.3, 'round', 0x679055],
        [32.6, 5.5, 5.0, 1.2, 'cedar', 0x557f4d],
      ];
      ridgeTrees.forEach(([tx, tz, h, r, kind, col]) => {
        const wy = terrain.getHeight(tx, tz);
        if (kind === 'cedar') {
          addAlpineCedarTree(mountainForestGroup, tx, wy, tz, h, r, archRegistry, col);
        } else {
          addAlpineBroadleafTree(mountainForestGroup, tx, wy, tz, h, r, archRegistry, col);
        }
      });
    }

    // Collect all meshes inside editableGroups for Edit Mode click-picking
    editableGroups.forEach(({ group }) => {
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          editablePickMeshes.push(child);
        }
      });
    });

    /* ==================== 4. LIVE APPEARANCE UPDATER ==================== */
    const originalMatColors = new Map<THREE.MeshStandardMaterial, THREE.Color>();
    [
      ...archRegistry.lodgeWallMats,
      ...archRegistry.cabinWallMats,
      ...archRegistry.roofMats,
      ...archRegistry.treeCanopyMats,
    ].forEach((m) => {
      if (!originalMatColors.has(m)) {
        originalMatColors.set(m, m.color.clone());
      }
    });

    const applyMatGroupColor = (
      mats: THREE.MeshStandardMaterial[],
      hex: string,
      defaultHex: string
    ) => {
      const useOriginal = hex.toLowerCase() === defaultHex.toLowerCase();
      mats.forEach((m) => {
        if (useOriginal) {
          const orig = originalMatColors.get(m);
          if (orig) m.color.copy(orig);
        } else {
          m.color.set(hex);
        }
      });
    };

    const applyAppearance = (cfg: AppearanceConfig) => {
      terrain.recolor({
        grassFlat: cfg.grassFlat,
        grassSlope: cfg.grassSlope,
        roadSurface: cfg.roadSurface,
      });
      applyMatGroupColor(
        archRegistry.lodgeWallMats,
        cfg.lodgeWallColor,
        DEFAULT_APPEARANCE.lodgeWallColor
      );
      applyMatGroupColor(
        archRegistry.cabinWallMats,
        cfg.cabinWallColor,
        DEFAULT_APPEARANCE.cabinWallColor
      );
      applyMatGroupColor(
        archRegistry.roofMats,
        cfg.roofColor,
        DEFAULT_APPEARANCE.roofColor
      );
      applyMatGroupColor(
        archRegistry.treeCanopyMats,
        cfg.treeColor,
        DEFAULT_APPEARANCE.treeColor
      );
      // Sync updated baseColor records for smart X-Ray restoration
      archRegistry.layerRecords.forEach((rec) => {
        rec.baseColor.copy(rec.material.color);
      });
    };
    applyAppearance(appearanceRef.current);

    /* ==================== 5. THREE.JS TRANSFORM CONTROLS ==================== */
    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.setSize(0.85);
    const tcHelper = transformControls.getHelper();
    tcHelper.visible = false;
    scene.add(tcHelper);

    const onDraggingChanged = (event: { value: unknown }) => {
      controls.enabled = !event.value;
      if (!event.value) {
        persistCurrentTransforms();
      }
    };
    transformControls.addEventListener('dragging-changed', onDraggingChanged);

    const onObjectChange = () => {
      const obj = transformControls.object;
      if (obj instanceof THREE.Group) {
        setActiveTransform(readGroupTransform(obj));
      }
    };
    transformControls.addEventListener('objectChange', onObjectChange);

    const setEditorAttached = (editOn: boolean, id: string | null) => {
      if (!editOn || !id) {
        transformControls.detach();
        tcHelper.visible = false;
        return;
      }
      const entry = editableGroups.get(id);
      if (!entry) return;
      transformControls.attach(entry.group);
      tcHelper.visible = true;
      setActiveTransform(readGroupTransform(entry.group));
    };

    const setEditorMode = (mode: TransformMode) => {
      transformControls.setMode(mode);
    };

    const applyNumericTransform = (id: string, next: SavedTransform) => {
      const entry = editableGroups.get(id);
      if (!entry) return;
      entry.group.position.set(next.x, next.y, next.z);
      entry.group.rotation.y = THREE.MathUtils.degToRad(next.rotY);
      const clampedScale = Math.max(0.25, Math.min(3, next.scale || 1));
      entry.group.scale.setScalar(clampedScale);
      setActiveTransform({ ...next, scale: clampedScale });
      persistCurrentTransforms();
    };

    const resetEditableObject = (id: string) => {
      const entry = editableGroups.get(id);
      if (!entry) return;
      applyNumericTransform(id, entry.meta.defaultTransform);
    };

    const resetAllEditableObjects = () => {
      editableGroups.forEach(({ group, meta }) => {
        const d = meta.defaultTransform;
        group.position.set(d.x, d.y, d.z);
        group.rotation.y = THREE.MathUtils.degToRad(d.rotY);
        group.scale.setScalar(d.scale);
      });
      saveTransforms({});
      const current = transformControls.object;
      if (current instanceof THREE.Group) {
        setActiveTransform(readGroupTransform(current));
      }
    };

    const exportConfigJson = (): string => {
      const objects: Record<string, SavedTransform> = {};
      editableGroups.forEach(({ group }, id) => {
        objects[id] = readGroupTransform(group);
      });
      return JSON.stringify(
        {
          appearance: appearanceRef.current,
          objects,
        },
        null,
        2
      );
    };

    /* ==================== 6. SPOTLIGHT HIGHLIGHTING + SMART LODGE X-RAY ==================== */
    let activeBeaconAnchor: THREE.Object3D | null = null;
    const beaconWorldPos = new THREE.Vector3();

    const updateVisualHighlight = () => {
      const { byCode: codeMap, rooms: allRooms } = callbacksRef.current;
      const hoveredId = hoveredRoomIdRef.current;
      const selectedId = selectedRoomIdRef.current;

      const selectedRoomObj = selectedId
        ? allRooms.find((r) => r.id === selectedId) ?? null
        : null;
      const hoveredRoomObj = hoveredId
        ? allRooms.find((r) => r.id === hoveredId) ?? null
        : null;

      // Preserve full 3-story spatial reference when inspecting Main Lodge rooms:
      // - Front rooms (A-F): keep all other floors SOLID; only softly open the active floor so relative floor position is unmistakable!
      // - Rear rooms (A1-E1): use readable frosted glass on obstructing upper floors so building structure stays clear while the orange room glows inside!
      // - Detached Villa / Cabin: tint the pitched gable roof warm orange too!
      const ghostLayers = new Set<ArchLayerTag>();
      const softShellLayers = new Set<ArchLayerTag>();

      const inspectRoom = selectedRoomObj ?? hoveredRoomObj;
      const inspectZone = inspectRoom?.zoneId ?? null;
      const isRearLodgeInspect =
        inspectRoom?.building === 'xinyue' && inspectRoom.code.endsWith('1');
      const highlightRoofLayer: ArchLayerTag | null =
        inspectRoom?.code === '獨棟別墅'
          ? 'villa'
          : inspectRoom?.code === '獨棟木屋'
            ? 'cabin'
            : null;
      const isSelectedRoof = Boolean(selectedRoomObj && highlightRoofLayer);

      if (inspectZone === 'lodge-1F') {
        if (isRearLodgeInspect) {
          ghostLayers.add('lodge-2F');
          ghostLayers.add('lodge-3F');
          ghostLayers.add('lodge-roof');
        }
        softShellLayers.add('lodge-1F');
      } else if (inspectZone === 'lodge-2F') {
        if (isRearLodgeInspect) {
          ghostLayers.add('lodge-3F');
          ghostLayers.add('lodge-roof');
        }
        softShellLayers.add('lodge-2F');
      } else if (inspectZone === 'lodge-3F') {
        if (isRearLodgeInspect) {
          ghostLayers.add('lodge-roof');
        }
        softShellLayers.add('lodge-3F');
      } else if (inspectZone === 'lower-cabins') {
        ghostLayers.add('grand-deck-slab');
        softShellLayers.add('lower-cabins');
      } else if (highlightRoofLayer) {
        softShellLayers.add(highlightRoofLayer);
      }

      const hasFocus = Boolean(selectedRoomObj);
      const dimColor = new THREE.Color(0xe6e2da);

      archRegistry.layerRecords.forEach((rec) => {
        const isGlassPane = rec.baseTransparent;
        if (rec.isRoof && highlightRoofLayer && rec.layer === highlightRoofLayer) {
          // Detached Villa / Upper Cabin roof turns glowing warm orange together with the walls!
          rec.material.color.setHex(
            isSelectedRoof ? SPOTLIGHT_AMBER_HEX : HOVER_AMBER_HEX
          );
          rec.material.transparent = true;
          rec.material.opacity = isSelectedRoof ? 0.9 : 0.78;
          rec.material.depthWrite = true;
          rec.mesh.castShadow = true;
          if (rec.edgeMat) {
            rec.edgeMat.color.setHex(SPOTLIGHT_RIM_HEX);
            rec.edgeMat.opacity = 0.95;
          }
        } else if (ghostLayers.has(rec.layer)) {
          // Frosted architectural glass for obstructing floors/decks so 3-story structure stays clearly legible!
          const isDeckSlab = rec.layer === 'grand-deck-slab';
          rec.material.color.copy(rec.baseColor);
          rec.material.transparent = true;
          rec.material.opacity = isDeckSlab
            ? isGlassPane
              ? 0.08
              : 0.16
            : isGlassPane
              ? 0.18
              : 0.34;
          rec.material.depthWrite = false;
          rec.mesh.castShadow = false;
          if (rec.edgeMat) {
            if (rec.baseEdgeColor) rec.edgeMat.color.copy(rec.baseEdgeColor);
            rec.edgeMat.opacity = isDeckSlab ? 0.2 : 0.46;
          }
        } else if (softShellLayers.has(rec.layer)) {
          // Balanced translucent shell on the active floor/cabin so the glowing orange volume pops while keeping floor boundaries crisp
          rec.material.color.copy(rec.baseColor);
          rec.material.transparent = true;
          rec.material.opacity = isGlassPane ? 0.22 : 0.44;
          rec.material.depthWrite = false;
          rec.mesh.castShadow = false;
          if (rec.edgeMat) {
            if (rec.baseEdgeColor) rec.edgeMat.color.copy(rec.baseEdgeColor);
            rec.edgeMat.opacity = isGlassPane ? 0.28 : 0.56;
          }
        } else {
          // Solid opaque architecture — keeps full building silhouette & spatial context crystal clear
          rec.material.color.copy(rec.baseColor);
          if (hasFocus && rec.layer !== 'structures' && !isGlassPane) {
            rec.material.color.lerp(dimColor, 0.18);
          }
          rec.material.transparent = rec.baseTransparent;
          rec.material.opacity = rec.baseOpacity;
          rec.material.depthWrite = rec.baseDepthWrite;
          rec.mesh.castShadow = rec.baseCastShadow;
          if (rec.edgeMat) {
            if (rec.baseEdgeColor) rec.edgeMat.color.copy(rec.baseEdgeColor);
            if (rec.baseEdgeOpacity !== undefined) {
              rec.edgeMat.opacity = rec.baseEdgeOpacity;
            }
          }
        }
        rec.material.needsUpdate = true;
      });

      // Update each room's spotlight volume & 3D beacon (Warm Orange ONLY — zero green/teal boxes!)
      activeBeaconAnchor = null;
      roomEntries.forEach((entry, code) => {
        const room = codeMap.get(code);
        if (!room) return;

        const isSelected = selectedId === room.id;
        const isHovered = hoveredId === room.id;

        if (isSelected) {
          entry.floorMat.color.setHex(SPOTLIGHT_AMBER_HEX);
          entry.floorMat.opacity = 0.94;
          entry.volumeMat.color.setHex(SPOTLIGHT_AMBER_HEX);
          entry.volumeMat.opacity = 0.56;
          entry.wireMat.color.setHex(SPOTLIGHT_RIM_HEX);
          entry.wireMat.opacity = 1.0;
          activeBeaconAnchor = entry.beaconAnchorObj;
        } else if (isHovered) {
          entry.floorMat.color.setHex(HOVER_AMBER_HEX);
          entry.floorMat.opacity = 0.62;
          entry.volumeMat.color.setHex(HOVER_AMBER_HEX);
          entry.volumeMat.opacity = 0.26;
          entry.wireMat.color.setHex(SPOTLIGHT_AMBER_HEX);
          entry.wireMat.opacity = 0.88;
        } else {
          // Clean zero-clutter default state: let solid architectural materials shine!
          entry.floorMat.opacity = 0;
          entry.volumeMat.opacity = 0;
          entry.wireMat.opacity = 0;
        }
      });

      beaconGroup.visible = Boolean(activeBeaconAnchor && !isEditModeRef.current);
    };

    let camAnim: {
      startPos: THREE.Vector3;
      endPos: THREE.Vector3;
      startTarget: THREE.Vector3;
      endTarget: THREE.Vector3;
      startMs: number;
      durationMs: number;
    } | null = null;

    const focusCamera = (
      pos: [number, number, number],
      target: [number, number, number]
    ) => {
      const endTarget = new THREE.Vector3(...target);
      const endPos = new THREE.Vector3(...pos);
      const cw = container.clientWidth || 960;
      const ch = container.clientHeight || 580;
      const aspect = cw / ch;
      if (aspect < 0.85) {
        const offset = endPos.clone().sub(endTarget).multiplyScalar(1.26);
        endPos.copy(endTarget).add(offset);
      } else if (aspect < 1.38) {
        // Slightly widen when docked side panel narrows the 3D viewport
        const offset = endPos.clone().sub(endTarget).multiplyScalar(1.08);
        endPos.copy(endTarget).add(offset);
      }
      camAnim = {
        startPos: camera.position.clone(),
        endPos,
        startTarget: controls.target.clone(),
        endTarget,
        startMs: performance.now(),
        durationMs: 520,
      };
    };

    const setTreesVisible = (visible: boolean) => {
      groveTreesGroup.visible = visible;
      mountainForestGroup.visible = visible;
    };

    const cancelCamAnim = () => {
      camAnim = null;
    };
    controls.addEventListener('start', cancelCamAnim);

    sceneApiRef.current = {
      roomEntries,
      focusCamera,
      updateVisualHighlight,
      setTreesVisible,
      applyAppearance,
      setEditorAttached,
      setEditorMode,
      applyNumericTransform,
      resetEditableObject,
      resetAllEditableObjects,
      exportConfigJson,
    };
    updateVisualHighlight();

    /* ==================== 7. POINTER RAYCASTING ==================== */
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const findEditableAncestorId = (obj: THREE.Object3D | null): string | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (typeof cur.userData.editableId === 'string') {
          return cur.userData.editableId;
        }
        cur = cur.parent;
      }
      return null;
    };

    const getRaycastHitRoom = (clientX: number, clientY: number): GuestRoom | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const code = hits[0].object.userData.roomCode as string;
      return callbacksRef.current.byCode.get(code) ?? null;
    };

    const getRaycastHitEditableId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(editablePickMeshes, false);
      for (const h of hits) {
        const eid = findEditableAncestorId(h.object);
        if (eid) return eid;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isEditModeRef.current) {
        const hitId = getRaycastHitEditableId(e.clientX, e.clientY);
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
        return;
      }
      const hitRoom = getRaycastHitRoom(e.clientX, e.clientY);
      const nextId = hitRoom ? hitRoom.id : null;
      renderer.domElement.style.cursor = hitRoom ? 'pointer' : 'grab';
      if (nextId !== hoveredRoomIdRef.current) {
        hoveredRoomIdRef.current = nextId;
        setHoveredRoomId(nextId);
        updateVisualHighlight();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (dist > 6) return;

      if (isEditModeRef.current) {
        if (transformControls.dragging) return;
        const hitId = getRaycastHitEditableId(e.clientX, e.clientY);
        if (hitId) {
          setSelectedEditId(hitId);
          setEditorTab('transform');
          setEditorAttached(true, hitId);
        }
        return;
      }

      const hitRoom = getRaycastHitRoom(e.clientX, e.clientY);
      if (hitRoom) {
        handleRoomTrigger(hitRoom);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    /* ==================== 8. RESIZE OBSERVER & ANIMATION LOOP ==================== */
    const handleResize = () => {
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 580;
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = calcFov(aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const projVec = new THREE.Vector3();
    let rafId = 0;

    const animate = (nowMs: number) => {
      rafId = window.requestAnimationFrame(animate);

      if (camAnim) {
        const t = Math.min(1, Math.max(0, (nowMs - camAnim.startMs) / camAnim.durationMs));
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
        controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
        if (t >= 1) {
          camAnim = null;
        }
      }

      // Gently animate the 3D spotlight beacon above the selected room
      if (activeBeaconAnchor && beaconGroup.visible) {
        activeBeaconAnchor.getWorldPosition(beaconWorldPos);
        const pulse = Math.sin(nowMs * 0.0045);
        beaconGroup.position.set(
          beaconWorldPos.x,
          beaconWorldPos.y + pulse * 0.16,
          beaconWorldPos.z
        );
        beaconCone.rotation.y = nowMs * 0.002;
        const ringScale = 1 + (pulse * 0.5 + 0.5) * 0.35;
        beaconRing.scale.setScalar(ringScale);
      }

      // Adaptive polar-angle clearance: when orbiting toward the uphill rear (-Z),
      // smoothly raise the camera elevation floor so the mountain slope & north plinth
      // never block sightlines to Main Lodge rear rooms (A1-E1), skybridges, or stairs.
      const relCamX = camera.position.x - controls.target.x;
      const relCamZ = camera.position.z - controls.target.z;
      const horizCamDist = Math.hypot(relCamX, relCamZ);
      const rearCos = horizCamDist > 0.001 ? -relCamZ / horizCamDist : 0;
      const rearT = Math.max(0, Math.min(1, (rearCos + 0.15) / 1.05));
      const rearSmooth = rearT * rearT * (3 - 2 * rearT);
      controls.maxPolarAngle = (Math.PI / 2 - 0.1) * (1 - rearSmooth) + 1.0 * rearSmooth;

      controls.update();
      renderer.render(scene, camera);

      const cwPx = container.clientWidth;
      const chPx = container.clientHeight;
      const selectedId = selectedRoomIdRef.current;
      const selectedFacId = selectedFacilityIdRef.current;
      const editingNow = isEditModeRef.current;
      const facilitiesOn = showFacilityLabelsRef.current;
      const { byCode: codeMap } = callbacksRef.current;
      // Camera Z relative to Main Lodge center (z = -1.0)
      const camRelLodgeZ = camera.position.z - -1.0;
      const viewingFrontOfLodge = camRelLodgeZ > 4.0;
      const viewingRearOfLodge = camRelLodgeZ < -4.0;

      roomEntries.forEach((entry, code) => {
        const el = labelRefs.current.get(code);
        if (!el) return;

        entry.anchorObj.getWorldPosition(projVec);
        projVec.project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const room = codeMap.get(code);
        const isSel = Boolean(room && selectedId === room.id);
        const isLodgeRoom = room?.building === 'xinyue';
        const isRearRoom = isLodgeRoom && code.endsWith('1');
        const isFrontFacingRoom =
          (isLodgeRoom && !isRearRoom) || entry.zoneTag === 'lower-cabins';

        // Hide unselected far-side rooms so front & rear labels never pile up on opposite facades!
        const isFarSideHidden =
          !isSel &&
          ((viewingFrontOfLodge && isRearRoom) ||
            (viewingRearOfLodge && isFrontFacingRoom));

        if (isFarSideHidden) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }

        const isOtherRoomDimmed = Boolean(selectedId) && !isSel;

        const sx = (projVec.x * 0.5 + 0.5) * cwPx;
        const sy = (-projVec.y * 0.5 + 0.5) * chPx;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = editingNow
          ? '0.25'
          : isSel
            ? '1'
            : isOtherRoomDimmed
              ? '0.34'
              : '1';
        el.style.pointerEvents = editingNow ? 'none' : 'auto';
      });

      landmarks.forEach((lm) => {
        const el = landmarkRefs.current.get(lm.id);
        if (!el) return;
        if (!facilitiesOn) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        lm.anchorObj.getWorldPosition(projVec);
        projVec.project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const lmFacId =
          lm.id === 'dining'
            ? 'dining'
            : lm.id.startsWith('cook-')
              ? 'cook-areas'
              : null;
        const isFacSel = Boolean(lmFacId && selectedFacId === lmFacId);
        // Hide unselected lower front cook pins when orbited to the rear behind Main Lodge
        if (
          viewingRearOfLodge &&
          !isFacSel &&
          (lm.id === 'cook-lower-l' || lm.id === 'cook-lower-r')
        ) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const isDimmed = Boolean(selectedId) || (Boolean(selectedFacId) && !isFacSel);
        const sx = (projVec.x * 0.5 + 0.5) * cwPx;
        const sy = (-projVec.y * 0.5 + 0.5) * chPx;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = isFacSel ? '1' : isDimmed ? '0.28' : '0.96';
        el.style.pointerEvents = lmFacId && !editingNow ? 'auto' : 'none';
      });

      parkingAnchors.forEach((anchor, id) => {
        const el = parkingRefs.current.get(id);
        if (!el) return;
        if (!facilitiesOn) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        anchor.getWorldPosition(projVec);
        projVec.project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cwPx;
        const sy = (-projVec.y * 0.5 + 0.5) * chPx;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = editingNow ? '0.4' : '1';
        el.style.pointerEvents = editingNow ? 'none' : 'auto';
      });
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      transformControls.removeEventListener('dragging-changed', onDraggingChanged);
      transformControls.removeEventListener('objectChange', onObjectChange);
      transformControls.dispose();
      controls.removeEventListener('start', cancelCamAnim);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      skyTexture.dispose();
      checkeredDeckTex.dispose();
      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.LineSegments ||
          obj instanceof THREE.Line
        ) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.updateVisualHighlight();
  }, [rooms, selectedRoomId, hoveredRoomId, activeZone, isEditMode]);

  useEffect(() => {
    if (!focusRequest) return;
    sceneApiRef.current?.focusCamera(focusRequest.pos, focusRequest.target);
  }, [focusRequest]);

  useEffect(() => {
    sceneApiRef.current?.setTreesVisible(showTrees);
  }, [showTrees]);

  useEffect(() => {
    sceneApiRef.current?.applyAppearance(appearance);
    saveAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    sceneApiRef.current?.setEditorAttached(
      isEditMode && editorTab === 'transform',
      isEditMode && editorTab === 'transform' ? selectedEditId : null
    );
  }, [isEditMode, editorTab, selectedEditId]);

  useEffect(() => {
    sceneApiRef.current?.setEditorMode(transformMode);
  }, [transformMode]);

  useEffect(() => {
    if (!isEditMode || editorTab !== 'transform') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'w') setTransformMode('translate');
      else if (key === 'e') setTransformMode('rotate');
      else if (key === 'r') setTransformMode('scale');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditMode, editorTab]);

  const handleSelectZone = (zone: HighlightZoneId) => {
    setActiveMacroId(null);
    onSelectZone(zone);
    const p = ZONE_CAMERA_PRESETS[zone];
    sceneApiRef.current?.focusCamera(p.pos, p.target);
  };

  const handleSelectMacroView = (macro: (typeof MACRO_VIEW_SHORTCUTS)[number]) => {
    onClearSelection();
    onSelectZone('all');
    setActiveMacroId(macro.id);
    sceneApiRef.current?.focusCamera(macro.pos, macro.target);
  };

  const handleSelectParking = (spot: ParkingSpotInfo) => {
    setActiveMacroId(null);
    onSelectParking(spot);
    closePopoverEl(finderPopoverRef.current);
  };

  const handlePickRoomFromFinder = (room: GuestRoom) => {
    setActiveMacroId(null);
    handleRoomTrigger(room);
    closePopoverEl(finderPopoverRef.current);
  };

  const handlePickFacilityFromFinder = (facilityId: string) => {
    setActiveMacroId(null);
    onSelectFacility(facilityId);
    closePopoverEl(finderPopoverRef.current);
  };

  const handleToggleEditMode = () => {
    setIsEditMode((prev) => {
      const next = !prev;
      if (next) {
        setHoveredRoomId(null);
      }
      return next;
    });
  };

  const handleNumericField = (field: keyof SavedTransform, rawVal: string) => {
    const num = Number(rawVal);
    if (Number.isNaN(num)) return;
    const next: SavedTransform = { ...activeTransform, [field]: num };
    sceneApiRef.current?.applyNumericTransform(selectedEditId, next);
  };

  const updateAppearanceField = <K extends keyof AppearanceConfig>(
    key: K,
    value: AppearanceConfig[K]
  ) => {
    setAppearance((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetAll = () => {
    sceneApiRef.current?.resetAllEditableObjects();
    setAppearance({ ...DEFAULT_APPEARANCE });
  };

  const handleCopyJson = async () => {
    const json = sceneApiRef.current?.exportConfigJson();
    if (!json) return;
    try {
      await navigator.clipboard.writeText(json);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      window.prompt('請複製以下 3D 配置與顏色 JSON：', json);
    }
  };

  const standardRoomsList = useMemo(
    () => rooms.filter((r) => STANDARD_CODES.has(r.code)),
    [rooms]
  );

  const lodge3FRooms = useMemo(
    () => standardRoomsList.filter((r) => r.zoneId === 'lodge-3F'),
    [standardRoomsList]
  );
  const lodge2FRooms = useMemo(
    () => standardRoomsList.filter((r) => r.zoneId === 'lodge-2F'),
    [standardRoomsList]
  );
  const lodge1FRooms = useMemo(
    () => standardRoomsList.filter((r) => r.zoneId === 'lodge-1F'),
    [standardRoomsList]
  );
  const cabinRooms = useMemo(
    () => standardRoomsList.filter((r) => r.building === 'youde'),
    [standardRoomsList]
  );

  const activeLayersCount =
    (showRoomLabels ? 1 : 0) + (showFacilityLabels ? 1 : 0) + (showTrees ? 1 : 0);

  return (
    <div className="campus3d-shell is-webgl">
      {/* Full-Bleed Interactive WebGL 3D Architectural Diorama Stage */}
      <div className="campus3d-webgl-stage">
        <div ref={mountRef} className="campus3d-canvas-host" />

        {/* Top-Left Minimal Orientation Badge + Active Spotlight Chip */}
        <div className="campus3d-top-left">
          <div className="campus3d-compass-pill" aria-hidden="true">
            <Compass size={13} />
            <span>南向 180° 山谷雲海</span>
          </div>
          {selectedRoom && (
            <div className="campus3d-spotlight-chip" role="status" aria-live="polite">
              <span className="campus3d-spotlight-dot" />
              <span>已高亮：{selectedRoom.code}</span>
              <button
                type="button"
                className="campus3d-spotlight-clear"
                aria-label="取消高亮並返回全園區"
                onClick={() => {
                  onClearSelection();
                  handleSelectZone('all');
                }}
              >
                <X size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Top-Right Compact Floating Map Actions (No bulky second toolbar!) */}
        <div className="campus3d-top-right">
          <button
            type="button"
            className="campus3d-fab"
            title="重置全園區視角"
            aria-label="重置全園區視角"
            onClick={() => {
              onClearSelection();
              handleSelectZone('all');
            }}
          >
            <RotateCcw size={15} />
            <span className="campus3d-fab-label">全景</span>
          </button>

          <button
            type="button"
            className="campus3d-fab campus3d-layers-trigger"
            popoverTarget={layersPopoverId}
            aria-controls={layersPopoverId}
            title="切換圖層顯示（房號、設施、樹木）"
          >
            <Layers size={15} />
            <span className="campus3d-fab-label">圖層</span>
            <span className="campus3d-fab-count">{activeLayersCount}</span>
          </button>

          <div
            ref={layersPopoverRef}
            id={layersPopoverId}
            popover="auto"
            className="campus3d-popover campus3d-layers-popover"
            aria-label="地圖圖層顯示設定"
          >
            <div className="campus3d-popover-head">
              <span>顯示圖層</span>
              <span className="campus3d-popover-sub">點擊切換顯示</span>
            </div>
            <div className="campus3d-layer-list">
              <button
                type="button"
                className={`campus3d-layer-row ${showRoomLabels ? 'is-on' : ''}`}
                aria-pressed={showRoomLabels}
                onClick={() => setShowRoomLabels((v) => !v)}
              >
                <span className="campus3d-layer-info">
                  <Tag size={14} />
                  <span>15 間客房標籤</span>
                </span>
                <span className="campus3d-switch" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`campus3d-layer-row ${showFacilityLabels ? 'is-on' : ''}`}
                aria-pressed={showFacilityLabels}
                onClick={() => setShowFacilityLabels((v) => !v)}
              >
                <span className="campus3d-layer-info">
                  <MapPin size={14} />
                  <span>設施與停車場 P</span>
                </span>
                <span className="campus3d-switch" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`campus3d-layer-row ${showTrees ? 'is-on' : ''}`}
                aria-pressed={showTrees}
                onClick={() => setShowTrees((v) => !v)}
              >
                <span className="campus3d-layer-info">
                  <Trees size={14} />
                  <span>山林樹木</span>
                </span>
                <span className="campus3d-switch" aria-hidden="true" />
              </button>
            </div>
            <div className="campus3d-layer-legend">
              <span>
                <strong className="campus3d-legend-p">P</strong> 停車場
              </span>
              <span>
                <Utensils size={11} className="campus3d-legend-cook" /> 烹煮區
              </span>
              <span>旋轉可看本館後排房</span>
            </div>
          </div>

          {allowEditor && (
            <button
              type="button"
              className={`campus3d-fab ${isEditMode ? 'is-active' : ''}`}
              title="開啟 3D 物件位置與配色參數編輯器"
              onClick={handleToggleEditMode}
            >
              <Sliders size={15} />
              <span className="campus3d-fab-label">
                {isEditMode ? '完成' : '編輯'}
              </span>
            </button>
          )}
        </div>

        {/* Optional Admin-Only Editor (?edit=1) */}
        {allowEditor && isEditMode && (
          <aside className="campus3d-editor-panel" aria-label="3D 物件位置與外觀編輯器">
            <div className="campus3d-editor-header">
              <span className="campus3d-editor-title">
                <Sliders size={13} style={{ color: '#1F7A6E' }} />
                3D 配置與外觀編輯
              </span>
              <button
                type="button"
                className="guide-icon-close"
                onClick={handleToggleEditMode}
                title="結束編輯"
              >
                <X size={14} />
              </button>
            </div>

            <div className="campus3d-editor-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={editorTab === 'transform'}
                className={`campus3d-editor-tab ${
                  editorTab === 'transform' ? 'is-active' : ''
                }`}
                onClick={() => setEditorTab('transform')}
              >
                <Move size={12} />
                物件位置
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={editorTab === 'appearance'}
                className={`campus3d-editor-tab ${
                  editorTab === 'appearance' ? 'is-active' : ''
                }`}
                onClick={() => setEditorTab('appearance')}
              >
                <Palette size={12} />
                山坡與建築色
              </button>
            </div>

            {editorTab === 'transform' ? (
              <>
                <select
                  className="campus3d-editor-select"
                  aria-label="選擇要編輯的 3D 物件"
                  value={selectedEditId}
                  onChange={(e) => setSelectedEditId(e.target.value)}
                >
                  {EDITABLE_CATALOG.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>

                <div className="campus3d-editor-modes">
                  <button
                    type="button"
                    className={`campus3d-editor-mode-btn ${
                      transformMode === 'translate' ? 'is-active' : ''
                    }`}
                    onClick={() => setTransformMode('translate')}
                  >
                    <Move size={12} />
                    移動
                  </button>
                  <button
                    type="button"
                    className={`campus3d-editor-mode-btn ${
                      transformMode === 'rotate' ? 'is-active' : ''
                    }`}
                    onClick={() => setTransformMode('rotate')}
                  >
                    <RotateCw size={12} />
                    旋轉
                  </button>
                  <button
                    type="button"
                    className={`campus3d-editor-mode-btn ${
                      transformMode === 'scale' ? 'is-active' : ''
                    }`}
                    onClick={() => setTransformMode('scale')}
                  >
                    <Maximize2 size={12} />
                    縮放
                  </button>
                </div>

                <div className="campus3d-editor-grid">
                  <label className="campus3d-editor-field">
                    <span>X 左右</span>
                    <input
                      type="number"
                      step="0.25"
                      value={activeTransform.x}
                      onChange={(e) => handleNumericField('x', e.target.value)}
                    />
                  </label>
                  <label className="campus3d-editor-field">
                    <span>Y 高度</span>
                    <input
                      type="number"
                      step="0.25"
                      value={activeTransform.y}
                      onChange={(e) => handleNumericField('y', e.target.value)}
                    />
                  </label>
                  <label className="campus3d-editor-field">
                    <span>Z 前後</span>
                    <input
                      type="number"
                      step="0.25"
                      value={activeTransform.z}
                      onChange={(e) => handleNumericField('z', e.target.value)}
                    />
                  </label>
                </div>

                <div className="campus3d-editor-grid-2">
                  <label className="campus3d-editor-field">
                    <span>水平旋轉 (°)</span>
                    <input
                      type="number"
                      step="1"
                      value={activeTransform.rotY}
                      onChange={(e) => handleNumericField('rotY', e.target.value)}
                    />
                  </label>
                  <label className="campus3d-editor-field">
                    <span>比例縮放</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0.25"
                      max="3"
                      value={activeTransform.scale}
                      onChange={(e) => handleNumericField('scale', e.target.value)}
                    />
                  </label>
                </div>

                <button
                  type="button"
                  className="guide-editor-btn"
                  onClick={() => sceneApiRef.current?.resetEditableObject(selectedEditId)}
                >
                  還原此物件預設位置
                </button>
              </>
            ) : (
              <div className="campus3d-color-list">
                {(
                  [
                    { key: 'grassFlat', label: '平緩草坪色' },
                    { key: 'grassSlope', label: '山坡護坡綠' },
                    { key: 'roadSurface', label: '山坡車道鋪面' },
                    { key: 'lodgeWallColor', label: '本館建築暖白' },
                    { key: 'cabinWallColor', label: '木屋原木色' },
                    { key: 'roofColor', label: '屋頂石板灰' },
                    { key: 'treeColor', label: '山林樹冠色' },
                  ] as Array<{ key: keyof AppearanceConfig; label: string }>
                ).map((item) => (
                  <label key={item.key} className="campus3d-color-row">
                    <span>{item.label}</span>
                    <div className="campus3d-color-input-wrap">
                      <span className="campus3d-color-hex">
                        {String(appearance[item.key])}
                      </span>
                      <input
                        type="color"
                        value={String(appearance[item.key])}
                        onChange={(e) =>
                          updateAppearanceField(item.key, e.target.value)
                        }
                      />
                    </div>
                  </label>
                ))}

                <button
                  type="button"
                  className="guide-editor-btn"
                  onClick={() => setAppearance({ ...DEFAULT_APPEARANCE })}
                >
                  還原預設配色
                </button>
              </div>
            )}

            <div className="campus3d-editor-actions">
              <button
                type="button"
                className="guide-editor-btn is-primary"
                onClick={() => void handleCopyJson()}
              >
                {copiedJson ? <Check size={13} /> : <Copy size={13} />}
                {copiedJson ? '已複製 JSON' : '複製配置 JSON'}
              </button>
              <button
                type="button"
                className="guide-editor-btn"
                onClick={handleResetAll}
              >
                全部還原
              </button>
            </div>
          </aside>
        )}

        {/* Facility & Parking Markers (Clean Icons for Parking & Cooking; Dining Hall includes Utensils icon) */}
        <div
          className={`campus3d-overlay ${showFacilityLabels ? '' : 'is-hidden'}`}
          aria-hidden={!showFacilityLabels}
        >
          {[
            { id: 'dining', label: '餐廳（早餐區）', kind: 'landmark', facilityId: 'dining', withCookIcon: true },
            { id: 'lodge', label: '侑德心悅（本館）', kind: 'hero', facilityId: null, withCookIcon: false },
            { id: 'cook-main', label: '餐廳棚下烹煮區', kind: 'cook-icon', facilityId: 'cook-areas', withCookIcon: true },
            { id: 'cook-tent', label: '帳棚烹煮區', kind: 'cook-icon', facilityId: 'cook-areas', withCookIcon: true },
            { id: 'cook-villa', label: '別墅戶外烹煮區', kind: 'cook-icon', facilityId: 'cook-areas', withCookIcon: true },
            { id: 'cook-cabin', label: '獨棟木屋烹煮區', kind: 'cook-icon', facilityId: 'cook-areas', withCookIcon: true },
            { id: 'cook-lower-l', label: '下層木屋烹煮區', kind: 'cook-icon', facilityId: 'cook-areas', withCookIcon: true },
            { id: 'cook-lower-r', label: '下層木屋烹煮區', kind: 'cook-icon', facilityId: 'cook-areas', withCookIcon: true },
          ].map((lm) => {
            const isSelectedFac = Boolean(lm.facilityId && selectedFacilityId === lm.facilityId);
            if (lm.kind === 'cook-icon') {
              return (
                <button
                  key={lm.id}
                  type="button"
                  ref={(el) => {
                    if (el) landmarkRefs.current.set(lm.id, el);
                    else landmarkRefs.current.delete(lm.id);
                  }}
                  className={`campus3d-icon-pin is-cook-icon ${
                    isSelectedFac ? 'is-selected' : ''
                  }`}
                  aria-label={lm.label}
                  title={lm.label}
                  data-tip={lm.label}
                  onClick={() => onSelectFacility(lm.facilityId!)}
                >
                  <Utensils size={11.5} aria-hidden="true" />
                </button>
              );
            }
            if (lm.facilityId) {
              return (
                <button
                  key={lm.id}
                  type="button"
                  ref={(el) => {
                    if (el) landmarkRefs.current.set(lm.id, el);
                    else landmarkRefs.current.delete(lm.id);
                  }}
                  className={`campus3d-landmark-tag is-clickable ${
                    isSelectedFac ? 'is-selected' : ''
                  }`}
                  title={lm.withCookIcon ? `${lm.label}・可烹煮` : lm.label}
                  onClick={() => onSelectFacility(lm.facilityId!)}
                >
                  {lm.withCookIcon && <Utensils size={11} aria-hidden="true" />}
                  {lm.label}
                </button>
              );
            }
            return (
              <div
                key={lm.id}
                ref={(el) => {
                  if (el) landmarkRefs.current.set(lm.id, el);
                  else landmarkRefs.current.delete(lm.id);
                }}
                className={`campus3d-landmark-tag ${
                  lm.kind === 'hero' ? 'is-hero' : ''
                }`}
              >
                {lm.label}
              </div>
            );
          })}

          {PARKING_SPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              ref={(el) => {
                if (el) parkingRefs.current.set(spot.id, el);
                else parkingRefs.current.delete(spot.id);
              }}
              className={`campus3d-parking-pin ${
                selectedParkingId === spot.id ? 'is-selected' : ''
              }`}
              aria-label={`${spot.title}（${spot.capacity}車位）`}
              title={`${spot.title}（${spot.capacity}車位）`}
              data-tip={`${spot.shortTitle}`}
              onClick={() => handleSelectParking(spot)}
            >
              <span className="campus3d-parking-p">P</span>
              <span className="campus3d-parking-cap">{spot.capacity}</span>
            </button>
          ))}
        </div>

        {/* Interactive 15 Room Pins (Clean Neutral Default -> Unmistakable Amber Spotlight When Selected) */}
        <div
          className={`campus3d-overlay ${showRoomLabels ? '' : 'is-hidden'}`}
          aria-hidden={!showRoomLabels}
        >
          {standardRoomsList.map((room) => {
            const cat = ROOM_CATEGORY_META[room.category];
            const isSelected = selectedRoomId === room.id;
            const isHovered = hoveredRoomId === room.id;

            return (
              <button
                key={room.id}
                type="button"
                ref={(el) => {
                  if (el) labelRefs.current.set(room.code, el);
                  else labelRefs.current.delete(room.code);
                }}
                className={`campus3d-room-pin ${isSelected ? 'is-selected' : ''} ${
                  isHovered ? 'is-hovered' : ''
                }`}
                onMouseEnter={() => setHoveredRoomId(room.id)}
                onMouseLeave={() =>
                  setHoveredRoomId((prev) => (prev === room.id ? null : prev))
                }
                onClick={() => {
                  setActiveMacroId(null);
                  handleRoomTrigger(room);
                }}
              >
                <span
                  className="campus3d-pin-dot"
                  style={{
                    backgroundColor: isSelected ? '#FFFFFF' : cat.cssFill,
                  }}
                />
                <span className="campus3d-pin-code">{room.code}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom Floating Quick-Jump Dock (Thumb-Friendly Zone Pills + Quick Room/Parking Finder) */}
        <div
          className={`campus3d-bottom-dock ${
            hasSelectedSpot ? 'has-sheet-open' : ''
          }`}
        >
          <button
            type="button"
            className="campus3d-finder-trigger"
            popoverTarget={finderPopoverId}
            aria-controls={finderPopoverId}
          >
            <Search size={14} />
            <span>找房／停車</span>
          </button>

          <div
            ref={finderPopoverRef}
            id={finderPopoverId}
            popover="auto"
            className="campus3d-popover campus3d-finder-popover"
            aria-label="快速定位房型、設施與停車場"
          >
            <div className="campus3d-popover-head">
              <span>快速定位園區位置</span>
              <span className="campus3d-popover-sub">點選即飛往高亮</span>
            </div>

            <div className="campus3d-finder-body">
              <div className="campus3d-finder-section">
                <div className="campus3d-finder-label">
                  侑德心悅・本館套房
                  <span className="campus3d-finder-hint">尾碼 1 為後排樹林景</span>
                </div>
                <div className="campus3d-finder-floor-row">
                  <span className="campus3d-floor-tag">3F</span>
                  <div className="campus3d-finder-chips">
                    {lodge3FRooms.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`campus3d-finder-chip ${
                          selectedRoomId === r.id ? 'is-selected' : ''
                        }`}
                        onClick={() => handlePickRoomFromFinder(r)}
                      >
                        {r.code}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="campus3d-finder-floor-row">
                  <span className="campus3d-floor-tag">2F</span>
                  <div className="campus3d-finder-chips">
                    {lodge2FRooms.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`campus3d-finder-chip ${
                          selectedRoomId === r.id ? 'is-selected' : ''
                        }`}
                        onClick={() => handlePickRoomFromFinder(r)}
                      >
                        {r.code}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="campus3d-finder-floor-row">
                  <span className="campus3d-floor-tag">1F</span>
                  <div className="campus3d-finder-chips">
                    {lodge1FRooms.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`campus3d-finder-chip ${
                          selectedRoomId === r.id ? 'is-selected' : ''
                        }`}
                        onClick={() => handlePickRoomFromFinder(r)}
                      >
                        {r.code}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="campus3d-finder-section">
                <div className="campus3d-finder-label">侑德園・獨棟別墅與木屋</div>
                <div className="campus3d-finder-chips">
                  {cabinRooms.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`campus3d-finder-chip ${
                        selectedRoomId === r.id ? 'is-selected' : ''
                      }`}
                      onClick={() => handlePickRoomFromFinder(r)}
                    >
                      {r.code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="campus3d-finder-section">
                <div className="campus3d-finder-label">停車場與公共設施</div>
                <div className="campus3d-finder-chips">
                  {PARKING_SPOTS.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      className={`campus3d-finder-chip is-parking ${
                        selectedParkingId === spot.id ? 'is-selected' : ''
                      }`}
                      onClick={() => handleSelectParking(spot)}
                    >
                      <ParkingSquare size={12} />
                      {spot.shortTitle}
                    </button>
                  ))}
                  {PUBLIC_FACILITIES.map((fac) => (
                    <button
                      key={fac.id}
                      type="button"
                      className="campus3d-finder-chip is-facility"
                      onClick={() => handlePickFacilityFromFinder(fac.id)}
                    >
                      <MapPin size={12} />
                      {fac.title.split('（')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <span className="campus3d-dock-divider" aria-hidden="true" />

          <div
            className="campus3d-zone-strip"
            role="tablist"
            aria-label="園區視角快速切換"
          >
            {MACRO_VIEW_SHORTCUTS.map((macro) => {
              const isActive = activeMacroId === macro.id && !selectedRoomId;
              return (
                <button
                  key={macro.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`campus3d-zone-pill ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleSelectMacroView(macro)}
                >
                  {macro.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
