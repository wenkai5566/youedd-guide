import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Link2,
  MapPin,
  ParkingSquare,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  PARKING_SPOTS,
  ROOM_CATEGORY_META,
  type FacilityInfo,
  type GuestRoom,
  type ParkingSpotInfo,
} from '../data/campusGuideData';

export type SelectedSpot =
  | { kind: 'room'; room: GuestRoom }
  | { kind: 'parking'; spot: ParkingSpotInfo }
  | { kind: 'facility'; facility: FacilityInfo };

interface SpotDetailSheetProps {
  selected: SelectedSpot;
  copiedSpotKey: string | null;
  onClose: () => void;
  onShareSpot: (spotKey: string, title: string) => void;
  onFocusParking: (spot: ParkingSpotInfo) => void;
  onJumpRoomByCode?: (code: string) => void;
}

function getSelectedKey(selected: SelectedSpot): string {
  if (selected.kind === 'room') return `room:${selected.room.id}`;
  if (selected.kind === 'parking') return `parking:${selected.spot.id}`;
  return `facility:${selected.facility.id}`;
}

export function SpotDetailSheet({
  selected,
  copiedSpotKey,
  onClose,
  onShareSpot,
  onFocusParking,
  onJumpRoomByCode,
}: SpotDetailSheetProps) {
  const selectionKey = getSelectedKey(selected);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const isMobileExpanded = expandedKey === selectionKey;

  const toggleMobileExpand = () => {
    setExpandedKey((prev) => (prev === selectionKey ? null : selectionKey));
  };

  if (selected.kind === 'room') {
    const { room } = selected;
    const cat = ROOM_CATEGORY_META[room.category];
    const nearbyParking = PARKING_SPOTS.find((p) => p.id === room.nearbyParkingId);
    const spotKey = room.code;
    const isCopied = copiedSpotKey === spotKey;
    const compactPrice = room.rateTiers
      ? `平日 NT$ ${room.rateTiers[0].standardRate.toLocaleString()} 起`
      : `平日 $${room.standardRate.toLocaleString()} ／ 假日 $${room.weekendRate.toLocaleString()}`;

    return (
      <aside
        className={`guide-sheet ${isMobileExpanded ? 'is-mobile-expanded' : ''}`}
        aria-label={`${room.name} 詳細介紹`}
      >
        <div className="guide-sheet-head">
          <div className="guide-sheet-title-wrap">
            <span
              className="guide-sheet-pill"
              style={{ backgroundColor: cat.cssSoft, color: cat.cssFill }}
            >
              {room.building === 'xinyue' ? `本館 ${room.floorLabel}` : '侑德園・獨棟'}
            </span>
            <h3>{room.name}</h3>
            <div className="guide-sheet-compact-meta">
              <span>
                標準 {room.standardCapacity} 人
                {room.maxCapacity > room.standardCapacity ? `（最多 ${room.maxCapacity}）` : ''}
              </span>
              <span>·</span>
              <strong>{compactPrice}</strong>
            </div>
          </div>

          <div className="guide-sheet-head-actions">
            <button
              type="button"
              className="guide-sheet-expand-btn"
              aria-expanded={isMobileExpanded}
              onClick={toggleMobileExpand}
            >
              <span>{isMobileExpanded ? '收合' : '詳情'}</span>
              {isMobileExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>
            <button
              type="button"
              className="guide-icon-close"
              aria-label="關閉房型介紹"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="guide-sheet-body">
          <p className="guide-sheet-desc">{room.description}</p>

          <div className="guide-sheet-tags">
            <span className="guide-tag">
              <Users size={13} />
              標準 {room.standardCapacity} 人
              {room.maxCapacity > room.standardCapacity
                ? `（最多 ${room.maxCapacity} 人）`
                : ''}
            </span>
            {room.highlights.map((h) => (
              <span key={h} className="guide-tag is-soft">
                <Sparkles size={12} />
                {h}
              </span>
            ))}
          </div>

          <div className="guide-rate-box">
            <div className="guide-rate-title">參考房價（實際依訂房確認為準）</div>
            {room.rateTiers ? (
              <div className="guide-rate-tiers">
                {room.rateTiers.map((t) => (
                  <div key={t.label} className="guide-rate-tier-row">
                    <span>{t.label}</span>
                    <strong>
                      平日 NT$ {t.standardRate.toLocaleString()} ／ 假日 NT${' '}
                      {t.weekendRate.toLocaleString()}
                    </strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="guide-rate-tier-row">
                <span>每晚房價</span>
                <strong>
                  平日 NT$ {room.standardRate.toLocaleString()} ／ 假日 NT${' '}
                  {room.weekendRate.toLocaleString()}
                </strong>
              </div>
            )}
          </div>

          <div className="guide-sheet-links">
            {room.connectingRoomCode && onJumpRoomByCode && (
              <button
                type="button"
                className="guide-link-chip"
                onClick={() => onJumpRoomByCode(room.connectingRoomCode!)}
              >
                <Link2 size={14} />
                查看連通房 {room.connectingRoomCode}
              </button>
            )}
            {nearbyParking && (
              <button
                type="button"
                className="guide-link-chip"
                onClick={() => onFocusParking(nearbyParking)}
              >
                <ParkingSquare size={14} />
                建議停放：{nearbyParking.title}（{nearbyParking.capacity}車）
              </button>
            )}
          </div>
        </div>

        <div className="guide-sheet-foot">
          <button
            type="button"
            className="guide-share-cta"
            onClick={() => onShareSpot(spotKey, room.name)}
          >
            {isCopied ? <Check size={15} /> : <Share2 size={15} />}
            {isCopied ? '已複製專屬連結，可直接貼到 LINE' : '複製此房型連結（分享給親友）'}
          </button>
        </div>
      </aside>
    );
  }

  if (selected.kind === 'parking') {
    const { spot } = selected;
    const isCopied = copiedSpotKey === spot.id;

    return (
      <aside
        className={`guide-sheet ${isMobileExpanded ? 'is-mobile-expanded' : ''}`}
        aria-label={`${spot.title} 停車資訊`}
      >
        <div className="guide-sheet-head">
          <div className="guide-sheet-title-wrap">
            <span className="guide-sheet-pill is-parking">
              停車場 P・約 {spot.capacity} 車位
            </span>
            <h3>{spot.title}</h3>
            <div className="guide-sheet-compact-meta">
              <span>{spot.bestFor}</span>
            </div>
          </div>
          <div className="guide-sheet-head-actions">
            <button
              type="button"
              className="guide-sheet-expand-btn"
              aria-expanded={isMobileExpanded}
              onClick={toggleMobileExpand}
            >
              <span>{isMobileExpanded ? '收合' : '詳情'}</span>
              {isMobileExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>
            <button
              type="button"
              className="guide-icon-close"
              aria-label="關閉停車資訊"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="guide-sheet-body">
          <p className="guide-sheet-desc">{spot.detail}</p>
          <div className="guide-parking-best">
            <MapPin size={14} />
            <span>{spot.bestFor}</span>
          </div>
        </div>

        <div className="guide-sheet-foot">
          <button
            type="button"
            className="guide-share-cta"
            onClick={() => onShareSpot(spot.id, spot.title)}
          >
            {isCopied ? <Check size={15} /> : <Share2 size={15} />}
            {isCopied ? '已複製停車位置連結！' : '複製此停車場連結（貼到 LINE）'}
          </button>
        </div>
      </aside>
    );
  }

  const { facility } = selected;
  const isCopied = copiedSpotKey === facility.id;

  return (
    <aside
      className={`guide-sheet ${isMobileExpanded ? 'is-mobile-expanded' : ''}`}
      aria-label={`${facility.title} 設施介紹`}
    >
      <div className="guide-sheet-head">
        <div className="guide-sheet-title-wrap">
          <span className="guide-sheet-pill is-facility">{facility.badge}</span>
          <h3>{facility.title}</h3>
        </div>
        <div className="guide-sheet-head-actions">
          <button
            type="button"
            className="guide-sheet-expand-btn"
            aria-expanded={isMobileExpanded}
            onClick={toggleMobileExpand}
          >
            <span>{isMobileExpanded ? '收合' : '詳情'}</span>
            {isMobileExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
          <button
            type="button"
            className="guide-icon-close"
            aria-label="關閉設施介紹"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="guide-sheet-body">
        <p className="guide-sheet-desc">{facility.detail}</p>
        <div className="guide-sheet-tags">
          {facility.highlights.map((h) => (
            <span key={h} className="guide-tag is-soft">
              <Sparkles size={12} />
              {h}
            </span>
          ))}
        </div>
      </div>

      <div className="guide-sheet-foot">
        <button
          type="button"
          className="guide-share-cta"
          onClick={() => onShareSpot(facility.id, facility.title)}
        >
          {isCopied ? <Check size={15} /> : <Share2 size={15} />}
          {isCopied ? '已複製設施位置連結！' : '複製此設施連結（貼到 LINE）'}
        </button>
      </div>
    </aside>
  );
}
