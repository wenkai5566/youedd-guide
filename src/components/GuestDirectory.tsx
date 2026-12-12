import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  Camera,
  MapPin,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PROPERTY_INFO,
  PUBLIC_FACILITIES,
  getRoomStartingRates,
  type FacilityInfo,
  type GuestRoom,
  type ParkingSpotInfo,
} from '../data/campusGuideData';

interface GuestDirectoryProps {
  selectedRoomId?: string | null;
  selectedFacilityId?: string | null;
  selectedParkingId?: string | null;
  onPreviewRoom: (room: GuestRoom) => void;
  onPreviewFacility: (facility: FacilityInfo) => void;
  onPreviewParking: (spot: ParkingSpotInfo) => void;
  onLocateRoom: (room: GuestRoom) => void;
  onLocateParking: (spot: ParkingSpotInfo) => void;
  onLocateFacility: (facility: FacilityInfo) => void;
}

type CategoryFilter = 'all' | 'xinyue' | 'youde' | 'facilities' | 'parking';
type CapacityFilter = 'any' | '2' | '4' | '6' | '8+';
type FloorFilter = 'all' | '3F' | '2F' | '1F';
type SortMode = 'default' | 'price-asc';

const CATEGORY_TABS: Array<{
  id: CategoryFilter;
  label: string;
  shortLabel: string;
  count: number;
}> = [
  {
    id: 'all',
    label: '全部',
    shortLabel: '全部',
    count: GUEST_ROOMS.length + PUBLIC_FACILITIES.length + PARKING_SPOTS.length,
  },
  {
    id: 'xinyue',
    label: '本館套房',
    shortLabel: '本館',
    count: GUEST_ROOMS.filter((r) => r.building === 'xinyue').length,
  },
  {
    id: 'youde',
    label: '獨棟木屋',
    shortLabel: '木屋',
    count: GUEST_ROOMS.filter((r) => r.building === 'youde').length,
  },
  {
    id: 'facilities',
    label: '公共設施',
    shortLabel: '設施',
    count: PUBLIC_FACILITIES.length,
  },
  {
    id: 'parking',
    label: '停車場',
    shortLabel: '停車',
    count: PARKING_SPOTS.length,
  },
];

const CAPACITY_CHIPS: Array<{ id: CapacityFilter; label: string; shortLabel: string }> = [
  { id: 'any', label: '全部', shortLabel: '篩選' },
  { id: '2', label: '2 人', shortLabel: '2人' },
  { id: '4', label: '4 人', shortLabel: '4人' },
  { id: '6', label: '6 人連通', shortLabel: '6人連通' },
  { id: '8+', label: '包棟', shortLabel: '包棟' },
];

const LODGE_FLOOR_GROUPS: Array<{
  floor: '3F' | '2F' | '1F';
  subtitle: string;
  roomCodes: string[];
}> = [
  { floor: '3F', subtitle: '最高層視野', roomCodes: ['E', 'F', 'E1'] },
  { floor: '2F', subtitle: '景觀中層', roomCodes: ['C', 'D', 'C1', 'D1'] },
  { floor: '1F', subtitle: '免爬樓梯', roomCodes: ['A', 'B', 'A1', 'B1'] },
];

const LODGE_DISPLAY_ORDER = LODGE_FLOOR_GROUPS.flatMap((g) => g.roomCodes);

function matchesCapacity(room: GuestRoom, cap: CapacityFilter): boolean {
  if (cap === 'any') return true;
  if (cap === '2') return room.standardCapacity <= 2;
  if (cap === '4')
    return (
      room.standardCapacity === 4 ||
      (room.standardCapacity <= 2 && room.maxCapacity >= 4)
    );
  if (cap === '6') return Boolean(room.connectingRoomCode);
  return room.standardCapacity >= 8;
}

function getRoomBadgeMeta(room: GuestRoom): { text: string; tone: 'valley' | 'forest' | 'cabin' } {
  if (room.building === 'xinyue') {
    const isValley = room.orientation !== 'forest';
    return {
      text: `${room.floorLabel} · ${isValley ? '面山谷' : '面樹林'}`,
      tone: isValley ? 'valley' : 'forest',
    };
  }
  if (room.category === 'villa') {
    return { text: '獨棟包棟', tone: 'cabin' };
  }
  return {
    text: room.zoneId === 'upper-cabins' ? '上層獨棟' : '下層景觀',
    tone: 'cabin',
  };
}

export function GuestDirectory({
  selectedRoomId = null,
  selectedFacilityId = null,
  selectedParkingId = null,
  onPreviewRoom,
  onPreviewFacility,
  onPreviewParking,
  onLocateRoom,
  onLocateParking,
  onLocateFacility,
}: GuestDirectoryProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [capacity, setCapacity] = useState<CapacityFilter>('any');
  const [lodgeFloor, setLodgeFloor] = useState<FloorFilter>('all');
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [isCapDrawerOpen, setIsCapDrawerOpen] = useState(false);
  const catRefs = useRef<Partial<Record<CategoryFilter, HTMLButtonElement | null>>>({});

  const showRoomFilter = category === 'all' || category === 'xinyue' || category === 'youde';
  const showXinyue = category === 'all' || category === 'xinyue';
  const showYoude = category === 'all' || category === 'youde';
  const showFacilities =
    (category === 'all' && capacity === 'any' && sortBy === 'default') ||
    category === 'facilities';
  const showParking =
    (category === 'all' && capacity === 'any' && sortBy === 'default') ||
    category === 'parking';

  const activeCapMeta = CAPACITY_CHIPS.find((c) => c.id === capacity) ?? CAPACITY_CHIPS[0];
  const hasActiveRoomControls = capacity !== 'any' || sortBy !== 'default';

  const lodgeRooms = useMemo(() => {
    const filtered = GUEST_ROOMS.filter(
      (r) =>
        r.building === 'xinyue' &&
        matchesCapacity(r, capacity) &&
        (lodgeFloor === 'all' || r.floorLabel === lodgeFloor)
    );
    return [...filtered].sort((a, b) => {
      if (sortBy === 'price-asc') {
        const diff =
          getRoomStartingRates(a).standardRate - getRoomStartingRates(b).standardRate;
        if (diff !== 0) return diff;
      }
      return LODGE_DISPLAY_ORDER.indexOf(a.code) - LODGE_DISPLAY_ORDER.indexOf(b.code);
    });
  }, [capacity, lodgeFloor, sortBy]);

  const youdeRooms = useMemo(() => {
    const filtered = GUEST_ROOMS.filter(
      (r) => r.building === 'youde' && matchesCapacity(r, capacity)
    );
    if (sortBy === 'price-asc') {
      return [...filtered].sort(
        (a, b) =>
          getRoomStartingRates(a).standardRate - getRoomStartingRates(b).standardRate
      );
    }
    return filtered;
  }, [capacity, sortBy]);

  const allSortedRooms = useMemo(() => {
    if (sortBy !== 'price-asc' || category !== 'all') return [];
    return [...youdeRooms, ...lodgeRooms].sort(
      (a, b) =>
        getRoomStartingRates(a).standardRate - getRoomStartingRates(b).standardRate
    );
  }, [sortBy, category, youdeRooms, lodgeRooms]);

  const matchedRoomCount =
    (showYoude ? youdeRooms.length : 0) + (showXinyue ? lodgeRooms.length : 0);

  const handleCategorySelect = (tabId: CategoryFilter) => {
    setCategory(tabId);
    if (tabId !== 'xinyue') {
      setLodgeFloor('all');
    }
    if (tabId === 'facilities' || tabId === 'parking') {
      setCapacity('any');
      setSortBy('default');
      setIsCapDrawerOpen(false);
    }
    catRefs.current[tabId]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  };

  const resetRoomControls = () => {
    setCapacity('any');
    setLodgeFloor('all');
    setSortBy('default');
    setIsCapDrawerOpen(false);
  };

  const renderRoomCard = (room: GuestRoom) => {
    const cover = room.photos?.[0];
    const photoCount = room.photos?.length ?? 0;
    const isSelected = selectedRoomId === room.id;
    const { standardRate, weekendRate, hasTiers } = getRoomStartingRates(room);
    const capText = `${room.standardCapacity}${room.maxCapacity > room.standardCapacity ? `–${room.maxCapacity}` : ''} 人`;
    const badge = getRoomBadgeMeta(room);
    const displayTags = [
      capText,
      ...room.highlights.filter((h) => h !== '含早餐').slice(0, 2),
    ];

    return (
      <article
        key={room.id}
        className={`guide-room-card ${isSelected ? 'is-selected' : ''}`}
      >
        <div className="guide-room-media" aria-hidden="true">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="guide-room-media-placeholder">
              <Camera size={22} />
            </div>
          )}
          <span className={`guide-room-loc-pill is-${badge.tone}`}>
            {badge.text}
          </span>
          {photoCount > 1 && (
            <span className="guide-room-photo-pill">
              <Camera size={11} />
              <span>{photoCount}</span>
            </span>
          )}
        </div>

        <header className="guide-room-card-head">
          <h3>
            <button
              type="button"
              className="guide-card-primary-btn"
              aria-label={`查看 ${room.name}（${badge.text}）實景照片與詳情`}
              onClick={() => onPreviewRoom(room)}
            >
              {room.name}
            </button>
          </h3>
          <div className="guide-room-tags" aria-label="房型特色">
            {displayTags.map((tag, idx) => (
              <span
                key={tag}
                className={`guide-room-tag ${idx === 0 ? 'is-cap' : ''}`}
              >
                {tag}
              </span>
            ))}
          </div>
        </header>

        <footer className="guide-room-card-foot">
          <div className="guide-room-price">
            <strong>
              平日 ${standardRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </strong>
            <span>
              假日 ${weekendRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </span>
          </div>
          <div className="guide-room-actions">
            <span className="guide-room-cue-pill" aria-hidden="true">
              照片
            </span>
            <button
              type="button"
              className="guide-room-map-btn"
              aria-label={`在地圖上查看 ${room.name} 位置`}
              onClick={() => onLocateRoom(room)}
            >
              <MapPin size={12} aria-hidden="true" />
              <span>地圖</span>
            </button>
          </div>
        </footer>
      </article>
    );
  };

  const noRoomsMatched = showRoomFilter && matchedRoomCount === 0;
  const shouldGroupLodgeByFloor =
    sortBy === 'default' && lodgeFloor === 'all' && capacity === 'any';

  const mobileToggleLabel =
    capacity !== 'any'
      ? activeCapMeta.shortLabel
      : sortBy === 'price-asc'
        ? '價位↑'
        : '篩選';

  return (
    <div className="guide-dir-wrap">
      <p className="guide-essentials-line" aria-label="入住須知">
        入住 15:00 · 退房 11:00 · 均附早餐 · 免費停車
      </p>

      {/* Unified Single-Row Sticky Filter & Sort Bar */}
      <div className="guide-dir-filter-bar">
        <div className="guide-dir-filter-row">
          <div
            className="guide-dir-cat-pills"
            role="tablist"
            aria-label="篩選房型與設施"
          >
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                ref={(el) => {
                  catRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                className={`guide-dir-cat-btn ${category === tab.id ? 'is-active' : ''}`}
                onClick={() => handleCategorySelect(tab.id)}
              >
                <span className="guide-dir-cat-label-full">{tab.label}</span>
                <span className="guide-dir-cat-label-short" aria-hidden="true">
                  {tab.shortLabel}
                </span>
                <span className="guide-dir-cat-count">{tab.count}</span>
              </button>
            ))}
          </div>

          {showRoomFilter && (
            <>
              {/* Desktop Inline Capacity & Price Sort Controls */}
              <div
                className="guide-dir-desktop-controls"
                role="group"
                aria-label="依人數篩選與排序"
              >
                <div className="guide-dir-cap-inline">
                  {CAPACITY_CHIPS.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={capacity === chip.id}
                      className={`guide-dir-cap-btn ${capacity === chip.id ? 'is-active' : ''}`}
                      onClick={() => setCapacity(chip.id)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <span className="guide-dir-divider" aria-hidden="true" />
                <button
                  type="button"
                  aria-pressed={sortBy === 'price-asc'}
                  className={`guide-dir-sort-btn ${sortBy === 'price-asc' ? 'is-active' : ''}`}
                  onClick={() =>
                    setSortBy((prev) => (prev === 'price-asc' ? 'default' : 'price-asc'))
                  }
                >
                  <ArrowUpDown size={12} aria-hidden="true" />
                  <span>價位低→高</span>
                </button>
              </div>

              {/* Mobile Compact Filter/Sort Toggle */}
              <button
                type="button"
                className={`guide-dir-cap-toggle ${hasActiveRoomControls || isCapDrawerOpen ? 'is-active' : ''}`}
                aria-expanded={isCapDrawerOpen}
                aria-label="篩選人數與排序"
                onClick={() => setIsCapDrawerOpen((open) => !open)}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>{mobileToggleLabel}</span>
                {hasActiveRoomControls && (
                  <X
                    size={12}
                    aria-hidden="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      resetRoomControls();
                    }}
                  />
                )}
              </button>
            </>
          )}
        </div>

        {/* Mobile On-Demand Capacity & Sort Drawer Row */}
        {showRoomFilter && (
          <div
            className={`guide-dir-cap-pills ${isCapDrawerOpen ? 'is-mobile-open' : ''}`}
            role="group"
            aria-label="依人數篩選與價位排序"
          >
            {CAPACITY_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={capacity === chip.id}
                className={`guide-dir-cap-btn ${capacity === chip.id ? 'is-active' : ''}`}
                onClick={() => {
                  setCapacity(chip.id);
                  setIsCapDrawerOpen(false);
                }}
              >
                {chip.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={sortBy === 'price-asc'}
              className={`guide-dir-cap-btn is-sort ${sortBy === 'price-asc' ? 'is-active' : ''}`}
              onClick={() => {
                setSortBy((prev) => (prev === 'price-asc' ? 'default' : 'price-asc'));
                setIsCapDrawerOpen(false);
              }}
            >
              <ArrowUpDown size={12} aria-hidden="true" />
              <span>價位低→高</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Filter Status Strip */}
      {showRoomFilter && hasActiveRoomControls && !noRoomsMatched && (
        <div className="guide-dir-status-bar">
          <span>
            顯示 <strong>{matchedRoomCount}</strong> 間房型
            {capacity !== 'any' ? ` · ${activeCapMeta.label}` : ''}
            {sortBy === 'price-asc' ? ' · 依平日價位由低到高' : ''}
          </span>
          <button
            type="button"
            className="guide-dir-clear-link"
            onClick={resetRoomControls}
          >
            重設
          </button>
        </div>
      )}

      {noRoomsMatched && (
        <div className="guide-dir-empty">
          <p>沒有符合條件的房型</p>
          <button
            type="button"
            className="guide-dir-reset-btn"
            onClick={() => {
              setCategory('all');
              resetRoomControls();
            }}
          >
            重設篩選
          </button>
        </div>
      )}

      {/* Price-Sorted Unified Room Comparison Grid (when viewing All + Price Low→High) */}
      {sortBy === 'price-asc' && category === 'all' && allSortedRooms.length > 0 ? (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>全園區房型（{allSortedRooms.length}）</h2>
            <span>依平日價位由低到高</span>
          </div>
          <div className="guide-room-grid">{allSortedRooms.map(renderRoomCard)}</div>
        </section>
      ) : (
        <>
          {/* Section 1: Youde Garden Detached Cabins & Villa */}
          {showYoude && youdeRooms.length > 0 && (
            <section className="guide-dir-section">
              <div className="guide-dir-head">
                <h2>獨棟木屋（{youdeRooms.length}）</h2>
                <span>獨立庭園・戶外烹煮</span>
              </div>
              <div className="guide-room-grid">{youdeRooms.map(renderRoomCard)}</div>
            </section>
          )}

          {/* Section 2: Main Lodge Rooms (3F → 2F → 1F) */}
          {showXinyue && lodgeRooms.length > 0 && (
            <section className="guide-dir-section">
              <div className="guide-dir-head is-lodge">
                <div className="guide-dir-head-title">
                  <h2>本館套房（{lodgeRooms.length}）</h2>
                  <span>3F 至 1F・前後排可連通</span>
                </div>
                {sortBy === 'default' && (
                  <div
                    className="guide-dir-floor-pills"
                    role="group"
                    aria-label="依樓層篩選本館套房"
                  >
                    {(['all', '3F', '2F', '1F'] as const).map((fl) => (
                      <button
                        key={fl}
                        type="button"
                        aria-pressed={lodgeFloor === fl}
                        className={`guide-dir-floor-btn ${lodgeFloor === fl ? 'is-active' : ''}`}
                        onClick={() => setLodgeFloor(fl)}
                      >
                        {fl === 'all' ? '全部' : fl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {shouldGroupLodgeByFloor ? (
                <div className="guide-dir-floor-groups">
                  {LODGE_FLOOR_GROUPS.map((group) => {
                    const floorRooms = group.roomCodes
                      .map((code) => lodgeRooms.find((r) => r.code === code))
                      .filter((r): r is GuestRoom => Boolean(r));
                    if (floorRooms.length === 0) return null;
                    return (
                      <div key={group.floor} className="guide-dir-floor-block">
                        <div className="guide-dir-floor-label">
                          <strong>{group.floor}</strong>
                          <span>{group.subtitle}</span>
                        </div>
                        <div className="guide-room-grid">
                          {floorRooms.map(renderRoomCard)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="guide-room-grid">{lodgeRooms.map(renderRoomCard)}</div>
              )}
            </section>
          )}
        </>
      )}

      {/* Section 3: Public Facilities */}
      {showFacilities && (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>公共設施（{PUBLIC_FACILITIES.length}）</h2>
          </div>
          <div className="guide-fac-grid">
            {PUBLIC_FACILITIES.map((fac) => {
              const cover = fac.photos?.[0];
              const photoCount = fac.photos?.length ?? 0;
              const isSelected = selectedFacilityId === fac.id;
              return (
                <article
                  key={fac.id}
                  className={`guide-fac-card ${isSelected ? 'is-selected' : ''}`}
                >
                  {cover && (
                    <div className="guide-fac-media" aria-hidden="true">
                      <img
                        src={cover}
                        alt=""
                        className="guide-fac-img"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                      <span className="guide-room-loc-pill is-cabin">{fac.badge}</span>
                      {photoCount > 1 && (
                        <span className="guide-room-photo-pill">
                          <Camera size={11} />
                          <span>{photoCount}</span>
                        </span>
                      )}
                    </div>
                  )}
                  <header className="guide-fac-head">
                    <h3>
                      <button
                        type="button"
                        className="guide-card-primary-btn"
                        aria-label={`查看 ${fac.title} 實景照片與說明`}
                        onClick={() => onPreviewFacility(fac)}
                      >
                        {fac.title}
                      </button>
                    </h3>
                  </header>
                  <p className="guide-fac-desc">{fac.detail}</p>
                  <footer className="guide-fac-foot">
                    <span className="guide-room-cue-pill" aria-hidden="true">
                      照片
                    </span>
                    <button
                      type="button"
                      className="guide-room-map-btn"
                      aria-label={`在地圖上查看 ${fac.title} 位置`}
                      onClick={() => onLocateFacility(fac)}
                    >
                      <MapPin size={12} aria-hidden="true" />
                      <span>地圖</span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 4: Parking Lots */}
      {showParking && (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>停車場（3 處・約 14 位）</h2>
          </div>
          <div className="guide-park-grid">
            {PARKING_SPOTS.map((spot) => {
              const isSelected = selectedParkingId === spot.id;
              return (
                <article
                  key={spot.id}
                  className={`guide-park-card ${isSelected ? 'is-selected' : ''}`}
                >
                  <header className="guide-park-head">
                    <span className="guide-park-badge" aria-hidden="true">
                      P
                    </span>
                    <div>
                      <h3>
                        <button
                          type="button"
                          className="guide-card-primary-btn"
                          aria-label={`查看 ${spot.title} 停車說明`}
                          onClick={() => onPreviewParking(spot)}
                        >
                          {spot.title}
                        </button>
                      </h3>
                      <span className="guide-park-cap">免費停車・約 {spot.capacity} 位</span>
                    </div>
                  </header>
                  <div className="guide-park-body">
                    <p className="guide-park-desc">{spot.detail}</p>
                    <p className="guide-dir-note">適用：{spot.bestFor}</p>
                  </div>
                  <footer className="guide-park-foot">
                    <span className="guide-room-cue-pill" aria-hidden="true">
                      說明
                    </span>
                    <button
                      type="button"
                      className="guide-room-map-btn"
                      aria-label={`在地圖上查看 ${spot.title} 位置`}
                      onClick={() => onLocateParking(spot)}
                    >
                      <MapPin size={12} aria-hidden="true" />
                      <span>地圖</span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Subtle Hospitality Footer */}
      <footer className="guide-dir-footer">
        <div className="guide-dir-footer-brand">
          <strong>{PROPERTY_INFO.brandName}</strong>
          <span>
            {PROPERTY_INFO.checkInTime} · {PROPERTY_INFO.checkOutTime} ·{' '}
            {PROPERTY_INFO.breakfastNote}
          </span>
        </div>
        <a
          href={PROPERTY_INFO.officialWebsite}
          target="_blank"
          rel="noopener noreferrer"
          className="guide-dir-footer-link"
        >
          <span>官方網站</span>
          <ArrowUpRight size={13} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
