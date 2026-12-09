/**
 * Official photo galleries & room page links from 拉拉山・侑德心悅 ＆ 侑德園 (https://www.xinyue.tw/).
 * Images are served over HTTPS from the official CDN (img3.okgo.tw).
 * Curated & deduplicated:
 * - Removed exact cover-vs-album duplicates (kept sharper guestroom cover).
 * - Removed near-duplicate same-angle shots (e.g., connecting door open vs closed, slight bathroom shift).
 * - Removed cross-room mixed connecting-room photos from 4P rooms (A/B/C/D/E), outdoor cooking-tent shots
 *   from 2P rooms (A1/B1/C1/D1), and shared bath-heater switch panel shots from E1/F so every gallery
 *   shows only authentic, distinct views of that room.
 */
export interface OfficialMediaEntry {
  officialUrl: string;
  photos: string[];
}

export const OFFICIAL_ROOM_MEDIA: Record<string, OfficialMediaEntry> = {
  'room-villa-10': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=33027#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20190820201259_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180927112658_7551.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180927112650_1642.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180927112646_1288.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180927112642_1719.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180927112638_5880.jpg',
    ],
  },
  'room-cabin-24': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=33029#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20190915224402_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190329103502_8187.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190329103457_5605.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629151945_3113.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629151943_2387.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629151938_1405.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20220822161758_1.jpg',
    ],
  },
  'room-cabin-view-4': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=33028#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20190917225108_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190329103355_4380.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629151901_6690.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629151859_1263.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629151855_4923.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20220822161723_1.jpg',
    ],
  },
  'room-cabin-4-2r': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=33030#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20180629154348_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629152026_5455.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629152025_7270.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629152023_3315.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20180629152021_3374.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20220822161825_1.jpg',
    ],
  },
  'room-a': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31566#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102135_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100548_4850.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100545_1837.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100537_3671.jpg',
    ],
  },
  'room-a1': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31567#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102209_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100631_3874.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100629_1077.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100626_9320.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100636_7741.jpg',
    ],
  },
  'room-b': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31568#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102229_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100725_6335.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100722_7678.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100716_3370.jpg',
    ],
  },
  'room-b1': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31569#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102246_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100802_2021.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100810_2415.jpg',
    ],
  },
  'room-c': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31570#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102338_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100857_6366.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100854_8054.jpg',
    ],
  },
  'room-c1': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31571#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102356_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101002_5903.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100959_9347.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100956_2850.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100949_3085.jpg',
    ],
  },
  'room-d': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31572#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102421_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101046_7970.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101044_6929.jpg',
    ],
  },
  'room-d1': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31573#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102439_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101146_4612.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101144_5328.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101141_5543.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101149_7409.jpg',
    ],
  },
  'room-e': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31574#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102507_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101244_3225.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101241_4913.jpg',
    ],
  },
  'room-e1': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31575#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102523_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101517_2755.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101458_4940.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101453_2045.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101450_3732.jpg',
    ],
  },
  'room-f': {
    officialUrl: 'https://www.xinyue.tw/roomcontent.html?rid=31576#menu',
    photos: [
      'https://img3.okgo.tw/store/guestroom/7680/b7680_20171003102551_1.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101726_9945.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101728_1986.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101723_9188.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003101715_1395.jpg',
    ],
  },
};

export const OFFICIAL_FACILITY_MEDIA: Record<string, OfficialMediaEntry> = {
  dining: {
    officialUrl: 'https://www.xinyue.tw/photo_list.html?albumNum=20171003095955#menu',
    photos: [
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100309_8696.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190331100100_2062.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190331100108_1670.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190331100056_3150.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190331100050_3670.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190331100105_9658.jpg',
    ],
  },
  deck: {
    officialUrl: 'https://www.xinyue.tw/photo_list.html?albumNum=20171003095944#menu',
    photos: [
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100342_4470.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100339_8258.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100334_1692.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20171003100331_6422.jpg',
    ],
  },
  'cook-areas': {
    officialUrl: 'https://www.xinyue.tw/photo_list.html?albumNum=20190329095842#menu',
    photos: [
      'https://img3.okgo.tw/store/album/7680/b7680_20190329100128_2657.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190329100114_3980.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20190329100106_5314.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20220820161341_4608.jpg',
      'https://img3.okgo.tw/store/album/7680/b7680_20220820161335_2841.jpg',
    ],
  },
};
