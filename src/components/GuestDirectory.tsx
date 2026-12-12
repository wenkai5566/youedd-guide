import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PROPERTY_INFO,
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
  { id: 'any', label: '全部', shortLabel: '人數' },
  { id: '2', label: '2 人', shortLabel: '2人' },
  { id: '4', label: '4 人', shortLabel: '4人' },
  { id: '6', label: '6 人連通', shortLabel: '6人連通' },
  { id: '8+', label: '包棟', shortLabel: '包棟' },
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
    const capText = `${room.standardCapacity}${room.maxCapacity > room.standardCapacity ? `–${room.maxCapacity}` : ''} 人`;
    const eyebrow = room.building === 'xinyue' ? `本館 ${room.floorLabel}` : '侑德園・獨棟';
    const subSummary = [capText, ...room.highlights.slice(0, 2)].join(' · ');

    return (
      <article
        key={room.id}
        className={`guide-room-card ${isSelected ? 'is-selected' : ''}`}
      >
        <button
          type="button"
          className="guide-room-media"
          aria-label={`查看 ${room.name} 實景照片與詳情`}
          onClick={() => onPreviewRoom(room)}
        >
          {cover ? (
            <img
              src={cover}
              alt={`${room.name} 實景封面`}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="guide-room-media-placeholder" aria-hidden="true">
              <Camera size={22} />
            </div>
          )}
          {photoCount > 1 && (
            <span className="guide-room-photo-pill" aria-hidden="true">
              {photoCount} 張
            </span>
          )}
        </button>

        <header className="guide-room-card-head">
          <span className="guide-card-eyebrow">{eyebrow}</span>
          <h3>
            <button
              type="button"
              className="guide-room-title-btn"
              onClick={() => onPreviewRoom(room)}
            >
              {room.name}
            </button>
          </h3>
          <p className="guide-room-card-sub">{subSummary}</p>
        </header>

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
              className="guide-room-text-btn"
              onClick={() => onPreviewRoom(room)}
            >
              照片
            </button>
            <span className="guide-room-action-dot" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              className="guide-room-text-btn is-accent"
              onClick={() => onLocateRoom(room)}
            >
              地圖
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
      <p className="guide-essentials-line" aria-label="入住須知">
        入住 15:00 · 退房 11:00 · 均附早餐 · 免費停車
      </p>

      {/* Ultra-Compact Single-Row Sticky Filter Bar (<44px on mobile) */}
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
            <button
              type="button"
              className={`guide-dir-cap-toggle ${capacity !== 'any' || isCapDrawerOpen ? 'is-active' : ''}`}
              aria-expanded={isCapDrawerOpen}
              aria-label="依人數篩選"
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

        {/* On-demand single-row horizontal capacity options (collapsed by default on mobile) */}
        {showRoomFilter && (
          <div
            className={`guide-dir-cap-pills ${isCapDrawerOpen ? 'is-mobile-open' : ''}`}
            role="group"
            aria-label="依人數篩選"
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
          <p>沒有符合人數的房型</p>
          <button
            type="button"
            className="guide-dir-reset-btn"
            onClick={() => {
              setCategory('all');
              setCapacity('any');
            }}
          >
            重設篩選
          </button>
        </div>
      )}

      {/* Section 1: Youde Garden Detached Cabins & Villa */}
      {showYoude && youdeRooms.length > 0 && (
        <section className="guide-dir-section">
          <div className="guide-dir-head">
            <h2>獨棟木屋（{youdeRooms.length}）</h2>
            <span>附獨立庭園與烹煮區</span>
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
            <h2>本館套房（{lodgeRooms.length}）</h2>
            <span>前後排可連通</span>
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
            <h2>公共設施（{PUBLIC_FACILITIES.length}）</h2>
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
                    <button
                      type="button"
                      className="guide-fac-media"
                      aria-label={`查看 ${fac.title} 實景照片`}
                      onClick={() => onPreviewFacility(fac)}
                    >
                      <img
                        src={cover}
                        alt={fac.title}
                        className="guide-fac-img"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  )}
                  <header className="guide-fac-head">
                    <span className="guide-card-eyebrow">{fac.badge}</span>
                    <h3>{fac.title}</h3>
                  </header>
                  <p className="guide-fac-desc">{fac.detail}</p>
                  <footer className="guide-fac-foot">
                    <button
                      type="button"
                      className="guide-room-text-btn"
                      onClick={() => onPreviewFacility(fac)}
                    >
                      照片
                    </button>
                    <span className="guide-room-action-dot" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      className="guide-room-text-btn is-accent"
                      onClick={() => onLocateFacility(fac)}
                    >
                      地圖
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
                      <h3>{spot.title}</h3>
                      <span className="guide-park-cap">約 {spot.capacity} 位</span>
                    </div>
                  </header>
                  <p className="guide-park-desc">{spot.detail}</p>
                  <p className="guide-dir-note">{spot.bestFor}</p>
                  <footer className="guide-park-foot">
                    <button
                      type="button"
                      className="guide-room-text-btn"
                      onClick={() => onPreviewParking(spot)}
                    >
                      說明
                    </button>
                    <span className="guide-room-action-dot" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      className="guide-room-text-btn is-accent"
                      onClick={() => onLocateParking(spot)}
                    >
                      地圖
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
            {PROPERTY_INFO.checkInTime} · {PROPERTY_INFO.checkOutTime} · {PROPERTY_INFO.breakfastNote}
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
