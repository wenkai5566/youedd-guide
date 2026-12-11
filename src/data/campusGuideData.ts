import { OFFICIAL_FACILITY_MEDIA, OFFICIAL_ROOM_MEDIA } from './officialMedia';

export type BuildingZone = 'xinyue' | 'youde';

export type RoomCategory =
  | 'lodge_4'
  | 'lodge_2'
  | 'villa'
  | 'cabin';

export type HighlightZoneId =
  | 'all'
  | 'lodge-3F'
  | 'lodge-2F'
  | 'lodge-1F'
  | 'upper-cabins'
  | 'lower-cabins'
  | 'dining-cook';

export type ParkingSpotId = 'parking-lower' | 'parking-main' | 'parking-rear';

export interface RateTier {
  label: string;
  standardRate: number;
  weekendRate: number;
}

export interface GuestRoom {
  id: string;
  code: string;
  name: string;
  building: BuildingZone;
  floorLabel: string;
  roomType: string;
  category: RoomCategory;
  zoneId: HighlightZoneId;
  standardCapacity: number;
  maxCapacity: number;
  standardRate: number;
  weekendRate: number;
  rateTiers?: RateTier[];
  connectingRoomCode?: string;
  nearbyParkingId: ParkingSpotId;
  highlights: string[];
  description: string;
  officialUrl?: string;
  photos?: string[];
}

export interface ParkingSpotInfo {
  id: ParkingSpotId;
  title: string;
  shortTitle: string;
  capacity: number;
  detail: string;
  bestFor: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface FacilityInfo {
  id: string;
  title: string;
  badge: string;
  detail: string;
  highlights: string[];
  zoneId: HighlightZoneId;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  officialUrl?: string;
  photos?: string[];
}

export const PROPERTY_INFO = {
  brandName: '侑德心悅 ＆ 侑德園',
  shortName: '侑德園區導覽',
  tagline: '拉拉山・本館套房 ＆ 獨棟木屋',
  checkInTime: '15:00 入住',
  checkOutTime: '11:00 退房',
  breakfastNote: '均附早餐（蛋奶素請先告知）',
  cookingNote: '全區 6 處戶外烹煮／泡茶區',
  parkingSummary: '3 處免費停車（約 14 位）',
};

export const ROOM_CATEGORY_META: Record<
  RoomCategory,
  { label: string; hex: number; cssFill: string; cssText: string; cssSoft: string }
> = {
  lodge_4: {
    label: '本館 4 人山景房',
    hex: 0x1f7a6e,
    cssFill: '#1F7A6E',
    cssText: '#FFFFFF',
    cssSoft: '#E5F3F0',
  },
  lodge_2: {
    label: '本館 2 人套房',
    hex: 0x3b6e9c,
    cssFill: '#3B6E9C',
    cssText: '#FFFFFF',
    cssSoft: '#E8F0F7',
  },
  villa: {
    label: '獨棟包棟別墅',
    hex: 0xb46528,
    cssFill: '#B46528',
    cssText: '#FFFFFF',
    cssSoft: '#F8EDE2',
  },
  cabin: {
    label: '獨棟景觀木屋',
    hex: 0x527345,
    cssFill: '#527345',
    cssText: '#FFFFFF',
    cssSoft: '#EBF2E8',
  },
};

const BASE_GUEST_ROOMS: GuestRoom[] = [
  {
    id: 'room-a',
    code: 'A',
    name: 'A・1F 4人山景房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 4人山景房',
    category: 'lodge_4',
    zoneId: 'lodge-1F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'A1',
    nearbyParkingId: 'parking-main',
    highlights: ['免爬樓梯', '可連通 A1', '含早餐'],
    description: '1F 前排免搬行李上下樓，適合長輩與親子同行。',
  },
  {
    id: 'room-a1',
    code: 'A1',
    name: 'A1・1F 2人房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 2人房',
    category: 'lodge_2',
    zoneId: 'lodge-1F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'A',
    nearbyParkingId: 'parking-main',
    highlights: ['靜謐後排', '可連通 A', '含早餐'],
    description: '1F 後排雙人房，加人限 1 位 5 歲以下不加床。',
  },
  {
    id: 'room-b',
    code: 'B',
    name: 'B・1F 4人山景房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 4人山景房',
    category: 'lodge_4',
    zoneId: 'lodge-1F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'B1',
    nearbyParkingId: 'parking-main',
    highlights: ['免爬樓梯', '可連通 B1', '含早餐'],
    description: '1F 前排右側，開窗見山谷，進出便利。',
  },
  {
    id: 'room-b1',
    code: 'B1',
    name: 'B1・1F 2人房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 2人房',
    category: 'lodge_2',
    zoneId: 'lodge-1F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'B',
    nearbyParkingId: 'parking-main',
    highlights: ['無障礙友善', '可連通 B', '含早餐'],
    description: '1F 平緩動線，友善長輩與嬰兒推車。',
  },
  {
    id: 'room-c',
    code: 'C',
    name: 'C・2F 4人山景房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 4人山景房',
    category: 'lodge_4',
    zoneId: 'lodge-2F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'C1',
    nearbyParkingId: 'parking-main',
    highlights: ['大片觀景窗', '可連通 C1', '含早餐'],
    description: '2F 前排大窗面山谷，採光明亮。',
  },
  {
    id: 'room-c1',
    code: 'C1',
    name: 'C1・2F 2人樹林房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 2人樹林房',
    category: 'lodge_2',
    zoneId: 'lodge-2F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'C',
    nearbyParkingId: 'parking-rear',
    highlights: ['森林窗景', '可連通 C', '含早餐'],
    description: '2F 後排面向山坡樹林，清幽安靜。',
  },
  {
    id: 'room-d',
    code: 'D',
    name: 'D・2F 4人山景房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 4人山景房',
    category: 'lodge_4',
    zoneId: 'lodge-2F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'D1',
    nearbyParkingId: 'parking-main',
    highlights: ['開闊山景', '可連通 D1', '含早餐'],
    description: '2F 前排右側，採光明亮、視野開闊。',
  },
  {
    id: 'room-d1',
    code: 'D1',
    name: 'D1・2F 2人樹林房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 2人樹林房',
    category: 'lodge_2',
    zoneId: 'lodge-2F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'D',
    nearbyParkingId: 'parking-rear',
    highlights: ['原木質感', '可連通 D', '含早餐'],
    description: '2F 後排原木裝潢，窗外即綠意山林。',
  },
  {
    id: 'room-e',
    code: 'E',
    name: 'E・3F 4人山景房',
    building: 'xinyue',
    floorLabel: '3F',
    roomType: '3F 4人山景房',
    category: 'lodge_4',
    zoneId: 'lodge-3F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 5000,
    weekendRate: 6000,
    connectingRoomCode: 'E1',
    nearbyParkingId: 'parking-main',
    highlights: ['3F 制高點', '可連通 E1', '含早餐'],
    description: '最高樓層前排，俯瞰山谷與雲海。',
  },
  {
    id: 'room-e1',
    code: 'E1',
    name: 'E1・3F 2人樹林房',
    building: 'xinyue',
    floorLabel: '3F',
    roomType: '3F 2人樹林房',
    category: 'lodge_2',
    zoneId: 'lodge-3F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 3500,
    weekendRate: 4000,
    connectingRoomCode: 'E',
    nearbyParkingId: 'parking-rear',
    highlights: ['高樓層靜謐', '可連通 E', '含早餐'],
    description: '3F 後排雙人房，清幽不受打擾。',
  },
  {
    id: 'room-f',
    code: 'F',
    name: 'F・3F 4人山景房',
    building: 'xinyue',
    floorLabel: '3F',
    roomType: '3F 4人山景房',
    category: 'lodge_4',
    zoneId: 'lodge-3F',
    standardCapacity: 4,
    maxCapacity: 5,
    standardRate: 5000,
    weekendRate: 6000,
    nearbyParkingId: 'parking-main',
    highlights: ['獨立陽台', '可住至 5 人', '含早餐'],
    description: '3F 景觀陽台房，賞日出雲海與星空首選。',
  },
  {
    id: 'room-villa-10',
    code: '獨棟別墅',
    name: '獨棟別墅',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '獨棟包棟別墅',
    category: 'villa',
    zoneId: 'upper-cabins',
    standardCapacity: 10,
    maxCapacity: 12,
    standardRate: 8000,
    weekendRate: 10000,
    rateTiers: [
      { label: '8 人以下', standardRate: 6000, weekendRate: 10000 },
      { label: '9~10 人', standardRate: 8000, weekendRate: 10000 },
    ],
    nearbyParkingId: 'parking-main',
    highlights: ['整棟包棟', '專屬烹煮區', '含早餐'],
    description: '緊鄰上層停車場，整棟獨立使用，附戶外烹煮與聚會空間。',
  },
  {
    id: 'room-cabin-24',
    code: '獨棟木屋',
    name: '獨棟小木屋',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '獨棟小木屋',
    category: 'cabin',
    zoneId: 'upper-cabins',
    standardCapacity: 2,
    maxCapacity: 5,
    standardRate: 2500,
    weekendRate: 3500,
    rateTiers: [
      { label: '2 人入住', standardRate: 2500, weekendRate: 3500 },
      { label: '4 人入住', standardRate: 3000, weekendRate: 4000 },
    ],
    nearbyParkingId: 'parking-main',
    highlights: ['獨立庭園', '瓦斯爐／泡茶組', '含早餐'],
    description: '原木獨棟空間，附私人庭園與戶外泡茶烹煮區。',
  },
  {
    id: 'room-cabin-4-2r',
    code: '景觀四人兩房木屋',
    name: '景觀四人兩房木屋',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '景觀四人兩房木屋',
    category: 'cabin',
    zoneId: 'lower-cabins',
    standardCapacity: 4,
    maxCapacity: 5,
    standardRate: 3500,
    weekendRate: 4500,
    nearbyParkingId: 'parking-lower',
    highlights: ['兩間獨立臥室', '獨立庭園／啤酒桌', '含早餐'],
    description: '大觀景台左下方，雙臥室互不干擾，附戶外烹煮區。',
  },
  {
    id: 'room-cabin-view-4',
    code: '景觀四人木屋',
    name: '景觀木屋',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '景觀木屋',
    category: 'cabin',
    zoneId: 'lower-cabins',
    standardCapacity: 4,
    maxCapacity: 5,
    standardRate: 3000,
    weekendRate: 4000,
    rateTiers: [
      { label: '2 人入住', standardRate: 2500, weekendRate: 3500 },
      { label: '4 人入住', standardRate: 3000, weekendRate: 4000 },
    ],
    nearbyParkingId: 'parking-lower',
    highlights: ['無遮蔽山谷景', '獨立庭園／烹煮區', '含早餐'],
    description: '大觀景台右下方，直面 180° 山谷雲海。',
  },
];

export const GUEST_ROOMS: GuestRoom[] = BASE_GUEST_ROOMS.map((room) => ({
  ...room,
  ...OFFICIAL_ROOM_MEDIA[room.id],
}));

export const PARKING_SPOTS: ParkingSpotInfo[] = [
  {
    id: 'parking-main',
    title: '上層大停車場',
    shortTitle: '上層大停車場',
    capacity: 10,
    detail: '園區左側主停車場，緊鄰獨棟區，空間寬敞好迴轉。',
    bestFor: '獨棟別墅、獨棟小木屋、本館（A–F、A1、B1）',
    cameraPos: [-25.5, 22.5, 31.0],
    cameraTarget: [-9.5, 3.2, 0.4],
  },
  {
    id: 'parking-lower',
    title: '木屋前停車場',
    shortTitle: '木屋前停車場',
    capacity: 2,
    detail: '下層木屋階梯旁平緩空地，可前後停 2 台，卸行李最近。',
    bestFor: '景觀四人兩房木屋、景觀木屋',
    cameraPos: [-21.5, 19.5, 35.5],
    cameraTarget: [-6.5, 1.8, 5.8],
  },
  {
    id: 'parking-rear',
    title: '後方高處停車場',
    shortTitle: '後方高處停車場',
    capacity: 2,
    detail: '後方斜坡頂端小平台，可通往本館後排客房。',
    bestFor: '本館後排 E1、C1、D1',
    cameraPos: [25.0, 26.5, 21.5],
    cameraTarget: [11.0, 6.8, -6.0],
  },
];

const BASE_PUBLIC_FACILITIES: FacilityInfo[] = [
  {
    id: 'dining',
    title: '餐廳・烹煮區',
    badge: '餐飲',
    detail: '供應每日早餐；其餘時段室內與棚下皆可自炊聚餐。',
    highlights: ['中西式早餐', '可自炊聚餐', '蛋奶素請先告知'],
    zoneId: 'dining-cook',
    cameraPos: [7.5, 22.0, 34.5],
    cameraTarget: [16.0, 3.0, -0.4],
  },
  {
    id: 'deck',
    title: '大觀景平台',
    badge: '觀景',
    detail: '園區中央 180° 觀景露台，適合看雲海、夕陽與星空。',
    highlights: ['180° 山谷視野', '夜間賞星'],
    zoneId: 'lower-cabins',
    cameraPos: [-11.0, 21.5, 37.0],
    cameraTarget: [1.2, 3.0, 4.8],
  },
  {
    id: 'cook-areas',
    title: '戶外烹煮／泡茶區',
    badge: '自炊',
    detail: '全區共 6 處（餐廳旁 2 處、獨棟與景觀木屋各附專屬區）。',
    highlights: ['共 6 處', '適合煮火鍋、泡茶'],
    zoneId: 'dining-cook',
    cameraPos: [-9.5, 24.5, 38.5],
    cameraTarget: [4.2, 3.0, 2.0],
  },
];

export const PUBLIC_FACILITIES: FacilityInfo[] = BASE_PUBLIC_FACILITIES.map((fac) => ({
  ...fac,
  ...OFFICIAL_FACILITY_MEDIA[fac.id],
}));

export const ZONE_TABS: Array<{ id: HighlightZoneId; label: string }> = [
  { id: 'all', label: '全園區' },
  { id: 'lodge-3F', label: '本館 3F' },
  { id: 'lodge-2F', label: '本館 2F' },
  { id: 'lodge-1F', label: '本館 1F' },
  { id: 'upper-cabins', label: '上層木屋' },
  { id: 'lower-cabins', label: '下層木屋' },
  { id: 'dining-cook', label: '餐廳烹煮' },
];

export const ZONE_CAMERA_PRESETS: Record<
  HighlightZoneId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  all: { pos: [-4.8, 16.4, 44.2], target: [2.2, 3.6, 0.8] },
  'lodge-3F': { pos: [-4.5, 19.5, 36.5], target: [4.4, 7.2, 0.0] },
  'lodge-2F': { pos: [-4.8, 18.0, 36.8], target: [4.4, 5.8, 0.0] },
  'lodge-1F': { pos: [-4.8, 16.6, 37.2], target: [4.4, 4.4, 0.2] },
  'upper-cabins': { pos: [-14.2, 16.8, 35.5], target: [-3.8, 3.6, 0.8] },
  'lower-cabins': { pos: [-6.8, 15.8, 38.2], target: [1.0, 2.6, 5.2] },
  'dining-cook': { pos: [9.5, 17.5, 37.0], target: [16.4, 3.2, -0.4] },
};

/**
 * Exact 3D world centers of all 15 rooms, blended cleanly with campus center
 * so focusing a room shows BOTH the exact orange-highlighted room AND where it sits in the campus.
 */
const ROOM_WORLD_CENTERS: Record<string, [number, number, number]> = {
  A: [2.58, 4.3, 0.64],
  B: [7.42, 4.3, 0.64],
  A1: [2.78, 4.3, -2.74],
  B1: [7.22, 4.3, -2.74],
  C: [2.58, 7.0, 0.64],
  D: [7.42, 7.0, 0.64],
  C1: [2.78, 7.0, -2.74],
  D1: [7.22, 7.0, -2.74],
  E: [2.58, 9.6, 0.64],
  F: [7.42, 9.6, 0.64],
  E1: [5.0, 9.6, -2.74],
  獨棟別墅: [-7.8, 4.3, -1.1],
  獨棟木屋: [-2.5, 4.2, -1.0],
  景觀四人兩房木屋: [-2.05, 1.4, 7.15],
  景觀四人木屋: [3.45, 1.4, 7.15],
};

export function getRoomFocusCamera(room: GuestRoom): {
  pos: [number, number, number];
  target: [number, number, number];
} {
  const center = ROOM_WORLD_CENTERS[room.code];
  if (!center) {
    return ZONE_CAMERA_PRESETS[room.zoneId];
  }

  // Blend 58% exact room center + 42% campus center so guests immediately see
  // both the highlighted room AND its position relative to the whole campus!
  const tx = center[0] * 0.58 + 2.2 * 0.42;
  const ty = center[1] * 0.6 + 3.4 * 0.4;
  const tz = center[2] * 0.58 + 1.2 * 0.42;

  const isRearLodge = room.building === 'xinyue' && room.code.endsWith('1');
  const offsetX = room.building !== 'xinyue' ? -10.5 : -8.5;
  const offsetY = isRearLodge ? 18.0 : 15.2;
  const offsetZ = 34.5;

  return {
    pos: [tx + offsetX, ty + offsetY, tz + offsetZ],
    target: [tx, ty, tz],
  };
}
