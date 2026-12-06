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

export interface LodgeFloorSpec {
  floor: '1F' | '2F' | '3F';
  accessBadge: string;
  accessDetail: string;
  nearbyParkingId: ParkingSpotId;
  frontRooms: Array<{
    code: string;
    x: number;
    y: number;
    w: number;
    h: number;
    sub: string;
  }>;
  rearRooms: Array<{
    code: string;
    x: number;
    y: number;
    w: number;
    h: number;
    sub: string;
  }>;
  connectingPairs: Array<{ x: number; y: number; label: string }>;
}

/** Full overview architectural canvas (compact aspect ratio ~1.71:1 for clean mobile framing) */
export const FULL_SITEPLAN_VIEWBOX: ViewBoxRect = {
  x: 0,
  y: 0,
  w: 960,
  h: 560,
};

/**
 * Main Lodge architectural interior floor partitions inside outer footprint (x=448..616, y=184..304).
 * Front row (south, +Y) faces 180° valley view; Rear row (north, -Y) faces serene mountain forest.
 */
export const LODGE_FLOOR_PLANS: Record<'1F' | '2F' | '3F', LodgeFloorSpec> = {
  '1F': {
    floor: '1F',
    accessBadge: '免爬樓梯',
    accessDetail: '1F 前庭大廳平緩進出，長輩與推車最友善',
    nearbyParkingId: 'parking-main',
    rearRooms: [
      { code: 'A1', x: 454, y: 190, w: 74, h: 48, sub: '2人靜謐' },
      { code: 'B1', x: 536, y: 190, w: 74, h: 48, sub: '2人友善' },
    ],
    frontRooms: [
      { code: 'A', x: 454, y: 246, w: 74, h: 52, sub: '4人山景' },
      { code: 'B', x: 536, y: 246, w: 74, h: 52, sub: '4人山景' },
    ],
    connectingPairs: [
      { x: 491, y: 242, label: 'A ⇄ A1' },
      { x: 573, y: 242, label: 'B ⇄ B1' },
    ],
  },
  '2F': {
    floor: '2F',
    accessBadge: '後方 2F 空橋',
    accessDetail: '可走後方 2F 連通空橋直達客房走廊',
    nearbyParkingId: 'parking-main',
    rearRooms: [
      { code: 'C1', x: 454, y: 190, w: 74, h: 48, sub: '2人樹林' },
      { code: 'D1', x: 536, y: 190, w: 74, h: 48, sub: '2人原木' },
    ],
    frontRooms: [
      { code: 'C', x: 454, y: 246, w: 74, h: 52, sub: '4人山景' },
      { code: 'D', x: 536, y: 246, w: 74, h: 52, sub: '4人山景' },
    ],
    connectingPairs: [
      { x: 491, y: 242, label: 'C ⇄ C1' },
      { x: 573, y: 242, label: 'D ⇄ D1' },
    ],
  },
  '3F': {
    floor: '3F',
    accessBadge: '後方 3F 停車直達',
    accessDetail: '後方高處小平台停車，走空橋直達 3F 制高點雲海視野',
    nearbyParkingId: 'parking-rear',
    rearRooms: [
      { code: 'E1', x: 478, y: 190, w: 108, h: 48, sub: '2人靜謐樹林' },
    ],
    frontRooms: [
      { code: 'E', x: 454, y: 246, w: 74, h: 52, sub: '4人雲海' },
      { code: 'F', x: 536, y: 246, w: 74, h: 52, sub: '4~5人陽台' },
    ],
    connectingPairs: [{ x: 496, y: 242, label: 'E ⇄ E1' }],
  },
};

/** 6 outdoor cooking & tea areas distributed across the hillside campus */
export const COOKING_SPOT_MARKERS: CookingSpotMarker[] = [
  { id: 'cook-villa', label: '別墅專屬烹煮區', x: 299, y: 294 },
  { id: 'cook-upper-cabin', label: '獨棟木屋泡茶區', x: 394, y: 292 },
  { id: 'cook-tent', label: '本館東側帳棚烹煮區', x: 668, y: 274 },
  { id: 'cook-dining', label: '餐廳棚下烹煮區', x: 834, y: 300 },
  { id: 'cook-lower-left', label: '景觀兩房木屋庭園區', x: 410, y: 444 },
  { id: 'cook-lower-right', label: '景觀木屋庭園烹煮區', x: 556, y: 444 },
];

/** Gentle local focus viewBoxes: zooms in for clarity while preserving nearby landmarks & recommended parking */
export const SPOT_FOCUS_VIEWBOXES: Record<string, ViewBoxRect> = {
  // Main Lodge 1F & 2F (frames Upper Main Parking + Main Lodge + Viewing Deck)
  'room-a': { x: 80, y: 115, w: 620, h: 362 },
  'room-a1': { x: 80, y: 115, w: 620, h: 362 },
  'room-b': { x: 80, y: 115, w: 620, h: 362 },
  'room-b1': { x: 80, y: 115, w: 620, h: 362 },
  'room-c': { x: 80, y: 105, w: 620, h: 362 },
  'room-c1': { x: 80, y: 105, w: 620, h: 362 },
  'room-d': { x: 80, y: 105, w: 620, h: 362 },
  'room-d1': { x: 80, y: 105, w: 620, h: 362 },

  // Main Lodge 3F (frames Main Lodge + Rear 3F Parking & Skybridge)
  'room-e': { x: 280, y: 36, w: 580, h: 338 },
  'room-e1': { x: 280, y: 36, w: 580, h: 338 },
  'room-f': { x: 280, y: 36, w: 580, h: 338 },

  // Upper Detached Units (frames Upper Main Parking + Villa + Upper Cabin + Main Lodge edge)
  'room-villa-10': { x: 46, y: 120, w: 540, h: 315 },
  'room-cabin-24': { x: 70, y: 120, w: 550, h: 321 },

  // Lower View Cabins (frames Lower Parking + Stairs + Grand Deck + Lower Cabins + Valley)
  'room-cabin-4-2r': { x: 118, y: 224, w: 560, h: 327 },
  'room-cabin-view-4': { x: 148, y: 224, w: 560, h: 327 },

  // Public Facilities
  dining: { x: 390, y: 95, w: 540, h: 315 },
  deck: { x: 185, y: 165, w: 580, h: 338 },
  'cook-areas': { x: 60, y: 120, w: 860, h: 410 },

  // Parking Lots
  'parking-main': { x: 28, y: 105, w: 520, h: 303 },
  'parking-lower': { x: 75, y: 235, w: 520, h: 303 },
  'parking-rear': { x: 355, y: 20, w: 540, h: 315 },
};

/** Contextual dashed walking routes from recommended parking lot to each room/facility */
export const WALKING_ROUTES: Record<string, WalkingRouteSpec> = {
  'room-a': {
    parkingId: 'parking-main',
    points: [
      [188, 286],
      [234, 310],
      [488, 312],
      [488, 300],
    ],
    badge: '上層主停車場 步行約 1 分・免爬樓梯',
  },
  'room-a1': {
    parkingId: 'parking-main',
    points: [
      [188, 286],
      [234, 310],
      [532, 312],
      [532, 300],
    ],
    badge: '上層主停車場 步行約 1 分・1F 平緩進出',
  },
  'room-b': {
    parkingId: 'parking-main',
    points: [
      [188, 286],
      [234, 310],
      [570, 312],
      [570, 300],
    ],
    badge: '上層主停車場 步行約 1 分・免爬樓梯',
  },
  'room-b1': {
    parkingId: 'parking-main',
    points: [
      [188, 286],
      [234, 310],
      [532, 312],
      [532, 300],
    ],
    badge: '上層主停車場 步行約 1 分・無障礙友善',
  },
  'room-c': {
    parkingId: 'parking-main',
    points: [
      [186, 212],
      [228, 168],
      [492, 168],
      [492, 184],
    ],
    badge: '上層主停車場 經後方 2F 空橋直達',
  },
  'room-c1': {
    parkingId: 'parking-main',
    points: [
      [186, 212],
      [228, 168],
      [492, 168],
      [492, 184],
    ],
    badge: '上層主停車場 經後方 2F 空橋直達',
  },
  'room-d': {
    parkingId: 'parking-main',
    points: [
      [186, 212],
      [228, 168],
      [572, 168],
      [572, 184],
    ],
    badge: '上層主停車場 經後方 2F 空橋直達',
  },
  'room-d1': {
    parkingId: 'parking-main',
    points: [
      [186, 212],
      [228, 168],
      [572, 168],
      [572, 184],
    ],
    badge: '上層主停車場 經後方 2F 空橋直達',
  },
  'room-e': {
    parkingId: 'parking-rear',
    points: [
      [708, 96],
      [570, 96],
      [570, 184],
    ],
    badge: '後方 3F 停車場 走空橋直達 3F',
  },
  'room-e1': {
    parkingId: 'parking-rear',
    points: [
      [708, 96],
      [570, 96],
      [570, 184],
    ],
    badge: '後方 3F 停車場 走空橋直達 3F',
  },
  'room-f': {
    parkingId: 'parking-rear',
    points: [
      [708, 96],
      [570, 96],
      [570, 184],
    ],
    badge: '後方 3F 停車場 走空橋直達 3F',
  },
  'room-villa-10': {
    parkingId: 'parking-main',
    points: [
      [196, 266],
      [242, 284],
      [298, 284],
      [298, 274],
    ],
    badge: '上層主停車場 步行約 20 秒・緊鄰車位',
  },
  'room-cabin-24': {
    parkingId: 'parking-main',
    points: [
      [196, 276],
      [240, 304],
      [394, 304],
      [394, 276],
    ],
    badge: '上層主停車場 步行約 40 秒・平緩步道',
  },
  'room-cabin-4-2r': {
    parkingId: 'parking-lower',
    points: [
      [278, 388],
      [338, 398],
      [374, 398],
    ],
    badge: '下層木屋停車場 步行約 20 秒・卸行李最近',
  },
  'room-cabin-view-4': {
    parkingId: 'parking-lower',
    points: [
      [278, 398],
      [346, 444],
      [540, 444],
      [540, 434],
    ],
    badge: '下層木屋停車場 步行約 45 秒・直達木屋',
  },
  dining: {
    parkingId: 'parking-main',
    points: [
      [532, 312],
      [632, 312],
      [718, 266],
      [750, 240],
    ],
    badge: '由本館前步道往東步行約 1 分',
  },
  deck: {
    parkingId: 'parking-main',
    points: [
      [532, 308],
      [532, 326],
      [486, 336],
    ],
    badge: '本館正前方・直賞 180° 山谷雲海',
  },
};

export function pointsToSvgPath(points: Array<[number, number]>): string {
  return points
    .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x} ${y}`)
    .join(' ');
}
