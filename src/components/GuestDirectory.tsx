import {
  Clock,
  Coffee,
  Compass,
  Flame,
  MapPin,
  ParkingSquare,
  Users,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PROPERTY_INFO,
  PUBLIC_FACILITIES,
  ROOM_CATEGORY_META,
  type FacilityInfo,
  type GuestRoom,
  type ParkingSpotInfo,
} from '../data/campusGuideData';

interface GuestDirectoryProps {
  onLocateRoomIn3D: (room: GuestRoom) => void;
  onLocateParkingIn3D: (spot: ParkingSpotInfo) => void;
  onLocateFacilityIn3D: (facility: FacilityInfo) => void;
}

export function GuestDirectory({
  onLocateRoomIn3D,
  onLocateParkingIn3D,
  onLocateFacilityIn3D,
}: GuestDirectoryProps) {
  const lodgeRooms = GUEST_ROOMS.filter((r) => r.building === 'xinyue');
  const youdeRooms = GUEST_ROOMS.filter((r) => r.building === 'youde');

  return (
    <div className="guide-dir-wrap">
      {/* Stay Essentials Banner */}
      <section className="guide-info-cards" aria-label="入住須知摘要">
        <div className="guide-info-card">
          <Clock size={18} />
          <div>
            <strong>入住／退房時間</strong>
            <span>
              {PROPERTY_INFO.checkInTime}・{PROPERTY_INFO.checkOutTime}
            </span>
          </div>
        </div>
        <div className="guide-info-card">
          <Coffee size={18} />
          <div>
            <strong>早餐供應</strong>
            <span>{PROPERTY_INFO.breakfastNote}</span>
          </div>
        </div>
        <div className="guide-info-card">
          <Flame size={18} />
          <div>
            <strong>戶外烹煮與泡茶</strong>
            <span>{PROPERTY_INFO.cookingNote}</span>
          </div>
        </div>
        <div className="guide-info-card">
          <ParkingSquare size={18} />
          <div>
            <strong>園區免費停車</strong>
            <span>{PROPERTY_INFO.parkingSummary}</span>
          </div>
        </div>
      </section>

      {/* Public Facilities & Parking */}
      <section className="guide-dir-section">
        <div className="guide-dir-head">
          <h2>公共設施與 3 處停車場</h2>
          <span>點選「在 3D 地圖查看」即可飛往該位置</span>
        </div>

        <div className="guide-dir-grid">
          {PUBLIC_FACILITIES.map((fac) => (
            <article key={fac.id} className="guide-dir-card">
              <div className="guide-dir-card-top">
                <span className="guide-sheet-pill is-facility">{fac.badge}</span>
                <h3>{fac.title}</h3>
              </div>
              <p>{fac.detail}</p>
              <button
                type="button"
                className="guide-dir-jump-btn"
                onClick={() => onLocateFacilityIn3D(fac)}
              >
                <Compass size={14} />
                在 3D 地圖查看位置
              </button>
            </article>
          ))}

          {PARKING_SPOTS.map((spot) => (
            <article key={spot.id} className="guide-dir-card">
              <div className="guide-dir-card-top">
                <span className="guide-sheet-pill is-parking">
                  停車場 P・{spot.capacity} 車位
                </span>
                <h3>{spot.title}</h3>
              </div>
              <p>{spot.detail}</p>
              <div className="guide-dir-note">
                <MapPin size={13} />
                <span>{spot.bestFor}</span>
              </div>
              <button
                type="button"
                className="guide-dir-jump-btn"
                onClick={() => onLocateParkingIn3D(spot)}
              >
                <Compass size={14} />
                在 3D 地圖查看車位
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Rooms: Main Lodge */}
      <section className="guide-dir-section">
        <div className="guide-dir-head">
          <h2>侑德心悅（本館 1F～3F・11 間套房）</h2>
          <span>同樓層 4 人房＋2 人房可連通成 6 人大空間</span>
        </div>
        <div className="guide-dir-grid">
          {lodgeRooms.map((room) => {
            const cat = ROOM_CATEGORY_META[room.category];
            return (
              <article key={room.id} className="guide-dir-card">
                <div className="guide-dir-card-top">
                  <span
                    className="guide-sheet-pill"
                    style={{ backgroundColor: cat.cssSoft, color: cat.cssFill }}
                  >
                    {room.floorLabel}・{cat.label}
                  </span>
                  <h3>{room.name}</h3>
                </div>
                <p>{room.description}</p>
                <div className="guide-dir-meta">
                  <span>
                    <Users size={13} /> {room.standardCapacity}
                    {room.maxCapacity > room.standardCapacity
                      ? `~${room.maxCapacity}`
                      : ''}
                    人
                  </span>
                  <strong>
                    平日 ${room.standardRate.toLocaleString()} ／ 假日 $
                    {room.weekendRate.toLocaleString()}
                  </strong>
                </div>
                <button
                  type="button"
                  className="guide-dir-jump-btn"
                  onClick={() => onLocateRoomIn3D(room)}
                >
                  <Compass size={14} />
                  在 3D 地圖定位此房
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Rooms: Youde Garden */}
      <section className="guide-dir-section">
        <div className="guide-dir-head">
          <h2>侑德園（獨棟別墅與景觀木屋・4 棟）</h2>
          <span>均附獨立景觀庭園與戶外烹煮區</span>
        </div>
        <div className="guide-dir-grid">
          {youdeRooms.map((room) => {
            const cat = ROOM_CATEGORY_META[room.category];
            return (
              <article key={room.id} className="guide-dir-card">
                <div className="guide-dir-card-top">
                  <span
                    className="guide-sheet-pill"
                    style={{ backgroundColor: cat.cssSoft, color: cat.cssFill }}
                  >
                    獨棟・{cat.label}
                  </span>
                  <h3>{room.name}</h3>
                </div>
                <p>{room.description}</p>
                <div className="guide-dir-meta">
                  <span>
                    <Users size={13} /> {room.standardCapacity}
                    {room.maxCapacity > room.standardCapacity
                      ? `~${room.maxCapacity}`
                      : ''}
                    人
                  </span>
                  <strong>
                    平日 ${room.standardRate.toLocaleString()} 起 ／ 假日 $
                    {room.weekendRate.toLocaleString()} 起
                  </strong>
                </div>
                <button
                  type="button"
                  className="guide-dir-jump-btn"
                  onClick={() => onLocateRoomIn3D(room)}
                >
                  <Compass size={14} />
                  在 3D 地圖定位此棟
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
