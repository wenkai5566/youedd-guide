import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  Coffee,
  Flame,
  MapPin,
  ParkingSquare,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PUBLIC_FACILITIES,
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

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string; count: number }> = [
  {
    id: 'all',
    label: '全部',
    count: GUEST_ROOMS.length + PUBLIC_FACILITIES.length + PARKING_SPOTS.length,
  },
  {
    id: 'xinyue',
    label: '本館套房',
    count: GUEST_ROOMS.filter((r) => r.building === 'xinyue').length,
  },
  {
    id: 'youde',
    label: '獨棟木屋',
    count: GUEST_ROOMS.filter((r) => r.building === 'youde').length,
  },
  {
    id: 'facilities',
    label: '公共設施',
    count: PUBLIC_FACILITIES.length,
  },
  {
    id: 'parking',
    label: '停車場',
    count: PARKING_SPOTS.length,
  },
];

const CAPACITY_CHIPS: Array<{ id: CapacityFilter; label: string; shortLabel: string }> = [
  { id: 'any', label: '不限人數', shortLabel: '人數' },
  { id: '2', label: '2 人', shortLabel: '2人' },
  { id: '4', label: '4 人', shortLabel: '4人' },
  { id: '6', label: '可連通 6 人', shortLabel: '6人連通' },
  { id: '8+', label: '8~10 人包棟', shortLabel: '包棟' },
];

function matchesCapacity(room: GuestRoom, cap: CapacityFilter): boolean {
  if (cap === 'any') return true;
  if (cap === '2') return room.standardCapacity <= 2;
  if (cap === '4') return room.standardCapacity === 4 || (room.standardCapacity <= 2 && room.maxCapacity >= 4);
  if (cap === '6') return Boolean(room.connectingRoomCode);
  return room.standardCapacity >= 8;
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
  const [isCapDrawerOpen, setIsCapDrawerOpen] = useState(false);
  const catRefs = useRef<Partial<Record<CategoryFilter, HTMLButtonElement | null>>>({});

  const showRoomFilter = category === 'all' || category === 'xinyue' || category === 'youde';
  const showXinyue = category === 'all' || category === 'xinyue';
  const showYoude = category === 'all' || category === 'youde';
  const showFacilities =
    (category === 'all' && capacity === 'any') || category === 'facilities';
  const showParking =
    (category === 'all' && capacity === 'any') || category === 'parking';

  const activeCapMeta = CAPACITY_CHIPS.find((c) => c.id === capacity) ?? CAPACITY_CHIPS[0];

  const lodgeRooms = useMemo(
    () =>
      GUEST_ROOMS.filter(
        (r) => r.building === 'xinyue' && matchesCapacity(r, capacity)
      ),
    [capacity]
  );

  const youdeRooms = useMemo(
    () =>
      GUEST_ROOMS.filter(
        (r) => r.building === 'youde' && matchesCapacity(r, capacity)
      ),
    [capacity]
  );

  const handleCategorySelect = (tabId: CategoryFilter) => {
    setCategory(tabId);
    if (tabId === 'facilities' || tabId === 'parking') {
      setCapacity('any');
      setIsCapDrawerOpen(false);
    }
    catRefs.current[tabId]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  };

  const renderRoomCard = (room: GuestRoom) => {
    const cover = room.photos?.[0];
    const photoCount = room.photos?.length ?? 0;
    const isSelected = selectedRoomId === room.id;
    const hasTiers = Boolean(room.rateTiers?.length);
    const shortTags = room.highlights.slice(0, 2);

    return (
      <article
        key={room.id}
        className={`guide-room-card ${isSelected ? 'is-selected' : ''}`}
      >
        <div
          className="guide-room-media"
          role="button"
          tabIndex={0}
          aria-label={`查看 ${room.name} 官網實景照片與詳情`}
          onClick={() => onPreviewRoom(room)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPreviewRoom(room);
            }
          }}
        >
          {cover ? (
            <img
              src={cover}
              alt={`${room.name} 官網實景封面`}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="guide-room-media-placeholder" aria-hidden="true">
              <Camera size={22} />
            </div>
          )}
          <span className="guide-room-media-badge">
            {room.building === 'xinyue' ? `本館 ${room.floorLabel}` : '獨棟'}・
            {room.standardCapacity}
            {room.maxCapacity > room.standardCapacity ? `~${room.maxCapacity}` : ''}人
          </span>
          {photoCount > 0 && (
            <span className="guide-room-photo-pill">
              <Camera size={11} aria-hidden="true" />
              {photoCount}
            </span>
          )}
        </div>

        <header className="guide-room-card-head">
          <h3>
            <button
              type="button"
              className="guide-room-title-btn"
              onClick={() => onPreviewRoom(room)}
            >
              {room.name}
            </button>
          </h3>
          <span className="guide-room-cap-tag">
            <Users size={12} aria-hidden="true" />
            {room.standardCapacity}
            {room.maxCapacity > room.standardCapacity ? `~${room.maxCapacity}` : ''}人
          </span>
        </header>

        <div className="guide-room-card-tags">
          {shortTags.map((tag) => (
            <span key={tag} className="guide-room-mini-tag">
              {tag}
            </span>
          ))}
        </div>

        <footer className="guide-room-card-foot">
          <div className="guide-room-price">
            <strong>
              平日 ${room.standardRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </strong>
            <span>
              假日 ${room.weekendRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </span>
          </div>
          <div className="guide-room-actions">
            <button
              type="button"
              className="guide-room-btn is-photo"
              onClick={() => onPreviewRoom(room)}
            >
              <Camera size={13} aria-hidden="true" />
              實景
            </button>
            <button
              type="button"
              className="guide-room-btn is-locate"
              onClick={() => onLocateRoom(room)}
            >
              <MapPin size={13} aria-hidden="true" />
              位置
            </button>
          </div>
        </footer>
      </article>
    );
  };

  const noRoomsMatched =
    showRoomFilter &&
    ((showXinyue ? lodgeRooms.length : 0) + (showYoude ? youdeRooms.length : 0)) === 0;

  return (
    <div className="guide-dir-wrap">
      {/* Compact Natural-Scrolling Stay Essentials Strip (does NOT stick on scroll) */}
      <section className="guide-essentials-strip" aria-label="入住須知摘要">
        <span className="guide-essential-pill">
          <Clock size={13} aria-hidden="true" />
          <strong>15:00 入住</strong>／11:00 退房
        </span>
        <span className="guide-essential-pill">
          <Coffee size={13} aria-hidden="true" />
          <strong>均附早餐</strong>（蛋奶素可先告知）
        </span>
        <span className="guide-essential-pill">
          <Flame size={13} aria-hidden="true" />
          <strong>6 處烹煮區</strong>
        </span>
        <span className="guide-essential-pill">
          <ParkingSquare size={13} aria-hidden="true" />
          <strong>3 處免費停車</strong>（14 位）
        </span>
      </section>

      {/* Ultra-Compact Single-Row Sticky Filter Bar (<10% viewport height on mobile!) */}
      <div className="guide-dir-filter-bar">
        <div className="guide-dir-filter-row">
          <div
            className="guide-dir-cat-pills"
            role="tablist"
            aria-label="篩選房型與設施分類"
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
                <span>{tab.label}</span>
                <span className="guide-dir-cat-count">{tab.count}</span>
              </button>
            ))}
          </div>

          {showRoomFilter && (
            <button
              type="button"
              className={`guide-dir-cap-toggle ${capacity !== 'any' || isCapDrawerOpen ? 'is-active' : ''}`}
              aria-expanded={isCapDrawerOpen}
              aria-label="依入住人數篩選房型"
              onClick={() => setIsCapDrawerOpen((open) => !open)}
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
              <span>{activeCapMeta.shortLabel}</span>
              {capacity !== 'any' && (
                <X
                  size={12}
                  aria-hidden="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCapacity('any');
                  }}
                />
              )}
            </button>
          )}
        </div>

        {/* On-demand single-row horizontal capacity chips (collapsed by default on mobile) */}
        {showRoomFilter && (
          <div
            className={`guide-dir-cap-pills ${isCapDrawerOpen ? 'is-mobile-open' : ''}`}
            role="group"
            aria-label="依入住人數快速篩選"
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
          </div>
        )}
      </div>

      {noRoomsMatched && (
        <div className="guide-dir-empty">
          <p>此分類下沒有符合所選人數的房型。</p>
          <button
            type="button"
            className="guide-dir-reset-btn"
            onClick={() => {
              setCategory('all');
              setCapacity('any');
            }}
          >
            重設所有篩選條件
          </button>
        </div>
      )}

      {/* Section 1: Youde Garden Detached Cabins & Villa */}
      {showYoude && youdeRooms.length > 0 && (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>侑德園・獨棟別墅與景觀木屋（{youdeRooms.length} 棟）</h2>
            <span>均附獨立景觀庭園與專屬戶外烹煮區・點照片看官網相簿</span>
          </div>
          <div className="guide-room-grid">
            {youdeRooms.map(renderRoomCard)}
          </div>
        </section>
      )}

      {/* Section 2: Main Lodge Rooms */}
      {showXinyue && lodgeRooms.length > 0 && (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>侑德心悅・本館 1F～3F 套房（{lodgeRooms.length} 間）</h2>
            <span>同樓層 4 人山景房＋2 人房可連通成 6 人空間</span>
          </div>
          <div className="guide-room-grid">
            {lodgeRooms.map(renderRoomCard)}
          </div>
        </section>
      )}

      {/* Section 3: Public Facilities */}
      {showFacilities && (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>公共設施與休憩空間（{PUBLIC_FACILITIES.length} 處）</h2>
            <span>點擊照片看官網實景，或一鍵在園區地圖定位</span>
          </div>
          <div className="guide-fac-grid">
            {PUBLIC_FACILITIES.map((fac) => {
              const cover = fac.photos?.[0];
              const isSelected = selectedFacilityId === fac.id;
              return (
                <article
                  key={fac.id}
                  className={`guide-fac-card ${isSelected ? 'is-selected' : ''}`}
                >
                  {cover && (
                    <img
                      src={cover}
                      alt={`${fac.title} 官網實景`}
                      className="guide-fac-img"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onClick={() => onPreviewFacility(fac)}
                    />
                  )}
                  <header className="guide-fac-head">
                    <span className="guide-sheet-pill is-facility">{fac.badge}</span>
                    <h3>{fac.title}</h3>
                  </header>
                  <p className="guide-fac-desc">{fac.detail}</p>
                  <footer className="guide-fac-foot">
                    <button
                      type="button"
                      className="guide-room-btn is-photo"
                      onClick={() => onPreviewFacility(fac)}
                    >
                      <Camera size={13} aria-hidden="true" />
                      看實景照
                    </button>
                    <button
                      type="button"
                      className="guide-room-btn is-locate"
                      onClick={() => onLocateFacility(fac)}
                    >
                      <MapPin size={13} aria-hidden="true" />
                      地圖位置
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
            <h2>園區免費停車場（3 處・合計 14 車位）</h2>
            <span>依入住房型停放最近車位，搬運行李最省力</span>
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
                      <h3>{spot.title}</h3>
                      <span className="guide-park-cap">約 {spot.capacity} 個車位</span>
                    </div>
                  </header>
                  <p className="guide-park-desc">{spot.detail}</p>
                  <div className="guide-dir-note">
                    <MapPin size={13} aria-hidden="true" />
                    <span>{spot.bestFor}</span>
                  </div>
                  <footer className="guide-park-foot">
                    <button
                      type="button"
                      className="guide-room-btn is-photo"
                      onClick={() => onPreviewParking(spot)}
                    >
                      詳情
                    </button>
                    <button
                      type="button"
                      className="guide-room-btn is-locate"
                      onClick={() => onLocateParking(spot)}
                    >
                      <MapPin size={13} aria-hidden="true" />
                      地圖位置
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
