import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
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
  onLocateOnMap?: () => void;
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
  const [loadedUrls, setLoadedUrls] = useState<Set<string>>(() => new Set());
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const scrollSyncTimerRef = useRef<number | null>(null);
  const lightboxSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const lightboxTitleId = useId();
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const validPhotos = photos.filter((u) => !failedUrls.has(u));
  const safeIndex =
    validPhotos.length > 0 ? Math.min(activeIndex, validPhotos.length - 1) : 0;
  const activeUrl = validPhotos[safeIndex];

  const scrollToSlide = useCallback(
    (nextIdx: number, behavior: ScrollBehavior = 'smooth') => {
      if (validPhotos.length === 0) return;
      const clamped = (nextIdx + validPhotos.length) % validPhotos.length;
      setActiveIndex(clamped);
      const track = trackRef.current;
      if (track && track.clientWidth > 0) {
        const reducedMotion =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        track.scrollTo({
          left: clamped * track.clientWidth,
          behavior: reducedMotion ? 'auto' : behavior,
        });
      }
      thumbRefs.current[clamped]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'smooth',
      });
    },
    [validPhotos.length]
  );

  const syncIndexFromTrackScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth <= 0) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    const clamped = Math.max(0, Math.min(validPhotos.length - 1, idx));
    setActiveIndex((prev) => {
      if (prev === clamped) return prev;
      thumbRefs.current[clamped]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'smooth',
      });
      return clamped;
    });
  }, [validPhotos.length]);

  const handleTrackScroll = () => {
    if (scrollSyncTimerRef.current !== null) {
      window.clearTimeout(scrollSyncTimerRef.current);
    }
    scrollSyncTimerRef.current = window.setTimeout(() => {
      syncIndexFromTrackScroll();
      scrollSyncTimerRef.current = null;
    }, 60);
  };

  useEffect(() => {
    return () => {
      if (scrollSyncTimerRef.current !== null) {
        window.clearTimeout(scrollSyncTimerRef.current);
      }
    };
  }, []);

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
        scrollToSlide(safeIndex - 1, 'auto');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollToSlide(safeIndex + 1, 'auto');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen, validPhotos.length, safeIndex, scrollToSlide]);

  const openLightbox = (startIndex?: number) => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open || validPhotos.length === 0) return;
    if (typeof startIndex === 'number' && startIndex !== safeIndex) {
      scrollToSlide(startIndex, 'auto');
    }
    dialog.showModal();
    setIsLightboxOpen(true);
  };

  const closeLightbox = () => {
    dialogRef.current?.close();
  };

  const goPrev = () => scrollToSlide(safeIndex - 1);
  const goNext = () => scrollToSlide(safeIndex + 1);

  const handleLightboxTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    lightboxSwipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleLightboxTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = lightboxSwipeStartRef.current;
    lightboxSwipeStartRef.current = null;
    if (!start || e.changedTouches.length !== 1 || validPhotos.length <= 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) scrollToSlide(safeIndex + 1, 'auto');
      else scrollToSlide(safeIndex - 1, 'auto');
    }
  };

  const markFailed = (url: string) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const markLoaded = (url: string) => {
    setLoadedUrls((prev) => {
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
        {/* Native CSS Scroll-Snap Swipeable Photo Track */}
        <div
          ref={trackRef}
          className="guide-gallery-track"
          aria-label={`${title} 實景相片輪播`}
          onScroll={handleTrackScroll}
        >
          {validPhotos.map((url, idx) => {
            const isLoaded = loadedUrls.has(url);
            return (
              <button
                key={url}
                type="button"
                className={`guide-gallery-hero-btn ${isLoaded ? 'is-loaded' : ''}`}
                aria-label={`放大檢視 ${title} 官網實景照片（第 ${idx + 1} 張，共 ${validPhotos.length} 張）`}
                onClick={() => openLightbox(idx)}
              >
                <img
                  src={url}
                  alt={`${title} 官網實景照片 ${idx + 1}`}
                  className="guide-gallery-hero-img"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  fetchPriority={idx > 0 ? 'low' : undefined}
                  referrerPolicy="no-referrer"
                  onLoad={() => markLoaded(url)}
                  onError={() => markFailed(url)}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="guide-gallery-zoom-badge"
          aria-label="放大檢視相片"
          onClick={() => openLightbox(safeIndex)}
        >
          <Maximize2 size={12} aria-hidden="true" />
          <span>放大</span>
        </button>

        <span className="guide-gallery-counter" aria-live="polite">
          <Camera size={11} aria-hidden="true" />
          {safeIndex + 1} / {validPhotos.length}
        </span>

        {validPhotos.length > 1 && validPhotos.length <= 8 && (
          <div className="guide-gallery-dots" aria-hidden="true">
            {validPhotos.map((url, idx) => (
              <span
                key={url}
                className={`guide-gallery-dot ${idx === safeIndex ? 'is-active' : ''}`}
              />
            ))}
          </div>
        )}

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
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              type="button"
              role="listitem"
              className={`guide-gallery-thumb ${idx === safeIndex ? 'is-active' : ''}`}
              aria-label={`切換至第 ${idx + 1} 張照片`}
              aria-current={idx === safeIndex ? 'true' : undefined}
              onClick={() => scrollToSlide(idx)}
            >
              <img
                src={url}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => markFailed(url)}
              />
            </button>
          ))}
        </div>
      )}

      {/* Native <dialog> Fullscreen Photo Lightbox with Touch Swipe */}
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
                官網相簿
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

        <div
          className="guide-lightbox-stage"
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
        >
          {validPhotos.length > 1 && (
            <button
              type="button"
              className="guide-lightbox-nav is-prev"
              aria-label="上一張照片"
              onClick={() => scrollToSlide(safeIndex - 1, 'auto')}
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
              onClick={() => scrollToSlide(safeIndex + 1, 'auto')}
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
                onClick={() => scrollToSlide(idx, 'auto')}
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
  onLocateOnMap?: () => void;
  onJumpRoomByCode?: (code: string) => void;
  inline?: boolean;
}

export function SpotDetailContent({
  selected,
  copiedSpotKey,
  onShareSpot,
  onFocusParking,
  onLocateOnMap,
  onJumpRoomByCode,
  inline = false,
}: SpotDetailContentProps) {
  const selectionKey = getSelectedKey(selected);

  const renderSheetFooter = (spotKey: string, title: string, isCopied: boolean) => {
    if (inline) return null;
    return (
      <div className="guide-sheet-foot">
        {onLocateOnMap && (
          <button
            type="button"
            className="guide-locate-cta"
            onClick={onLocateOnMap}
          >
            <MapPin size={14} aria-hidden="true" />
            <span>在地圖看位置</span>
          </button>
        )}
        <button
          type="button"
          className="guide-share-cta"
          onClick={() => onShareSpot(spotKey, title)}
        >
          {isCopied ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
          <span>{isCopied ? '已複製連結' : '分享連結'}</span>
        </button>
      </div>
    );
  };

  if (selected.kind === 'room') {
    const { room } = selected;
    const nearbyParking = PARKING_SPOTS.find((p) => p.id === room.nearbyParkingId);
    const spotKey = room.code;
    const isCopied = copiedSpotKey === spotKey;
    const capacitySummary =
      room.maxCapacity > room.standardCapacity
        ? `${room.standardCapacity}–${room.maxCapacity} 人`
        : `${room.standardCapacity} 人`;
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
              <span className="guide-info-label">房價</span>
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
                    平日 ${room.standardRate.toLocaleString()} ／ 假日 ${room.weekendRate.toLocaleString()}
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
                <span className="guide-info-label">連通房</span>
                <span className="guide-info-action-val">
                  <span>{room.connectingRoomCode}</span>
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
                <span className="guide-info-label">停車</span>
                <span className="guide-info-action-val">
                  <span>{nearbyParking.title}</span>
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
                  <span>查看完整相簿</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </a>
            )}
          </div>
        </div>

        {renderSheetFooter(spotKey, room.name, isCopied)}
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
              <span className="guide-info-label">適用</span>
              <span className="guide-info-value">{spot.bestFor}</span>
            </div>
          </div>
        </div>

        {renderSheetFooter(spot.id, spot.title, isCopied)}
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
                <span>查看完整相簿</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </a>
          </div>
        )}
      </div>

      {renderSheetFooter(facility.id, facility.title, isCopied)}
    </>
  );
}

export function SpotDetailSheet({
  selected,
  copiedSpotKey,
  onClose,
  onShareSpot,
  onFocusParking,
  onLocateOnMap,
  onJumpRoomByCode,
}: SpotDetailSheetProps) {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  let eyebrow = '';
  let title = '';
  let ariaLabel = '';

  if (selected.kind === 'room') {
    const orientLabel =
      selected.room.orientation === 'valley'
        ? ' · 面山谷'
        : selected.room.orientation === 'forest'
          ? ' · 面樹林'
          : '';
    eyebrow =
      selected.room.building === 'xinyue'
        ? `本館 ${selected.room.floorLabel}${orientLabel}`
        : '侑德園・獨棟木屋';
    title = selected.room.name;
    ariaLabel = `${selected.room.name} 詳細介紹`;
  } else if (selected.kind === 'parking') {
    eyebrow = `免費停車・約 ${selected.spot.capacity} 位`;
    title = selected.spot.title;
    ariaLabel = `${selected.spot.title} 停車資訊`;
  } else {
    eyebrow = selected.facility.badge;
    title = selected.facility.title;
    ariaLabel = `${selected.facility.title} 設施介紹`;
  }

  const handleSheetTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    dragStartYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleSheetTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - dragStartYRef.current;
    if (dy > 0) {
      setDragOffsetY(Math.min(260, dy));
    }
  };

  const handleSheetTouchEnd = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    setIsDragging(false);
    if (dragOffsetY > 72) {
      setDragOffsetY(0);
      onClose();
    } else {
      setDragOffsetY(0);
    }
  };

  return (
    <aside
      className={`guide-sheet is-mobile-expanded ${isDragging ? 'is-dragging' : ''}`}
      style={dragOffsetY > 0 ? { transform: `translateY(${dragOffsetY}px)` } : undefined}
      aria-label={ariaLabel}
    >
      <div
        className="guide-sheet-drag-zone"
        onTouchStart={handleSheetTouchStart}
        onTouchMove={handleSheetTouchMove}
        onTouchEnd={handleSheetTouchEnd}
        onTouchCancel={handleSheetTouchEnd}
      >
        <div className="guide-sheet-grabber" aria-hidden="true" />
        <div className="guide-sheet-head">
          <div className="guide-sheet-title-wrap">
            <span className="siteplan-detail-eyebrow">{eyebrow}</span>
            <h3>{title}</h3>
          </div>

          <button
            type="button"
            className="guide-icon-close"
            aria-label="關閉詳情"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <SpotDetailContent
        selected={selected}
        copiedSpotKey={copiedSpotKey}
        onShareSpot={onShareSpot}
        onFocusParking={onFocusParking}
        onLocateOnMap={onLocateOnMap}
        onJumpRoomByCode={onJumpRoomByCode}
      />
    </aside>
  );
}
