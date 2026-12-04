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
  Sun,
  Sunset,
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
  addHillsideSlopeSteps,
  addOffsetOpenSideStairs,
  addOpenWoodenStairs,
  addPitchedGableRoof,
  addRear3FPerpendicularStairs,
  addSkybridge,
  addSlidingGlassDoor,
  addSwitchbackStaircase,
  addTimberPatio,
  addWoodenCabinDoor,
  buildPyramidTentLocal,
  createArchRegistry,
  createCheckeredTileTexture,
  type ArchLayerTag,
} from '../scene/campusArchHelpers';
import {
  addLowPolyBush,
  addLowPolyCar,
  addSteppingStonePath,
  addYellowGlobeLamp,
  createDistantMountainRange,
  createEntranceSignTexture,
  createLowPolySkyTexture,
  createStripedDeckTexture,
  getRooftopTileTexture,
  getRoofTileTexture,
  getWindowGlowTexture,
  getWoodPlankWallTexture,
  type TimeOfDayMode,
} from '../scene/lowPolyAssets';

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
const APPEARANCE_STORAGE_KEY = 'youedd-guide-3d-appearance-v8';

const DEFAULT_APPEARANCE: AppearanceConfig = {
  grassFlat: DEFAULT_TERRAIN_PALETTE.grassFlat,
  grassSlope: DEFAULT_TERRAIN_PALETTE.grassSlope,
  roadSurface: DEFAULT_TERRAIN_PALETTE.roadSurface,
  lodgeWallColor: '#EDE4D3',
  cabinWallColor: '#D69E5E',
  roofColor: '#546880',
  treeColor: '#3B6E35',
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

const SPOTLIGHT_AMBER_HEX = 0x00d4c8;
const SPOTLIGHT_RIM_HEX = 0xffffff;
const HOVER_AMBER_HEX = 0x5ef2e6;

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
  cageGroup: THREE.Group;
  cageMat: THREE.MeshBasicMaterial;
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
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayMode>('sunset');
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
  const timeOfDayRef = useRef<TimeOfDayMode>(timeOfDay);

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
    timeOfDayRef.current = timeOfDay;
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
    timeOfDay,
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
    applyTimeOfDay: (mode: TimeOfDayMode) => void;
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
    const sunsetSkyTex = createLowPolySkyTexture('sunset');
    const morningSkyTex = createLowPolySkyTexture('morning');
    const sunsetWinTex = getWindowGlowTexture('sunset');
    const morningWinTex = getWindowGlowTexture('morning');
    const woodPlankTex = getWoodPlankWallTexture();
    const roofTileTex = getRoofTileTexture();
    const rooftopTileTex = getRooftopTileTexture();
    const stripedDeckTex = createStripedDeckTexture();
    const entranceSignTex = createEntranceSignTexture();
    scene.background = sunsetSkyTex;
    scene.fog = new THREE.Fog('#f2d5ad', 102, 235);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 580;
    const initAspect = width / height;
    const calcFov = (aspect: number) => (aspect < 0.85 ? 44 : aspect < 1.15 ? 38 : 34);

    const camera = new THREE.PerspectiveCamera(calcFov(initAspect), initAspect, 0.5, 300);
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
    renderer.toneMappingExposure = 1.08;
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
    controls.maxDistance = 95;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.16;
    controls.update();

    /* ==================== 0. CINEMATIC LOW POLY GOLDEN SUNSET LIGHTING ==================== */
    const hemiLight = new THREE.HemisphereLight(0xffe1b5, 0x3d4d42, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffc97a, 1.96);
    sunLight.position.set(-34, 19, 18);
    sunLight.castShadow = true;
    const shadowRes = width < 768 ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 135;
    sunLight.shadow.camera.left = -42;
    sunLight.shadow.camera.right = 44;
    sunLight.shadow.camera.top = 34;
    sunLight.shadow.camera.bottom = -30;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.032;
    scene.add(sunLight);

    // Subtle cool alpine-blue sky fill from northeast so shaded Low Poly facets stay rich & legible
    const fillLight = new THREE.DirectionalLight(0x8fb6db, 0.36);
    fillLight.position.set(28, 18, -24);
    scene.add(fillLight);

    const archRegistry = createArchRegistry();
    const lampGlowMats: THREE.MeshStandardMaterial[] = [];
    const lampHaloMats: THREE.SpriteMaterial[] = [];

    /* ==================== 1. CONTINUOUS FACETED LOW POLY HILLSIDE TERRAIN ==================== */
    const terrain: TerrainSystem = buildCampusTerrain({
      grassFlat: appearanceRef.current.grassFlat,
      grassSlope: appearanceRef.current.grassSlope,
      roadSurface: appearanceRef.current.roadSurface,
    });
    scene.add(terrain.group);

    /* ==================== 1B. DISTANT SCULPTED LOW POLY LALASHAN MOUNTAIN RANGE ==================== */
    const distantMountains = createDistantMountainRange();
    scene.add(distantMountains.group);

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

      // Real 3D thick luminous outer border cage (12 crisp BoxGeometry beams visible even from 45m away!)
      const cageGroup = new THREE.Group();
      cageGroup.visible = false;
      const cageMat = new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_RIM_HEX,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
      });
      const bw = w + 0.08;
      const bh = h + 0.08;
      const bd = d + 0.08;
      const t = 0.11;
      const xBarGeo = new THREE.BoxGeometry(bw + t, t, t);
      const yBarGeo = new THREE.BoxGeometry(t, bh + t, t);
      const zBarGeo = new THREE.BoxGeometry(t, t, bd + t);
      for (const sy of [-bh / 2, bh / 2]) {
        for (const sz of [-bd / 2, bd / 2]) {
          const bar = new THREE.Mesh(xBarGeo, cageMat);
          bar.position.set(0, sy, sz);
          bar.renderOrder = 10;
          cageGroup.add(bar);
        }
      }
      for (const sx of [-bw / 2, bw / 2]) {
        for (const sz of [-bd / 2, bd / 2]) {
          const bar = new THREE.Mesh(yBarGeo, cageMat);
          bar.position.set(sx, 0, sz);
          bar.renderOrder = 10;
          cageGroup.add(bar);
        }
      }
      for (const sx of [-bw / 2, bw / 2]) {
        for (const sy of [-bh / 2, bh / 2]) {
          const bar = new THREE.Mesh(zBarGeo, cageMat);
          bar.position.set(sx, sy, 0);
          bar.renderOrder = 10;
          cageGroup.add(bar);
        }
      }
      hitMesh.add(cageGroup);

      parent.add(hitMesh);
      hitMeshes.push(hitMesh);

      const anchorObj = new THREE.Object3D();
      anchorObj.position.set(cx, baseY + h * labelOffsetY, cz);
      parent.add(anchorObj);

      const beaconAnchorObj = new THREE.Object3D();
      beaconAnchorObj.position.set(cx, baseY + h + 1.15, cz);
      parent.add(beaconAnchorObj);

      roomEntries.set(code, {
        code,
        zoneTag,
        ownerLayer,
        floorMat,
        volumeMat,
        wireMat,
        cageGroup,
        cageMat,
        hitMesh,
        anchorObj,
        beaconAnchorObj,
      });
    };

    /* ==================== 2B. 3D PULSING SPOTLIGHT BEACON ==================== */
    const beaconGroup = new THREE.Group();
    beaconGroup.visible = false;
    const beaconConeGeo = new THREE.ConeGeometry(0.56, 1.12, 4);
    const beaconCone = new THREE.Mesh(
      beaconConeGeo,
      new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_AMBER_HEX,
        transparent: true,
        opacity: 0.98,
      })
    );
    beaconCone.rotation.x = Math.PI; // points downward toward the selected room
    beaconCone.position.y = 0.72;
    beaconCone.renderOrder = 12;
    const beaconConeEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(beaconConeGeo),
      new THREE.LineBasicMaterial({ color: SPOTLIGHT_RIM_HEX })
    );
    beaconConeEdges.renderOrder = 13;
    beaconCone.add(beaconConeEdges);
    beaconGroup.add(beaconCone);

    // Subtle vertical light stem linking the floating diamond down to the room
    const beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, 1.15, 10),
      new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_AMBER_HEX,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    beaconBeam.position.y = -0.35;
    beaconBeam.renderOrder = 10;
    beaconGroup.add(beaconBeam);

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.84, 32),
      new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_RIM_HEX,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.08;
    beaconRing.renderOrder = 11;
    beaconGroup.add(beaconRing);

    const beaconInnerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.46, 28),
      new THREE.MeshBasicMaterial({
        color: SPOTLIGHT_AMBER_HEX,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    beaconInnerRing.rotation.x = -Math.PI / 2;
    beaconInnerRing.position.y = 0.09;
    beaconInnerRing.renderOrder = 11;
    beaconGroup.add(beaconInnerRing);

    scene.add(beaconGroup);

    /* ==================== 3. ARCHITECTURAL DIORAMA OBJECTS ==================== */

    // 3.1 入口招牌 — grounded right at the lowest point beside the gently descending entrance road
    const signGroundY = terrain.getHeight(7.55, 11.35);
    const signboardGroup = createEditableGroup(
      'signboard',
      '入口招牌',
      7.55,
      signGroundY,
      11.35,
      -5
    );
    {
      // Authentic dark-walnut wooden signboard with left white mountain logo & white lettering + mini blue side plaque
      for (const px of [-1.05, 1.05]) {
        addDioramaBox(signboardGroup, 0.14, 1.45, 0.14, px, 0.25, 0, {
          fill: 0x4d2b16,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }
      addDioramaBox(signboardGroup, 2.75, 1.15, 0.18, 0, 1.02, 0, {
        fill: 0x4a2915,
        edgeColor: 0x2f180b,
        edgeOpacity: 0.58,
        registry: archRegistry,
        layer: 'structures',
      });
      const signFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.58, 1.0),
        new THREE.MeshStandardMaterial({
          map: entranceSignTex,
          roughness: 0.72,
          metalness: 0.0,
        })
      );
      signFace.position.set(0, 1.02, 0.098);
      signboardGroup.add(signFace);

      // Small blue-and-white address plaque standing cleanly beside the right end of the signboard (matching aerial photo)
      addDioramaBox(signboardGroup, 0.07, 0.85, 0.07, 1.72, 0.35, 0.04, {
        fill: 0x5c6670,
        noEdges: true,
        registry: archRegistry,
        layer: 'structures',
      });
      addDioramaBox(signboardGroup, 0.42, 0.56, 0.06, 1.72, 0.78, 0.04, {
        fill: 0x2563a8,
        edgeColor: 0xf8fafc,
        edgeOpacity: 0.85,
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
      // Miniature Low Poly cars parked front-to-back tandem (前後停)
      addLowPolyCar(parkingLowerGroup, -1.25, 0.04, 0, Math.PI / 2, 0xd9a84e);
      addLowPolyCar(parkingLowerGroup, 1.02, 0.04, 0, Math.PI / 2, 0x5c7ea8);
      addParkingAnchor('parking-lower', -0.1, 1.25, 0.1, parkingLowerGroup);
    }

    // Main 10-car upper parking anchor + 4 miniature Low Poly cars parked ONLY on the front (south) side next to Tier 2 hedge!
    addParkingAnchor('parking-main', -15.8, 4.15, -0.2, scene);
    {
      const upperLotCars: Array<[number, number, number, number]> = [
        [-18.02, 1.56, 0.08, 0x4b5563],
        [-16.54, 1.58, 0.08, 0xf2efe8],
        [-15.06, 1.6, 0.08, 0xe2bc59],
        [-13.58, 1.62, 0.08, 0x4c6f9c],
      ];
      upperLotCars.forEach(([cx, cz, rotY, col]) => {
        addLowPolyCar(scene, cx, 3.02, cz, rotY, col);
      });
    }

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
      addLowPolyCar(parkingRearGroup, -0.95, 0.04, -0.25, 0.04, 0x525d6b);
      addLowPolyCar(parkingRearGroup, 0.95, 0.04, -0.25, -0.04, 0xded9ce);
      addParkingAnchor('parking-rear', 0, 1.25, 0, parkingRearGroup);
    }

    // Checkered tile texture shared by Side Deck
    const checkeredDeckTex = createCheckeredTileTexture();

    // 3.4 獨棟別墅 (8~10人) — Sunlit Warm Ivory-White + Slate-Blue Tiled Roof + Front Door (with red mat) + Low Wooden Fence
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
      const villaRoof = addPitchedGableRoof(villaGroup, vw + 0.56, vd + 0.56, 1.38, 0, vh + 0.12, 0, {
        roofColor: 0x5c759a,
        edgeColor: 0x3b4e6d,
        registry: archRegistry,
        layer: 'villa',
      });
      (villaRoof.material as THREE.MeshStandardMaterial).map = roofTileTex;
      (villaRoof.material as THREE.MeshStandardMaterial).needsUpdate = true;

      // Front entrance door (south +Z, with red mat matching image_2.png) flanked by glowing windows
      addArchitecturalWindow(villaGroup, 1.32, 1.0, -1.55, 1.42, vd / 2 + 0.02, 0, 2, archRegistry, 'villa');
      addWoodenCabinDoor(villaGroup, 0.88, 1.92, 0.08, 0.12, vd / 2 + 0.02, archRegistry, 'villa', 0, 'villa', true);
      addArchitecturalWindow(villaGroup, 1.28, 1.0, 1.62, 1.42, vd / 2 + 0.02, 0, 2, archRegistry, 'villa');
      addTimberPatio(villaGroup, 0, 0, 3.25, vw - 0.2, 1.95, true, archRegistry, 0x3f8f5c);
      // Low wooden front-yard garden fence matching aerial photo image_2.png
      for (const ry of [0.54, 0.28]) {
        addDioramaBox(villaGroup, vw - 0.1, 0.055, 0.055, 0, ry, 4.22, {
          fill: 0x94673e,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }
      for (const px of [-2.55, -1.28, 0, 1.28, 2.55]) {
        addDioramaBox(villaGroup, 0.07, 0.62, 0.07, px, 0.31, 4.22, {
          fill: 0x94673e,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }
      // Dark-slate breezeway shelter roof connecting Villa and Upper Cabin (image_2.png)
      addDioramaBox(villaGroup, 1.25, 0.14, 2.2, vw / 2 + 0.45, 2.08, -0.2, {
        fill: 0x4c5662,
        edgeColor: 0x333c46,
        edgeOpacity: 0.38,
        registry: archRegistry,
        layer: 'structures',
      });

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

    // 3.5 獨棟木屋 (2~4人) — Warm Honey-Cedar Wood-Plank Cladding + Front Door + Red-Terracotta Portal (image_2.png)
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
      const cabinBody = addDioramaBox(cabinGroup, cw, ch, cd, 0, ch / 2 + 0.12, 0, {
        fill: 0xd69f60,
        edgeColor: 0x8f663c,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'cabin',
        role: 'cabin',
      });
      (cabinBody.material as THREE.MeshStandardMaterial).map = woodPlankTex;
      (cabinBody.material as THREE.MeshStandardMaterial).needsUpdate = true;

      addPitchedGableRoof(cabinGroup, cw + 0.5, cd + 0.9, 1.45, 0, ch + 0.12, 0.18, {
        roofColor: 0x556270,
        edgeColor: 0x38414d,
        registry: archRegistry,
        layer: 'cabin',
      });
      // Front window (left) + front entrance door (right, south +Z)
      addArchitecturalWindow(cabinGroup, 1.15, 0.96, -0.72, 1.36, cd / 2 + 0.02, 0, 2, archRegistry, 'cabin');
      addWoodenCabinDoor(cabinGroup, 0.84, 1.88, 0.82, 0.12, cd / 2 + 0.02, archRegistry, 'cabin', 0, 'cabin');
      addTimberPatio(cabinGroup, 0, 0, 3.05, cw, 1.95, true, archRegistry, 0x3f8f5c);
      // Signature warm terracotta/red-orange archway portal nestled between Cabin & Main Lodge 1F (image_2.png)
      addDioramaBox(cabinGroup, 1.15, 0.28, 0.55, cw / 2 + 0.65, 1.98, 1.25, {
        fill: 0xc95238,
        noEdges: true,
        registry: archRegistry,
        layer: 'structures',
      });
      addDioramaBox(cabinGroup, 0.22, 2.05, 0.52, cw / 2 + 0.16, 1.02, 1.25, {
        fill: 0xc95238,
        noEdges: true,
        registry: archRegistry,
        layer: 'structures',
      });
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

    // 3.6 大觀景平台 + 下層兩棟連體景觀木屋（空拍實景橫條紋地坪＋4把綠傘＋水平木板紋＋格紋木門）
    const deckGroup = createEditableGroup(
      'deck-cabins',
      '大觀景平台＋下層木屋',
      0.4,
      0.0,
      7.15,
      0
    );
    {
      // Horizontal white-and-slate striped grand viewing deck matching image_2.png (ghosts smoothly on lower cabin inspect!)
      const deckSlab = addDioramaBox(deckGroup, 11.6, 0.24, 4.6, 0, 2.94, 0, {
        fill: 0xffffff,
        edgeColor: 0x996d43,
        edgeOpacity: 0.46,
        registry: archRegistry,
        layer: 'grand-deck-slab',
      });
      (deckSlab.material as THREE.MeshStandardMaterial).map = stripedDeckTex;
      (deckSlab.material as THREE.MeshStandardMaterial).needsUpdate = true;

      // 3D Low Poly warm teak perimeter railing (ghosts smoothly with grand-deck-slab)
      const deckRailFill = 0x996d43;
      for (const ry of [3.72, 3.42]) {
        addDioramaBox(deckGroup, 11.56, 0.065, 0.065, 0, ry, 2.24, {
          fill: deckRailFill,
          noEdges: true,
          registry: archRegistry,
          layer: 'grand-deck-slab',
        });
        for (const sx of [-5.75, 5.75]) {
          addDioramaBox(deckGroup, 0.065, 0.065, 4.46, sx, ry, 0.02, {
            fill: deckRailFill,
            noEdges: true,
            registry: archRegistry,
            layer: 'grand-deck-slab',
          });
        }
      }
      for (const px of [-5.75, -3.82, -1.9, 0, 1.9, 3.82, 5.75]) {
        addDioramaBox(deckGroup, 0.085, 0.72, 0.085, px, 3.42, 2.24, {
          fill: deckRailFill,
          noEdges: true,
          registry: archRegistry,
          layer: 'grand-deck-slab',
        });
      }
      for (const sx of [-5.75, 5.75]) {
        for (const pz of [-2.2, 0.0]) {
          addDioramaBox(deckGroup, 0.085, 0.72, 0.085, sx, 3.42, pz, {
            fill: deckRailFill,
            noEdges: true,
            registry: archRegistry,
            layer: 'grand-deck-slab',
          });
        }
      }
      // Signature glowing yellow globe lamp posts with soft radial glow halos
      for (const lx of [-5.7, -1.9, 1.9, 5.7]) {
        addYellowGlobeLamp(deckGroup, lx, 3.06, 2.24, 0.82, lampGlowMats, lampHaloMats);
      }
      for (const lx of [-5.7, 5.7]) {
        addYellowGlobeLamp(deckGroup, lx, 3.06, -2.18, 0.82, lampGlowMats, lampHaloMats);
      }
      // 4 fresh-green outdoor umbrella tables matching aerial photo image_2.png
      addDeckUmbrellaTable(deckGroup, -4.15, 3.06, 0.2, 0x3b8c58, true, archRegistry, 'grand-deck-slab');
      addDeckUmbrellaTable(deckGroup, -1.38, 3.06, 0.2, 0x3b8c58, true, archRegistry, 'grand-deck-slab');
      addDeckUmbrellaTable(deckGroup, 1.38, 3.06, 0.2, 0x3b8c58, true, archRegistry, 'grand-deck-slab');
      addDeckUmbrellaTable(deckGroup, 4.15, 3.06, 0.2, 0x3b8c58, true, archRegistry, 'grand-deck-slab');

      // Lower twin view cabins body — warm honey-cedar horizontal wood-plank siding (rooted -0.35 into lower terrace)
      const lowerCabinBody = addDioramaBox(deckGroup, 11.0, 3.17, 4.1, 0, 1.235, 0, {
        fill: 0xd69f60,
        edgeColor: 0x8f663c,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'lower-cabins',
        role: 'cabin',
      });
      (lowerCabinBody.material as THREE.MeshStandardMaterial).map = woodPlankTex;
      (lowerCabinBody.material as THREE.MeshStandardMaterial).needsUpdate = true;

      addDioramaBox(deckGroup, 0.14, 2.78, 4.04, 0.6, 1.41, 0, {
        fill: 0xb8854f,
        noEdges: true,
        registry: archRegistry,
        layer: 'lower-cabins',
      });
      // 景觀四人兩房木屋（下層左棟）：正面僅保留景觀大窗，門設於左側（西側 -X）外壁直通左側專屬烹煮區！
      addArchitecturalWindow(deckGroup, 1.75, 1.15, -3.9, 1.52, 2.07, 0, 2, archRegistry, 'lower-cabins');
      addArchitecturalWindow(deckGroup, 1.75, 1.15, -1.1, 1.52, 2.07, 0, 2, archRegistry, 'lower-cabins');
      addWoodenCabinDoor(
        deckGroup,
        0.92,
        1.98,
        -5.52,
        0.08,
        0.35,
        archRegistry,
        'lower-cabins',
        -Math.PI / 2,
        'cabin'
      );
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

      // 景觀四人木屋（下層右棟）：正面僅保留寬景大窗，門設於右側（東側 +X）外壁直通右側專屬烹煮區！
      addArchitecturalWindow(deckGroup, 2.55, 1.15, 3.05, 1.52, 2.07, 0, 3, archRegistry, 'lower-cabins');
      addWoodenCabinDoor(
        deckGroup,
        0.92,
        1.98,
        5.52,
        0.08,
        0.35,
        archRegistry,
        'lower-cabins',
        Math.PI / 2,
        'cabin'
      );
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

      addTimberPatio(deckGroup, -6.7, 0.0, 0.35, 2.0, 2.0, false, archRegistry, 0x3b8c58);
      addTimberPatio(deckGroup, 6.85, 0.0, 0.35, 2.0, 2.0, false, archRegistry, 0x3b8c58);
      addLandmarkAnchor('cook-lower-l', '烹煮區', -6.7, 1.45, 0.35, deckGroup, 'lower-cabins');
      addLandmarkAnchor('cook-lower-r', '烹煮區', 6.85, 1.45, 0.35, deckGroup, 'lower-cabins');
    }

    // 3.7 大觀景台木頭樓梯（底下完全懸空透空斜樑構造，清楚透出草地與後方第 2 層石砌擋土牆！）
    const deckStairsGroup = createEditableGroup(
      'deck-stairs',
      '大觀景台樓梯',
      -7.15,
      0.0,
      5.38,
      0
    );
    addOpenWoodenStairs(
      deckStairsGroup,
      1.75,
      -1.75,
      3.0,
      0.0,
      0,
      1.12,
      10,
      archRegistry
    );

    // 3.8 本館右前方小觀景台＋主人房間（正面對稱雙景觀窗，入口門設於右側東牆 +X）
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

      // 3D Low Poly warm teak railing on Side Deck + glowing yellow globe lamps with halos
      const sideRailFill = 0x996d43;
      for (const ry of [3.68, 3.38]) {
        addDioramaBox(sideDeckGroup, sdw - 0.08, 0.06, 0.06, 0, ry, sdd / 2 - 0.06, {
          fill: sideRailFill,
          noEdges: true,
          registry: archRegistry,
          layer: 'side-deck',
        });
        // West side railing (full depth)
        addDioramaBox(sideDeckGroup, 0.06, 0.06, sdd - 0.12, -sdw / 2 + 0.06, ry, 0, {
          fill: sideRailFill,
          noEdges: true,
          registry: archRegistry,
          layer: 'side-deck',
        });
        // East side railing (south half only — north half stays open onto the Option B stair landing bridge!)
        addDioramaBox(
          sideDeckGroup,
          0.06,
          0.06,
          sdd * 0.52,
          sdw / 2 - 0.06,
          ry,
          sdd * 0.22,
          {
            fill: sideRailFill,
            noEdges: true,
            registry: archRegistry,
            layer: 'side-deck',
          }
        );
      }
      for (const px of [-sdw / 2 + 0.06, 0, sdw / 2 - 0.06]) {
        addDioramaBox(sideDeckGroup, 0.08, 0.68, 0.08, px, 3.38, sdd / 2 - 0.06, {
          fill: sideRailFill,
          noEdges: true,
          registry: archRegistry,
          layer: 'side-deck',
        });
      }
      // East stair-entry corner post
      addDioramaBox(sideDeckGroup, 0.08, 0.68, 0.08, sdw / 2 - 0.06, 3.38, -0.14, {
        fill: sideRailFill,
        noEdges: true,
        registry: archRegistry,
        layer: 'side-deck',
      });
      addYellowGlobeLamp(sideDeckGroup, -sdw / 2 + 0.08, 3.05, sdd / 2 - 0.08, 0.76, lampGlowMats, lampHaloMats);
      addYellowGlobeLamp(sideDeckGroup, sdw / 2 - 0.08, 3.05, sdd / 2 - 0.08, 0.76, lampGlowMats, lampHaloMats);
      // 3 fresh-green outdoor umbrella tables matching aerial photo image_2.png
      addDeckUmbrellaTable(sideDeckGroup, -1.15, 3.05, 0.62, 0x3b8c58, true, archRegistry, 'side-deck');
      addDeckUmbrellaTable(sideDeckGroup, 1.15, 3.05, 0.62, 0x3b8c58, true, archRegistry, 'side-deck');
      addDeckUmbrellaTable(sideDeckGroup, 0.0, 3.05, -0.82, 0x3b8c58, true, archRegistry, 'side-deck');
      // Grounded warm honey-cedar wood-plank lower body extending -0.65 deep into lower slope
      const sideLowerBody = addDioramaBox(sideDeckGroup, sdw - 0.28, 3.48, sdd - 0.32, 0, 1.09, 0, {
        fill: 0xd19c60,
        edgeColor: 0x8f663c,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'side-deck',
        role: 'cabin',
      });
      (sideLowerBody.material as THREE.MeshStandardMaterial).map = woodPlankTex;
      (sideLowerBody.material as THREE.MeshStandardMaterial).needsUpdate = true;

      // Front (+Z) wall: symmetric twin glowing panoramic windows (ZERO front door!)
      addArchitecturalWindow(
        sideDeckGroup,
        1.38,
        1.12,
        -1.02,
        1.48,
        (sdd - 0.32) / 2 + 0.02,
        0,
        2,
        archRegistry,
        'side-deck'
      );
      addArchitecturalWindow(
        sideDeckGroup,
        1.38,
        1.12,
        1.02,
        1.48,
        (sdd - 0.32) / 2 + 0.02,
        0,
        2,
        archRegistry,
        'side-deck'
      );
      // Owner's entrance door on RIGHT (East +X) side wall — completely clear of the shifted stairs!
      addWoodenCabinDoor(
        sideDeckGroup,
        0.92,
        1.96,
        (sdw - 0.28) / 2 + 0.02,
        0.08,
        0.18,
        archRegistry,
        'side-deck',
        Math.PI / 2,
        'cabin'
      );
    }

    // 3.9 小觀景台右側樓梯（方案 B：往東側外移留出約 1.4m 主人房門口走廊＋頂部連接小平台＋懸空踏階！）
    const sideDeckStairsGroup = createEditableGroup(
      'side-deck-stairs',
      '小觀景台右側樓梯',
      15.48,
      0.0,
      5.12,
      21
    );
    addOffsetOpenSideStairs(
      sideDeckStairsGroup,
      1.02,
      -1.05,
      1.85,
      2.96,
      0.0,
      1.68,
      10,
      archRegistry
    );

    // 3.10 本館右側山坡階梯（微抬高以確保頂段踏階與後方車道齊平且絕不被草皮穿模）
    const hillsideStepsGroup = createEditableGroup(
      'hillside-steps',
      '本館右側山坡階梯',
      12.4,
      3.22,
      -3.2,
      -20.6
    );
    addHillsideSlopeSteps(hillsideStepsGroup, 0, 1.0, 5.12, -5.12, 0, 5.04, 18, -3.5);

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
      // Unified stone front courtyard + twin symmetrical green lawn planters + warm wood outdoor tables (image_2.png)
      const yardHalfW = lw / 2 + 0.55; // 4.95
      const yardFrontZ = lz1 + 1.26; // 4.66 (leaves clean 1.2m upper walkway before Grand Deck)
      addDioramaBox(lodgeGroup, yardHalfW * 2, 0.12, 1.32, 0, 0.05, lz1 + 0.64, {
        fill: 0xe3dfd5,
        edgeColor: 0xa8a193,
        edgeOpacity: 0.36,
        registry: archRegistry,
        layer: 'structures',
      });
      // Twin symmetrical courtyard lawn beds flanking the central stone walkway (matching image_2.png)
      for (const gx of [-2.45, 2.45]) {
        addDioramaBox(lodgeGroup, 3.6, 0.045, 0.92, gx, 0.12, lz1 + 0.64, {
          fill: 0x769844,
          noEdges: true,
          registry: archRegistry,
          layer: 'structures',
        });
      }
      for (const bx of [-2.4, 2.4]) {
        addDioramaBox(lodgeGroup, 1.22, 0.42, 0.6, bx, 0.34, lz1 + 0.62, {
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

        // Front panoramic mountain-view windows + 1F central glass lobby main entrance door (image_2.png)
        const frontWinW = floorKey === '1F' ? 2.42 : 2.85;
        const frontWinX = floorKey === '1F' ? 2.66 : 2.45;
        addArchitecturalWindow(g, frontWinW, 1.38, -frontWinX, 1.46, lz1 + 0.02, 0, 3, archRegistry, layerTag);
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

        addArchitecturalWindow(g, frontWinW, 1.38, frontWinX, 1.46, lz1 + 0.02, 0, 3, archRegistry, layerTag);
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

        if (floorKey === '1F') {
          addWoodenCabinDoor(
            g,
            1.28,
            2.14,
            -0.38,
            0.16,
            lz1 + 0.03,
            archRegistry,
            'lodge-1F',
            0,
            'lodge-glass'
          );
        }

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
      // Warm tiled rooftop terrace floor + crisp parapet frame (matching aerial photo image_2.png)
      const roofSlab = addDioramaBox(roofGroup, lw + 0.34, 0.28, ld + 0.34, 0, 0.14, 0, {
        fill: 0xf0eae0,
        edgeColor: 0x6b7480,
        edgeOpacity: 0.4,
        registry: archRegistry,
        layer: 'lodge-roof',
      });
      (roofSlab.material as THREE.MeshStandardMaterial).map = rooftopTileTex;
      (roofSlab.material as THREE.MeshStandardMaterial).needsUpdate = true;

      // Signature Main Lodge rooftop vertical dark-slate & light-gray louver band (image_2.png)
      addDioramaBox(roofGroup, lw + 0.36, 0.46, 0.16, 0, -0.22, lz1 + 0.12, {
        fill: 0xd6dce1,
        edgeColor: 0x6b7480,
        edgeOpacity: 0.35,
        registry: archRegistry,
        layer: 'lodge-roof',
      });
      for (let i = 0; i <= 18; i++) {
        const sx = lx0 + 0.12 + ((lw - 0.24) * i) / 18;
        addDioramaBox(roofGroup, 0.14, 0.44, 0.08, sx, -0.22, lz1 + 0.2, {
          fill: i % 2 === 0 ? 0x454e58 : 0x7b8590,
          noEdges: true,
          registry: archRegistry,
          layer: 'lodge-roof',
        });
      }
      // Subtle rooftop front perimeter guardrail
      for (const ry of [0.68, 0.44]) {
        addDioramaBox(roofGroup, lw + 0.16, 0.045, 0.045, 0, ry, lz1 + 0.1, {
          fill: 0x5c6672,
          noEdges: true,
          registry: archRegistry,
          layer: 'lodge-roof',
        });
      }
      // Rooftop staircase bulkhead with front panoramic glass window (image_2.png)
      addDioramaBox(roofGroup, 2.3, 1.76, 2.5, 0, 0.28 + 0.88, -0.25, {
        fill: 0xe2d8c9,
        edgeColor: 0x7b7267,
        edgeOpacity: 0.38,
        registry: archRegistry,
        layer: 'lodge-roof',
        role: 'lodge',
      });
      addDioramaBox(roofGroup, 2.56, 0.18, 2.74, 0, 2.08, -0.25, {
        fill: 0xd2d8de,
        edgeColor: 0x6b7480,
        edgeOpacity: 0.36,
        registry: archRegistry,
        layer: 'lodge-roof',
      });
      addArchitecturalWindow(
        roofGroup,
        1.35,
        1.1,
        0,
        1.14,
        1.02,
        0,
        2,
        archRegistry,
        'lodge-roof'
      );
      addLandmarkAnchor('lodge', '侑德心悅（本館）', 0, 10.65, 0, lodgeGroup);
    }

    // 3.14 餐廳（早餐區）＋ 下方遮雨烹煮區（蜂蜜杉木水平木板紋外牆＋清新藍灰斜屋頂）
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

      // 餐廳（早餐區）at Y=3.6 — sunlit amber-cedar horizontal wood-plank siding + soft slate-blue roof
      const diningBody = addDioramaBox(rightRidgeGroup, 7.2, 2.38, 3.4, 0.2, 3.6 + 1.19, -1.0, {
        fill: 0xdba668,
        edgeColor: 0x8c6238,
        edgeOpacity: 0.46,
        registry: archRegistry,
        layer: 'dining',
        role: 'cabin',
      });
      (diningBody.material as THREE.MeshStandardMaterial).map = woodPlankTex;
      (diningBody.material as THREE.MeshStandardMaterial).needsUpdate = true;

      addPitchedGableRoof(rightRidgeGroup, 7.65, 3.95, 0.94, 0.2, 3.6 + 2.38, -1.0, {
        roofColor: 0x627488,
        edgeColor: 0x3e4d5e,
        registry: archRegistry,
        layer: 'dining',
      });
      for (const wx of [-2.0, -0.5, 1.0, 2.5]) {
        addArchitecturalWindow(rightRidgeGroup, 1.22, 1.1, wx, 3.6 + 1.25, 0.72, 0, 2, archRegistry, 'dining');
      }
      // 餐廳入口大門設於左側（西側 -X 外壁），正對長緩樓梯頂端入口！
      addWoodenCabinDoor(
        rightRidgeGroup,
        0.96,
        1.96,
        0.2 - 7.2 / 2 - 0.02,
        3.62,
        -0.95,
        archRegistry,
        'dining',
        -Math.PI / 2,
        'cabin'
      );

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

    // 3.16 本館與餐廳間拉拉山柳杉林（Low Poly 三層立體深翠松林）
    const groveTreesGroup = createEditableGroup(
      'trees-grove',
      '本館與餐廳間樹林',
      15.8,
      0.0,
      0.0,
      0
    );
    {
      const groveSpecs: Array<[number, number, number, number, 'cedar' | 'round', number]> = [
        [-0.4, -3.9, 7.0, 1.32, 'cedar', 0x265224],
        [0.95, -2.1, 6.6, 1.35, 'cedar', 0x346630],
        [-0.5, -0.2, 6.2, 1.28, 'cedar', 0x2d5b2a],
        [0.8, 1.5, 5.6, 1.24, 'cedar', 0x3c7036],
        [-0.3, 2.4, 5.1, 1.18, 'cedar', 0x31602d],
        [1.1, 4.4, 4.3, 1.26, 'round', 0x568740],
      ];
      groveSpecs.forEach(([lx, lz, h, r, kind, col]) => {
        const wy = terrain.getHeight(15.8 + lx, lz);
        if (kind === 'cedar') {
          addAlpineCedarTree(groveTreesGroup, lx, wy, lz, h, r, archRegistry, col);
        } else {
          addAlpineBroadleafTree(groveTreesGroup, lx, wy, lz, h, r, archRegistry, col);
        }
      });
    }

    // 3.17 拉拉山坡背景濃密三層松林（對齊 image.png 森林環抱密度，保留南向前景與本館正後方 100% 開闊視線）
    const mountainForestGroup = new THREE.Group();
    scene.add(mountainForestGroup);
    {
      const ridgeTrees: Array<[number, number, number, number, 'cedar' | 'round', number]> = [
        // West hillside & hairpin flank (lush multi-row Low Poly pine forest behind & left of 10-car lot)
        [-31.5, -10.2, 6.8, 1.44, 'cedar', 0x265224],
        [-28.8, -11.4, 7.2, 1.48, 'cedar', 0x2f5e2c],
        [-26.0, -10.5, 6.5, 1.38, 'cedar', 0x396c33],
        [-23.5, -11.8, 7.0, 1.44, 'cedar', 0x2a5727],
        [-20.8, -11.2, 6.4, 1.36, 'cedar', 0x3d7137],
        [-18.2, -12.1, 6.8, 1.42, 'cedar', 0x2f5e2c],
        [-15.4, -11.5, 6.2, 1.34, 'cedar', 0x356831],
        [-12.6, -12.2, 7.1, 1.46, 'cedar', 0x285526],
        [-9.8, -11.6, 6.1, 1.32, 'cedar', 0x3f7338],
        [-7.2, -12.0, 6.5, 1.38, 'cedar', 0x31602d],
        [-4.6, -11.9, 5.9, 1.3, 'cedar', 0x2b5928],
        // Mid-west slope directly behind 10-car lot & Villa
        [-29.2, -6.8, 6.6, 1.4, 'cedar', 0x33632e],
        [-26.4, -7.8, 6.9, 1.42, 'cedar', 0x275425],
        [-23.6, -8.4, 6.1, 1.34, 'cedar', 0x3b6e35],
        [-20.4, -8.8, 5.8, 1.28, 'cedar', 0x2f5e2c],
        [-16.8, -9.2, 5.6, 1.26, 'cedar', 0x3c7036],
        [-13.0, -9.0, 6.0, 1.32, 'cedar', 0x2d5b2a],
        // Far-west foreground flank beside hairpin curve
        [-31.2, -2.5, 6.8, 1.42, 'cedar', 0x2c5a29],
        [-27.8, -3.2, 6.4, 1.36, 'cedar', 0x376a32],
        [-30.5, 2.4, 6.5, 1.38, 'cedar', 0x285526],
        [-26.8, 2.8, 6.0, 1.32, 'cedar', 0x3b6e35],
        [-29.2, 7.2, 6.2, 1.34, 'cedar', 0x2f5e2c],
        [-24.8, 7.8, 5.4, 1.24, 'cedar', 0x3d7137],
        [-22.4, 10.6, 4.9, 1.18, 'cedar', 0x346630],
        // North-east ridge behind rear 3F parking lot & Dining Hall (central corridor x=-3..16 kept OPEN!)
        [18.2, -12.1, 6.4, 1.38, 'cedar', 0x2d5b2a],
        [20.8, -11.8, 6.9, 1.44, 'cedar', 0x396c33],
        [23.4, -12.2, 7.2, 1.46, 'cedar', 0x275425],
        [26.2, -11.5, 6.6, 1.4, 'cedar', 0x3c7036],
        [28.8, -11.8, 7.0, 1.44, 'cedar', 0x2f5e2c],
        [31.8, -11.0, 6.8, 1.42, 'cedar', 0x366931],
        [34.8, -10.2, 6.5, 1.38, 'cedar', 0x295627],
        [22.4, -9.2, 6.0, 1.32, 'cedar', 0x33632e],
        [25.6, -8.8, 6.4, 1.36, 'cedar', 0x2c5a29],
        [29.4, -8.4, 6.8, 1.42, 'cedar', 0x3b6e35],
        [33.2, -7.2, 6.6, 1.4, 'cedar', 0x2a5727],
        [36.4, -6.0, 6.8, 1.42, 'cedar', 0x356831],
        // East flank framing Dining Hall & pergola
        [30.8, -3.4, 5.4, 1.28, 'round', 0x558640],
        [34.6, -2.0, 6.4, 1.38, 'cedar', 0x2f5e2c],
        [37.4, -0.5, 6.6, 1.4, 'cedar', 0x3a6d34],
        [32.4, 1.8, 6.0, 1.32, 'cedar', 0x2c5a29],
        [35.6, 2.8, 6.4, 1.38, 'cedar', 0x3d7137],
        [29.8, 4.4, 5.8, 1.3, 'cedar', 0x31602d],
        [33.4, 6.2, 6.2, 1.36, 'cedar', 0x285526],
        [36.5, 7.4, 6.5, 1.38, 'cedar', 0x376a32],
        [26.2, 7.9, 4.8, 1.2, 'round', 0x588a43],
        [31.2, 9.6, 5.8, 1.3, 'cedar', 0x33632e],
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

    // 3.18 實景還原石板人行步道（步道版 1：上層觀景前庭步道 ＋ 下層花園木屋串聯步道）
    {
      // Upper stepping-stone promenade: Upper 10-car lot -> wide open corridor -> Villa & Cabin patios -> Main Lodge -> Side Deck / Tent
      addSteppingStonePath(
        scene,
        [
          [-12.6, 1.85],
          [-11.3, 3.05],
          [-9.4, 3.65],
          [-6.8, 3.92],
          [-2.6, 4.02],
          [3.4, 4.22],
          [8.6, 4.2],
          [11.4, 3.65],
        ],
        terrain.getHeight,
        { stepSpacing: 0.9, stoneW: 0.56, stoneD: 0.4, color: 0xe6e0d4, yLift: 0.045 }
      );

      // Lower garden stepping-stone walkway: Lower 2-car lot -> Lower twin cabins -> Side Deck stairs -> Dining Hall stairs
      addSteppingStonePath(
        scene,
        [
          [-8.0, 9.05],
          [-6.5, 9.48],
          [-1.0, 9.52],
          [4.8, 9.5],
          [8.4, 9.35],
          [11.8, 8.85],
          [15.0, 7.65],
          [18.2, 5.2],
          [21.2, 1.65],
        ],
        terrain.getHeight,
        { stepSpacing: 0.82, stoneW: 0.48, stoneD: 0.34, color: 0xe6e0d4, yLift: 0.045 }
      );

      // Signature glowing yellow globe lamp posts centered atop every 2nd curved Tier 1 valley fence post
      for (let i = 0; i < terrain.tier1FencePoints.length; i += 2) {
        const [vx, vy, vz] = terrain.tier1FencePoints[i];
        addYellowGlobeLamp(scene, vx, vy, vz, 0.78, lampGlowMats, lampHaloMats);
      }

      // Ornamental Low Poly garden bushes framing walkways & lawns (kept clear of parking-to-Villa gap, open stairs & side doors)
      const gardenBushes: Array<[number, number, number, number]> = [
        [-8.5, 8.6, 0.34, 0x5e8e47],
        [8.5, 8.4, 0.36, 0x4f7f3c],
        [13.7, 8.3, 0.42, 0x568641],
        [17.6, 6.6, 0.48, 0x4c7b39],
        [20.2, 4.4, 0.44, 0x5c8c45],
        [25.6, 2.2, 0.5, 0x4d7c3a],
      ];
      gardenBushes.forEach(([bx, bz, r, col]) => {
        addLowPolyBush(scene, bx, terrain.getHeight(bx, bz), bz, r, col);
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
    let activeCageMat: THREE.MeshBasicMaterial | null = null;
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
      // - Front rooms (A-F): keep all other floors SOLID; open active floor shell clearly so luminous cyan-teal volume + 3D white cage shine right through!
      // - Rear rooms (A1-E1): frosted architectural glass on obstructing upper floors so building structure stays legible while target glows unmistakably inside!
      // - Detached Villa / Cabin: tint the pitched gable roof electric cyan-teal too!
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
      const dimColor = new THREE.Color(0xcbd2cf);

      archRegistry.layerRecords.forEach((rec) => {
        const isGlassPane = rec.baseTransparent;
        if (rec.isRoof && highlightRoofLayer && rec.layer === highlightRoofLayer) {
          // Detached Villa / Upper Cabin roof glows electric cyan-teal with pure-white edges!
          rec.material.color.setHex(
            isSelectedRoof ? SPOTLIGHT_AMBER_HEX : HOVER_AMBER_HEX
          );
          rec.material.transparent = true;
          rec.material.opacity = isSelectedRoof ? 0.92 : 0.78;
          rec.material.depthWrite = true;
          rec.mesh.castShadow = true;
          if (rec.edgeMat) {
            rec.edgeMat.color.setHex(SPOTLIGHT_RIM_HEX);
            rec.edgeMat.opacity = 1.0;
          }
        } else if (ghostLayers.has(rec.layer)) {
          // Frosted architectural glass for obstructing floors/decks so 3-story structure stays clearly legible!
          const isDeckSlab = rec.layer === 'grand-deck-slab';
          rec.material.color.copy(rec.baseColor);
          rec.material.transparent = true;
          rec.material.opacity = isDeckSlab
            ? isGlassPane
              ? 0.06
              : 0.14
            : isGlassPane
              ? 0.12
              : 0.24;
          rec.material.depthWrite = false;
          rec.mesh.castShadow = false;
          if (rec.edgeMat) {
            if (rec.baseEdgeColor) rec.edgeMat.color.copy(rec.baseEdgeColor);
            rec.edgeMat.opacity = isDeckSlab ? 0.2 : 0.42;
          }
        } else if (softShellLayers.has(rec.layer)) {
          // Ultra-clear X-ray shell on the active floor/cabin so the glowing cyan volume & 3D white frame jump off the screen!
          rec.material.color.copy(rec.baseColor);
          rec.material.transparent = true;
          rec.material.opacity = isGlassPane ? 0.12 : 0.22;
          rec.material.depthWrite = false;
          rec.mesh.castShadow = false;
          if (rec.edgeMat) {
            if (rec.baseEdgeColor) rec.edgeMat.color.copy(rec.baseEdgeColor);
            rec.edgeMat.opacity = isGlassPane ? 0.2 : 0.42;
          }
        } else {
          // Solid opaque architecture — subtly desaturated when a room is focused so the target commands attention
          rec.material.color.copy(rec.baseColor);
          if (hasFocus && rec.layer !== 'structures' && !isGlassPane) {
            rec.material.color.lerp(dimColor, 0.34);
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

      // Update each room's luminous electric-cyan volume, 3D thick white frame cage & 3D beacon
      activeBeaconAnchor = null;
      activeCageMat = null;
      roomEntries.forEach((entry, code) => {
        const room = codeMap.get(code);
        if (!room) return;

        const isSelected = selectedId === room.id;
        const isHovered = hoveredId === room.id;

        if (isSelected) {
          entry.floorMat.color.setHex(SPOTLIGHT_AMBER_HEX);
          entry.floorMat.opacity = 0.96;
          entry.volumeMat.color.setHex(SPOTLIGHT_AMBER_HEX);
          entry.volumeMat.opacity = 0.68;
          entry.wireMat.color.setHex(SPOTLIGHT_RIM_HEX);
          entry.wireMat.opacity = 1.0;
          entry.cageGroup.visible = true;
          entry.cageMat.color.setHex(SPOTLIGHT_RIM_HEX);
          entry.cageMat.opacity = 0.96;
          activeBeaconAnchor = entry.beaconAnchorObj;
          activeCageMat = entry.cageMat;
        } else if (isHovered) {
          entry.floorMat.color.setHex(HOVER_AMBER_HEX);
          entry.floorMat.opacity = 0.72;
          entry.volumeMat.color.setHex(HOVER_AMBER_HEX);
          entry.volumeMat.opacity = 0.36;
          entry.wireMat.color.setHex(SPOTLIGHT_RIM_HEX);
          entry.wireMat.opacity = 0.92;
          entry.cageGroup.visible = true;
          entry.cageMat.color.setHex(HOVER_AMBER_HEX);
          entry.cageMat.opacity = 0.72;
        } else {
          // Clean zero-clutter default state: let solid architectural materials shine!
          entry.floorMat.opacity = 0;
          entry.volumeMat.opacity = 0;
          entry.wireMat.opacity = 0;
          entry.cageGroup.visible = false;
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

    const windowGlassSet = new Set(archRegistry.windowGlassMats);
    const lodgeWallSet = new Set(archRegistry.lodgeWallMats);
    const applyTimeOfDay = (mode: TimeOfDayMode) => {
      if (mode === 'sunset') {
        scene.background = sunsetSkyTex;
        scene.fog = new THREE.Fog('#f2d5ad', 102, 235);
        hemiLight.color.setHex(0xffe1b5);
        hemiLight.groundColor.setHex(0x3d4d42);
        hemiLight.intensity = 0.72;
        sunLight.color.setHex(0xffc97a);
        sunLight.intensity = 1.96;
        sunLight.position.set(-34, 19, 18);
        fillLight.color.setHex(0x8fb6db);
        fillLight.intensity = 0.36;
        distantMountains.frontPeakMat.color.setHex(0xe2b67c);
        distantMountains.farPeakMat.color.setHex(0xbba996);
        archRegistry.windowGlassMats.forEach((m) => {
          m.map = sunsetWinTex;
          m.color.setHex(0xffffff);
          m.emissive.setHex(0xe6952e);
          m.emissiveIntensity = 0.44;
          m.needsUpdate = true;
        });
        archRegistry.lodgeWallMats.forEach((m) => {
          m.color.setHex(0xe8decb);
        });
        lampGlowMats.forEach((m) => {
          m.color.setHex(0xffe47a);
          m.emissive.setHex(0xffb824);
          m.emissiveIntensity = 1.6;
        });
        lampHaloMats.forEach((m) => {
          m.opacity = 0.78;
        });
      } else {
        scene.background = morningSkyTex;
        scene.fog = new THREE.Fog('#dcecf8', 108, 245);
        hemiLight.color.setHex(0xf0f7ff);
        hemiLight.groundColor.setHex(0x5c7058);
        hemiLight.intensity = 0.94;
        sunLight.color.setHex(0xfff7e6);
        sunLight.intensity = 1.64;
        sunLight.position.set(-24, 34, 24);
        fillLight.color.setHex(0xcbe2f7);
        fillLight.intensity = 0.46;
        distantMountains.frontPeakMat.color.setHex(0x8ea9be);
        distantMountains.farPeakMat.color.setHex(0xb4c8d8);
        archRegistry.windowGlassMats.forEach((m) => {
          m.map = morningWinTex;
          m.color.setHex(0xffffff);
          m.emissive.setHex(0x4b7ea1);
          m.emissiveIntensity = 0.08;
          m.needsUpdate = true;
        });
        archRegistry.lodgeWallMats.forEach((m) => {
          m.color.setHex(0xf0f2f4);
        });
        lampGlowMats.forEach((m) => {
          m.color.setHex(0xfff2c2);
          m.emissive.setHex(0xf5cf6b);
          m.emissiveIntensity = 0.22;
        });
        lampHaloMats.forEach((m) => {
          m.opacity = 0.12;
        });
      }
      archRegistry.layerRecords.forEach((rec) => {
        if (windowGlassSet.has(rec.material) || lodgeWallSet.has(rec.material)) {
          rec.baseColor.copy(rec.material.color);
        }
      });
      updateVisualHighlight();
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
      applyTimeOfDay,
      setEditorAttached,
      setEditorMode,
      applyNumericTransform,
      resetEditableObject,
      resetAllEditableObjects,
      exportConfigJson,
    };
    applyTimeOfDay(timeOfDayRef.current);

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
      renderer.render(scene, camera);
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

      // Gently animate the 3D spotlight beacon & luminous 3D room cage above/around the selected room
      if (activeBeaconAnchor && beaconGroup.visible) {
        activeBeaconAnchor.getWorldPosition(beaconWorldPos);
        const pulse = Math.sin(nowMs * 0.0048);
        const norm = pulse * 0.5 + 0.5;
        beaconGroup.position.set(
          beaconWorldPos.x,
          beaconWorldPos.y + pulse * 0.2,
          beaconWorldPos.z
        );
        beaconCone.rotation.y = nowMs * 0.0024;
        beaconRing.scale.setScalar(1 + norm * 0.45);
        beaconInnerRing.scale.setScalar(0.92 + (1 - norm) * 0.25);
        if (activeCageMat) {
          activeCageMat.opacity = 0.78 + norm * 0.22;
        }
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

      // Camera Z relative to Main Lodge center (z = -1.0)
      const camRelLodgeZ = camera.position.z - -1.0;
      const viewingFrontOfLodge = camRelLodgeZ > 4.0;
      const viewingRearOfLodge = camRelLodgeZ < -4.0;
      // Show far-north mountain silhouettes from front south-facing views; hide cleanly during side/rear orbits
      distantMountains.group.visible = camera.position.z > 12.0;

      renderer.render(scene, camera);

      const cwPx = container.clientWidth;
      const chPx = container.clientHeight;
      const selectedId = selectedRoomIdRef.current;
      const selectedFacId = selectedFacilityIdRef.current;
      const editingNow = isEditModeRef.current;
      const facilitiesOn = showFacilityLabelsRef.current;
      const { byCode: codeMap } = callbacksRef.current;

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
      sunsetSkyTex.dispose();
      morningSkyTex.dispose();
      checkeredDeckTex.dispose();
      stripedDeckTex.dispose();
      entranceSignTex.dispose();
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
    sceneApiRef.current?.applyTimeOfDay(timeOfDay);
  }, [timeOfDay]);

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
            title={timeOfDay === 'sunset' ? '切換為清新晨光光影' : '切換為金色夕陽光影'}
            aria-label={timeOfDay === 'sunset' ? '切換為晨光模式' : '切換為夕陽模式'}
            onClick={() => setTimeOfDay((m) => (m === 'sunset' ? 'morning' : 'sunset'))}
          >
            {timeOfDay === 'sunset' ? <Sunset size={15} /> : <Sun size={15} />}
            <span className="campus3d-fab-label">
              {timeOfDay === 'sunset' ? '夕陽' : '晨光'}
            </span>
          </button>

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
