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

export type RoomOrientation = 'valley' | 'forest';

export interface GuestRoom {
  id: string;
  code: string;
  name: string;
  building: BuildingZone;
  floorLabel: string;
  orientation?: RoomOrientation;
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

export function getRoomStartingRates(room: GuestRoom): {
  standardRate: number;
  weekendRate: number;
  hasTiers: boolean;
} {
  if (!room.rateTiers?.length) {
    return {
      standardRate: room.standardRate,
      weekendRate: room.weekendRate,
      hasTiers: false,
    };
  }
  return {
    standardRate: Math.min(...room.rateTiers.map((t) => t.standardRate)),
    weekendRate: Math.min(...room.rateTiers.map((t) => t.weekendRate)),
    hasTiers: true,
  };
}

export interface ParkingSpotInfo {
  id: ParkingSpotId;
  title: string;
  shortTitle: string;
  capacity: number;
  detail: string;
  bestFor: string;
}

export interface FacilityInfo {
  id: string;
  title: string;
  badge: string;
  detail: string;
  highlights: string[];
  zoneId: HighlightZoneId;
  officialUrl?: string;
  photos?: string[];
}

export const PROPERTY_INFO = {
  brandName: '侑德心悅 ＆ 侑德園',
  shortName: '侑德園區導覽',
  tagline: '拉拉山・本館套房 ＆ 獨棟木屋',
  officialWebsite: 'https://www.xinyue.tw/',
  checkInTime: '15:00 入住',
  checkOutTime: '11:00 退房',
  breakfastNote: '均附早餐（蛋奶素請先告知）',
  cookingNote: '全區 6 處戶外烹煮／泡茶區',
  parkingSummary: '3 處免費停車（約 14 位）',
};

const BASE_GUEST_ROOMS: GuestRoom[] = [
  {
    id: 'room-a',
    code: 'A',
    name: 'A・山景四人',
    building: 'xinyue',
    floorLabel: '1F',
    orientation: 'valley',
    roomType: '山景四人房',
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
    name: 'A1・雙人房',
    building: 'xinyue',
    floorLabel: '1F',
    orientation: 'forest',
    roomType: '雙人房',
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
    name: 'B・山景四人',
    building: 'xinyue',
    floorLabel: '1F',
    orientation: 'valley',
    roomType: '山景四人房',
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
    name: 'B1・雙人房',
    building: 'xinyue',
    floorLabel: '1F',
    orientation: 'forest',
    roomType: '雙人房',
    category: 'lodge_2',
    zoneId: 'lodge-1F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 2500,
    weekendRate: 3000,
    connectingRoomCode: 'B',
    nearbyParkingId: 'parking-main',
    highlights: ['平緩動線', '可連通 B', '含早餐'],
    description: '1F 平緩動線，友善長輩與嬰兒推車。',
  },
  {
    id: 'room-c',
    code: 'C',
    name: 'C・山景四人',
    building: 'xinyue',
    floorLabel: '2F',
    orientation: 'valley',
    roomType: '山景四人房',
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
    name: 'C1・樹林雙人',
    building: 'xinyue',
    floorLabel: '2F',
    orientation: 'forest',
    roomType: '樹林雙人房',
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
    name: 'D・山景四人',
    building: 'xinyue',
    floorLabel: '2F',
    orientation: 'valley',
    roomType: '山景四人房',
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
    name: 'D1・樹林雙人',
    building: 'xinyue',
    floorLabel: '2F',
    orientation: 'forest',
    roomType: '樹林雙人房',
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
    name: 'E・山景四人',
    building: 'xinyue',
    floorLabel: '3F',
    orientation: 'valley',
    roomType: '山景四人房',
    category: 'lodge_4',
    zoneId: 'lodge-3F',
    standardCapacity: 4,
    maxCapacity: 4,
    standardRate: 5000,
    weekendRate: 6000,
    connectingRoomCode: 'E1',
    nearbyParkingId: 'parking-main',
    highlights: ['高樓視野', '可連通 E1', '含早餐'],
    description: '最高樓層前排，俯瞰山谷與雲海。',
  },
  {
    id: 'room-e1',
    code: 'E1',
    name: 'E1・樹林雙人',
    building: 'xinyue',
    floorLabel: '3F',
    orientation: 'forest',
    roomType: '樹林雙人房',
    category: 'lodge_2',
    zoneId: 'lodge-3F',
    standardCapacity: 2,
    maxCapacity: 3,
    standardRate: 3500,
    weekendRate: 4000,
    connectingRoomCode: 'E',
    nearbyParkingId: 'parking-rear',
    highlights: ['高樓靜謐', '可連通 E', '含早餐'],
    description: '3F 後排雙人房，清幽不受打擾。',
  },
  {
    id: 'room-f',
    code: 'F',
    name: 'F・山景四人',
    building: 'xinyue',
    floorLabel: '3F',
    orientation: 'valley',
    roomType: '山景四人房',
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
    highlights: ['獨立庭園', '瓦斯爐／泡茶', '含早餐'],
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
    highlights: ['兩間獨立臥室', '獨立庭園', '含早餐'],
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
    highlights: ['180° 山谷景', '獨立庭園', '含早餐'],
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
  },
  {
    id: 'parking-lower',
    title: '木屋前停車場',
    shortTitle: '木屋前停車場',
    capacity: 2,
    detail: '下層木屋階梯旁平緩空地，可前後停 2 台，卸行李最近。',
    bestFor: '景觀四人兩房木屋、景觀木屋',
  },
  {
    id: 'parking-rear',
    title: '後方高處停車場',
    shortTitle: '後方高處停車場',
    capacity: 2,
    detail: '後方斜坡頂端小平台，可通往本館後排客房。',
    bestFor: '本館後排 E1、C1、D1',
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
  },
  {
    id: 'deck',
    title: '大觀景平台',
    badge: '觀景',
    detail: '園區中央 180° 觀景露台，適合看雲海、夕陽與星空。',
    highlights: ['180° 山谷視野', '夜間賞星'],
    zoneId: 'lower-cabins',
  },
  {
    id: 'cook-areas',
    title: '戶外烹煮／泡茶區',
    badge: '自炊',
    detail: '全區共 6 處（餐廳旁 2 處、獨棟與景觀木屋各附專屬區）。',
    highlights: ['共 6 處', '適合煮火鍋、泡茶'],
    zoneId: 'dining-cook',
  },
];

export const PUBLIC_FACILITIES: FacilityInfo[] = BASE_PUBLIC_FACILITIES.map((fac) => ({
  ...fac,
  ...OFFICIAL_FACILITY_MEDIA[fac.id],
}));
