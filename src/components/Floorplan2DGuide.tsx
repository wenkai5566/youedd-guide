import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Utensils,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  type GuestRoom,
  type ParkingSpotId,
  type ParkingSpotInfo,
} from '../data/campusGuideData';

interface Floorplan2DGuideProps {
  selectedRoomId: string | null;
  selectedParkingId?: ParkingSpotId | null;
  selectedFacilityId?: string | null;
  onSelectRoom: (room: GuestRoom) => void;
  onSelectParking?: (spot: ParkingSpotInfo) => void;
  onSelectFacility?: (facilityId: string) => void;
}

type LodgeViewMode = 'all' | '3F' | '2F' | '1F';

/**
 * 2.5D Oblique-Isometric projection aligned 1:1 with the 3D campus world coordinates:
 * - X: West (-22) -> East (+28)
 * - Z: North uphill (-13) -> South valley (+15)
 * - Y: Elevation (-2.5 -> +12)
 */
const OX = 552;
const OY = 442;

function iso(x: number, y: number, z: number): [number, number] {
  const dx = x - 2.5;
  const dz = z - 1.0;
  return [
    OX + dx * 19.6 - dz * 7.4,
    OY - dx * 3.5 + dz * 13.4 - y * 16.8,
  ];
}

function pts(coords: Array<[number, number, number]>): string {
  return coords
    .map(([x, y, z]) => {
      const [sx, sy] = iso(x, y, z);
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
}

function polylinePath(coords: Array<[number, number, number]>): string {
  return coords
    .map(([x, y, z], idx) => {
      const [sx, sy] = iso(x, y, z);
      return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    })
    .join(' ');
}

/** Builds a watertight 2.5D curved stone retaining wall front face + cap ribbon */
function buildRetainingWallPolys(
  spline: Array<[number, number, number, number]> // [x, z, bottomY, topY]
) {
  const front: Array<[number, number, number]> = [
    ...spline.map(([x, z, , topY]): [number, number, number] => [x, topY, z]),
    ...[...spline].reverse().map(([x, z, botY]): [number, number, number] => [x, botY, z]),
  ];
  const cap: Array<[number, number, number]> = [
    ...spline.map(([x, z, , topY]): [number, number, number] => [x, topY + 0.08, z - 0.55]),
    ...[...spline].reverse().map(([x, z, , topY]): [number, number, number] => [x, topY + 0.08, z + 0.14]),
  ];
  return { front: pts(front), cap: pts(cap) };
}

interface IsoBoxProps {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  topFill: string;
  frontFill: string;
  sideFill: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  dashed?: boolean;
}

/** Extruded 2.5D isometric box showing Top, South-Front (+Z), and East-Side (+X) faces */
function IsoBox({
  x,
  y,
  z,
  w,
  h,
  d,
  topFill,
  frontFill,
  sideFill,
  stroke = '#2f3c37',
  strokeWidth = 1.1,
  opacity = 1,
  dashed = false,
}: IsoBoxProps) {
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const y0 = y;
  const y1 = y + h;
  const z0 = z - d / 2;
  const z1 = z + d / 2;
  const dashAttr = dashed ? '5 4' : undefined;

  return (
    <g opacity={opacity}>
      {/* South-Front Face (+Z) */}
      <polygon
        points={pts([
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
        fill={frontFill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dashAttr}
        strokeLinejoin="round"
      />
      {/* East-Side Face (+X) */}
      <polygon
        points={pts([
          [x1, y0, z1],
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
        ])}
        fill={sideFill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dashAttr}
        strokeLinejoin="round"
      />
      {/* Top Face (+Y) */}
      <polygon
        points={pts([
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
        fill={topFill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeDasharray={dashAttr}
        strokeLinejoin="round"
      />
    </g>
  );
}

interface IsoGableRoofProps {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  ridgeH: number;
  frontSlopeFill: string;
  gableFill: string;
  stroke?: string;
}

/** Extruded 2.5D pitched gable roof (ridge runs West-East along X) */
function IsoGableRoof({
  x,
  y,
  z,
  w,
  d,
  ridgeH,
  frontSlopeFill,
  gableFill,
  stroke = '#2b353f',
}: IsoGableRoofProps) {
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const z0 = z - d / 2;
  const z1 = z + d / 2;
  const yr = y + ridgeH;

  return (
    <g>
      {/* Front-facing south roof slope */}
      <polygon
        points={pts([
          [x0, y, z1],
          [x1, y, z1],
          [x1, yr, z],
          [x0, yr, z],
        ])}
        fill={frontSlopeFill}
        stroke={stroke}
        strokeWidth={1.25}
        strokeLinejoin="round"
      />
      {/* East triangular gable end */}
      <polygon
        points={pts([
          [x1, y, z1],
          [x1, y, z0],
          [x1, yr, z],
        ])}
        fill={gableFill}
        stroke={stroke}
        strokeWidth={1.15}
        strokeLinejoin="round"
      />
    </g>
  );
}

function IsoPine({ x, y, z, s = 1 }: { x: number; y: number; z: number; s?: number }) {
  const [bx, by] = iso(x, y, z);
  return (
    <g transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)}) scale(${s})`} pointerEvents="none">
      <ellipse cx="0" cy="2" rx="10" ry="4.5" fill="rgba(20, 42, 26, 0.2)" />
      <rect x="-2.2" y="-12" width="4.4" height="14" rx="1" fill="#5c3e26" />
      <polygon points="0,-46 -13,-20 13,-20" fill="#2c6334" stroke="#1e4824" strokeWidth="0.9" />
      <polygon points="0,-46 0,-20 13,-20" fill="#214d28" opacity="0.45" />
      <polygon points="0,-34 -15,-10 15,-10" fill="#35723c" stroke="#1e4824" strokeWidth="0.9" />
      <polygon points="0,-34 0,-10 15,-10" fill="#24532b" opacity="0.42" />
    </g>
  );
}

function IsoUmbrella({ x, y, z }: { x: number; y: number; z: number }) {
  const [ux, uy] = iso(x, y, z);
  return (
    <g transform={`translate(${ux.toFixed(1)}, ${uy.toFixed(1)})`} pointerEvents="none">
      <ellipse cx="0" cy="1" rx="9" ry="4.2" fill="rgba(20, 34, 28, 0.22)" />
      <line x1="0" y1="0" x2="0" y2="-13" stroke="#7c5634" strokeWidth="2" />
      <polygon points="0,-20 -11,-11 11,-11" fill="#2f855a" stroke="#1f5c3d" strokeWidth="0.9" />
      <polygon points="0,-20 0,-11 11,-11" fill="#226845" opacity="0.5" />
    </g>
  );
}

function IsoCar({
  x,
  y,
  z,
  color,
  orient = 'z',
}: {
  x: number;
  y: number;
  z: number;
  color: string;
  orient?: 'x' | 'z';
}) {
  const w = orient === 'z' ? 1.15 : 2.1;
  const d = orient === 'z' ? 2.1 : 1.15;
  return (
    <g pointerEvents="none">
      <IsoBox
        x={x}
        y={y}
        z={z}
        w={w}
        h={0.55}
        d={d}
        topFill={color}
        frontFill={color}
        sideFill="#334155"
        stroke="#1e293b"
        strokeWidth={0.8}
      />
      <IsoBox
        x={x}
        y={y + 0.55}
        z={z}
        w={w * 0.72}
        h={0.42}
        d={d * 0.58}
        topFill="#e2e8f0"
        frontFill="#cbd5e1"
        sideFill="#94a3b8"
        stroke="#334155"
        strokeWidth={0.7}
      />
    </g>
  );
}

/** High-contrast 2.5D floating pill label with subtle pointer stem */
function IsoLabel({
  x,
  y,
  z,
  text,
  sub,
  selected = false,
  accent = '#1f7a6e',
  compact = false,
}: {
  x: number;
  y: number;
  z: number;
  text: string;
  sub?: string;
  selected?: boolean;
  accent?: string;
  compact?: boolean;
}) {
  const [lx, ly] = iso(x, y, z);
  const charW = compact ? 10.5 : 11.5;
  const pillW = Math.max(compact ? 36 : 56, text.length * charW + (sub ? sub.length * 7 + 16 : 22));
  const pillH = compact ? 22 : 24;

  return (
    <g transform={`translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`} pointerEvents="none">
      {selected && (
        <rect
          x={-pillW / 2 - 4}
          y={-pillH / 2 - 4}
          width={pillW + 8}
          height={pillH + 8}
          rx={(pillH + 8) / 2}
          fill="rgba(0, 212, 200, 0.3)"
        />
      )}
      <polygon
        points={`-4,${pillH / 2 - 1} 4,${pillH / 2 - 1} 0,${pillH / 2 + 5}`}
        fill={selected ? '#00b8ad' : '#132622'}
      />
      <rect
        x={-pillW / 2}
        y={-pillH / 2}
        width={pillW}
        height={pillH}
        rx={pillH / 2}
        fill={selected ? '#00b8ad' : 'rgba(17, 34, 30, 0.92)'}
        stroke={selected ? '#ffffff' : 'rgba(255, 255, 255, 0.85)'}
        strokeWidth={selected ? 2 : 1.2}
      />
      <circle
        cx={-pillW / 2 + 10}
        cy={0}
        r={3.5}
        fill={selected ? '#ffffff' : accent}
      />
      <text
        x={sub ? -pillW / 2 + 18 : 4}
        y={4}
        textAnchor={sub ? 'start' : 'middle'}
        fill="#ffffff"
        fontSize={compact ? '11' : '11.5'}
        fontWeight="800"
      >
        {text}
        {sub ? ` ${sub}` : ''}
      </text>
    </g>
  );
}

const LODGE_FLOORS: Array<{
  key: '1F' | '2F' | '3F';
  baseY: number;
  h: number;
  front: Array<{ code: string; cx: number; w: number; label: string }>;
  rear: Array<{ code: string; cx: number; w: number; label: string }>;
  accessHint: string;
}> = [
  {
    key: '1F',
    baseY: 3.0,
    h: 2.55,
    front: [
      { code: 'A', cx: 2.58, w: 4.4, label: 'A 4人山景' },
      { code: 'B', cx: 7.42, w: 4.4, label: 'B 4人山景' },
    ],
    rear: [
      { code: 'A1', cx: 2.75, w: 4.1, label: 'A1 2人' },
      { code: 'B1', cx: 7.25, w: 4.1, label: 'B1 2人' },
    ],
    accessHint: '1F 前庭大廳進出（免爬樓梯）',
  },
  {
    key: '2F',
    baseY: 5.55,
    h: 2.55,
    front: [
      { code: 'C', cx: 2.58, w: 4.4, label: 'C 4人山景' },
      { code: 'D', cx: 7.42, w: 4.4, label: 'D 4人山景' },
    ],
    rear: [
      { code: 'C1', cx: 2.75, w: 4.1, label: 'C1 2人' },
      { code: 'D1', cx: 7.25, w: 4.1, label: 'D1 2人' },
    ],
    accessHint: '後方 2F 雙空橋直達走廊',
  },
  {
    key: '3F',
    baseY: 8.1,
    h: 2.55,
    front: [
      { code: 'E', cx: 2.58, w: 4.4, label: 'E 4人山景' },
      { code: 'F', cx: 7.42, w: 4.4, label: 'F 4~5人山景' },
    ],
    rear: [{ code: 'E1', cx: 5.0, w: 5.8, label: 'E1 2人樹林' }],
    accessHint: '後方 3F 停車場經鋼梯／空橋直達',
  },
];

// 4 continuous curved retaining walls matching campusTerrain.ts (Bottom -> Top)
const TIER1_WALL = buildRetainingWallPolys([
  [-16.8, 6.2, -0.7, 0.0],
  [-13.5, 8.2, -0.7, 0.0],
  [-9.5, 9.5, -1.0, 0.0],
  [-4.5, 10.1, -1.35, 0.0],
  [1.5, 10.25, -1.65, 0.0],
  [7.5, 10.1, -1.95, 0.0],
  [12.5, 9.4, -1.9, 0.0],
  [16.2, 7.9, -1.6, 0.0],
]);

const TIER2_WALL = buildRetainingWallPolys([
  [-19.5, 0.6, 0.8, 3.0],
  [-18.2, 2.7, 0.0, 3.0],
  [-14.8, 3.35, 0.0, 3.0],
  [-11.2, 3.95, 0.0, 3.0],
  [-7.5, 4.5, 0.0, 3.0],
  [-2.0, 4.7, 0.0, 3.0],
  [4.5, 4.7, 0.0, 3.0],
  [10.4, 4.35, 0.0, 3.0],
]);

const TIER3_WALL = buildRetainingWallPolys([
  [-12.4, -5.55, 3.0, 3.55],
  [-8.0, -6.05, 3.0, 4.4],
  [-3.0, -6.32, 3.0, 5.3],
  [2.0, -6.35, 3.0, 5.65],
  [7.5, -6.35, 3.0, 5.65],
  [12.4, -6.22, 3.0, 5.65],
]);

const TIER4_WALL = buildRetainingWallPolys([
  [-17.2, -7.75, 3.05, 4.6],
  [-11.8, -9.0, 3.45, 5.0],
  [-5.8, -10.15, 4.6, 6.15],
  [1.0, -10.95, 5.7, 7.25],
  [8.0, -11.25, 7.0, 8.55],
  [14.2, -11.45, 8.25, 9.8],
  [19.5, -11.7, 8.25, 9.8],
]);

const HIGHLIGHT_TOP = '#5ef2e6';
const HIGHLIGHT_FRONT = '#00c4b8';
const HIGHLIGHT_SIDE = '#00948b';
const HIGHLIGHT_STROKE = '#ffffff';

export function Floorplan2DGuide({
  selectedRoomId,
  selectedParkingId = null,
  selectedFacilityId = null,
  onSelectRoom,
  onSelectParking,
  onSelectFacility,
}: Floorplan2DGuideProps) {
  const [lodgeMode, setLodgeMode] = useState<LodgeViewMode>('all');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const byCode = useMemo(() => new Map(GUEST_ROOMS.map((r) => [r.code, r])), []);
  const parkingById = useMemo(
    () => new Map(PARKING_SPOTS.map((p) => [p.id, p])),
    []
  );

  // Auto-slice Main Lodge floor when a Main Lodge room is selected (especially rear rooms A1-E1!)
  useEffect(() => {
    if (!selectedRoomId) return;
    const room = GUEST_ROOMS.find((r) => r.id === selectedRoomId);
    if (!room || room.building !== 'xinyue') return;
    if (room.floorLabel === '1F' || room.floorLabel === '2F' || room.floorLabel === '3F') {
      setLodgeMode(room.floorLabel);
    }
  }, [selectedRoomId]);

  const isRoomSelected = (code: string) => {
    const r = byCode.get(code);
    return Boolean(r && r.id === selectedRoomId);
  };

  const triggerRoom = (code: string) => {
    const r = byCode.get(code);
    if (r) onSelectRoom(r);
  };

  const triggerParking = (id: ParkingSpotId) => {
    const spot = parkingById.get(id);
    if (spot && onSelectParking) onSelectParking(spot);
  };

  const triggerFacility = (id: string) => {
    if (onSelectFacility) onSelectFacility(id);
  };

  const adjustZoom = (delta: number) => {
    setZoom((z) => {
      const next = Math.max(0.85, Math.min(2.1, Number((z + delta).toFixed(2))));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[role="button"], button')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const limit = 260 * zoom;
    setPan({
      x: Math.max(-limit, Math.min(limit, dragRef.current.origX + dx)),
      y: Math.max(-limit * 0.7, Math.min(limit * 0.7, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const activeFloorSpec =
    lodgeMode === 'all' ? null : LODGE_FLOORS.find((f) => f.key === lodgeMode) ?? null;

  const [pMainX, pMainY] = iso(-15.5, 4.1, -1.6);
  const [pLowerX, pLowerY] = iso(-11.0, 1.3, 7.2);
  const [pRearX, pRearY] = iso(16.8, 9.4, -9.8);
  const [cookTentX, cookTentY] = iso(13.2, 5.4, 0.85);
  const [signX, signY] = iso(6.4, -1.0, 11.4);

  return (
    <div className="guide-2d-wrap">
      {/* Header Toolbar + Main Lodge 2.5D Cutaway Floor Switcher */}
      <div className="guide-2d-toolbar">
        <div className="guide-2d-toolbar-text">
          <h2>
            <Layers size={17} aria-hidden="true" />
            2.5D 立體園區導覽地圖
          </h2>
          <p>
            由下而上 4 層山坡立體呈現・點選任一建築、房號或藍色 <strong>P</strong> 即顯示官網實景照
          </p>
        </div>

        <div
          className="guide-2d-floor-switcher"
          role="group"
          aria-label="切換本館 2.5D 樓層立體剖面"
        >
          <span className="guide-2d-floor-prefix">本館剖面</span>
          {(['all', '3F', '2F', '1F'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`guide-2d-floor-btn ${lodgeMode === mode ? 'is-active' : ''}`}
              aria-pressed={lodgeMode === mode}
              onClick={() => setLodgeMode(mode)}
            >
              {mode === 'all' ? '全棟' : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 2.5D Isometric Diorama Map Card */}
      <div className="guide-2d-map-card is-25d">
        {/* Top-left elevation legend + top-right zoom controls */}
        <div className="guide-25d-hud-left">
          <span className="guide-25d-badge">
            <Compass size={13} aria-hidden="true" />
            面向正南 180° 山谷雲海
          </span>
          {activeFloorSpec && (
            <span className="guide-25d-badge is-floor-hint">
              本館 {activeFloorSpec.key} 剖面：{activeFloorSpec.accessHint}
            </span>
          )}
        </div>

        <div className="guide-25d-zoom-bar" role="group" aria-label="縮放 2.5D 地圖">
          <button
            type="button"
            className="guide-25d-zoom-btn"
            aria-label="放大 2.5D 地圖"
            onClick={() => adjustZoom(0.25)}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="guide-25d-zoom-btn"
            aria-label="縮小 2.5D 地圖"
            onClick={() => adjustZoom(-0.25)}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="guide-25d-zoom-btn"
            aria-label="重設 2.5D 地圖視角"
            onClick={resetView}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>

        <div
          className={`guide-25d-viewport ${zoom > 1 ? 'is-pannable' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <svg
            viewBox="0 0 1200 720"
            className="guide-2d-svg"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
            role="img"
            aria-label="拉拉山・侑德心悅與侑德園 2.5D 立體園區導覽地圖"
          >
            <defs>
              <linearGradient id="iso-sky" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#9ec8e8" />
                <stop offset="48%" stopColor="#d9ebea" />
                <stop offset="100%" stopColor="#f3e6cf" />
              </linearGradient>
              <linearGradient id="iso-grass-hi" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#77a74d" />
                <stop offset="100%" stopColor="#5b8b3c" />
              </linearGradient>
              <linearGradient id="iso-grass-mid" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#85b557" />
                <stop offset="100%" stopColor="#669643" />
              </linearGradient>
              <linearGradient id="iso-grass-low" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#72a349" />
                <stop offset="100%" stopColor="#4c7a31" />
              </linearGradient>
              <pattern id="iso-stone" width="18" height="12" patternUnits="userSpaceOnUse">
                <rect width="18" height="12" fill="#a89378" />
                <rect x="0.8" y="0.8" width="7.4" height="4.4" fill="#bca88c" rx="0.5" />
                <rect x="9.4" y="0.8" width="7.8" height="4.4" fill="#9a8468" rx="0.5" />
                <rect x="4.5" y="6.6" width="8.2" height="4.5" fill="#b49e81" rx="0.5" />
                <path d="M0 6 H18 M9 0 V6 M4 6 V12 M13 6 V12" stroke="#6f5d47" strokeWidth="0.7" opacity="0.65" />
              </pattern>
              <pattern id="iso-striped-deck" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-12)">
                <rect width="14" height="14" fill="#e6e2da" />
                <rect width="7" height="14" fill="#46525c" />
              </pattern>
              <pattern id="iso-checker-deck" width="12" height="12" patternUnits="userSpaceOnUse">
                <rect width="12" height="12" fill="#ece7dd" />
                <rect width="6" height="6" fill="#c6bfb2" />
                <rect x="6" y="6" width="6" height="6" fill="#c6bfb2" />
              </pattern>
              <filter id="iso-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#00d4c8" floodOpacity="0.85" />
              </filter>
            </defs>

            {/* 1. Alpine Sky & Distant Mountain Ridge Silhouette */}
            <rect width="1200" height="720" fill="url(#iso-sky)" />
            <polygon
              points="0,245 145,108 320,175 495,94 690,152 885,84 1065,134 1200,98 1200,320 0,320"
              fill="#b8c7bf"
              opacity="0.65"
            />
            <polygon
              points="0,285 110,165 280,210 435,148 635,186 810,126 1015,175 1200,138 1200,360 0,360"
              fill="#7c9c78"
              opacity="0.55"
            />

            {/* 2. Continuous Stepped Green Mountain Hillside Base (North -> South Valley) */}
            {/* North mountain pine backdrop */}
            <polygon
              points={pts([
                [-23, 5.2, -13.5],
                [26, 10.2, -13.5],
                [28, 7.6, -9.5],
                [-22, 3.0, -7.2],
              ])}
              fill="url(#iso-grass-hi)"
            />

            {/* Tier 4 Curved Stone Retaining Wall (Rear Driveway Uphill Wall) */}
            <polygon points={TIER4_WALL.front} fill="url(#iso-stone)" stroke="#5c4c3a" strokeWidth="1" />
            <polygon points={TIER4_WALL.cap} fill="#d6cbb9" stroke="#6f5e4b" strokeWidth="0.9" />

            {/* Background pines behind Tier 4 */}
            <IsoPine x={-16.5} y={4.8} z={-10.2} s={0.92} />
            <IsoPine x={-10.5} y={5.4} z={-11.2} s={0.96} />
            <IsoPine x={-3.5} y={6.5} z={-12.0} s={0.94} />
            <IsoPine x={19.8} y={9.6} z={-12.2} s={0.92} />

            {/* 3. Rear Ascending Driveway + Rear 3F Top Parking Lot (2 cars) */}
            <path
              d={polylinePath([
                [-17.2, 3.05, -5.8],
                [-11.8, 3.45, -7.2],
                [-5.5, 4.7, -8.8],
                [1.5, 5.85, -9.6],
                [8.5, 7.05, -9.85],
                [14.5, 8.25, -9.8],
                [17.6, 8.25, -9.8],
              ])}
              fill="none"
              stroke="#dcd5c7"
              strokeWidth="26"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={polylinePath([
                [-17.2, 3.05, -5.8],
                [-11.8, 3.45, -7.2],
                [-5.5, 4.7, -8.8],
                [1.5, 5.85, -9.6],
                [8.5, 7.05, -9.85],
                [14.5, 8.25, -9.8],
              ])}
              fill="none"
              stroke="#b7ae9c"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />

            {/* Rear 3F 2-car Parking Pad (Clickable) */}
            <g
              className={`guide-2d-clickable ${selectedParkingId === 'parking-rear' ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="後方 3F 停車場（2車）"
              onClick={() => triggerParking('parking-rear')}
              onKeyDown={(e) => e.key === 'Enter' && triggerParking('parking-rear')}
            >
              <polygon
                points={pts([
                  [14.0, 8.25, -11.3],
                  [19.4, 8.25, -11.3],
                  [19.4, 8.25, -8.2],
                  [14.0, 8.25, -8.2],
                ])}
                fill={selectedParkingId === 'parking-rear' ? '#ccfbf1' : '#e4ded2'}
                stroke={selectedParkingId === 'parking-rear' ? '#00b8ad' : '#857766'}
                strokeWidth={selectedParkingId === 'parking-rear' ? 2.5 : 1.1}
              />
              <IsoCar x={15.8} y={8.25} z={-9.6} color="#3b4d63" orient="x" />
              <IsoCar x={17.8} y={8.25} z={-10.3} color="#e2e8f0" orient="x" />
            </g>

            {/* Tier 3 Curved Stone Retaining Wall (Behind Villa, Cabin & Main Lodge) */}
            <polygon points={TIER3_WALL.front} fill="url(#iso-stone)" stroke="#5c4c3a" strokeWidth="1" />
            <polygon points={TIER3_WALL.cap} fill="#d6cbb9" stroke="#6f5e4b" strokeWidth="0.9" />

            {/* 4. Upper Main Terrace (Y = 3.0) Green Ground Slab */}
            <polygon
              points={pts([
                [-21.2, 3.0, -5.8],
                [14.2, 3.0, -6.2],
                [26.5, 3.6, -5.2],
                [26.8, 0.0, 3.5],
                [15.8, 0.0, 8.2],
                [11.0, 3.0, 4.4],
                [-19.5, 3.0, 2.7],
              ])}
              fill="url(#iso-grass-mid)"
            />

            {/* Upper 10-Car Main Parking Lot (Front-row only + wide clear corridor to Villa!) */}
            <g
              className={`guide-2d-clickable ${selectedParkingId === 'parking-main' ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="上層大停車場（10車）"
              onClick={() => triggerParking('parking-main')}
              onKeyDown={(e) => e.key === 'Enter' && triggerParking('parking-main')}
            >
              <polygon
                points={pts([
                  [-19.6, 3.02, -4.4],
                  [-12.6, 3.02, -4.4],
                  [-12.6, 3.02, 2.8],
                  [-19.0, 3.02, 2.3],
                ])}
                fill={selectedParkingId === 'parking-main' ? '#ccfbf1' : '#e5dfd2'}
                stroke={selectedParkingId === 'parking-main' ? '#00b8ad' : '#958875'}
                strokeWidth={selectedParkingId === 'parking-main' ? 2.6 : 1.1}
              />
              {/* 4 Front-row parked cars only along south Tier 2 hedge */}
              <IsoCar x={-17.9} y={3.02} z={1.35} color="#334155" />
              <IsoCar x={-16.3} y={3.02} z={1.45} color="#f1f5f9" />
              <IsoCar x={-14.7} y={3.02} z={1.5} color="#eab308" />
              <IsoCar x={-13.2} y={3.02} z={1.55} color="#2563eb" />
              {/* Low green hedge atop Tier 2 parking rim */}
              <path
                d={polylinePath([
                  [-19.2, 3.4, 2.45],
                  [-16.0, 3.4, 3.05],
                  [-12.6, 3.4, 3.45],
                ])}
                fill="none"
                stroke="#2e6b35"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
            </g>

            {/* Upper Stepping-Stone Walkway (from Upper Parking through wide open corridor to Villa, Cabin, Main Lodge & Side Deck) */}
            <path
              d={polylinePath([
                [-12.4, 3.06, 1.85],
                [-10.8, 3.06, 3.3],
                [-7.8, 3.06, 3.85],
                [-2.5, 3.06, 4.0],
                [5.0, 3.06, 4.15],
                [10.8, 3.06, 3.85],
              ])}
              fill="none"
              stroke="#efeae0"
              strokeWidth="6.5"
              strokeDasharray="7 5"
              strokeLinecap="round"
            />

            {/* 5. Rear 2F Skybridges, 3F Steel Stairs & Hillside Steps */}
            <g opacity={lodgeMode === '2F' || lodgeMode === '3F' ? 1 : 0.72}>
              {/* 2F Rear Walkway */}
              <IsoBox
                x={5.2}
                y={5.45}
                z={-7.0}
                w={10.2}
                h={0.22}
                d={1.5}
                topFill="#ded7c8"
                frontFill="#c7bfb0"
                sideFill="#b2aa9b"
                stroke="#6b6155"
                strokeWidth={0.8}
              />
              {/* 3F Skybridge + Steel Stairs */}
              <IsoBox
                x={8.2}
                y={8.05}
                z={-6.4}
                w={1.4}
                h={0.22}
                d={4.2}
                topFill={lodgeMode === '3F' ? '#99f6e4' : '#cbd5e1'}
                frontFill="#94a3b8"
                sideFill="#64748b"
                stroke={lodgeMode === '3F' ? '#00b8ad' : '#475569'}
                strokeWidth={1}
              />
              {/* Hillside Concrete Steps Right of Main Lodge */}
              <polygon
                points={pts([
                  [11.4, 3.1, 1.6],
                  [12.7, 3.1, 1.6],
                  [14.2, 8.25, -8.2],
                  [12.9, 8.25, -8.2],
                ])}
                fill="#d4cfc4"
                stroke="#6e665c"
                strokeWidth="1"
              />
            </g>

            {/* 6. Upper Buildings: Villa -> Upper Cabin -> Main Lodge -> Tent -> Dining Hall */}
            {/* 6A. 獨棟別墅 (8~10人) */}
            <g
              className={`guide-2d-clickable ${isRoomSelected('獨棟別墅') ? 'is-selected' : ''}`}
              filter={isRoomSelected('獨棟別墅') ? 'url(#iso-glow)' : undefined}
              role="button"
              tabIndex={0}
              aria-label="獨棟別墅（8~10人）"
              onClick={() => triggerRoom('獨棟別墅')}
              onKeyDown={(e) => e.key === 'Enter' && triggerRoom('獨棟別墅')}
            >
              {/* Front patio */}
              <polygon
                points={pts([
                  [-10.4, 3.04, 1.0],
                  [-5.2, 3.04, 1.0],
                  [-5.2, 3.04, 3.2],
                  [-10.4, 3.04, 3.2],
                ])}
                fill="#e7e1d4"
                stroke="#857867"
                strokeWidth="0.9"
              />
              <IsoBox
                x={-7.8}
                y={3.0}
                z={-1.1}
                w={5.3}
                h={2.35}
                d={4.0}
                topFill={isRoomSelected('獨棟別墅') ? HIGHLIGHT_TOP : '#f3eee4'}
                frontFill={isRoomSelected('獨棟別墅') ? HIGHLIGHT_FRONT : '#f6f1e7'}
                sideFill={isRoomSelected('獨棟別墅') ? HIGHLIGHT_SIDE : '#dfd5c3'}
                stroke={isRoomSelected('獨棟別墅') ? HIGHLIGHT_STROKE : '#463f37'}
                strokeWidth={isRoomSelected('獨棟別墅') ? 2.2 : 1.15}
              />
              <IsoGableRoof
                x={-7.8}
                y={5.35}
                z={-1.1}
                w={5.75}
                d={4.5}
                ridgeH={1.35}
                frontSlopeFill={isRoomSelected('獨棟別墅') ? '#00b8ad' : '#3a5985'}
                gableFill={isRoomSelected('獨棟別墅') ? '#008c84' : '#2a4365'}
                stroke={isRoomSelected('獨棟別墅') ? '#ffffff' : '#1e304a'}
              />
              {/* Front door + twin windows */}
              <polygon
                points={pts([
                  [-8.15, 3.1, 0.92],
                  [-7.35, 3.1, 0.92],
                  [-7.35, 4.75, 0.92],
                  [-8.15, 4.75, 0.92],
                ])}
                fill="#ffffff"
                stroke="#6b5e50"
                strokeWidth="0.9"
              />
              <IsoUmbrella x={-7.8} y={3.05} z={2.2} />
              <IsoLabel
                x={-7.8}
                y={7.15}
                z={-1.1}
                text="獨棟別墅"
                sub="8~10人"
                selected={isRoomSelected('獨棟別墅')}
                accent="#b46528"
              />
            </g>

            {/* 6B. 獨棟木屋 (2~4人) */}
            <g
              className={`guide-2d-clickable ${isRoomSelected('獨棟木屋') ? 'is-selected' : ''}`}
              filter={isRoomSelected('獨棟木屋') ? 'url(#iso-glow)' : undefined}
              role="button"
              tabIndex={0}
              aria-label="獨棟木屋（2~4人）"
              onClick={() => triggerRoom('獨棟木屋')}
              onKeyDown={(e) => e.key === 'Enter' && triggerRoom('獨棟木屋')}
            >
              <polygon
                points={pts([
                  [-4.4, 3.04, 1.0],
                  [-0.6, 3.04, 1.0],
                  [-0.6, 3.04, 3.1],
                  [-4.4, 3.04, 3.1],
                ])}
                fill="#e7e1d4"
                stroke="#857867"
                strokeWidth="0.9"
              />
              <IsoBox
                x={-2.5}
                y={3.0}
                z={-1.0}
                w={3.7}
                h={2.15}
                d={3.8}
                topFill={isRoomSelected('獨棟木屋') ? HIGHLIGHT_TOP : '#e0ab6f'}
                frontFill={isRoomSelected('獨棟木屋') ? HIGHLIGHT_FRONT : '#d39759'}
                sideFill={isRoomSelected('獨棟木屋') ? HIGHLIGHT_SIDE : '#b67d43'}
                stroke={isRoomSelected('獨棟木屋') ? HIGHLIGHT_STROKE : '#543b22'}
                strokeWidth={isRoomSelected('獨棟木屋') ? 2.2 : 1.15}
              />
              <IsoGableRoof
                x={-2.5}
                y={5.15}
                z={-1.0}
                w={4.1}
                d={4.3}
                ridgeH={1.3}
                frontSlopeFill={isRoomSelected('獨棟木屋') ? '#00b8ad' : '#4a5562'}
                gableFill={isRoomSelected('獨棟木屋') ? '#008c84' : '#333c47'}
                stroke={isRoomSelected('獨棟木屋') ? '#ffffff' : '#242b33'}
              />
              <IsoUmbrella x={-2.5} y={3.05} z={2.1} />
              <IsoLabel
                x={-2.5}
                y={6.9}
                z={-1.0}
                text="獨棟木屋"
                sub="2~4人"
                selected={isRoomSelected('獨棟木屋')}
                accent="#527345"
              />
            </g>

            {/* 6C. 侑德心悅本館 (3 Stories — Full Exterior OR Interactive 2.5D Isometric Cutaway!) */}
            <g>
              {LODGE_FLOORS.map((fl, floorIdx) => {
                const modeIdx =
                  lodgeMode === 'all'
                    ? 99
                    : lodgeMode === '1F'
                      ? 0
                      : lodgeMode === '2F'
                        ? 1
                        : 2;
                const isActiveSlice = lodgeMode === fl.key;
                const isAboveSlice = floorIdx > modeIdx;

                if (isAboveSlice) {
                  // Translucent architectural blueprint ghost for floors above active cutaway
                  return (
                    <IsoBox
                      key={fl.key}
                      x={5.0}
                      y={fl.baseY}
                      z={-1.0}
                      w={9.5}
                      h={fl.h}
                      d={7.2}
                      topFill="rgba(226, 232, 240, 0.14)"
                      frontFill="rgba(226, 232, 240, 0.1)"
                      sideFill="rgba(203, 213, 225, 0.12)"
                      stroke="#64748b"
                      strokeWidth={0.9}
                      dashed
                    />
                  );
                }

                if (isActiveSlice) {
                  // Interactive 2.5D Isometric Cutaway Floor showing BOTH rear (A1/B1, C1/D1, E1) & front (A/B, C/D, E/F) rooms!
                  return (
                    <g key={fl.key}>
                      {/* Floor base tray */}
                      <IsoBox
                        x={5.0}
                        y={fl.baseY}
                        z={-1.0}
                        w={9.6}
                        h={0.22}
                        d={7.3}
                        topFill="#f1ece2"
                        frontFill="#d5ccbc"
                        sideFill="#bfb5a4"
                        stroke="#6b5f52"
                        strokeWidth={1}
                      />

                      {/* Rear Rooms (rendered first for back-to-front painter's order!) */}
                      {fl.rear.map((rm) => {
                        const sel = isRoomSelected(rm.code);
                        return (
                          <g
                            key={rm.code}
                            className={`guide-2d-clickable ${sel ? 'is-selected' : ''}`}
                            filter={sel ? 'url(#iso-glow)' : undefined}
                            role="button"
                            tabIndex={0}
                            aria-label={`本館 ${fl.key} ${rm.label}`}
                            onClick={() => triggerRoom(rm.code)}
                            onKeyDown={(e) => e.key === 'Enter' && triggerRoom(rm.code)}
                          >
                            <IsoBox
                              x={rm.cx}
                              y={fl.baseY + 0.22}
                              z={-2.85}
                              w={rm.w}
                              h={1.95}
                              d={3.0}
                              topFill={sel ? HIGHLIGHT_TOP : '#dbeafe'}
                              frontFill={sel ? HIGHLIGHT_FRONT : '#93c5fd'}
                              sideFill={sel ? HIGHLIGHT_SIDE : '#60a5fa'}
                              stroke={sel ? HIGHLIGHT_STROKE : '#1d4ed8'}
                              strokeWidth={sel ? 2.4 : 1.2}
                            />
                            <IsoLabel
                              x={rm.cx}
                              y={fl.baseY + 2.4}
                              z={-2.85}
                              text={rm.code}
                              sub="2人後排"
                              selected={sel}
                              accent="#3b6e9c"
                              compact
                            />
                          </g>
                        );
                      })}

                      {/* Front Rooms */}
                      {fl.front.map((rm) => {
                        const sel = isRoomSelected(rm.code);
                        return (
                          <g
                            key={rm.code}
                            className={`guide-2d-clickable ${sel ? 'is-selected' : ''}`}
                            filter={sel ? 'url(#iso-glow)' : undefined}
                            role="button"
                            tabIndex={0}
                            aria-label={`本館 ${fl.key} ${rm.label}`}
                            onClick={() => triggerRoom(rm.code)}
                            onKeyDown={(e) => e.key === 'Enter' && triggerRoom(rm.code)}
                          >
                            <IsoBox
                              x={rm.cx}
                              y={fl.baseY + 0.22}
                              z={0.8}
                              w={rm.w}
                              h={1.95}
                              d={3.15}
                              topFill={sel ? HIGHLIGHT_TOP : '#ccf0ea'}
                              frontFill={sel ? HIGHLIGHT_FRONT : '#5ebdb0'}
                              sideFill={sel ? HIGHLIGHT_SIDE : '#2d8f82'}
                              stroke={sel ? HIGHLIGHT_STROKE : '#115e59'}
                              strokeWidth={sel ? 2.4 : 1.2}
                            />
                            <IsoLabel
                              x={rm.cx}
                              y={fl.baseY + 2.4}
                              z={0.8}
                              text={rm.code}
                              sub="4人山景"
                              selected={sel}
                              accent="#1f7a6e"
                              compact
                            />
                          </g>
                        );
                      })}
                    </g>
                  );
                }

                // Solid Full-Exterior Floor (in 'all' mode or floors beneath active cutaway)
                return (
                  <g key={fl.key}>
                    <IsoBox
                      x={5.0}
                      y={fl.baseY}
                      z={-1.0}
                      w={9.5}
                      h={fl.h}
                      d={7.2}
                      topFill="#e4dccd"
                      frontFill="#ede6d9"
                      sideFill="#d4cbb8"
                      stroke="#595248"
                      strokeWidth={1.1}
                    />
                    {/* Clickable front rooms directly on the 3-story facade in 'all' mode */}
                    {lodgeMode === 'all' &&
                      fl.front.map((rm) => {
                        const sel = isRoomSelected(rm.code);
                        return (
                          <g
                            key={rm.code}
                            className={`guide-2d-clickable ${sel ? 'is-selected' : ''}`}
                            filter={sel ? 'url(#iso-glow)' : undefined}
                            role="button"
                            tabIndex={0}
                            aria-label={`本館 ${fl.key} ${rm.label}`}
                            onClick={() => triggerRoom(rm.code)}
                            onKeyDown={(e) => e.key === 'Enter' && triggerRoom(rm.code)}
                          >
                            {/* Glowing window facade */}
                            <polygon
                              points={pts([
                                [rm.cx - 1.65, fl.baseY + 0.55, 2.63],
                                [rm.cx + 1.65, fl.baseY + 0.55, 2.63],
                                [rm.cx + 1.65, fl.baseY + 2.05, 2.63],
                                [rm.cx - 1.65, fl.baseY + 2.05, 2.63],
                              ])}
                              fill={sel ? '#00d4c8' : '#f7c56b'}
                              stroke={sel ? '#ffffff' : '#6c5a44'}
                              strokeWidth={sel ? 2.2 : 1.1}
                            />
                            <IsoLabel
                              x={rm.cx}
                              y={fl.baseY + 1.35}
                              z={2.72}
                              text={rm.code}
                              selected={sel}
                              accent="#1f7a6e"
                              compact
                            />
                          </g>
                        );
                      })}
                    {/* 1F Center Double Glass Lobby Door */}
                    {fl.key === '1F' && (
                      <polygon
                        points={pts([
                          [4.42, 3.05, 2.64],
                          [5.58, 3.05, 2.64],
                          [5.58, 4.9, 2.64],
                          [4.42, 4.9, 2.64],
                        ])}
                        fill="#7dd3fc"
                        stroke="#243038"
                        strokeWidth="1.2"
                      />
                    )}
                  </g>
                );
              })}

              {/* Main Lodge Roof Penthouse (only solid in 'all' mode) */}
              {lodgeMode === 'all' && (
                <g pointerEvents="none">
                  <IsoBox
                    x={5.0}
                    y={10.65}
                    z={-1.0}
                    w={3.2}
                    h={1.25}
                    d={2.8}
                    topFill="#e2dacb"
                    frontFill="#ede6d9"
                    sideFill="#cfc5b3"
                    stroke="#595248"
                    strokeWidth={1}
                  />
                  <IsoLabel
                    x={5.0}
                    y={12.45}
                    z={-1.0}
                    text="侑德心悅（本館 1F~3F）"
                    accent="#1e3a34"
                  />
                </g>
              )}
            </g>

            {/* 6D. Blue-White Pyramid Tent Cooking Area (Clickable -> cook-areas) */}
            <g
              className={`guide-2d-clickable ${selectedFacilityId === 'cook-areas' ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="園區戶外烹煮區"
              onClick={() => triggerFacility('cook-areas')}
              onKeyDown={(e) => e.key === 'Enter' && triggerFacility('cook-areas')}
            >
              <polygon
                points={pts([
                  [12.1, 4.15, 1.9],
                  [14.3, 4.15, 1.9],
                  [13.2, 5.25, 0.85],
                ])}
                fill={selectedFacilityId === 'cook-areas' ? '#00c4b8' : '#2f6cb0'}
                stroke="#ffffff"
                strokeWidth="1"
              />
              <polygon
                points={pts([
                  [14.3, 4.15, 1.9],
                  [14.3, 4.15, -0.2],
                  [13.2, 5.25, 0.85],
                ])}
                fill="#f8fafc"
                stroke="#334155"
                strokeWidth="0.9"
              />
            </g>

            {/* Pines between Main Lodge and Dining Hall */}
            <IsoPine x={16.4} y={3.1} z={-1.8} s={0.95} />
            <IsoPine x={18.2} y={3.2} z={-0.6} s={0.9} />

            {/* 6E. Dining Hall (餐廳・早餐區) + Lower Sheltered Cook Area */}
            <g
              className={`guide-2d-clickable ${selectedFacilityId === 'dining' ? 'is-selected' : ''}`}
              filter={selectedFacilityId === 'dining' ? 'url(#iso-glow)' : undefined}
              role="button"
              tabIndex={0}
              aria-label="餐廳（早餐／烹煮區）與棚下區"
              onClick={() => triggerFacility('dining')}
              onKeyDown={(e) => e.key === 'Enter' && triggerFacility('dining')}
            >
              {/* Retaining wall + stairs up to Dining Hall left door */}
              <IsoBox
                x={22.2}
                y={0.0}
                z={-1.4}
                w={7.0}
                h={3.55}
                d={3.4}
                topFill="#d6cfc2"
                frontFill="#bab3a6"
                sideFill="#9d9689"
                stroke="#5b544c"
                strokeWidth={1}
              />
              {/* Dining Hall Timber Structure */}
              <IsoBox
                x={21.9}
                y={3.55}
                z={-2.1}
                w={6.2}
                h={2.25}
                d={3.2}
                topFill={selectedFacilityId === 'dining' ? HIGHLIGHT_TOP : '#dfaa6e'}
                frontFill={selectedFacilityId === 'dining' ? HIGHLIGHT_FRONT : '#cf9254'}
                sideFill={selectedFacilityId === 'dining' ? HIGHLIGHT_SIDE : '#b37a40'}
                stroke={selectedFacilityId === 'dining' ? HIGHLIGHT_STROKE : '#543b22'}
                strokeWidth={selectedFacilityId === 'dining' ? 2.2 : 1.1}
              />
              <IsoGableRoof
                x={21.9}
                y={5.8}
                z={-2.1}
                w={6.6}
                d={3.6}
                ridgeH={1.15}
                frontSlopeFill={selectedFacilityId === 'dining' ? '#00b8ad' : '#4a5562'}
                gableFill={selectedFacilityId === 'dining' ? '#008c84' : '#323a44'}
                stroke={selectedFacilityId === 'dining' ? '#ffffff' : '#1f252c'}
              />
              {/* Lower sheltered cook roof */}
              <IsoBox
                x={24.4}
                y={1.9}
                z={1.35}
                w={4.2}
                h={0.18}
                d={2.5}
                topFill="#5c6670"
                frontFill="#464f57"
                sideFill="#374047"
                stroke="#23292e"
                strokeWidth={0.9}
              />
              <IsoLabel
                x={21.9}
                y={7.45}
                z={-2.1}
                text="餐廳（早餐區）"
                selected={selectedFacilityId === 'dining'}
                accent="#d97706"
              />
            </g>

            {/* 7. Tier 2 Tall Curved Stone Retaining Wall (Behind Lower Cabins & Open Stairs) */}
            <polygon points={TIER2_WALL.front} fill="url(#iso-stone)" stroke="#5c4c3a" strokeWidth="1" />
            <polygon points={TIER2_WALL.cap} fill="#d6cbb9" stroke="#6f5e4b" strokeWidth="0.9" />

            {/* Lower Terrace Ground (Y = 0.0) */}
            <polygon
              points={pts([
                [-17.2, 0.0, 5.8],
                [15.8, 0.0, 7.9],
                [12.5, 0.0, 9.4],
                [1.5, 0.0, 10.25],
                [-10.4, 0.0, 9.25],
                [-16.8, 0.0, 6.2],
              ])}
              fill="#7caf50"
              opacity="0.9"
            />

            {/* Lower 2-Car Parking Lot (Clickable) */}
            <g
              className={`guide-2d-clickable ${selectedParkingId === 'parking-lower' ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="下層木屋前停車場（2車前後停）"
              onClick={() => triggerParking('parking-lower')}
              onKeyDown={(e) => e.key === 'Enter' && triggerParking('parking-lower')}
            >
              <polygon
                points={pts([
                  [-14.0, 0.03, 5.6],
                  [-8.1, 0.03, 5.6],
                  [-8.1, 0.03, 8.8],
                  [-14.0, 0.03, 8.8],
                ])}
                fill={selectedParkingId === 'parking-lower' ? '#ccfbf1' : '#e4ded2'}
                stroke={selectedParkingId === 'parking-lower' ? '#00b8ad' : '#857766'}
                strokeWidth={selectedParkingId === 'parking-lower' ? 2.5 : 1.1}
              />
              <IsoCar x={-12.1} y={0.04} z={7.3} color="#d97706" orient="x" />
              <IsoCar x={-9.6} y={0.04} z={7.3} color="#3b5169" orient="x" />
            </g>

            {/* Open-Underside Wooden Stairs Left of Lower View Cabins */}
            <g pointerEvents="none">
              <polygon
                points={pts([
                  [-9.0, 0.05, 5.1],
                  [-5.4, 3.02, 5.1],
                  [-5.4, 3.02, 6.15],
                  [-9.0, 0.05, 6.15],
                ])}
                fill="#b87d44"
                stroke="#6b4420"
                strokeWidth="1.1"
              />
              {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t) => {
                const sx = -9.0 + 3.6 * t;
                const sy = 0.05 + 2.97 * t;
                return (
                  <path
                    key={t}
                    d={polylinePath([
                      [sx, sy, 5.1],
                      [sx, sy, 6.15],
                    ])}
                    stroke="#613d1c"
                    strokeWidth="1.2"
                  />
                );
              })}
            </g>

            {/* 8. Lower View Cabins + Grand Viewing Deck (180° Valley View) */}
            {/* Lower Left Cabin: 景觀四人兩房木屋 (Door on Left -X) */}
            <g
              className={`guide-2d-clickable ${isRoomSelected('景觀四人兩房木屋') ? 'is-selected' : ''}`}
              filter={isRoomSelected('景觀四人兩房木屋') ? 'url(#iso-glow)' : undefined}
              role="button"
              tabIndex={0}
              aria-label="景觀四人兩房木屋"
              onClick={() => triggerRoom('景觀四人兩房木屋')}
              onKeyDown={(e) => e.key === 'Enter' && triggerRoom('景觀四人兩房木屋')}
            >
              <IsoBox
                x={-2.05}
                y={0.0}
                z={7.15}
                w={5.4}
                h={2.88}
                d={3.45}
                topFill={isRoomSelected('景觀四人兩房木屋') ? HIGHLIGHT_TOP : '#dfab6e'}
                frontFill={isRoomSelected('景觀四人兩房木屋') ? HIGHLIGHT_FRONT : '#cf9050'}
                sideFill={isRoomSelected('景觀四人兩房木屋') ? HIGHLIGHT_SIDE : '#b4783b'}
                stroke={isRoomSelected('景觀四人兩房木屋') ? HIGHLIGHT_STROKE : '#543b22'}
                strokeWidth={isRoomSelected('景觀四人兩房木屋') ? 2.2 : 1.15}
              />
              {/* Front panoramic windows */}
              <polygon
                points={pts([
                  [-4.0, 0.9, 8.9],
                  [-0.1, 0.9, 8.9],
                  [-0.1, 2.2, 8.9],
                  [-4.0, 2.2, 8.9],
                ])}
                fill={isRoomSelected('景觀四人兩房木屋') ? '#a7f3d0' : '#f7c56b'}
                stroke="#6b4a26"
                strokeWidth="0.9"
              />
            </g>

            {/* Lower Right Cabin: 景觀四人木屋 (Door on Right +X) */}
            <g
              className={`guide-2d-clickable ${isRoomSelected('景觀四人木屋') ? 'is-selected' : ''}`}
              filter={isRoomSelected('景觀四人木屋') ? 'url(#iso-glow)' : undefined}
              role="button"
              tabIndex={0}
              aria-label="景觀四人木屋"
              onClick={() => triggerRoom('景觀四人木屋')}
              onKeyDown={(e) => e.key === 'Enter' && triggerRoom('景觀四人木屋')}
            >
              <IsoBox
                x={3.45}
                y={0.0}
                z={7.15}
                w={5.5}
                h={2.88}
                d={3.45}
                topFill={isRoomSelected('景觀四人木屋') ? HIGHLIGHT_TOP : '#dfab6e'}
                frontFill={isRoomSelected('景觀四人木屋') ? HIGHLIGHT_FRONT : '#cf9050'}
                sideFill={isRoomSelected('景觀四人木屋') ? HIGHLIGHT_SIDE : '#b4783b'}
                stroke={isRoomSelected('景觀四人木屋') ? HIGHLIGHT_STROKE : '#543b22'}
                strokeWidth={isRoomSelected('景觀四人木屋') ? 2.2 : 1.15}
              />
              {/* Front panoramic windows */}
              <polygon
                points={pts([
                  [1.5, 0.9, 8.9],
                  [5.4, 0.9, 8.9],
                  [5.4, 2.2, 8.9],
                  [1.5, 2.2, 8.9],
                ])}
                fill={isRoomSelected('景觀四人木屋') ? '#a7f3d0' : '#f7c56b'}
                stroke="#6b4a26"
                strokeWidth="0.9"
              />
              {/* Right (+X) side entrance door */}
              <polygon
                points={pts([
                  [6.22, 0.08, 7.8],
                  [6.22, 0.08, 6.8],
                  [6.22, 1.95, 6.8],
                  [6.22, 1.95, 7.8],
                ])}
                fill="#7a4c26"
                stroke="#ffffff"
                strokeWidth="0.8"
              />
            </g>

            {/* Grand Viewing Deck Slab atop Lower Cabins (Clickable -> deck) */}
            <g
              className={`guide-2d-clickable ${selectedFacilityId === 'deck' ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="大觀景平台（180° 山谷雲海）"
              onClick={() => triggerFacility('deck')}
              onKeyDown={(e) => e.key === 'Enter' && triggerFacility('deck')}
            >
              <IsoBox
                x={0.75}
                y={2.9}
                z={7.15}
                w={11.4}
                h={0.2}
                d={3.9}
                topFill={selectedFacilityId === 'deck' ? '#99f6e4' : 'url(#iso-striped-deck)'}
                frontFill="#8c7a66"
                sideFill="#6e5e4d"
                stroke={selectedFacilityId === 'deck' ? '#00b8ad' : '#4a3d31'}
                strokeWidth={selectedFacilityId === 'deck' ? 2.2 : 1.1}
              />
              <IsoUmbrella x={-3.4} y={3.12} z={7.15} />
              <IsoUmbrella x={-0.6} y={3.12} z={7.15} />
              <IsoUmbrella x={2.2} y={3.12} z={7.15} />
              <IsoUmbrella x={4.8} y={3.12} z={7.15} />
            </g>

            {/* Cabin labels placed cleanly in front of lower view cabins */}
            <IsoLabel
              x={-2.1}
              y={1.65}
              z={9.0}
              text="景觀四人兩房"
              selected={isRoomSelected('景觀四人兩房木屋')}
              accent="#527345"
              compact
            />
            <IsoLabel
              x={3.6}
              y={1.65}
              z={9.0}
              text="景觀四人木屋"
              selected={isRoomSelected('景觀四人木屋')}
              accent="#527345"
              compact
            />

            {/* Side Viewing Deck & Owner's House (with Option B shifted east stairs!) */}
            <g pointerEvents="none">
              <IsoBox
                x={11.4}
                y={0.0}
                z={6.4}
                w={4.3}
                h={2.9}
                d={3.6}
                topFill="url(#iso-checker-deck)"
                frontFill="#cf9254"
                sideFill="#b2783d"
                stroke="#543b22"
                strokeWidth={1.1}
              />
              {/* Shifted Option B open stairs to east of Owner's House */}
              <polygon
                points={pts([
                  [14.7, 2.9, 5.1],
                  [15.6, 2.9, 5.1],
                  [15.6, 0.0, 7.9],
                  [14.7, 0.0, 7.9],
                ])}
                fill="#b87d44"
                stroke="#5c3a1a"
                strokeWidth="1"
              />
              <IsoUmbrella x={10.5} y={2.95} z={6.7} />
              <IsoUmbrella x={12.4} y={2.95} z={6.5} />
            </g>

            {/* 9. Tier 1 Curved Stone Retaining Wall (Signboard Rear) + Valley Fence */}
            <polygon points={TIER1_WALL.front} fill="url(#iso-stone)" stroke="#5c4c3a" strokeWidth="1" />
            <polygon points={TIER1_WALL.cap} fill="#d6cbb9" stroke="#6f5e4b" strokeWidth="0.9" />

            {/* Lower South Green Valley Hillside (NO wall below entrance road!) */}
            <polygon
              points={pts([
                [-20.5, -0.5, 9.2],
                [-8.0, -1.6, 12.8],
                [8.5, -2.6, 13.8],
                [18.5, -2.5, 9.0],
                [26.0, -3.4, 14.5],
                [-22.0, -3.4, 16.5],
              ])}
              fill="url(#iso-grass-low)"
            />

            {/* Winding Access Road (Ends at Entrance Signboard -> curves up west hairpin to Upper Parking!) */}
            <path
              d={polylinePath([
                [8.2, -2.05, 12.25],
                [2.0, -1.45, 12.45],
                [-6.5, -0.7, 11.75],
                [-14.2, -0.05, 8.8],
                [-20.2, 1.4, 3.0],
                [-20.6, 2.98, -3.2],
                [-16.8, 3.02, -5.8],
              ])}
              fill="none"
              stroke="#ded7c8"
              strokeWidth="28"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={polylinePath([
                [8.2, -2.05, 12.25],
                [2.0, -1.45, 12.45],
                [-6.5, -0.7, 11.75],
                [-14.2, -0.05, 8.8],
                [-20.2, 1.4, 3.0],
                [-20.6, 2.98, -3.2],
                [-16.8, 3.02, -5.8],
              ])}
              fill="none"
              stroke="#b7ae9c"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />

            {/* Authentic Dark Walnut Entrance Signboard + Mini Blue Plaque */}
            <g transform={`translate(${signX.toFixed(1)}, ${signY.toFixed(1)})`} pointerEvents="none">
              <line x1="-22" y1="6" x2="-22" y2="20" stroke="#3e2212" strokeWidth="3.5" />
              <line x1="22" y1="6" x2="22" y2="20" stroke="#3e2212" strokeWidth="3.5" />
              <rect x="-34" y="-12" width="68" height="22" rx="3" fill="#522f1a" stroke="#d4aa6a" strokeWidth="1.2" />
              <rect x="-29" y="-8" width="11" height="14" rx="1.5" fill="#f8f4ec" />
              <text x="5" y="1" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="800">
                侑德園・侑德心悅
              </text>
              <rect x="38" y="-2" width="10" height="12" rx="1.5" fill="#1e5fa8" stroke="#ffffff" strokeWidth="1" />
            </g>

            {/* 10. Crisp Interactive Parking P Badges & Cooking Utensils Marker */}
            {[
              { id: 'parking-main' as const, x: pMainX, y: pMainY, cap: '10', label: '上層主停車場（10車）' },
              { id: 'parking-lower' as const, x: pLowerX, y: pLowerY, cap: '2', label: '下層木屋停車場（2車）' },
              { id: 'parking-rear' as const, x: pRearX, y: pRearY, cap: '2', label: '後方 3F 停車場（2車）' },
            ].map((p) => {
              const sel = selectedParkingId === p.id;
              return (
                <g
                  key={p.id}
                  className="guide-2d-clickable"
                  transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`}
                  role="button"
                  tabIndex={0}
                  aria-label={p.label}
                  onClick={() => triggerParking(p.id)}
                  onKeyDown={(e) => e.key === 'Enter' && triggerParking(p.id)}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="15"
                    fill={sel ? '#00b8ad' : '#1d63b8'}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <text x="0" y="5" textAnchor="middle" fill="#ffffff" fontSize="13.5" fontWeight="900">
                    P
                  </text>
                  <rect
                    x="7"
                    y="6"
                    width={p.cap.length > 1 ? 20 : 15}
                    height="14"
                    rx="7"
                    fill="#ffffff"
                    stroke={sel ? '#00b8ad' : '#1d63b8'}
                    strokeWidth="1.3"
                  />
                  <text
                    x={p.cap.length > 1 ? 17 : 14.5}
                    y="16"
                    textAnchor="middle"
                    fill={sel ? '#008c84' : '#1d63b8'}
                    fontSize="9.5"
                    fontWeight="800"
                  >
                    {p.cap}
                  </text>
                </g>
              );
            })}

            {/* Cooking Tent Marker */}
            <g
              className="guide-2d-clickable"
              transform={`translate(${cookTentX.toFixed(1)}, ${cookTentY.toFixed(1)})`}
              role="button"
              tabIndex={0}
              aria-label="戶外烹煮區"
              onClick={() => triggerFacility('cook-areas')}
              onKeyDown={(e) => e.key === 'Enter' && triggerFacility('cook-areas')}
            >
              <circle
                cx="0"
                cy="0"
                r="13"
                fill={selectedFacilityId === 'cook-areas' ? '#00b8ad' : '#fffdf9'}
                stroke={selectedFacilityId === 'cook-areas' ? '#ffffff' : '#b45309'}
                strokeWidth="2"
              />
              <g
                transform="translate(-6, -6)"
                color={selectedFacilityId === 'cook-areas' ? '#ffffff' : '#b45309'}
              >
                <Utensils size={12} />
              </g>
            </g>
          </svg>
        </div>
      </div>

      {/* Quick One-Tap Room & Floor Bar (super handy on mobile + rear rooms A1-E1!) */}
      <div className="guide-2d-quickbar">
        <div className="guide-2d-quick-group">
          <div className="guide-2d-quick-title">本館 1F～3F 快速點選（點後排房自動開啟該層剖面）</div>
          <div className="guide-2d-quick-chips">
            {['E', 'F', 'E1', 'C', 'D', 'C1', 'D1', 'A', 'B', 'A1', 'B1'].map((code) => (
              <button
                key={code}
                type="button"
                className={`guide-2d-quick-chip ${isRoomSelected(code) ? 'is-selected' : ''}`}
                onClick={() => triggerRoom(code)}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div className="guide-2d-quick-group">
          <div className="guide-2d-quick-title">侑德園獨棟＆設施</div>
          <div className="guide-2d-quick-chips">
            {['獨棟別墅', '獨棟木屋', '景觀四人兩房木屋', '景觀四人木屋'].map((code) => (
              <button
                key={code}
                type="button"
                className={`guide-2d-quick-chip ${isRoomSelected(code) ? 'is-selected' : ''}`}
                onClick={() => triggerRoom(code)}
              >
                {code}
              </button>
            ))}
            <button
              type="button"
              className={`guide-2d-quick-chip ${selectedFacilityId === 'dining' ? 'is-selected' : ''}`}
              onClick={() => triggerFacility('dining')}
            >
              餐廳
            </button>
            <button
              type="button"
              className={`guide-2d-quick-chip ${selectedFacilityId === 'deck' ? 'is-selected' : ''}`}
              onClick={() => triggerFacility('deck')}
            >
              大觀景台
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
