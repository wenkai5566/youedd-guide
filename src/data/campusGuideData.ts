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
  brandName: '拉拉山・侑德心悅 ＆ 侑德園',
  shortName: '侑德園區導覽',
  tagline: '180° 山谷雲海景觀・本館套房 ＆ 獨棟木屋園區',
  checkInTime: '15:00 後入住',
  checkOutTime: '11:00 前退房',
  breakfastNote: '本館套房與木屋住宿均附早餐（餐廳區享用，蛋奶素可提前告知）',
  cookingNote: '園區設有 6 處戶外烹煮／休憩區，歡迎自備食材泡茶煮食',
  parkingSummary: '全園區共 3 處停車場、合計約 14 個車位（免費停車）',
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
    name: 'A・1F 山景觀 4人套房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 4人山景套房',
    category: 'lodge_4',
    zoneId: 'lodge-1F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'A1',
    nearbyParkingId: 'parking-main',
    highlights: ['面向山谷景觀', '可與 A1 連通成 6 人套房', '1F 免爬樓梯', '含早餐'],
    description: '位於本館 1F 前排，進出輕鬆免搬行李上下樓；可與後方 A1 雙人房連通，非常適合三代同堂或 6 人親友同行。',
  },
  {
    id: 'room-a1',
    code: 'A1',
    name: 'A1・1F 2人套房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 2人套房',
    category: 'lodge_2',
    zoneId: 'lodge-1F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'A',
    nearbyParkingId: 'parking-main',
    highlights: ['1F 靜謐雙人房', '可與 A 房連通', '含早餐'],
    description: '位於本館 1F 後排靜謐側；可與 A 房連通成 6 人大空間（加人限 1 位 5 歲以下不加床）。',
  },
  {
    id: 'room-b',
    code: 'B',
    name: 'B・1F 山景觀 4人套房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 4人山景套房',
    category: 'lodge_4',
    zoneId: 'lodge-1F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'B1',
    nearbyParkingId: 'parking-main',
    highlights: ['面向山谷景觀', '可與 B1 連通成 6 人套房', '1F 進出便利', '含早餐'],
    description: '位於本館 1F 前排右側，開窗即是拉拉山谷風光；可與 B1 雙人房連通使用。',
  },
  {
    id: 'room-b1',
    code: 'B1',
    name: 'B1・1F 2人套房',
    building: 'xinyue',
    floorLabel: '1F',
    roomType: '1F 2人套房',
    category: 'lodge_2',
    zoneId: 'lodge-1F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'B',
    nearbyParkingId: 'parking-main',
    highlights: ['無障礙動線友善', '可與 B 房連通', '含早餐'],
    description: '位於本館 1F 後排右側，動線平緩友善長輩與親子推車，亦可與 B 房連通成 6 人房。',
  },
  {
    id: 'room-c',
    code: 'C',
    name: 'C・2F 山景樹林 4人套房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 4人山景套房',
    category: 'lodge_4',
    zoneId: 'lodge-2F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'C1',
    nearbyParkingId: 'parking-main',
    highlights: ['2F 大片山景窗框', '可與 C1 連通成 6 人套房', '含早餐'],
    description: '本館 2F 經典景觀框面房型，大片觀景窗遠眺拉拉山嵐；可與後方 C1 雙人房連通。',
  },
  {
    id: 'room-c1',
    code: 'C1',
    name: 'C1・2F 樹林景觀 2人套房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 2人景觀套房',
    category: 'lodge_2',
    zoneId: 'lodge-2F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'C',
    nearbyParkingId: 'parking-main',
    highlights: ['翠綠森林窗景', '可與 C 房連通', '含早餐'],
    description: '位於本館 2F 後排，面對山坡翠綠林木，清幽安靜，適合情侶或小家庭入住。',
  },
  {
    id: 'room-d',
    code: 'D',
    name: 'D・2F 山景樹林 4人套房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 4人山景套房',
    category: 'lodge_4',
    zoneId: 'lodge-2F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 4000,
    weekendRate: 5000,
    connectingRoomCode: 'D1',
    nearbyParkingId: 'parking-main',
    highlights: ['2F 開闊山景', '可與 D1 連通成 6 人套房', '含早餐'],
    description: '位於本館 2F 前排右側，採光明亮並享山景樹林視野；可與 D1 雙人房連通。',
  },
  {
    id: 'room-d1',
    code: 'D1',
    name: 'D1・2F 樹林景觀 2人套房',
    building: 'xinyue',
    floorLabel: '2F',
    roomType: '2F 2人景觀套房',
    category: 'lodge_2',
    zoneId: 'lodge-2F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'D',
    nearbyParkingId: 'parking-main',
    highlights: ['溫潤原木質感', '森林窗景', '可與 D 房連通', '含早餐'],
    description: '位於本館 2F 後排右側，溫潤原木裝潢搭配後方綠意山林，靜謐舒適。',
  },
  {
    id: 'room-e',
    code: 'E',
    name: 'E・3F 山景樹林 4人套房',
    building: 'xinyue',
    floorLabel: '3F',
    roomType: '3F 4人山景套房',
    category: 'lodge_4',
    zoneId: 'lodge-3F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 5000,
    weekendRate: 6000,
    connectingRoomCode: 'E1',
    nearbyParkingId: 'parking-rear',
    highlights: ['3F 制高點視野', '可與 E1 連通成 6 人套房', '後方斜坡直達 3F', '含早餐'],
    description: '本館最高樓層前排套房，俯瞰整片山谷雲海視野絕佳；可與 E1 連通，也可由後方高處小停車場走空橋直達 3F。',
  },
  {
    id: 'room-e1',
    code: 'E1',
    name: 'E1・3F 樹林景觀 2人套房',
    building: 'xinyue',
    floorLabel: '3F',
    roomType: '3F 2人景觀套房',
    category: 'lodge_2',
    zoneId: 'lodge-3F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 3500,
    weekendRate: 4000,
    connectingRoomCode: 'E',
    nearbyParkingId: 'parking-rear',
    highlights: ['高樓層靜謐空間', '可與 E 房連通', '含早餐'],
    description: '本館 3F 獨立靜謐雙人套房，視野清幽不受打擾，亦可與 E 房連通為 6 人高樓層套房。',
  },
  {
    id: 'room-f',
    code: 'F',
    name: 'F・3F 山景觀 4人套房',
    building: 'xinyue',
    floorLabel: '3F',
    roomType: '3F 4人山景套房',
    category: 'lodge_4',
    zoneId: 'lodge-3F',
    standardCapacity: 4,
    maxCapacity: 5,
    standardRate: 5000,
    weekendRate: 6000,
    nearbyParkingId: 'parking-rear',
    highlights: ['3F 獨立景觀陽台', '制高點雲海視野', '可住至 5 人', '含早餐'],
    description: '本館 3F 人氣景觀房，擁有高樓層山谷視野與獨立休憩空間，看日出雲海與滿天星空首選。',
  },
  {
    id: 'room-villa-10',
    code: '獨棟別墅',
    name: '侑德園・獨棟別墅（8~10人）',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '獨棟包棟別墅（依人數計價）',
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
    highlights: ['專屬獨棟包棟空間', '附專屬戶外烹煮區', '緊鄰上層大停車場', '含早餐'],
    description: '位於園區上層大停車場旁，整棟獨立使用不與他客共用，附專屬戶外烹煮與聚會空間，最適合家族旅遊與好友包棟。',
  },
  {
    id: 'room-cabin-24',
    code: '獨棟木屋',
    name: '侑德園・獨棟小木屋（2~4人）',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '獨棟小木屋（依人數計價）',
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
    highlights: ['獨立景觀庭園', '附簡易瓦斯爐與泡茶用具', '依人數彈性計價', '含早餐'],
    description: '原木香氣的獨棟小木屋，享有私人景觀庭園與專屬戶外烹煮區，可泡茶聊天看山景。',
  },
  {
    id: 'room-cabin-4-2r',
    code: '景觀四人兩房木屋',
    name: '侑德園・景觀四人兩房木屋',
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
    highlights: ['兩間獨立臥室', '兩台電視', '獨立庭園與啤酒桌', '近下層木屋停車場'],
    description: '位於大觀景平台左下方，擁有兩間獨立臥室與獨立景觀庭園，附設戶外啤酒桌與烹煮區，兩對情侶或親子家庭入住互不干擾。',
  },
  {
    id: 'room-cabin-view-4',
    code: '景觀四人木屋',
    name: '侑德園・景觀木屋（2~4人）',
    building: 'youde',
    floorLabel: '獨棟',
    roomType: '景觀木屋（依人數計價）',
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
    highlights: ['面向山谷開闊視野', '獨立休憩庭園與烹煮區', '2人／4人彈性方案', '含早餐'],
    description: '位於大觀景平台右下方，前方毫無遮蔽直面 180° 山谷雲海，附獨立戶外休憩庭園。',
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
    shortTitle: '上層主停車場（10車）',
    capacity: 10,
    detail: '園區上層左側主停車場，緊鄰獨棟別墅與獨棟木屋，空間寬敞好迴轉。',
    bestFor: '推薦給：獨棟別墅、獨棟木屋、本館 1F～2F 旅客',
    cameraPos: [-25.5, 22.5, 31.0],
    cameraTarget: [-9.5, 3.2, 0.4],
  },
  {
    id: 'parking-lower',
    title: '景觀木屋前停車場',
    shortTitle: '下層木屋停車場（2車）',
    capacity: 2,
    detail: '位於景觀四人兩房木屋階梯下方平緩空地延伸至道路，可前後停放 2 台車，卸行李最近。',
    bestFor: '推薦給：景觀四人兩房木屋、景觀四人木屋旅客',
    cameraPos: [-21.5, 19.5, 35.5],
    cameraTarget: [-6.5, 1.8, 5.8],
  },
  {
    id: 'parking-rear',
    title: '後方高處小平台停車場',
    shortTitle: '後方 3F 停車場（2車）',
    capacity: 2,
    detail: '沿後方斜坡車道開至最上方小平台（約本館 3F 高度），可由空橋或本館右側樓梯直達 3F 客房。',
    bestFor: '推薦給：本館 3F（E、E1、F）旅客搬行李',
    cameraPos: [25.0, 26.5, 21.5],
    cameraTarget: [11.0, 6.8, -6.0],
  },
];

const BASE_PUBLIC_FACILITIES: FacilityInfo[] = [
  {
    id: 'dining',
    title: '餐廳（早餐／烹煮區）與棚下區',
    badge: '餐飲烹煮',
    detail: '本館右側獨立餐廳空間，早晨享用民宿早餐，其餘時段餐廳內與下方半戶外遮雨棚下皆可供自炊烹煮與聚餐。',
    highlights: ['供應每日中西式早餐', '餐廳與棚下皆可烹煮聚餐', '可提前告知蛋奶素需求'],
    zoneId: 'dining-cook',
    cameraPos: [7.5, 22.0, 34.5],
    cameraTarget: [16.0, 3.0, -0.4],
  },
  {
    id: 'deck',
    title: '大觀景平台（180° 山谷雲海）',
    badge: '觀景打卡',
    detail: '園區中央高架觀景露台，面向正南方 180° 拉拉山谷，早晨看雲海日出、傍晚看夕陽晚霞、夜晚賞無光害星空。',
    highlights: ['180° 無遮蔽山谷景觀', '夜間賞星首選位置', '連通上層與下層木屋動線'],
    zoneId: 'lower-cabins',
    cameraPos: [-11.0, 21.5, 37.0],
    cameraTarget: [1.2, 3.0, 4.8],
  },
  {
    id: 'cook-areas',
    title: '園區戶外烹煮／泡茶區（共 6 處）',
    badge: '自炊泡茶',
    detail: '除了餐廳下方與右側帳棚公共烹煮區，獨棟別墅、獨棟木屋及兩棟下層景觀木屋均配有專屬戶外烹煮／休憩區。',
    highlights: ['共 6 處分散式烹煮點，不擁擠', '適合煮火鍋、泡拉拉山高山茶', '使用完畢請協助簡易整理'],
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
