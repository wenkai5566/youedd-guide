import { useEffect, useMemo, useState } from 'react';
import { Utensils } from 'lucide-react';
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

type LodgeFloorKey = '3F' | '2F' | '1F';

const LODGE_FLOORS: Array<{
  floor: LodgeFloorKey;
  backCodes: string[];
  frontCodes: string[];
  accessHint: string;
}> = [
  { floor: '3F', backCodes: ['E1'], frontCodes: ['E', 'F'], accessHint: '後方 3F 鋼梯／天橋直達' },
  { floor: '2F', backCodes: ['C1', 'D1'], frontCodes: ['C', 'D'], accessHint: '後方 2F 雙空橋進出' },
  { floor: '1F', backCodes: ['A1', 'B1'], frontCodes: ['A', 'B'], accessHint: '本館前庭大廳出入' },
];

const CEDAR_POSITIONS: Array<[number, number, number]> = [
  [82, 108, 1.0],
  [184, 86, 0.92],
  [796, 178, 1.05],
  [842, 224, 0.96],
  [808, 286, 0.88],
  [1046, 152, 0.92],
  [1068, 250, 0.85],
];

const BROADLEAF_POSITIONS: Array<[number, number, number]> = [
  [874, 372, 1.0],
  [1036, 368, 0.88],
  [978, 466, 0.9],
];

export function Floorplan2DGuide({
  selectedRoomId,
  selectedParkingId = null,
  selectedFacilityId = null,
  onSelectRoom,
  onSelectParking,
  onSelectFacility,
}: Floorplan2DGuideProps) {
  const [lodgeFloor, setLodgeFloor] = useState<LodgeFloorKey>('1F');

  const byCode = useMemo(
    () => new Map(GUEST_ROOMS.map((r) => [r.code, r])),
    []
  );
  const parkingById = useMemo(
    () => new Map(PARKING_SPOTS.map((p) => [p.id, p])),
    []
  );

  // Sync active Main Lodge floor automatically when a Main Lodge room is selected
  useEffect(() => {
    if (!selectedRoomId) return;
    const room = GUEST_ROOMS.find((r) => r.id === selectedRoomId);
    if (!room) return;
    const match = LODGE_FLOORS.find(
      (f) => f.backCodes.includes(room.code) || f.frontCodes.includes(room.code)
    );
    if (match) {
      setLodgeFloor(match.floor);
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

  const activeFloorSpec =
    LODGE_FLOORS.find((f) => f.floor === lodgeFloor) ?? LODGE_FLOORS[2];

  return (
    <div className="guide-2d-wrap">
      <div className="guide-2d-toolbar">
        <div className="guide-2d-toolbar-text">
          <h2>園區水彩 2D 導覽地圖</h2>
          <p>
            點擊任一房型、藍色 <strong>P</strong> 停車場或 <strong>刀叉</strong> 烹煮區即可查看詳情
          </p>
        </div>

        <div
          className="guide-2d-floor-switcher"
          role="group"
          aria-label="切換侑德心悅本館樓層"
        >
          <span className="guide-2d-floor-prefix">本館樓層</span>
          {(['3F', '2F', '1F'] as const).map((fl) => (
            <button
              key={fl}
              type="button"
              className={`guide-2d-floor-btn ${lodgeFloor === fl ? 'is-active' : ''}`}
              aria-pressed={lodgeFloor === fl}
              onClick={() => setLodgeFloor(fl)}
            >
              {fl}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Watercolor Storybook 2D Resort Map (Style A) */}
      <div className="guide-2d-map-card">
        <svg
          viewBox="0 0 1120 670"
          className="guide-2d-svg"
          role="img"
          aria-label="拉拉山・侑德心悅與侑德園 2D 手繪水彩園區地圖"
        >
          <defs>
            {/* Cold-press paper grain texture */}
            <filter id="wc-paper-grain" x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.65"
                numOctaves="3"
                stitchTiles="stitch"
                result="noise"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.32  0 0 0 0 0.27  0 0 0 0 0.21  0 0 0 0.055 0"
              />
            </filter>

            {/* Soft watercolor blur for pigment washes & cloud mist */}
            <filter id="wc-soft-wash" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
            <filter id="wc-cloud-blur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
            <filter id="wc-drop-shadow" x="-10%" y="-10%" width="125%" height="130%">
              <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#4b3f33" floodOpacity="0.16" />
            </filter>

            {/* Watercolor hillside & material gradients */}
            <linearGradient id="wc-bg-paper" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E6EFEA" />
              <stop offset="32%" stopColor="#F5F1E6" />
              <stop offset="100%" stopColor="#F2ECE0" />
            </linearGradient>
            <linearGradient id="wc-hill-base" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#BFD29A" />
              <stop offset="52%" stopColor="#A9C37E" />
              <stop offset="100%" stopColor="#8DB16F" />
            </linearGradient>
            <linearGradient id="wc-hill-upper" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#94B571" />
              <stop offset="100%" stopColor="#B8CE8F" />
            </linearGradient>
            <linearGradient id="wc-villa-roof" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6D87AC" />
              <stop offset="55%" stopColor="#5B759B" />
              <stop offset="100%" stopColor="#4F688B" />
            </linearGradient>
            <linearGradient id="wc-cabin-roof" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6A7786" />
              <stop offset="100%" stopColor="#525F6E" />
            </linearGradient>
            <linearGradient id="wc-cedar-wall" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E1B276" />
              <stop offset="100%" stopColor="#CE975B" />
            </linearGradient>
            <linearGradient id="wc-lodge-wall" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F4ECE0" />
              <stop offset="100%" stopColor="#E5D9C6" />
            </linearGradient>
            <linearGradient id="wc-highlight-fill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>

            {/* Hand-painted checkered viewing deck tile pattern */}
            <pattern id="wc-checker" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect width="16" height="16" fill="#EFEAE0" />
              <rect width="8" height="8" fill="#CDC6B9" />
              <rect x="8" y="8" width="8" height="8" fill="#CDC6B9" />
              <path d="M0 8 H16 M8 0 V16" stroke="#8F7E6C" strokeWidth="0.4" opacity="0.35" />
            </pattern>
          </defs>

          {/* 1. Soft watercolor paper sky & organic hillside washes */}
          <rect width="1120" height="670" rx="18" fill="url(#wc-bg-paper)" />

          {/* Main continuous hillside body */}
          <path
            d="M 18 176 Q 210 106 430 92 Q 665 62 878 86 Q 1020 100 1102 152 L 1102 588 Q 975 636 820 622 Q 560 648 280 634 Q 108 622 18 552 Z"
            fill="url(#wc-hill-base)"
            opacity="0.92"
          />

          {/* Layered watercolor pigment blooms & gentle mountain contour washes */}
          <g filter="url(#wc-soft-wash)" opacity="0.52">
            <ellipse cx="260" cy="210" rx="190" ry="86" fill="#C9D99E" />
            <ellipse cx="620" cy="140" rx="220" ry="72" fill="#89AD6B" />
            <ellipse cx="950" cy="250" rx="150" ry="110" fill="#7CA162" />
            <ellipse cx="470" cy="540" rx="260" ry="78" fill="#90B46E" />
            <ellipse cx="145" cy="485" rx="135" ry="75" fill="#7D9F62" />
          </g>

          {/* Subtle organic hillside contour lines */}
          <g fill="none" stroke="#6E8E55" strokeWidth="1" opacity="0.22">
            <path d="M 48 242 Q 250 180 480 172 Q 740 156 1055 215" />
            <path d="M 42 368 Q 220 330 430 342 Q 710 348 1062 396" />
            <path d="M 86 520 Q 340 550 640 544 Q 875 538 1035 495" />
          </g>

          {/* 2. Winding Mountain Access Road & Rear Driveway (ends at entrance signboard!) */}
          <g>
            {/* Soft warm-stone road outer stroke */}
            <path
              d="M 738 612 C 540 624 275 612 162 560 C 66 516 38 424 44 316 C 50 222 128 170 258 148 C 402 124 555 110 738 104"
              fill="none"
              stroke="#685A4C"
              strokeWidth="40"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.26"
            />
            <path
              d="M 738 612 C 540 624 275 612 162 560 C 66 516 38 424 44 316 C 50 222 128 170 258 148 C 402 124 555 110 738 104"
              fill="none"
              stroke="#E6E0D3"
              strokeWidth="35"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 738 612 C 540 624 275 612 162 560 C 66 516 38 424 44 316 C 50 222 128 170 258 148 C 402 124 555 110 738 104"
              fill="none"
              stroke="#C9BFA9"
              strokeWidth="1.4"
              strokeDasharray="6 7"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* 3. Three Parking Lots (Clickable blue P icons with accurate stall lines!) */}
          {/* 3A. Upper Main Parking Lot (10 cars) — Left */}
          <g
            className={`guide-2d-clickable ${selectedParkingId === 'parking-main' ? 'is-selected' : ''}`}
            onClick={() => triggerParking('parking-main')}
            role="button"
            tabIndex={0}
            aria-label="上層大停車場（10車）"
            onKeyDown={(e) => e.key === 'Enter' && triggerParking('parking-main')}
          >
            <rect
              x="76"
              y="264"
              width="148"
              height="108"
              rx="12"
              fill="#EAE4D7"
              stroke={selectedParkingId === 'parking-main' ? '#D97706' : '#857766'}
              strokeWidth={selectedParkingId === 'parking-main' ? 3 : 1.4}
            />
            {[104, 132, 160, 188].map((sx) => (
              <g key={sx} stroke="#A39684" strokeWidth="1.2" opacity="0.72">
                <line x1={sx} y1="274" x2={sx} y2="306" />
                <line x1={sx} y1="330" x2={sx} y2="362" />
              </g>
            ))}
            <circle
              cx="150"
              cy="318"
              r="16"
              fill={selectedParkingId === 'parking-main' ? '#D97706' : '#1D63B8'}
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <text x="150" y="323" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">
              P
            </text>
            <rect x="158" y="324" width="20" height="14" rx="7" fill="#FFFFFF" stroke="#1D63B8" strokeWidth="1.2" />
            <text x="168" y="334" textAnchor="middle" fill="#1D63B8" fontSize="9.5" fontWeight="800">
              10
            </text>
          </g>

          {/* 3B. Lower Tandem Parking Lot (2 cars front-to-back) — Bottom-Left */}
          <g
            className={`guide-2d-clickable ${selectedParkingId === 'parking-lower' ? 'is-selected' : ''}`}
            onClick={() => triggerParking('parking-lower')}
            role="button"
            tabIndex={0}
            aria-label="下層木屋前停車場（2車前後停）"
            onKeyDown={(e) => e.key === 'Enter' && triggerParking('parking-lower')}
          >
            <rect
              x="166"
              y="482"
              width="124"
              height="56"
              rx="10"
              fill="#EAE4D7"
              stroke={selectedParkingId === 'parking-lower' ? '#D97706' : '#857766'}
              strokeWidth={selectedParkingId === 'parking-lower' ? 3 : 1.4}
            />
            {/* Front-to-back tandem divider line */}
            <line x1="228" y1="490" x2="228" y2="530" stroke="#9B8E7C" strokeWidth="1.3" strokeDasharray="4 3" />
            <circle
              cx="228"
              cy="510"
              r="14"
              fill={selectedParkingId === 'parking-lower' ? '#D97706' : '#1D63B8'}
              stroke="#FFFFFF"
              strokeWidth="2.2"
            />
            <text x="228" y="515" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="800">
              P
            </text>
            <rect x="235" y="516" width="15" height="13" rx="6.5" fill="#FFFFFF" stroke="#1D63B8" strokeWidth="1.2" />
            <text x="242.5" y="525.5" textAnchor="middle" fill="#1D63B8" fontSize="9" fontWeight="800">
              2
            </text>
          </g>

          {/* 3C. Rear 3F Top Parking Lot (2 cars) — Top-Right */}
          <g
            className={`guide-2d-clickable ${selectedParkingId === 'parking-rear' ? 'is-selected' : ''}`}
            onClick={() => triggerParking('parking-rear')}
            role="button"
            tabIndex={0}
            aria-label="後方 3F 停車場（2車）"
            onKeyDown={(e) => e.key === 'Enter' && triggerParking('parking-rear')}
          >
            <rect
              x="710"
              y="72"
              width="122"
              height="62"
              rx="10"
              fill="#EAE4D7"
              stroke={selectedParkingId === 'parking-rear' ? '#D97706' : '#857766'}
              strokeWidth={selectedParkingId === 'parking-rear' ? 3 : 1.4}
            />
            <line x1="771" y1="80" x2="771" y2="124" stroke="#9B8E7C" strokeWidth="1.2" />
            <circle
              cx="771"
              cy="103"
              r="14"
              fill={selectedParkingId === 'parking-rear' ? '#D97706' : '#1D63B8'}
              stroke="#FFFFFF"
              strokeWidth="2.2"
            />
            <text x="771" y="108" textAnchor="middle" fill="#FFFFFF" fontSize="12.5" fontWeight="800">
              P
            </text>
            <rect x="778" y="109" width="15" height="13" rx="6.5" fill="#FFFFFF" stroke="#1D63B8" strokeWidth="1.2" />
            <text x="785.5" y="118.5" textAnchor="middle" fill="#1D63B8" fontSize="9" fontWeight="800">
              2
            </text>
          </g>

          {/* 4. Rear 2F Skybridges & 3F Perpendicular Steel Stairs (behind Main Lodge) */}
          <g opacity={lodgeFloor === '2F' || lodgeFloor === '3F' ? 0.96 : 0.45}>
            {/* 2F Rear Walkway */}
            <rect x="518" y="128" width="186" height="14" rx="4" fill="#DDD6C7" stroke="#6E6256" strokeWidth="1.1" />
            {/* 2F Two Skybridges */}
            <rect x="546" y="142" width="18" height="22" fill="#E6E0D4" stroke="#5A5045" strokeWidth="1.1" />
            <rect x="614" y="142" width="18" height="22" fill="#E6E0D4" stroke="#5A5045" strokeWidth="1.1" />
            {/* 3F Skybridge + Perpendicular Steel Stairs */}
            <rect
              x="664"
              y="112"
              width="20"
              height="52"
              fill={lodgeFloor === '3F' ? '#FDE68A' : '#E3DDD0'}
              stroke={lodgeFloor === '3F' ? '#D97706' : '#5A5045'}
              strokeWidth="1.3"
            />
            <rect
              x="684"
              y="112"
              width="38"
              height="16"
              fill={lodgeFloor === '3F' ? '#FDE68A' : '#E3DDD0'}
              stroke={lodgeFloor === '3F' ? '#D97706' : '#5A5045'}
              strokeWidth="1.2"
            />
            {[692, 700, 708, 716].map((sx) => (
              <line key={sx} x1={sx} y1="112" x2={sx} y2="128" stroke="#665A4E" strokeWidth="1" />
            ))}
          </g>

          {/* Hillside Stone Steps right of Main Lodge */}
          <g>
            <polygon
              points="734,162 758,162 746,326 722,326"
              fill="#DFD9CC"
              stroke="#685A4D"
              strokeWidth="1.2"
            />
            {Array.from({ length: 10 }, (_, i) => {
              const ty = 176 + i * 15;
              const tx = 733 - i * 1.1;
              return (
                <line
                  key={ty}
                  x1={tx}
                  y1={ty}
                  x2={tx + 24}
                  y2={ty}
                  stroke="#8C7E6D"
                  strokeWidth="1"
                />
              );
            })}
          </g>

          {/* 5. 侑德園（左側獨棟別墅 & 獨棟木屋） */}
          {/* 5A. 獨棟別墅 (8~10人) */}
          <g
            className={`guide-2d-clickable ${isRoomSelected('獨棟別墅') ? 'is-selected' : ''}`}
            filter="url(#wc-drop-shadow)"
            onClick={() => triggerRoom('獨棟別墅')}
            role="button"
            tabIndex={0}
            aria-label="獨棟別墅（8~10人）"
            onKeyDown={(e) => e.key === 'Enter' && triggerRoom('獨棟別墅')}
          >
            {/* Front stone patio */}
            <rect x="252" y="302" width="128" height="44" rx="5" fill="#ECE6D9" stroke="#7A6B5B" strokeWidth="1.1" />
            {/* Villa walls */}
            <rect
              x="252"
              y="260"
              width="128"
              height="44"
              rx="3"
              fill={isRoomSelected('獨棟別墅') ? '#FEF3C7' : '#FAF6EE'}
              stroke={isRoomSelected('獨棟別墅') ? '#D97706' : '#524438'}
              strokeWidth={isRoomSelected('獨棟別墅') ? 2.6 : 1.5}
            />
            {/* Villa watercolor slate-blue roof (turns orange on highlight!) */}
            <polygon
              points="246,262 254,204 378,204 386,262"
              fill={isRoomSelected('獨棟別墅') ? 'url(#wc-highlight-fill)' : 'url(#wc-villa-roof)'}
              stroke={isRoomSelected('獨棟別墅') ? '#B45309' : '#3E362E'}
              strokeWidth={isRoomSelected('獨棟別墅') ? 2.4 : 1.5}
            />
            {/* Twin windows */}
            <rect x="272" y="274" width="32" height="18" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.2" />
            <rect x="328" y="274" width="32" height="18" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.2" />
            {/* Green umbrella in front patio */}
            <circle cx="316" cy="322" r="14" fill="#469360" stroke="#364C39" strokeWidth="1.2" />
            {/* Label pill */}
            <rect
              x="275"
              y="222"
              width="82"
              height="24"
              rx="12"
              fill={isRoomSelected('獨棟別墅') ? '#D97706' : '#FFFDF9'}
              stroke={isRoomSelected('獨棟別墅') ? '#FFFFFF' : '#7B6D5D'}
              strokeWidth="1.2"
            />
            <text
              x="316"
              y="238"
              textAnchor="middle"
              fill={isRoomSelected('獨棟別墅') ? '#FFFFFF' : '#2F2A24'}
              fontSize="12.5"
              fontWeight="800"
            >
              獨棟別墅
            </text>
          </g>

          {/* 5B. 獨棟木屋 (2~4人) */}
          <g
            className={`guide-2d-clickable ${isRoomSelected('獨棟木屋') ? 'is-selected' : ''}`}
            filter="url(#wc-drop-shadow)"
            onClick={() => triggerRoom('獨棟木屋')}
            role="button"
            tabIndex={0}
            aria-label="獨棟木屋（2~4人）"
            onKeyDown={(e) => e.key === 'Enter' && triggerRoom('獨棟木屋')}
          >
            <rect x="398" y="302" width="90" height="44" rx="5" fill="#ECE6D9" stroke="#7A6B5B" strokeWidth="1.1" />
            <rect
              x="398"
              y="262"
              width="90"
              height="42"
              rx="3"
              fill={isRoomSelected('獨棟木屋') ? '#FDE68A' : 'url(#wc-cedar-wall)'}
              stroke={isRoomSelected('獨棟木屋') ? '#D97706' : '#544334'}
              strokeWidth={isRoomSelected('獨棟木屋') ? 2.6 : 1.5}
            />
            <polygon
              points="392,264 400,210 486,210 494,264"
              fill={isRoomSelected('獨棟木屋') ? 'url(#wc-highlight-fill)' : 'url(#wc-cabin-roof)'}
              stroke={isRoomSelected('獨棟木屋') ? '#B45309' : '#3E362E'}
              strokeWidth={isRoomSelected('獨棟木屋') ? 2.4 : 1.5}
            />
            <rect x="422" y="274" width="32" height="18" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.2" />
            <circle cx="443" cy="322" r="13" fill="#469360" stroke="#364C39" strokeWidth="1.2" />
            <rect
              x="404"
              y="226"
              width="78"
              height="24"
              rx="12"
              fill={isRoomSelected('獨棟木屋') ? '#D97706' : '#FFFDF9'}
              stroke={isRoomSelected('獨棟木屋') ? '#FFFFFF' : '#7B6D5D'}
              strokeWidth="1.2"
            />
            <text
              x="443"
              y="242"
              textAnchor="middle"
              fill={isRoomSelected('獨棟木屋') ? '#FFFFFF' : '#2F2A24'}
              fontSize="12.5"
              fontWeight="800"
            >
              獨棟木屋
            </text>
          </g>

          {/* 6. 侑德心悅（本館 — Interactive Active Floor Plan + Front-Only Courtyard Fence!） */}
          <g filter="url(#wc-drop-shadow)">
            {/* Main Lodge building outer footprint */}
            <rect
              x="514"
              y="164"
              width="196"
              height="168"
              rx="8"
              fill="url(#wc-lodge-wall)"
              stroke="#4D3F33"
              strokeWidth="2"
            />
            {/* Building Header Ribbon */}
            <rect x="526" y="149" width="172" height="24" rx="12" fill="#23453E" stroke="#F8F5EE" strokeWidth="1.5" />
            <text x="612" y="165" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="800">
              侑德心悅（本館 {lodgeFloor}）
            </text>

            {/* Rear / Front orientation bands inside Main Lodge */}
            <text x="526" y="187" fill="#6F6355" fontSize="10" fontWeight="700">
              後排・樹林景（{activeFloorSpec.accessHint}）
            </text>
            <text x="526" y="264" fill="#3B6A5A" fontSize="10" fontWeight="700">
              前排・180° 山谷雲海景
            </text>

            {/* Back row rooms (1 or 2 rooms depending on 3F vs 1F/2F) */}
            {activeFloorSpec.backCodes.map((code, idx) => {
              const full = activeFloorSpec.backCodes.length === 1;
              const rx = full ? 526 : idx === 0 ? 526 : 616;
              const rw = full ? 172 : 82;
              const selected = isRoomSelected(code);
              const rm = byCode.get(code);
              return (
                <g
                  key={code}
                  className={`guide-2d-clickable ${selected ? 'is-selected' : ''}`}
                  onClick={() => triggerRoom(code)}
                  role="button"
                  tabIndex={0}
                  aria-label={`本館 ${lodgeFloor} ${code} 房`}
                  onKeyDown={(e) => e.key === 'Enter' && triggerRoom(code)}
                >
                  <rect
                    x={rx}
                    y="194"
                    width={rw}
                    height="52"
                    rx="7"
                    fill={selected ? 'url(#wc-highlight-fill)' : '#FFFDF8'}
                    stroke={selected ? '#B45309' : '#7D6E5E'}
                    strokeWidth={selected ? 2.4 : 1.3}
                  />
                  <text
                    x={rx + rw / 2}
                    y="218"
                    textAnchor="middle"
                    fill={selected ? '#FFFFFF' : '#23352F'}
                    fontSize="15"
                    fontWeight="800"
                  >
                    {code}
                  </text>
                  <text
                    x={rx + rw / 2}
                    y="235"
                    textAnchor="middle"
                    fill={selected ? '#FEF3C7' : '#6A6358'}
                    fontSize="10"
                    fontWeight="600"
                  >
                    {rm ? `${rm.standardCapacity}人${rm.connectingRoomCode ? `・連通${rm.connectingRoomCode}` : ''}` : ''}
                  </text>
                </g>
              );
            })}

            {/* Front row rooms (2 rooms per floor) */}
            {activeFloorSpec.frontCodes.map((code, idx) => {
              const rx = idx === 0 ? 526 : 616;
              const rw = 82;
              const selected = isRoomSelected(code);
              const rm = byCode.get(code);
              return (
                <g
                  key={code}
                  className={`guide-2d-clickable ${selected ? 'is-selected' : ''}`}
                  onClick={() => triggerRoom(code)}
                  role="button"
                  tabIndex={0}
                  aria-label={`本館 ${lodgeFloor} ${code} 房`}
                  onKeyDown={(e) => e.key === 'Enter' && triggerRoom(code)}
                >
                  <rect
                    x={rx}
                    y="270"
                    width={rw}
                    height="52"
                    rx="7"
                    fill={selected ? 'url(#wc-highlight-fill)' : '#FFFDF8'}
                    stroke={selected ? '#B45309' : '#4E7A6A'}
                    strokeWidth={selected ? 2.4 : 1.4}
                  />
                  <text
                    x={rx + rw / 2}
                    y="294"
                    textAnchor="middle"
                    fill={selected ? '#FFFFFF' : '#1E3A34'}
                    fontSize="15"
                    fontWeight="800"
                  >
                    {code}
                  </text>
                  <text
                    x={rx + rw / 2}
                    y="311"
                    textAnchor="middle"
                    fill={selected ? '#FEF3C7' : '#546860'}
                    fontSize="10"
                    fontWeight="600"
                  >
                    {rm ? `${rm.standardCapacity}人${rm.connectingRoomCode ? `・連通${rm.connectingRoomCode}` : ''}` : ''}
                  </text>
                </g>
              );
            })}

            {/* Unified Front Stone Patio & Front-Only Wooden Fence (matching real photos!) */}
            <rect x="506" y="332" width="212" height="24" rx="3" fill="#EAE4D7" stroke="#8C7E6C" strokeWidth="1" />
            <rect x="548" y="338" width="28" height="12" rx="2" fill="#A97449" stroke="#6E492B" strokeWidth="1" />
            <rect x="646" y="338" width="28" height="12" rx="2" fill="#A97449" stroke="#6E492B" strokeWidth="1" />
            <path
              d="M 506 332 V 358 H 718 V 332"
              fill="none"
              stroke="#8C5F39"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* 7. 大觀景平台 ＋ 下層兩棟連體景觀木屋 */}
          <g filter="url(#wc-drop-shadow)">
            {/* Left warm wooden stairs connecting upper walkway to lower terrace */}
            <g>
              <rect x="312" y="408" width="52" height="62" rx="4" fill="#CE9A60" stroke="#5A422E" strokeWidth="1.4" />
              {[320, 328, 336, 344, 352].map((sx) => (
                <line key={sx} x1={sx} y1="408" x2={sx} y2="470" stroke="#755234" strokeWidth="1.2" />
              ))}
            </g>

            {/* Grand Checkered Viewing Deck (top half visual) */}
            <rect
              x="364"
              y="394"
              width="344"
              height="68"
              rx="4"
              fill="url(#wc-checker)"
              stroke="#685440"
              strokeWidth="1.6"
            />
            {/* Three fresh-green umbrellas on Grand Viewing Deck */}
            {[424, 536, 648].map((ux) => (
              <g key={ux}>
                <circle cx={ux} cy="426" r="18" fill="#469360" stroke="#314835" strokeWidth="1.4" />
                <circle cx={ux} cy="426" r="3" fill="#E8F4EB" />
              </g>
            ))}

            {/* Twin Lower View Cabins clickable bodies */}
            {/* Left: 景觀四人兩房木屋 */}
            <g
              className={`guide-2d-clickable ${isRoomSelected('景觀四人兩房木屋') ? 'is-selected' : ''}`}
              onClick={() => triggerRoom('景觀四人兩房木屋')}
              role="button"
              tabIndex={0}
              aria-label="景觀四人兩房木屋"
              onKeyDown={(e) => e.key === 'Enter' && triggerRoom('景觀四人兩房木屋')}
            >
              <rect
                x="364"
                y="462"
                width="184"
                height="68"
                rx="3"
                fill={isRoomSelected('景觀四人兩房木屋') ? 'url(#wc-highlight-fill)' : 'url(#wc-cedar-wall)'}
                stroke={isRoomSelected('景觀四人兩房木屋') ? '#B45309' : '#534132'}
                strokeWidth={isRoomSelected('景觀四人兩房木屋') ? 2.8 : 1.6}
              />
              <rect x="394" y="498" width="38" height="20" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.2" />
              <rect x="468" y="498" width="38" height="20" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.2" />
              <rect
                x="386"
                y="468"
                width="140"
                height="24"
                rx="12"
                fill={isRoomSelected('景觀四人兩房木屋') ? '#B45309' : '#FFFDF9'}
                stroke={isRoomSelected('景觀四人兩房木屋') ? '#FFFFFF' : '#7A6B5B'}
                strokeWidth="1.2"
              />
              <text
                x="456"
                y="484"
                textAnchor="middle"
                fill={isRoomSelected('景觀四人兩房木屋') ? '#FFFFFF' : '#2F2A24'}
                fontSize="12"
                fontWeight="800"
              >
                景觀四人兩房木屋
              </text>
            </g>

            {/* Right: 景觀四人木屋 */}
            <g
              className={`guide-2d-clickable ${isRoomSelected('景觀四人木屋') ? 'is-selected' : ''}`}
              onClick={() => triggerRoom('景觀四人木屋')}
              role="button"
              tabIndex={0}
              aria-label="景觀四人木屋"
              onKeyDown={(e) => e.key === 'Enter' && triggerRoom('景觀四人木屋')}
            >
              <rect
                x="548"
                y="462"
                width="160"
                height="68"
                rx="3"
                fill={isRoomSelected('景觀四人木屋') ? 'url(#wc-highlight-fill)' : 'url(#wc-cedar-wall)'}
                stroke={isRoomSelected('景觀四人木屋') ? '#B45309' : '#534132'}
                strokeWidth={isRoomSelected('景觀四人木屋') ? 2.8 : 1.6}
              />
              <rect x="600" y="498" width="54" height="20" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.2" />
              <rect
                x="574"
                y="468"
                width="108"
                height="24"
                rx="12"
                fill={isRoomSelected('景觀四人木屋') ? '#B45309' : '#FFFDF9'}
                stroke={isRoomSelected('景觀四人木屋') ? '#FFFFFF' : '#7A6B5B'}
                strokeWidth="1.2"
              />
              <text
                x="628"
                y="484"
                textAnchor="middle"
                fill={isRoomSelected('景觀四人木屋') ? '#FFFFFF' : '#2F2A24'}
                fontSize="12"
                fontWeight="800"
              >
                景觀四人木屋
              </text>
            </g>

            {/* Valley-rim wooden fence level with lower cabins */}
            <line x1="330" y1="546" x2="736" y2="546" stroke="#8E633D" strokeWidth="2.4" strokeDasharray="16 2" />
          </g>

          {/* 8. 小觀景台（不特別標示，保留格紋平台＋綠陽傘＋右側樓梯） */}
          <g filter="url(#wc-drop-shadow)" transform="rotate(14 786 452)">
            <rect x="738" y="408" width="94" height="46" rx="3" fill="url(#wc-checker)" stroke="#685440" strokeWidth="1.5" />
            <circle cx="785" cy="431" r="14" fill="#469360" stroke="#314835" strokeWidth="1.3" />
            <rect x="742" y="454" width="86" height="44" rx="3" fill="url(#wc-cedar-wall)" stroke="#534132" strokeWidth="1.5" />
            <rect x="754" y="468" width="24" height="18" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.1" />
            <rect x="790" y="468" width="24" height="18" fill="#B6D6E2" stroke="#53463A" strokeWidth="1.1" />
            {/* Right stairs */}
            <rect x="832" y="416" width="18" height="72" rx="2" fill="#DFD9CC" stroke="#685A4D" strokeWidth="1.2" />
            {[426, 438, 450, 462, 474].map((sy) => (
              <line key={sy} x1="832" y1={sy} x2="850" y2={sy} stroke="#8B7E6E" strokeWidth="1" />
            ))}
          </g>

          {/* 9. 本館右側藍白尖頂帳棚烹煮區 */}
          <g
            className="guide-2d-clickable"
            filter="url(#wc-drop-shadow)"
            onClick={() => triggerFacility('cook-areas')}
            role="button"
            tabIndex={0}
            aria-label="帳棚烹煮區"
            onKeyDown={(e) => e.key === 'Enter' && triggerFacility('cook-areas')}
          >
            <polygon points="756,314 782,288 808,314 782,340" fill="#F8F4EB" stroke="#3E495A" strokeWidth="1.4" />
            <polygon points="756,314 782,288 782,314" fill="#4D7CB8" />
            <polygon points="808,314 782,340 782,314" fill="#4D7CB8" />
          </g>

          {/* 10. 餐廳（早餐區・可烹煮）＋ 下方遮雨烹煮區 */}
          <g filter="url(#wc-drop-shadow)" transform="rotate(24 958 292)">
            {/* Retaining wall */}
            <rect x="878" y="302" width="156" height="10" fill="#E3DDCF" stroke="#756859" strokeWidth="1.2" />
            {/* Retaining stairs */}
            <rect x="876" y="312" width="52" height="18" fill="#DFD9CC" stroke="#6E6254" strokeWidth="1.1" />
            {[886, 896, 906, 916].map((sx) => (
              <line key={sx} x1={sx} y1="312" x2={sx} y2="330" stroke="#8C7E6E" strokeWidth="1" />
            ))}

            {/* Dining Hall (clickable) */}
            <g
              className={`guide-2d-clickable ${selectedFacilityId === 'dining' ? 'is-selected' : ''}`}
              onClick={() => triggerFacility('dining')}
              role="button"
              tabIndex={0}
              aria-label="餐廳（早餐／烹煮區）"
              onKeyDown={(e) => e.key === 'Enter' && triggerFacility('dining')}
            >
              <rect
                x="894"
                y="264"
                width="136"
                height="38"
                rx="3"
                fill={selectedFacilityId === 'dining' ? '#FDE68A' : 'url(#wc-cedar-wall)'}
                stroke={selectedFacilityId === 'dining' ? '#D97706' : '#534132'}
                strokeWidth={selectedFacilityId === 'dining' ? 2.4 : 1.5}
              />
              <polygon
                points="888,266 896,216 1028,216 1036,266"
                fill={selectedFacilityId === 'dining' ? 'url(#wc-highlight-fill)' : 'url(#wc-villa-roof)'}
                stroke={selectedFacilityId === 'dining' ? '#B45309' : '#3E362E'}
                strokeWidth="1.5"
              />
              {[912, 940, 968, 996].map((wx) => (
                <rect key={wx} x={wx} y="274" width="20" height="16" fill="#B6D6E2" stroke="#53463A" strokeWidth="1" />
              ))}
            </g>

            {/* Lower covered cooking pergola (clickable) */}
            <g
              className="guide-2d-clickable"
              onClick={() => triggerFacility('cook-areas')}
              role="button"
              tabIndex={0}
              aria-label="餐廳棚下烹煮區"
              onKeyDown={(e) => e.key === 'Enter' && triggerFacility('cook-areas')}
            >
              <rect x="932" y="322" width="108" height="48" rx="4" fill="#8C99A6" fillOpacity="0.72" stroke="#4D5866" strokeWidth="1.4" />
              {[948, 974, 1000, 1020].map((tx) => (
                <rect key={tx} x={tx} y="336" width="14" height="22" rx="2" fill="#A97449" stroke="#6E492B" strokeWidth="1" />
              ))}
            </g>
          </g>

          {/* Unrotated crisp Dining Hall tag with fork-and-knife icon */}
          <g
            className="guide-2d-clickable"
            onClick={() => triggerFacility('dining')}
            role="button"
            tabIndex={0}
            aria-label="餐廳（早餐區・可烹煮）"
            onKeyDown={(e) => e.key === 'Enter' && triggerFacility('dining')}
          >
            <rect
              x="882"
              y="188"
              width="126"
              height="26"
              rx="13"
              fill={selectedFacilityId === 'dining' ? '#D97706' : '#FFFDF9'}
              stroke={selectedFacilityId === 'dining' ? '#FFFFFF' : '#7B6D5D'}
              strokeWidth="1.3"
            />
            <text
              x="952"
              y="205"
              textAnchor="middle"
              fill={selectedFacilityId === 'dining' ? '#FFFFFF' : '#2E2A24'}
              fontSize="11.5"
              fontWeight="800"
            >
              餐廳（早餐區）
            </text>
            <g transform="translate(891, 194)" color={selectedFacilityId === 'dining' ? '#FFFFFF' : '#D97706'}>
              <Utensils size={13} />
            </g>
          </g>

          {/* 11. Entrance Signboard (unlabeled wooden sign right where access road starts) */}
          <g filter="url(#wc-drop-shadow)">
            <rect x="698" y="576" width="4" height="20" fill="#6E4E34" />
            <rect x="742" y="576" width="4" height="20" fill="#6E4E34" />
            <rect x="692" y="558" width="60" height="22" rx="3" fill="#9E734E" stroke="#533D2A" strokeWidth="1.3" />
            <rect x="696" y="562" width="52" height="14" rx="2" fill="#FCF9F2" />
          </g>

          {/* 12. Watercolor Alpine Cedar & Broadleaf Trees */}
          <g pointerEvents="none">
            {CEDAR_POSITIONS.map(([tx, ty, sc]) => (
              <g key={`${tx}-${ty}`} transform={`translate(${tx}, ${ty}) scale(${sc})`}>
                <ellipse cx="3" cy="24" rx="14" ry="5" fill="#4E6542" opacity="0.22" />
                <rect x="-3" y="8" width="6" height="16" fill="#785B44" stroke="#453528" strokeWidth="1" />
                <polygon points="0,-16 -18,12 18,12" fill="#679053" stroke="#3E4C37" strokeWidth="1.3" />
                <polygon points="0,-28 -14,-2 14,-2" fill="#77A15E" stroke="#3E4C37" strokeWidth="1.3" />
              </g>
            ))}
            {BROADLEAF_POSITIONS.map(([tx, ty, sc]) => (
              <g key={`${tx}-${ty}`} transform={`translate(${tx}, ${ty}) scale(${sc})`}>
                <ellipse cx="2" cy="22" rx="15" ry="5" fill="#4E6542" opacity="0.2" />
                <rect x="-3" y="8" width="6" height="14" fill="#785B44" stroke="#453528" strokeWidth="1" />
                <circle cx="0" cy="0" r="17" fill="#7EA65E" stroke="#3E4C37" strokeWidth="1.3" />
                <circle cx="-5" cy="-5" r="7" fill="#9CC077" opacity="0.55" />
              </g>
            ))}
          </g>

          {/* 13. Circular Cooking Icons (Utensils) across all outdoor cooking spots */}
          {[
            { id: 'c-villa', x: 316, y: 344, tip: '別墅戶外烹煮區' },
            { id: 'c-cabin', x: 443, y: 344, tip: '獨棟木屋烹煮區' },
            { id: 'c-low-l', x: 334, y: 506, tip: '下層木屋烹煮區' },
            { id: 'c-low-r', x: 722, y: 506, tip: '下層木屋烹煮區' },
            { id: 'c-tent', x: 782, y: 312, tip: '帳棚烹煮區' },
            { id: 'c-pergola', x: 960, y: 356, tip: '餐廳棚下烹煮區' },
          ].map((pin) => {
            const isSel = selectedFacilityId === 'cook-areas';
            return (
              <g
                key={pin.id}
                className="guide-2d-clickable"
                onClick={() => triggerFacility('cook-areas')}
                role="button"
                tabIndex={0}
                aria-label={pin.tip}
                onKeyDown={(e) => e.key === 'Enter' && triggerFacility('cook-areas')}
              >
                <circle
                  cx={pin.x}
                  cy={pin.y}
                  r="12"
                  fill={isSel ? '#D97706' : '#FFFBF3'}
                  stroke={isSel ? '#FFFFFF' : '#D97706'}
                  strokeWidth="2"
                />
                <g transform={`translate(${pin.x - 6}, ${pin.y - 6})`} color={isSel ? '#FFFFFF' : '#C26707'}>
                  <Utensils size={12} />
                </g>
              </g>
            );
          })}

          {/* 14. Dreamy Lalashan Sea-of-Clouds Watercolor Mist at Bottom-Right Valley */}
          <g filter="url(#wc-cloud-blur)" pointerEvents="none" opacity="0.72">
            <ellipse cx="950" cy="596" rx="115" ry="38" fill="#FFFCF6" />
            <ellipse cx="1045" cy="548" rx="95" ry="36" fill="#FFFCF6" />
            <ellipse cx="868" cy="624" rx="88" ry="28" fill="#FFFCF6" />
          </g>

          {/* Orientation compass caption */}
          <g pointerEvents="none">
            <rect x="26" y="22" width="154" height="28" rx="14" fill="#FFFDF9" fillOpacity="0.88" stroke="#CBBFA9" strokeWidth="1" />
            <text x="103" y="40" textAnchor="middle" fill="#3B4D45" fontSize="11.5" fontWeight="700">
              ▼ 南向 180° 山谷雲海
            </text>
          </g>

          {/* Subtle cold-press watercolor paper grain overlay across entire map */}
          <rect width="1120" height="670" rx="18" filter="url(#wc-paper-grain)" pointerEvents="none" />
        </svg>
      </div>

      {/* Compact Quick-Tap Room Index Strip below map (super handy on mobile screens) */}
      <div className="guide-2d-quickbar">
        <div className="guide-2d-quick-group">
          <span className="guide-2d-quick-title">侑德園（左／下層）</span>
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
          </div>
        </div>
        <div className="guide-2d-quick-group">
          <span className="guide-2d-quick-title">侑德心悅（本館 {lodgeFloor}）</span>
          <div className="guide-2d-quick-chips">
            {[...activeFloorSpec.backCodes, ...activeFloorSpec.frontCodes].map((code) => (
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
      </div>
    </div>
  );
}
