import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Maximize2,
  Share2,
  X,
} from 'lucide-react';
import {
  PARKING_SPOTS,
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

interface OfficialPhotoGalleryProps {
  title: string;
  photos: string[];
  officialUrl?: string;
}

function OfficialPhotoGallery({
  title,
  photos,
  officialUrl,
}: OfficialPhotoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const lightboxTitleId = useId();
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const validPhotos = photos.filter((u) => !failedUrls.has(u));
  const safeIndex =
    validPhotos.length > 0 ? Math.min(activeIndex, validPhotos.length - 1) : 0;
  const activeUrl = validPhotos[safeIndex];

  // Safari fallback for closedby="any" light dismiss (following modern-web-guidance dialog spec)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      setIsLightboxOpen(false);
    };
    dialog.addEventListener('close', handleClose);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => {
        dialog.removeEventListener('close', handleClose);
      };
    }

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  // Keyboard arrow navigation while native modal lightbox is open (Esc is handled natively by <dialog>)
  useEffect(() => {
    if (!isLightboxOpen || validPhotos.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + validPhotos.length) % validPhotos.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % validPhotos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen, validPhotos.length]);

  const openLightbox = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open || !activeUrl) return;
    dialog.showModal();
    setIsLightboxOpen(true);
  };

  const closeLightbox = () => {
    dialogRef.current?.close();
  };

  const goPrev = () => {
    if (validPhotos.length <= 1) return;
    setActiveIndex((i) => (i - 1 + validPhotos.length) % validPhotos.length);
  };

  const goNext = () => {
    if (validPhotos.length <= 1) return;
    setActiveIndex((i) => (i + 1) % validPhotos.length);
  };

  const markFailed = (url: string) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  if (validPhotos.length === 0) {
    if (!officialUrl) return null;
    return (
      <div className="guide-gallery-fallback">
        <Camera size={16} aria-hidden="true" />
        <span>實景照片暫時無法載入</span>
        <a
          href={officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="guide-gallery-fallback-link"
        >
          前往官網相簿
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className="guide-gallery">
      <div className="guide-gallery-stage">
        <button
          type="button"
          className="guide-gallery-hero-btn"
          aria-label={`放大檢視 ${title} 官網實景照片（第 ${safeIndex + 1} 張，共 ${validPhotos.length} 張）`}
          onClick={openLightbox}
        >
          <img
            src={activeUrl}
            alt={`${title} 官網實景照片 ${safeIndex + 1}`}
            className="guide-gallery-hero-img"
            referrerPolicy="no-referrer"
            onError={() => markFailed(activeUrl)}
          />
          <span className="guide-gallery-zoom-badge" aria-hidden="true">
            <Maximize2 size={12} />
            放大
          </span>
        </button>

        <span className="guide-gallery-counter" aria-live="polite">
          <Camera size={11} aria-hidden="true" />
          {safeIndex + 1} / {validPhotos.length}
        </span>

        {validPhotos.length > 1 && (
          <>
            <button
              type="button"
              className="guide-gallery-nav is-prev"
              aria-label="上一張照片"
              onClick={goPrev}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="guide-gallery-nav is-next"
              aria-label="下一張照片"
              onClick={goNext}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {validPhotos.length > 1 && (
        <div className="guide-gallery-thumbs" role="list" aria-label="實景相片縮圖列">
          {validPhotos.map((url, idx) => (
            <button
              key={url}
              type="button"
              role="listitem"
              className={`guide-gallery-thumb ${idx === safeIndex ? 'is-active' : ''}`}
              aria-label={`切換至第 ${idx + 1} 張照片`}
              aria-current={idx === safeIndex ? 'true' : undefined}
              onClick={() => setActiveIndex(idx)}
            >
              <img
                src={url}
                alt=""
                loading="lazy"
                fetchPriority="low"
                referrerPolicy="no-referrer"
                onError={() => markFailed(url)}
              />
            </button>
          ))}
        </div>
      )}

      {/* Native <dialog> Fullscreen Photo Lightbox (modern-web-guidance dialog spec) */}
      <dialog
        ref={dialogRef}
        className="guide-lightbox-dialog"
        aria-labelledby={lightboxTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className="guide-lightbox-bar">
          <h1 id={lightboxTitleId} className="guide-lightbox-title">
            {title}
            <span className="guide-lightbox-count">
              {safeIndex + 1} / {validPhotos.length}
            </span>
          </h1>
          <div className="guide-lightbox-actions">
            {officialUrl && (
              <a
                href={officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="guide-lightbox-ext"
              >
                官網完整相簿
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              className="guide-lightbox-close"
              aria-label="關閉大圖燈箱"
              autoFocus
              onClick={closeLightbox}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="guide-lightbox-stage">
          {validPhotos.length > 1 && (
            <button
              type="button"
              className="guide-lightbox-nav is-prev"
              aria-label="上一張照片"
              onClick={goPrev}
            >
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
          )}

          {isLightboxOpen && activeUrl && (
            <img
              src={activeUrl}
              alt={`${title} 官網實景大圖 ${safeIndex + 1}`}
              className="guide-lightbox-img"
              referrerPolicy="no-referrer"
            />
          )}

          {validPhotos.length > 1 && (
            <button
              type="button"
              className="guide-lightbox-nav is-next"
              aria-label="下一張照片"
              onClick={goNext}
            >
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          )}
        </div>

        {validPhotos.length > 1 && (
          <div className="guide-lightbox-thumbs">
            {validPhotos.map((url, idx) => (
              <button
                key={url}
                type="button"
                className={`guide-lightbox-thumb ${idx === safeIndex ? 'is-active' : ''}`}
                aria-label={`查看第 ${idx + 1} 張大圖`}
                onClick={() => setActiveIndex(idx)}
              >
                <img
                  src={url}
                  alt=""
                  loading="lazy"
                  fetchPriority="low"
                  referrerPolicy="no-referrer"
                />
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
}

export interface SpotDetailContentProps {
  selected: SelectedSpot;
  copiedSpotKey: string | null;
  onShareSpot: (spotKey: string, title: string) => void;
  onFocusParking: (spot: ParkingSpotInfo) => void;
  onJumpRoomByCode?: (code: string) => void;
  inline?: boolean;
}

export function SpotDetailContent({
  selected,
  copiedSpotKey,
  onShareSpot,
  onFocusParking,
  onJumpRoomByCode,
  inline = false,
}: SpotDetailContentProps) {
  const selectionKey = getSelectedKey(selected);

  if (selected.kind === 'room') {
    const { room } = selected;
    const nearbyParking = PARKING_SPOTS.find((p) => p.id === room.nearbyParkingId);
    const spotKey = room.code;
    const isCopied = copiedSpotKey === spotKey;
    const capacitySummary =
      room.maxCapacity > room.standardCapacity
        ? `標準 ${room.standardCapacity} 人（最多 ${room.maxCapacity} 人）`
        : `標準 ${room.standardCapacity} 人`;
    const summaryParts = [capacitySummary, ...room.highlights];

    return (
      <>
        <div className={`guide-sheet-body ${inline ? 'is-inline' : ''}`}>
          {room.photos && room.photos.length > 0 && (
            <OfficialPhotoGallery
              key={selectionKey}
              title={room.name}
              photos={room.photos}
              officialUrl={room.officialUrl}
            />
          )}

          <p className="guide-editorial-meta">{summaryParts.join(' · ')}</p>

          <p className="guide-sheet-desc">{room.description}</p>

          <div className="guide-info-list">
            <div className="guide-info-row is-rate">
              <span className="guide-info-label">參考房價</span>
              <div className="guide-info-value">
                {room.rateTiers ? (
                  <div className="guide-rate-tiers">
                    {room.rateTiers.map((t) => (
                      <div key={t.label} className="guide-rate-tier-row">
                        <span>{t.label}</span>
                        <strong>
                          平日 ${t.standardRate.toLocaleString()} ／ 假日 ${t.weekendRate.toLocaleString()}
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <strong>
                    平日 NT$ {room.standardRate.toLocaleString()} ／ 假日 NT${' '}
                    {room.weekendRate.toLocaleString()}
                  </strong>
                )}
              </div>
            </div>

            {room.connectingRoomCode && onJumpRoomByCode && (
              <button
                type="button"
                className="guide-info-row is-action"
                onClick={() => onJumpRoomByCode(room.connectingRoomCode!)}
              >
                <span className="guide-info-label">連通套房</span>
                <span className="guide-info-action-val">
                  <span>查看連通房 {room.connectingRoomCode}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </button>
            )}

            {nearbyParking && (
              <button
                type="button"
                className="guide-info-row is-action"
                onClick={() => onFocusParking(nearbyParking)}
              >
                <span className="guide-info-label">建議停車</span>
                <span className="guide-info-action-val">
                  <span>
                    {nearbyParking.title}（{nearbyParking.capacity} 位）
                  </span>
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </button>
            )}

            {room.officialUrl && (
              <a
                href={room.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="guide-info-row is-action"
              >
                <span className="guide-info-label">官網相簿</span>
                <span className="guide-info-action-val">
                  <span>前往官網查看完整相簿</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </a>
            )}
          </div>
        </div>

        {!inline && (
          <div className="guide-sheet-foot">
            <button
              type="button"
              className="guide-share-cta"
              onClick={() => onShareSpot(spotKey, room.name)}
            >
              {isCopied ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
              <span>{isCopied ? '已複製位置連結' : '分享此房型位置'}</span>
            </button>
          </div>
        )}
      </>
    );
  }

  if (selected.kind === 'parking') {
    const { spot } = selected;
    const isCopied = copiedSpotKey === spot.id;

    return (
      <>
        <div className={`guide-sheet-body ${inline ? 'is-inline' : ''}`}>
          <p className="guide-sheet-desc">{spot.detail}</p>
          <div className="guide-info-list">
            <div className="guide-info-row">
              <span className="guide-info-label">適合房型</span>
              <span className="guide-info-value">{spot.bestFor}</span>
            </div>
          </div>
        </div>

        {!inline && (
          <div className="guide-sheet-foot">
            <button
              type="button"
              className="guide-share-cta"
              onClick={() => onShareSpot(spot.id, spot.title)}
            >
              {isCopied ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
              <span>{isCopied ? '已複製停車連結' : '分享此停車場位置'}</span>
            </button>
          </div>
        )}
      </>
    );
  }

  const { facility } = selected;
  const isCopied = copiedSpotKey === facility.id;

  return (
    <>
      <div className={`guide-sheet-body ${inline ? 'is-inline' : ''}`}>
        {facility.photos && facility.photos.length > 0 && (
          <OfficialPhotoGallery
            key={selectionKey}
            title={facility.title}
            photos={facility.photos}
            officialUrl={facility.officialUrl}
          />
        )}

        {facility.highlights.length > 0 && (
          <p className="guide-editorial-meta">{facility.highlights.join(' · ')}</p>
        )}

        <p className="guide-sheet-desc">{facility.detail}</p>

        {facility.officialUrl && (
          <div className="guide-info-list">
            <a
              href={facility.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="guide-info-row is-action"
            >
              <span className="guide-info-label">官網相簿</span>
              <span className="guide-info-action-val">
                <span>前往官網查看設施相簿</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </a>
          </div>
        )}
      </div>

      {!inline && (
        <div className="guide-sheet-foot">
          <button
            type="button"
            className="guide-share-cta"
            onClick={() => onShareSpot(facility.id, facility.title)}
          >
            {isCopied ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
            <span>{isCopied ? '已複製設施連結' : '分享此設施位置'}</span>
          </button>
        </div>
      )}
    </>
  );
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
    const coverPhoto = room.photos?.[0];
    const compactPrice = room.rateTiers
      ? `平日 NT$ ${room.rateTiers[0].standardRate.toLocaleString()} 起`
      : `平日 $${room.standardRate.toLocaleString()} ／ 假日 $${room.weekendRate.toLocaleString()}`;

    return (
      <aside
        className={`guide-sheet ${isMobileExpanded ? 'is-mobile-expanded' : ''}`}
        aria-label={`${room.name} 詳細介紹`}
      >
        <div className="guide-sheet-head">
          <div className="guide-sheet-head-lead">
            {coverPhoto && !isMobileExpanded && (
              <button
                type="button"
                className="guide-sheet-mini-thumb"
                aria-label="展開查看官網實景照片"
                onClick={toggleMobileExpand}
              >
                <img
                  src={coverPhoto}
                  alt={`${room.name} 縮圖`}
                  referrerPolicy="no-referrer"
                />
                {room.photos && room.photos.length > 1 && (
                  <span className="guide-sheet-mini-count">{room.photos.length}</span>
                )}
              </button>
            )}
            <div className="guide-sheet-title-wrap">
              <span className="siteplan-detail-eyebrow">
                {room.building === 'xinyue' ? `本館 ${room.floorLabel}` : '侑德園・獨棟木屋'}
              </span>
              <h3>{room.name}</h3>
              <div className="guide-sheet-compact-meta">
                <span>
                  標準 {room.standardCapacity} 人
                  {room.maxCapacity > room.standardCapacity ? `（最多 ${room.maxCapacity}）` : ''}
                </span>
                <strong>{compactPrice}</strong>
              </div>
            </div>
          </div>

          <div className="guide-sheet-head-actions">
            <button
              type="button"
              className="guide-sheet-expand-btn"
              aria-expanded={isMobileExpanded}
              onClick={toggleMobileExpand}
            >
              <span>{isMobileExpanded ? '收合' : '相片詳情'}</span>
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

        <SpotDetailContent
          selected={selected}
          copiedSpotKey={copiedSpotKey}
          onShareSpot={onShareSpot}
          onFocusParking={onFocusParking}
          onJumpRoomByCode={onJumpRoomByCode}
        />
      </aside>
    );
  }

  if (selected.kind === 'parking') {
    const { spot } = selected;

    return (
      <aside
        className={`guide-sheet ${isMobileExpanded ? 'is-mobile-expanded' : ''}`}
        aria-label={`${spot.title} 停車資訊`}
      >
        <div className="guide-sheet-head">
          <div className="guide-sheet-title-wrap">
            <span className="siteplan-detail-eyebrow">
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

        <SpotDetailContent
          selected={selected}
          copiedSpotKey={copiedSpotKey}
          onShareSpot={onShareSpot}
          onFocusParking={onFocusParking}
          onJumpRoomByCode={onJumpRoomByCode}
        />
      </aside>
    );
  }

  const { facility } = selected;
  const coverPhoto = facility.photos?.[0];

  return (
    <aside
      className={`guide-sheet ${isMobileExpanded ? 'is-mobile-expanded' : ''}`}
      aria-label={`${facility.title} 設施介紹`}
    >
      <div className="guide-sheet-head">
        <div className="guide-sheet-head-lead">
          {coverPhoto && !isMobileExpanded && (
            <button
              type="button"
              className="guide-sheet-mini-thumb"
              aria-label="展開查看設施實景照片"
              onClick={toggleMobileExpand}
            >
              <img
                src={coverPhoto}
                alt={`${facility.title} 縮圖`}
                referrerPolicy="no-referrer"
              />
            </button>
          )}
          <div className="guide-sheet-title-wrap">
            <span className="siteplan-detail-eyebrow">{facility.badge}</span>
            <h3>{facility.title}</h3>
          </div>
        </div>
        <div className="guide-sheet-head-actions">
          <button
            type="button"
            className="guide-sheet-expand-btn"
            aria-expanded={isMobileExpanded}
            onClick={toggleMobileExpand}
          >
            <span>{isMobileExpanded ? '收合' : '相片詳情'}</span>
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

      <SpotDetailContent
        selected={selected}
        copiedSpotKey={copiedSpotKey}
        onShareSpot={onShareSpot}
        onFocusParking={onFocusParking}
        onJumpRoomByCode={onJumpRoomByCode}
      />
    </aside>
  );
}
