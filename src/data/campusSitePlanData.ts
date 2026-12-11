import type { ParkingSpotId } from './campusGuideData';

export interface ViewBoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WalkingRouteSpec {
  parkingId: ParkingSpotId;
  points: Array<[number, number]>;
  badge: string;
}

export interface CookingSpotMarker {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface LodgeRoomHighlightSpec {
  code: string;
  floor: '1F' | '2F' | '3F';
  row: 'front' | 'rear';
  side: 'left' | 'right' | 'center';
  /** Exact floor half-wing rect on the 960x540 map */
  rect: { x: number; y: number; w: number; h: number };
  /** For rear forest rooms: anchor behind the Main Lodge north roof edge facing the forest */
  rearAnchor?: { x: number; y: number };
  /** Anchor for callout reference */
  calloutX: number;
  calloutY: number;
  /** Concise position description e.g. "2F 後排左・C1（面樹林）" */
  calloutLabel: string;
  /** Short human-readable position badge for detail header */
  positionLabel: string;
}

export interface LodgeFloorRowSpec {
  floor: '3F' | '2F' | '1F';
  accessShort: string;
  frontRooms: Array<{ code: string; capLabel: string; sub: string }>;
  rearRooms: Array<{ code: string; capLabel: string; sub: string }>;
  connectingCodes: Array<[string, string]>;
}

export type MapPinIconKind = 'lodge' | 'cabin' | 'deck' | 'dining';

export interface BuildingPolygonHotspot {
  id: string;
  kind: 'room' | 'facility' | 'parking';
  icon: MapPinIconKind;
  code?: string;
  label: string;
  shortLabel: string;
  /** Editorial hover card eyebrow (e.g. "上層獨棟") */
  hoverEyebrow: string;
  /** Editorial hover card concise summary (e.g. "8–10 人 · 平日 $8,000 起") */
  hoverSub: string;
  /** Exact full-building footprint polygon points in 960x540 SVG space */
  polygon: string;
  /** Clean beacon & idle icon pin center inside the building footprint */
  beaconX: number;
  beaconY: number;
  labelX: number;
  labelY: number;
}

/** Exact 16:9 vector overlay canvas locked 1:1 to src/assets/youedd-arch-map.jpg (2720x1530) */
export const FULL_SITEPLAN_VIEWBOX: ViewBoxRect = {
  x: 0,
  y: 0,
  w: 960,
  h: 540,
};

/**
 * Full-building polygon hotspots calibrated pixel-accurately to the hand-painted
 * Japanese pen-and-watercolor Lalashan Youedd campus illustration.
 * Note: Grand Viewing Deck sits directly atop the twin lower cedar view cabins (left & right).
 */
export const BUILDING_HOTSPOTS: BuildingPolygonHotspot[] = [
  {
    id: 'room-villa-10',
    kind: 'room',
    icon: 'cabin',
    code: '獨棟別墅',
    label: '侑德園・獨棟別墅（8~10人）',
    shortLabel: '獨棟別墅',
    hoverEyebrow: '侑德園・上層獨棟',
    hoverSub: '8–10 人包棟 · 平日 $8,000 起',
    polygon: '286,335 286,289 288,257 378,255 379,289 379,335',
    beaconX: 332,
    beaconY: 292,
    labelX: 332,
    labelY: 242,
  },
  {
    id: 'room-cabin-24',
    kind: 'room',
    icon: 'cabin',
    code: '獨棟木屋',
    label: '侑德園・獨棟小木屋（2~4人）',
    shortLabel: '獨棟小木屋',
    hoverEyebrow: '侑德園・上層獨棟',
    hoverSub: '2–4 人 · 獨立庭園與烹煮區',
    polygon: '403,326 404,288 407,255 454,255 456,291 456,326',
    beaconX: 430,
    beaconY: 290,
    labelX: 430,
    labelY: 242,
  },
  {
    id: 'deck',
    kind: 'facility',
    icon: 'deck',
    label: '大觀景平台（180° 山谷雲海・下層木屋正上方）',
    shortLabel: '大觀景平台',
    hoverEyebrow: '公共設施',
    hoverSub: '180° 山谷雲海・露天觀景座區',
    polygon: '401,376 549,376 542,337 405,337',
    beaconX: 475,
    beaconY: 356,
    labelX: 475,
    labelY: 328,
  },
  {
    id: 'room-cabin-4-2r',
    kind: 'room',
    icon: 'cabin',
    code: '景觀四人兩房木屋',
    label: '侑德園・景觀四人兩房木屋（大觀景台左下方）',
    shortLabel: '景觀四人兩房木屋',
    hoverEyebrow: '侑德園・下層景觀',
    hoverSub: '4–5 人 · 兩間獨立臥室',
    polygon: '383,418 476,418 476,376 385,376',
    beaconX: 430,
    beaconY: 397,
    labelX: 422,
    labelY: 432,
  },
  {
    id: 'room-cabin-view-4',
    kind: 'room',
    icon: 'cabin',
    code: '景觀四人木屋',
    label: '侑德園・景觀木屋（大觀景台右下方・2~4人）',
    shortLabel: '景觀四人木屋',
    hoverEyebrow: '侑德園・下層景觀',
    hoverSub: '2–4 人 · 無遮蔽山谷視野',
    polygon: '476,418 569,418 565,376 476,376',
    beaconX: 522,
    beaconY: 397,
    labelX: 528,
    labelY: 432,
  },
  {
    id: 'dining',
    kind: 'facility',
    icon: 'dining',
    label: '餐廳（早餐／烹煮區）與棚下區',
    shortLabel: '餐廳・早餐與烹煮區',
    hoverEyebrow: '公共設施',
    hoverSub: '中西式早餐 · 室內外自炊聚餐',
    polygon: '774,274 810,294 894,266 898,242 862,230 774,248',
    beaconX: 836,
    beaconY: 258,
    labelX: 836,
    labelY: 217,
  },
];

/** Three free parking pads calibrated pixel-accurately to the hand-painted campus map */
export const PARKING_MAP_PADS: Array<{
  id: ParkingSpotId;
  polygon: string;
  pinX: number;
  pinY: number;
  cap: string;
  shortLabel: string;
  hoverSub: string;
  ariaLabel: string;
}> = [
  {
    id: 'parking-main',
    polygon: '36,316 218,334 212,272 56,262',
    pinX: 132,
    pinY: 294,
    cap: '10',
    shortLabel: '上層大停車場',
    hoverSub: '約 10 車位 · 獨棟與本館多數房型',
    ariaLabel: '上層大停車場（約10車位）',
  },
  {
    id: 'parking-lower',
    polygon: '232,414 328,416 332,382 238,376',
    pinX: 282,
    pinY: 396,
    cap: '2',
    shortLabel: '景觀木屋前停車場',
    hoverSub: '約 2 車位 · 下層景觀木屋最近',
    ariaLabel: '景觀木屋前停車場（約2車位）',
  },
  {
    id: 'parking-rear',
    polygon: '696,204 776,184 764,162 690,180',
    pinX: 734,
    pinY: 182,
    cap: '2',
    shortLabel: '後方高處小平台停車場',
    hoverSub: '約 2 車位 · 適用 E1、C1、D1',
    ariaLabel: '後方高處小平台停車場（約2車位，適用 E1、C1、D1）',
  },
];

/** Exact outer Main Lodge silhouette polygon (modern 3-story building) */
export const MAIN_LODGE_OUTLINE_POLYGON =
  '465,326 465,200 461,174 597,174 613,200 613,326';

/**
 * All 3 floors of Main Lodge rendered together with ZERO manual floor switching.
 * Aligned strictly by Front Valley (left -> right) and Rear Forest (left -> right).
 */
export const LODGE_ALL_FLOORS: LodgeFloorRowSpec[] = [
  {
    floor: '3F',
    accessShort: '最高層視野',
    frontRooms: [
      { code: 'E', capLabel: '4人', sub: '左・雲海' },
      { code: 'F', capLabel: '4~5人', sub: '右・陽台' },
    ],
    rearRooms: [{ code: 'E1', capLabel: '2人', sub: '中・樹林' }],
    connectingCodes: [['E', 'E1']],
  },
  {
    floor: '2F',
    accessShort: '景觀中層',
    frontRooms: [
      { code: 'C', capLabel: '4人', sub: '左・山景' },
      { code: 'D', capLabel: '4人', sub: '右・山景' },
    ],
    rearRooms: [
      { code: 'C1', capLabel: '2人', sub: '左・樹林' },
      { code: 'D1', capLabel: '2人', sub: '右・原木' },
    ],
    connectingCodes: [
      ['C', 'C1'],
      ['D', 'D1'],
    ],
  },
  {
    floor: '1F',
    accessShort: '免爬樓梯',
    frontRooms: [
      { code: 'A', capLabel: '4人', sub: '左・山景' },
      { code: 'B', capLabel: '4人', sub: '右・山景' },
    ],
    rearRooms: [
      { code: 'A1', capLabel: '2人', sub: '左・靜謐' },
      { code: 'B1', capLabel: '2人', sub: '右・友善' },
    ],
    connectingCodes: [
      ['A', 'A1'],
      ['B', 'B1'],
    ],
  },
];

/**
 * Exact elevation highlight zones for all 11 Main Lodge rooms on the 960x540 map:
 * - Front Valley rooms: illuminated front window bay + downward valley sightline fan.
 * - Rear Forest rooms: subtle X-ray floor level outline + curved depth link to rearAnchor behind the north roof edge + upward forest sightline fan.
 */
export const LODGE_ROOM_HIGHLIGHTS: Record<string, LodgeRoomHighlightSpec> = {
  // 3F
  E: {
    code: 'E',
    floor: '3F',
    row: 'front',
    side: 'left',
    rect: { x: 468, y: 214, w: 64, h: 33 },
    calloutX: 538,
    calloutY: 148,
    calloutLabel: '3F 前排左・E（面山谷）',
    positionLabel: '3F・前排左側（面山谷）',
  },
  F: {
    code: 'F',
    floor: '3F',
    row: 'front',
    side: 'right',
    rect: { x: 552, y: 214, w: 58, h: 33 },
    calloutX: 542,
    calloutY: 148,
    calloutLabel: '3F 前排右・F（面山谷）',
    positionLabel: '3F・前排右側（面山谷）',
  },
  E1: {
    code: 'E1',
    floor: '3F',
    row: 'rear',
    side: 'center',
    rect: { x: 486, y: 214, w: 104, h: 33 },
    rearAnchor: { x: 538, y: 152 },
    calloutX: 538,
    calloutY: 144,
    calloutLabel: '3F 後排中・E1（面樹林）',
    positionLabel: '3F・後排中央（面樹林）',
  },

  // 2F
  C: {
    code: 'C',
    floor: '2F',
    row: 'front',
    side: 'left',
    rect: { x: 467, y: 250, w: 65, h: 36 },
    calloutX: 538,
    calloutY: 148,
    calloutLabel: '2F 前排左・C（面山谷）',
    positionLabel: '2F・前排左側（面山谷）',
  },
  D: {
    code: 'D',
    floor: '2F',
    row: 'front',
    side: 'right',
    rect: { x: 552, y: 250, w: 58, h: 36 },
    calloutX: 542,
    calloutY: 148,
    calloutLabel: '2F 前排右・D（面山谷）',
    positionLabel: '2F・前排右側（面山谷）',
  },
  C1: {
    code: 'C1',
    floor: '2F',
    row: 'rear',
    side: 'left',
    rect: { x: 467, y: 250, w: 65, h: 36 },
    rearAnchor: { x: 492, y: 154 },
    calloutX: 538,
    calloutY: 148,
    calloutLabel: '2F 後排左・C1（面樹林）',
    positionLabel: '2F・後排左側（面樹林）',
  },
  D1: {
    code: 'D1',
    floor: '2F',
    row: 'rear',
    side: 'right',
    rect: { x: 552, y: 250, w: 58, h: 36 },
    rearAnchor: { x: 584, y: 154 },
    calloutX: 542,
    calloutY: 148,
    calloutLabel: '2F 後排右・D1（面樹林）',
    positionLabel: '2F・後排右側（面樹林）',
  },

  // 1F
  A: {
    code: 'A',
    floor: '1F',
    row: 'front',
    side: 'left',
    rect: { x: 468, y: 289, w: 64, h: 35 },
    calloutX: 538,
    calloutY: 148,
    calloutLabel: '1F 前排左・A（面山谷）',
    positionLabel: '1F・前排左側（面山谷）',
  },
  B: {
    code: 'B',
    floor: '1F',
    row: 'front',
    side: 'right',
    rect: { x: 552, y: 289, w: 58, h: 35 },
    calloutX: 542,
    calloutY: 148,
    calloutLabel: '1F 前排右・B（面山谷）',
    positionLabel: '1F・前排右側（面山谷）',
  },
  A1: {
    code: 'A1',
    floor: '1F',
    row: 'rear',
    side: 'left',
    rect: { x: 468, y: 289, w: 64, h: 35 },
    rearAnchor: { x: 492, y: 158 },
    calloutX: 538,
    calloutY: 148,
    calloutLabel: '1F 後排左・A1（面樹林）',
    positionLabel: '1F・後排左側（面樹林）',
  },
  B1: {
    code: 'B1',
    floor: '1F',
    row: 'rear',
    side: 'right',
    rect: { x: 552, y: 289, w: 58, h: 35 },
    rearAnchor: { x: 584, y: 158 },
    calloutX: 542,
    calloutY: 148,
    calloutLabel: '1F 後排右・B1（面樹林）',
    positionLabel: '1F・後排右側（面樹林）',
  },
};

/** 6 outdoor cooking & tea spots — shown ONLY when user selects "園區戶外烹煮／泡茶區" in Facilities */
export const COOKING_SPOT_MARKERS: CookingSpotMarker[] = [
  { id: 'cook-villa', label: '別墅專屬烹煮區', x: 360, y: 316 },
  { id: 'cook-upper-cabin', label: '獨棟木屋泡茶區', x: 428, y: 316 },
  { id: 'cook-tent', label: '餐廳西側休憩烹煮區', x: 772, y: 274 },
  { id: 'cook-dining', label: '餐廳下方露天烹煮區', x: 832, y: 304 },
  { id: 'cook-lower-left', label: '兩房木屋西側烹煮區', x: 360, y: 392 },
  { id: 'cook-lower-right', label: '景觀木屋東側烹煮區', x: 588, y: 392 },
];

/** Gentle focus viewBoxes centered cleanly on each building/spot (max ~1.5x zoom to preserve crisp illustration lines) */
export const SPOT_FOCUS_VIEWBOXES: Record<string, ViewBoxRect> = {
  // Main Lodge front rooms centered cleanly on the 3-story building (x ≈ 538)
  'room-a': { x: 190, y: 76, w: 680, h: 382.5 },
  'room-b': { x: 190, y: 76, w: 680, h: 382.5 },
  'room-c': { x: 190, y: 72, w: 680, h: 382.5 },
  'room-d': { x: 190, y: 72, w: 680, h: 382.5 },
  'room-e': { x: 190, y: 66, w: 680, h: 382.5 },
  'room-f': { x: 190, y: 66, w: 680, h: 382.5 },

  // Main Lodge rear rooms centered on the north roof edge & forest sightline
  'room-a1': { x: 190, y: 52, w: 680, h: 382.5 },
  'room-b1': { x: 190, y: 52, w: 680, h: 382.5 },
  'room-c1': { x: 190, y: 46, w: 680, h: 382.5 },
  'room-d1': { x: 190, y: 46, w: 680, h: 382.5 },
  'room-e1': { x: 190, y: 46, w: 680, h: 382.5 },

  // Upper Detached Units
  'room-villa-10': { x: 36, y: 98, w: 620, h: 348.75 },
  'room-cabin-24': { x: 120, y: 98, w: 620, h: 348.75 },

  // Lower View Cabins directly under Grand Viewing Deck
  'room-cabin-4-2r': { x: 120, y: 152, w: 620, h: 348.75 },
  'room-cabin-view-4': { x: 204, y: 152, w: 620, h: 348.75 },

  // Public Facilities
  dining: { x: 300, y: 82, w: 660, h: 371.25 },
  deck: { x: 150, y: 126, w: 660, h: 371.25 },
  'cook-areas': { x: 40, y: 76, w: 880, h: 495 },

  // Parking Lots (shown when user selects a parking spot or clicks 建議停車)
  'parking-main': { x: 0, y: 112, w: 640, h: 360 },
  'parking-lower': { x: 80, y: 164, w: 640, h: 360 },
  'parking-rear': { x: 300, y: 52, w: 660, h: 371.25 },
};

/** Contextual dashed walking routes tracing the real upper walkway, open wooden stairs & rear path */
export const WALKING_ROUTES: Record<string, WalkingRouteSpec> = {
  'room-a': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [500, 338],
      [500, 324],
    ],
    badge: '上層主停車場 步行約 1 分・1F 免爬樓梯',
  },
  'room-a1': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [538, 338],
      [538, 324],
    ],
    badge: '上層主停車場 步行約 1 分・1F 平緩進出',
  },
  'room-b': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [580, 338],
      [580, 324],
    ],
    badge: '上層主停車場 步行約 1 分・1F 免爬樓梯',
  },
  'room-b1': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [538, 338],
      [538, 324],
    ],
    badge: '上層主停車場 步行約 1 分・無障礙友善',
  },
  'room-c': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [538, 338],
      [538, 324],
    ],
    badge: '上層主停車場 步行至本館 2F',
  },
  'room-c1': {
    parkingId: 'parking-rear',
    points: [
      [720, 184],
      [648, 198],
      [612, 214],
      [612, 248],
      [528, 258],
    ],
    badge: '後方高處停車 經後方往 2F（E1/C1/D1）',
  },
  'room-d': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [538, 338],
      [538, 324],
    ],
    badge: '上層主停車場 步行至本館 2F',
  },
  'room-d1': {
    parkingId: 'parking-rear',
    points: [
      [720, 184],
      [648, 198],
      [612, 214],
      [612, 258],
    ],
    badge: '後方高處停車 經後方往 2F（E1/C1/D1）',
  },
  'room-e': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [538, 338],
      [538, 324],
    ],
    badge: '上層主停車場 步行至本館 3F',
  },
  'room-e1': {
    parkingId: 'parking-rear',
    points: [
      [720, 184],
      [648, 194],
      [594, 198],
    ],
    badge: '後方高處停車 走空橋往 3F（E1/C1/D1）',
  },
  'room-f': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [252, 338],
      [538, 338],
      [538, 324],
    ],
    badge: '上層主停車場 步行至本館 3F',
  },
  'room-villa-10': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [246, 336],
      [332, 336],
      [332, 326],
    ],
    badge: '上層主停車場 步行約 20 秒・緊鄰車位',
  },
  'room-cabin-24': {
    parkingId: 'parking-main',
    points: [
      [146, 304],
      [246, 336],
      [430, 336],
      [430, 324],
    ],
    badge: '上層主停車場 步行約 40 秒・平緩步道',
  },
  'room-cabin-4-2r': {
    parkingId: 'parking-lower',
    points: [
      [296, 398],
      [352, 404],
      [386, 404],
    ],
    badge: '下層木屋停車場 步行約 15 秒・西側門直入',
  },
  'room-cabin-view-4': {
    parkingId: 'parking-lower',
    points: [
      [296, 402],
      [360, 424],
      [576, 424],
      [576, 402],
    ],
    badge: '下層木屋停車場 步行約 40 秒・東側門直入',
  },
  dining: {
    parkingId: 'parking-main',
    points: [
      [584, 334],
      [690, 326],
      [774, 282],
    ],
    badge: '由本館前步道往東經過樹林步行約 1 分',
  },
  deck: {
    parkingId: 'parking-main',
    points: [
      [538, 328],
      [538, 344],
      [475, 352],
    ],
    badge: '本館正前方・直賞 180° 山谷雲海',
  },
};

export function pointsToSvgPath(points: Array<[number, number]>): string {
  return points
    .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`)
    .join(' ');
}
