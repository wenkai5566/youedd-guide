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
  /** Full-area highlight rect on the 960x540 Japanese ink-and-watercolor campus map */
  rect: { x: number; y: number; w: number; h: number };
  /** Anchor for the crisp floating callout pill above the Main Lodge */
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

export interface BuildingPolygonHotspot {
  id: string;
  kind: 'room' | 'facility' | 'parking';
  code?: string;
  label: string;
  shortLabel: string;
  /** Exact full-building footprint polygon points in 960x540 SVG space */
  polygon: string;
  labelX: number;
  labelY: number;
}

/** Exact 16:9 vector overlay canvas locked 1:1 to src/assets/youedd-arch-map.webp (1024x576) */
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
    code: '獨棟別墅',
    label: '侑德園・獨棟別墅（8~10人）',
    shortLabel: '獨棟別墅',
    polygon: '286,335 286,289 288,257 378,255 379,289 379,335',
    labelX: 332,
    labelY: 242,
  },
  {
    id: 'room-cabin-24',
    kind: 'room',
    code: '獨棟木屋',
    label: '侑德園・獨棟小木屋（2~4人）',
    shortLabel: '獨棟木屋',
    polygon: '403,326 404,288 407,255 454,255 456,291 456,326',
    labelX: 430,
    labelY: 242,
  },
  {
    id: 'deck',
    kind: 'facility',
    label: '大觀景平台（180° 山谷雲海・下層木屋正上方）',
    shortLabel: '大觀景平台',
    polygon: '401,376 549,376 542,337 405,337',
    labelX: 475,
    labelY: 328,
  },
  {
    id: 'room-cabin-4-2r',
    kind: 'room',
    code: '景觀四人兩房木屋',
    label: '侑德園・景觀四人兩房木屋（大觀景台左下方）',
    shortLabel: '景觀兩房木屋',
    polygon: '383,418 476,418 476,376 385,376',
    labelX: 422,
    labelY: 432,
  },
  {
    id: 'room-cabin-view-4',
    kind: 'room',
    code: '景觀四人木屋',
    label: '侑德園・景觀木屋（大觀景台右下方・2~4人）',
    shortLabel: '景觀四人木屋',
    polygon: '476,418 569,418 565,376 476,376',
    labelX: 528,
    labelY: 432,
  },
  {
    id: 'dining',
    kind: 'facility',
    label: '餐廳（早餐／烹煮區）與棚下區',
    shortLabel: '餐廳・早餐',
    polygon: '774,274 810,294 894,266 898,242 862,230 774,248',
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
  ariaLabel: string;
}> = [
  {
    id: 'parking-main',
    polygon: '36,316 218,334 212,272 56,262',
    pinX: 132,
    pinY: 294,
    cap: '10',
    shortLabel: '上層主停車場',
    ariaLabel: '上層大停車場（約10車位）',
  },
  {
    id: 'parking-lower',
    polygon: '232,414 328,416 332,382 238,376',
    pinX: 282,
    pinY: 396,
    cap: '2',
    shortLabel: '下層木屋停車',
    ariaLabel: '景觀木屋前停車場（約2車位）',
  },
  {
    id: 'parking-rear',
    polygon: '696,204 776,184 764,162 690,180',
    pinX: 734,
    pinY: 182,
    cap: '2',
    shortLabel: '後方高處停車',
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
 * - 3F front band: y=214..247 | 2F front band: y=250..286 | 1F front band: y=289..324
 * - Left wing: x=467..532 | Right wing: x=552..610
 * - Front Valley rooms: solid glowing teal fill covering the entire half-floor facade.
 * - Rear Forest rooms: dashed hatch rear-side overlay + crisp callout pill + 2x2 compass card.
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
    rect: { x: 486, y: 178, w: 104, h: 32 },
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
    rect: { x: 464, y: 244, w: 65, h: 36 },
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
    rect: { x: 555, y: 244, w: 58, h: 36 },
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
    rect: { x: 464, y: 283, w: 65, h: 35 },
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
    rect: { x: 555, y: 283, w: 58, h: 35 },
    calloutX: 542,
    calloutY: 148,
    calloutLabel: '1F 後排右・B1（面樹林）',
    positionLabel: '1F・後排右側（面樹林）',
  },
};

/** 6 outdoor cooking & tea spots — shown ONLY when user selects "戶外烹煮／泡茶區" in Facilities */
export const COOKING_SPOT_MARKERS: CookingSpotMarker[] = [
  { id: 'cook-villa', label: '別墅專屬烹煮區', x: 360, y: 316 },
  { id: 'cook-upper-cabin', label: '獨棟木屋泡茶區', x: 428, y: 316 },
  { id: 'cook-tent', label: '餐廳西側休憩烹煮區', x: 772, y: 274 },
  { id: 'cook-dining', label: '餐廳下方露天烹煮區', x: 832, y: 304 },
  { id: 'cook-lower-left', label: '兩房木屋西側烹煮區', x: 360, y: 392 },
  { id: 'cook-lower-right', label: '景觀木屋東側烹煮區', x: 588, y: 392 },
];

/** Gentle local focus viewBoxes calibrated to the 960x540 hand-painted campus map */
export const SPOT_FOCUS_VIEWBOXES: Record<string, ViewBoxRect> = {
  // Main Lodge rooms linked to Upper Main Parking (A, A1, B, B1, C, D, E, F)
  'room-a': { x: 48, y: 100, w: 690, h: 388 },
  'room-a1': { x: 48, y: 100, w: 690, h: 388 },
  'room-b': { x: 48, y: 100, w: 690, h: 388 },
  'room-b1': { x: 48, y: 100, w: 690, h: 388 },
  'room-c': { x: 48, y: 94, w: 690, h: 388 },
  'room-d': { x: 48, y: 94, w: 690, h: 388 },
  'room-e': { x: 48, y: 88, w: 690, h: 388 },
  'room-f': { x: 48, y: 88, w: 690, h: 388 },

  // Main Lodge rear rooms eligible for Rear High Parking (C1, D1, E1)
  'room-c1': { x: 280, y: 80, w: 560, h: 315 },
  'room-d1': { x: 280, y: 80, w: 560, h: 315 },
  'room-e1': { x: 280, y: 74, w: 560, h: 315 },

  // Upper Detached Units
  'room-villa-10': { x: 14, y: 148, w: 500, h: 281 },
  'room-cabin-24': { x: 44, y: 148, w: 510, h: 287 },

  // Lower View Cabins directly under Grand Viewing Deck
  'room-cabin-4-2r': { x: 184, y: 218, w: 470, h: 264 },
  'room-cabin-view-4': { x: 210, y: 218, w: 480, h: 270 },

  // Public Facilities
  dining: { x: 430, y: 112, w: 520, h: 292 },
  deck: { x: 215, y: 186, w: 530, h: 298 },
  'cook-areas': { x: 70, y: 116, w: 820, h: 461 },

  // Parking Lots
  'parking-main': { x: 0, y: 154, w: 460, h: 259 },
  'parking-lower': { x: 140, y: 230, w: 460, h: 259 },
  'parking-rear': { x: 410, y: 74, w: 500, h: 281 },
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
    badge: '後方高處停車場（E1／C1／D1 適用）經後方通往 2F',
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
    badge: '後方高處停車場（E1／C1／D1 適用）經後方通往 2F',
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
    badge: '後方高處停車場（E1／C1／D1 適用）走空橋直達 3F',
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
