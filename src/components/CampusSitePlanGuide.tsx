import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Compass,
  Flame,
  Footprints,
  Minus,
  Plus,
  RotateCcw,
  Share2,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PUBLIC_FACILITIES,
  type FacilityInfo,
  type GuestRoom,
  type ParkingSpotId,
  type ParkingSpotInfo,
} from '../data/campusGuideData';
import {
  BUILDING_HOTSPOTS,
  COOKING_SPOT_MARKERS,
  FULL_SITEPLAN_VIEWBOX,
  LODGE_ALL_FLOORS,
  LODGE_ROOM_HIGHLIGHTS,
  MAIN_LODGE_OUTLINE_POLYGON,
  PARKING_MAP_PADS,
  pointsToSvgPath,
  SPOT_FOCUS_VIEWBOXES,
  WALKING_ROUTES,
  type ViewBoxRect,
} from '../data/campusSitePlanData';
import { SpotDetailContent, type SelectedSpot } from './SpotDetailSheet';
import campusMapUrl from '../assets/youedd-arch-map.webp';

type ExplorerTab = 'lodge' | 'cabins' | 'facilities' | 'parking';

interface CampusSitePlanGuideProps {
  selectedSpot: SelectedSpot | null;
  copiedSpotKey: string | null;
  onSelectRoom: (room: GuestRoom) => void;
  onSelectParking: (spot: ParkingSpotInfo) => void;
  onSelectFacility: (facilityId: string) => void;
  onClearSelection: () => void;
  onShareSpot: (spotKey: string, title: string) => void;
}

const EXPLORER_TABS: Array<{ id: ExplorerTab; label: string }> = [
  { id: 'lodge', label: '本館套房' },
  { id: 'cabins', label: '獨棟木屋' },
  { id: 'facilities', label: '公共設施' },
  { id: 'parking', label: '停車場' },
];

function clampViewBox(vb: ViewBoxRect): ViewBoxRect {
  const minW = FULL_SITEPLAN_VIEWBOX.w * 0.44;
  const maxW = FULL_SITEPLAN_VIEWBOX.w;
  const w = Math.max(minW, Math.min(maxW, vb.w));
  const h = (w / FULL_SITEPLAN_VIEWBOX.w) * FULL_SITEPLAN_VIEWBOX.h;
  const maxX = FULL_SITEPLAN_VIEWBOX.w - w;
  const maxY = FULL_SITEPLAN_VIEWBOX.h - h;
  return {
    x: Math.max(0, Math.min(maxX, vb.x)),
    y: Math.max(0, Math.min(maxY, vb.y)),
    w,
    h,
  };
}

function getSelectedSpotId(selected: SelectedSpot | null): string | null {
  if (!selected) return null;
  if (selected.kind === 'room') return selected.room.id;
  if (selected.kind === 'parking') return selected.spot.id;
  return selected.facility.id;
}

function getSelectedShareInfo(selected: SelectedSpot): { key: string; title: string } {
  if (selected.kind === 'room') return { key: selected.room.code, title: selected.room.name };
  if (selected.kind === 'parking') return { key: selected.spot.id, title: selected.spot.title };
  return { key: selected.facility.id, title: selected.facility.title };
}

export function CampusSitePlanGuide({
  selectedSpot,
  copiedSpotKey,
  onSelectRoom,
  onSelectParking,
  onSelectFacility,
  onClearSelection,
  onShareSpot,
}: CampusSitePlanGuideProps) {
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>('lodge');
  const [viewBox, setViewBox] = useState<ViewBoxRect>(FULL_SITEPLAN_VIEWBOX);
  const viewBoxRef = useRef<ViewBoxRect>(FULL_SITEPLAN_VIEWBOX);
  const animFrameRef = useRef<number | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const panelScrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<ExplorerTab, HTMLButtonElement | null>>>({});

  // Multi-touch pinch + single-finger pan gesture tracking
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    startVb: ViewBoxRect;
    startX: number;
    startY: number;
    startDist: number;
    startMidX: number;
    startMidY: number;
    moved: boolean;
  }>({
    mode: 'none',
    startVb: FULL_SITEPLAN_VIEWBOX,
    startX: 0,
    startY: 0,
    startDist: 0,
    startMidX: 0,
    startMidY: 0,
    moved: false,
  });

  const roomsByCode = useMemo(() => new Map(GUEST_ROOMS.map((r) => [r.code, r])), []);
  const parkingById = useMemo(() => new Map(PARKING_SPOTS.map((p) => [p.id, p])), []);
  const detachedRooms = useMemo(() => GUEST_ROOMS.filter((r) => r.building === 'youde'), []);

  const selectedRoom = selectedSpot?.kind === 'room' ? selectedSpot.room : null;
  const selectedRoomId = selectedRoom?.id ?? null;
  const selectedParkingId = selectedSpot?.kind === 'parking' ? selectedSpot.spot.id : null;
  const selectedFacilityId = selectedSpot?.kind === 'facility' ? selectedSpot.facility.id : null;
  const selectedSpotId = getSelectedSpotId(selectedSpot);

  const selectedBuildingSpot = useMemo(
    () => (selectedSpotId ? BUILDING_HOTSPOTS.find((b) => b.id === selectedSpotId) ?? null : null),
    [selectedSpotId]
  );

  const activeLodgeHighlight =
    selectedRoom?.building === 'xinyue'
      ? LODGE_ROOM_HIGHLIGHTS[selectedRoom.code] ?? null
      : null;

  const activeFloorRow = useMemo(
    () =>
      activeLodgeHighlight
        ? LODGE_ALL_FLOORS.find((f) => f.floor === activeLodgeHighlight.floor) ?? null
        : null,
    [activeLodgeHighlight]
  );

  const activeRoute = selectedSpotId ? WALKING_ROUTES[selectedSpotId] ?? null : null;
  const highlightedParkingId: ParkingSpotId | null =
    selectedParkingId ?? activeRoute?.parkingId ?? null;
  const activeParkingPad = useMemo(
    () =>
      highlightedParkingId
        ? PARKING_MAP_PADS.find((p) => p.id === highlightedParkingId) ?? null
        : null,
    [highlightedParkingId]
  );

  // Cooking markers ONLY appear when user selects "園區戶外烹煮／泡茶區"
  const isCookingVisible = selectedFacilityId === 'cook-areas';
  const hasSpotlight = Boolean(
    selectedBuildingSpot || activeLodgeHighlight || selectedParkingId || isCookingVisible
  );
  const isZoomed = viewBox.w < FULL_SITEPLAN_VIEWBOX.w - 18;

  const animateViewBoxTo = (target: ViewBoxRect) => {
    const clampedTarget = clampViewBox(target);
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      viewBoxRef.current = clampedTarget;
      setViewBox(clampedTarget);
      return;
    }

    const from = viewBoxRef.current;
    const duration = 340;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const next: ViewBoxRect = {
        x: from.x + (clampedTarget.x - from.x) * ease,
        y: from.y + (clampedTarget.y - from.y) * ease,
        w: from.w + (clampedTarget.w - from.w) * ease,
        h: from.h + (clampedTarget.h - from.h) * ease,
      };
      viewBoxRef.current = next;
      setViewBox(next);
      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        animFrameRef.current = null;
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  // Sync explorer tab context & smooth camera focus whenever selection changes
  useEffect(() => {
    if (!selectedSpot) {
      animateViewBoxTo(FULL_SITEPLAN_VIEWBOX);
      return;
    }

    if (selectedSpot.kind === 'room') {
      setExplorerTab(selectedSpot.room.building === 'xinyue' ? 'lodge' : 'cabins');
    } else if (selectedSpot.kind === 'facility') {
      setExplorerTab('facilities');
    } else {
      setExplorerTab('parking');
    }

    const focusTarget = selectedSpotId ? SPOT_FOCUS_VIEWBOXES[selectedSpotId] : null;
    animateViewBoxTo(focusTarget ?? FULL_SITEPLAN_VIEWBOX);
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [selectedSpot, selectedSpotId]);

  const handleExplorerTabChange = (tab: ExplorerTab) => {
    setExplorerTab(tab);
    tabRefs.current[tab]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  };

  const triggerRoomByCode = (code: string) => {
    const room = roomsByCode.get(code);
    if (room) onSelectRoom(room);
  };

  const triggerParkingById = (id: ParkingSpotId) => {
    const spot = parkingById.get(id);
    if (spot) onSelectParking(spot);
  };

  const handleTapMainLodgeBuilding = () => {
    setExplorerTab('lodge');
    if (selectedSpot) {
      onClearSelection();
    }
    animateViewBoxTo({ x: 250, y: 74, w: 580, h: 326 });
  };

  const handleZoomStep = (factor: number) => {
    const cur = viewBoxRef.current;
    const nextW = cur.w * factor;
    const nextH = (nextW / FULL_SITEPLAN_VIEWBOX.w) * FULL_SITEPLAN_VIEWBOX.h;
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    animateViewBoxTo({
      x: cx - nextW / 2,
      y: cy - nextH / 2,
      w: nextW,
      h: nextH,
    });
  };

  const handleResetOverview = () => {
    animateViewBoxTo(FULL_SITEPLAN_VIEWBOX);
  };

  // Touch pinch-to-zoom & zoomed pan handlers on SVG stage
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      gestureRef.current = {
        mode: 'pinch',
        startVb: viewBoxRef.current,
        startX: 0,
        startY: 0,
        startDist: Math.hypot(dx, dy) || 1,
        startMidX: (pts[0].x + pts[1].x) / 2,
        startMidY: (pts[0].y + pts[1].y) / 2,
        moved: true,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (pts.length === 1 && viewBoxRef.current.w < FULL_SITEPLAN_VIEWBOX.w - 6) {
      gestureRef.current = {
        mode: 'pan',
        startVb: viewBoxRef.current,
        startX: e.clientX,
        startY: e.clientY,
        startDist: 0,
        startMidX: 0,
        startMidY: 0,
        moved: false,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const g = gestureRef.current;
    if (g.mode === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const scale = g.startDist / dist;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const anchorRelX = (g.startMidX - rect.left) / rect.width;
      const anchorRelY = (g.startMidY - rect.top) / rect.height;
      const nextW = g.startVb.w * scale;
      const nextH = (nextW / FULL_SITEPLAN_VIEWBOX.w) * FULL_SITEPLAN_VIEWBOX.h;
      const panDx = ((g.startMidX - midX) / rect.width) * nextW;
      const panDy = ((g.startMidY - midY) / rect.height) * nextH;

      const next = clampViewBox({
        x: g.startVb.x + anchorRelX * (g.startVb.w - nextW) + panDx,
        y: g.startVb.y + anchorRelY * (g.startVb.h - nextH) + panDy,
        w: nextW,
        h: nextH,
      });
      viewBoxRef.current = next;
      setViewBox(next);
    } else if (g.mode === 'pan' && pointersRef.current.size === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      g.moved = true;
      const svgDx = (dx / rect.width) * g.startVb.w;
      const svgDy = (dy / rect.height) * g.startVb.h;
      const next = clampViewBox({
        x: g.startVb.x - svgDx,
        y: g.startVb.y - svgDy,
        w: g.startVb.w,
        h: g.startVb.h,
      });
      viewBoxRef.current = next;
      setViewBox(next);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2 && gestureRef.current.mode === 'pinch') {
      gestureRef.current.mode = 'none';
    }
    if (pointersRef.current.size === 0) {
      gestureRef.current.mode = 'none';
    }
  };

  const renderDetailHeaderMeta = (selected: SelectedSpot) => {
    if (selected.kind === 'room') {
      const { room } = selected;
      const lodgeSpec =
        room.building === 'xinyue' ? LODGE_ROOM_HIGHLIGHTS[room.code] : null;
      return {
        eyebrow: lodgeSpec ? `本館 ${lodgeSpec.positionLabel}` : '侑德園・獨棟木屋',
        title: room.name,
      };
    }
    if (selected.kind === 'parking') {
      return {
        eyebrow: `免費停車場・約 ${selected.spot.capacity} 車位`,
        title: selected.spot.title,
      };
    }
    return {
      eyebrow: selected.facility.badge,
      title: selected.facility.title,
    };
  };

  const detailMeta = selectedSpot ? renderDetailHeaderMeta(selectedSpot) : null;
  const shareInfo = selectedSpot ? getSelectedShareInfo(selectedSpot) : null;
  const isShareCopied = Boolean(shareInfo && copiedSpotKey === shareInfo.key);

  const contextMessage = useMemo(() => {
    if (activeRoute) return activeRoute.badge;
    if (selectedSpot?.kind === 'parking') {
      return `${selectedSpot.spot.title}（約 ${selectedSpot.spot.capacity} 車位）`;
    }
    if (selectedSpot?.kind === 'facility') {
      return isCookingVisible
        ? '全園區共 6 處戶外烹煮／泡茶區'
        : selectedSpot.facility.title;
    }
    return '點選地圖建築或清單查看位置與實景';
  }, [activeRoute, selectedSpot, isCookingVisible]);

  const renderDetachedRow = (room: GuestRoom) => {
    const cover = room.photos?.[0];
    const isUpper = room.zoneId === 'upper-cabins';
    const hasTiers = Boolean(room.rateTiers?.length);
    return (
      <button
        key={room.id}
        type="button"
        className={`siteplan-list-row ${selectedRoomId === room.id ? 'is-selected' : ''}`}
        onClick={() => onSelectRoom(room)}
      >
        <div className="siteplan-list-thumb">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Camera size={16} aria-hidden="true" />
          )}
        </div>
        <div className="siteplan-list-body">
          <div className="siteplan-list-eyebrow">{isUpper ? '上層獨棟' : '下層景觀'}</div>
          <div className="siteplan-list-title">{room.name.replace('侑德園・', '')}</div>
          <div className="siteplan-list-meta">
            <span>
              {room.standardCapacity}
              {room.maxCapacity > room.standardCapacity ? `–${room.maxCapacity}` : ''} 人
            </span>
            <span aria-hidden="true">·</span>
            <span>
              平日 ${room.standardRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </span>
          </div>
        </div>
      </button>
    );
  };

  const renderFacilityRow = (fac: FacilityInfo) => {
    const cover = fac.photos?.[0];
    return (
      <button
        key={fac.id}
        type="button"
        className={`siteplan-list-row ${selectedFacilityId === fac.id ? 'is-selected' : ''}`}
        onClick={() => onSelectFacility(fac.id)}
      >
        <div className="siteplan-list-thumb">
          {cover ? (
            <img
              src={cover}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <Compass size={16} aria-hidden="true" />
          )}
        </div>
        <div className="siteplan-list-body">
          <div className="siteplan-list-eyebrow">{fac.badge}</div>
          <div className="siteplan-list-title">{fac.title}</div>
          <div className="siteplan-list-sub">{fac.highlights.slice(0, 2).join(' · ')}</div>
        </div>
      </button>
    );
  };

  return (
    <div className="siteplan-layout">
      {/* ==================== TOP (MOBILE) / LEFT (DESKTOP) PURE HAND-PAINTED SITE PLAN ==================== */}
      <div className="siteplan-stage-col">
        <section
          className="siteplan-stage"
          aria-label="拉拉山・侑德心悅與侑德園手繪園區導覽圖"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          {/* Pure Unobstructed Watercolor Canvas + SVG Spotlight Mask & Warm Amber-Gold Focus */}
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.w.toFixed(1)} ${viewBox.h.toFixed(1)}`}
            className={`siteplan-svg ${isZoomed ? 'is-pannable' : ''}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="拉拉山・侑德心悅與侑德園手繪園區座落圖"
          >
            <defs>
              {/* Soft warm amber-gold luminous halo for focused building / floor */}
              <filter id="sp-amber-glow" x="-25%" y="-25%" width="150%" height="150%">
                <feDropShadow
                  dx="0"
                  dy="0"
                  stdDeviation="4.5"
                  floodColor="#f59e0b"
                  floodOpacity="0.68"
                />
              </filter>

              <filter id="sp-pin-shadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow
                  dx="0"
                  dy="1.5"
                  stdDeviation="2"
                  floodColor="#1a1612"
                  floodOpacity="0.28"
                />
              </filter>

              {/* Soft warm charcoal spotlight mask: white = dimmed veil, black = full original vivid art */}
              <mask id="sp-spotlight-mask">
                <rect x="0" y="0" width="960" height="540" fill="#ffffff" />

                {selectedBuildingSpot && (
                  <polygon points={selectedBuildingSpot.polygon} fill="#000000" />
                )}

                {activeLodgeHighlight && (
                  <>
                    {/* Slightly lift entire Main Lodge silhouette for calm architectural context */}
                    <polygon points={MAIN_LODGE_OUTLINE_POLYGON} fill="#9c9c9c" />
                    {/* Fully illuminate the exact selected floor half-wing */}
                    <rect
                      x={activeLodgeHighlight.rect.x}
                      y={activeLodgeHighlight.rect.y}
                      width={activeLodgeHighlight.rect.w}
                      height={activeLodgeHighlight.rect.h}
                      rx="4"
                      fill="#000000"
                    />
                  </>
                )}

                {activeParkingPad && (
                  <polygon
                    points={activeParkingPad.polygon}
                    fill={selectedParkingId ? '#000000' : '#555555'}
                  />
                )}

                {isCookingVisible &&
                  COOKING_SPOT_MARKERS.map((spot) => (
                    <circle key={`mask-${spot.id}`} cx={spot.x} cy={spot.y} r="28" fill="#000000" />
                  ))}
              </mask>
            </defs>

            {/* 1. Pure Hand-Painted Campus Illustration */}
            <rect x="0" y="0" width="960" height="540" fill="#f6f4ef" />
            <image
              href={campusMapUrl}
              x="0"
              y="0"
              width="960"
              height="540"
              preserveAspectRatio="none"
            />

            {/* 2. Soft Warm Spotlight Veil (ONLY active when an item is selected — zero tint when idle) */}
            {hasSpotlight && (
              <rect
                x="0"
                y="0"
                width="960"
                height="540"
                fill={isCookingVisible ? 'rgba(20, 22, 18, 0.22)' : 'rgba(20, 22, 18, 0.30)'}
                mask="url(#sp-spotlight-mask)"
                pointerEvents="none"
              />
            )}

            {/* 3. Invisible Full-Area Hit Polygons for Parking Pads (subtle hover hairline only) */}
            {PARKING_MAP_PADS.map((pad) => {
              const isDirectSelected = selectedParkingId === pad.id;
              const isRouteLinked = highlightedParkingId === pad.id;
              return (
                <polygon
                  key={`pad-${pad.id}`}
                  points={pad.polygon}
                  className={`siteplan-poly-hit ${isRouteLinked ? 'is-active-pad' : ''}`}
                  fill="rgba(255, 255, 255, 0.001)"
                  stroke={isDirectSelected ? '#d97706' : isRouteLinked ? 'rgba(217, 119, 6, 0.72)' : 'transparent'}
                  strokeWidth={isDirectSelected ? 2 : isRouteLinked ? 1.4 : 0}
                  strokeDasharray={isRouteLinked && !isDirectSelected ? '4 3' : undefined}
                  strokeLinejoin="round"
                  filter={isDirectSelected ? 'url(#sp-amber-glow)' : undefined}
                  role="button"
                  tabIndex={0}
                  aria-label={pad.ariaLabel}
                  onClick={() => triggerParkingById(pad.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById(pad.id)}
                />
              );
            })}

            {/* 4. Invisible Full-Building Hit Polygons for Cabins, Villa, Dining & Viewing Deck */}
            {BUILDING_HOTSPOTS.map((spot) => {
              const isSelected = selectedSpotId === spot.id;
              const onActivate = () => {
                if (spot.kind === 'room' && spot.code) {
                  triggerRoomByCode(spot.code);
                } else if (spot.kind === 'facility') {
                  onSelectFacility(spot.id);
                }
              };

              return (
                <g
                  key={spot.id}
                  className={`siteplan-hit ${isSelected ? 'is-selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={spot.label}
                  onClick={onActivate}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onActivate()}
                >
                  {isSelected && (
                    <polygon
                      points={spot.polygon}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="3.2"
                      strokeOpacity="0.45"
                      strokeLinejoin="round"
                      filter="url(#sp-amber-glow)"
                      pointerEvents="none"
                    />
                  )}
                  <polygon
                    points={spot.polygon}
                    className="siteplan-bldg-poly"
                    fill="rgba(255, 255, 255, 0.001)"
                    stroke={isSelected ? '#d97706' : 'transparent'}
                    strokeWidth={isSelected ? 1.9 : 0}
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

            {/* 5. Invisible Full-Silhouette Hit Polygon for Main Lodge (1F–3F) */}
            <g
              className="siteplan-hit"
              role="button"
              tabIndex={0}
              aria-label="侑德心悅本館（1F～3F 共 11 間套房）"
              onClick={handleTapMainLodgeBuilding}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleTapMainLodgeBuilding()}
            >
              <polygon
                points={MAIN_LODGE_OUTLINE_POLYGON}
                className="siteplan-bldg-poly"
                fill="rgba(255, 255, 255, 0.001)"
                stroke="transparent"
                strokeWidth="0"
                strokeLinejoin="round"
              />
            </g>

            {/* 5B. Focused Main Lodge Room — Refined Warm Amber-Gold Halo (Front Solid vs Rear Dashed) */}
            {activeLodgeHighlight && (
              <g pointerEvents="none">
                <rect
                  x={activeLodgeHighlight.rect.x}
                  y={activeLodgeHighlight.rect.y}
                  width={activeLodgeHighlight.rect.w}
                  height={activeLodgeHighlight.rect.h}
                  rx="4"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3.4"
                  strokeOpacity="0.5"
                  strokeDasharray={activeLodgeHighlight.row === 'rear' ? '5 3.5' : undefined}
                  filter="url(#sp-amber-glow)"
                />
                <rect
                  x={activeLodgeHighlight.rect.x}
                  y={activeLodgeHighlight.rect.y}
                  width={activeLodgeHighlight.rect.w}
                  height={activeLodgeHighlight.rect.h}
                  rx="4"
                  fill={
                    activeLodgeHighlight.row === 'rear'
                      ? 'rgba(217, 119, 6, 0.14)'
                      : 'rgba(245, 158, 11, 0.06)'
                  }
                  stroke="#d97706"
                  strokeWidth="2"
                  strokeDasharray={activeLodgeHighlight.row === 'rear' ? '5 3.5' : undefined}
                />

                {/* Minimal refined room code badge centered cleanly inside the illuminated bay */}
                <g
                  transform={`translate(${activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2}, ${activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h / 2})`}
                  filter="url(#sp-pin-shadow)"
                >
                  <rect
                    x="-15"
                    y="-10"
                    width="30"
                    height="20"
                    rx="10"
                    fill="#92400e"
                    stroke="#fef6e7"
                    strokeWidth="1.2"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {activeLodgeHighlight.code}
                  </text>
                </g>
              </g>
            )}

            {/* 6. Contextual Animated Walking Route (Warm Amber-Gold Dashed Line) */}
            {activeRoute && (
              <g pointerEvents="none" className="siteplan-route-layer">
                <path
                  d={pointsToSvgPath(activeRoute.points)}
                  fill="none"
                  stroke="rgba(255, 250, 240, 0.88)"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={pointsToSvgPath(activeRoute.points)}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2.4"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="siteplan-route-dash"
                />
                <circle
                  cx={activeRoute.points[activeRoute.points.length - 1][0]}
                  cy={activeRoute.points[activeRoute.points.length - 1][1]}
                  r="4.5"
                  fill="#d97706"
                  stroke="#fffaf0"
                  strokeWidth="1.8"
                />
              </g>
            )}

            {/* 7. Contextual Parking Pin — Shown ONLY for the active / route-linked parking pad */}
            {activeParkingPad && (
              <g
                className="siteplan-hit"
                transform={`translate(${activeParkingPad.pinX}, ${activeParkingPad.pinY})`}
                role="button"
                tabIndex={0}
                aria-label={activeParkingPad.ariaLabel}
                onClick={() => triggerParkingById(activeParkingPad.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById(activeParkingPad.id)}
              >
                <circle
                  r="16"
                  fill="rgba(245, 158, 11, 0.24)"
                  className="siteplan-pulse-ring"
                />
                <circle
                  r="10.5"
                  fill="#b45309"
                  stroke="#fffaf0"
                  strokeWidth="1.8"
                  filter="url(#sp-pin-shadow)"
                />
                <text
                  x="0"
                  y="3.8"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="800"
                >
                  P
                </text>
              </g>
            )}

            {/* 8. Six Cooking / Tea Spots — Shown ONLY when user selects "園區戶外烹煮／泡茶區" */}
            {isCookingVisible && (
              <g className="siteplan-cook-layer">
                {COOKING_SPOT_MARKERS.map((spot) => (
                  <g
                    key={spot.id}
                    className="siteplan-hit"
                    transform={`translate(${spot.x}, ${spot.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={spot.label}
                    onClick={() => onSelectFacility('cook-areas')}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFacility('cook-areas')}
                  >
                    <circle
                      r="10.5"
                      fill="#c2571a"
                      stroke="#fffaf0"
                      strokeWidth="1.8"
                      filter="url(#sp-pin-shadow)"
                    />
                    <g transform="translate(-5.5, -5.5)" color="#ffffff">
                      <Flame size={11} />
                    </g>
                  </g>
                ))}
              </g>
            )}
          </svg>
        </section>

        {/* Off-Map Minimalist Context Bar — Never overlaps the hand-painted map */}
        <div className="siteplan-context-bar" role="status" aria-live="polite">
          <div className={`siteplan-context-msg ${activeRoute || selectedSpot ? 'is-active' : ''}`}>
            {activeRoute && <Footprints size={13} aria-hidden="true" />}
            <span>{contextMessage}</span>
          </div>

          <div className="siteplan-context-actions">
            {isZoomed && (
              <button
                type="button"
                className="siteplan-context-reset"
                onClick={handleResetOverview}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>重設視角</span>
              </button>
            )}

            <div className="siteplan-context-zoom" role="group" aria-label="縮放園區導覽圖">
              <button
                type="button"
                className="siteplan-context-icon-btn"
                aria-label="縮小導覽圖"
                onClick={() => handleZoomStep(1.3)}
              >
                <Minus size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="siteplan-context-icon-btn"
                aria-label="放大導覽圖"
                onClick={() => handleZoomStep(0.76)}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM (MOBILE) / RIGHT (DESKTOP) EDITORIAL PANEL ==================== */}
      <section
        className="siteplan-panel"
        aria-label={selectedSpot ? '選取點位詳細資訊' : '分區與房型瀏覽'}
      >
        {selectedSpot && detailMeta && shareInfo ? (
          <div className="siteplan-detail-wrap" ref={panelScrollRef}>
            <div className="siteplan-detail-bar">
              <button
                type="button"
                className="siteplan-back-btn"
                onClick={onClearSelection}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>返回</span>
              </button>

              <button
                type="button"
                className={`siteplan-mini-share ${isShareCopied ? 'is-copied' : ''}`}
                aria-label={isShareCopied ? '已複製位置連結' : `分享 ${shareInfo.title} 位置`}
                title={isShareCopied ? '已複製連結' : '分享此位置連結'}
                onClick={() => onShareSpot(shareInfo.key, shareInfo.title)}
              >
                {isShareCopied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
                {isShareCopied && <span>已複製</span>}
              </button>
            </div>

            <div className="siteplan-detail-title-block">
              <span className="siteplan-detail-eyebrow">{detailMeta.eyebrow}</span>
              <h2>{detailMeta.title}</h2>
            </div>

            {/* Embedded Main Lodge Same-Floor Front/Rear Quick Switcher (Off-Map!) */}
            {activeLodgeHighlight && activeFloorRow && (
              <div
                className="siteplan-floor-strip"
                aria-label={`本館 ${activeFloorRow.floor} 同層前後排快速切換`}
              >
                <div className="siteplan-floor-group">
                  <span className="siteplan-floor-dir">後排樹林</span>
                  <div className="siteplan-floor-codes">
                    {activeFloorRow.rearRooms.map((rm) => {
                      const isSel = selectedRoom?.code === rm.code;
                      return (
                        <button
                          key={rm.code}
                          type="button"
                          className={`siteplan-floor-code-btn ${isSel ? 'is-selected' : ''}`}
                          aria-pressed={isSel}
                          onClick={() => triggerRoomByCode(rm.code)}
                        >
                          {rm.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <span className="siteplan-floor-sep" aria-hidden="true" />

                <div className="siteplan-floor-group">
                  <span className="siteplan-floor-dir">前排山谷</span>
                  <div className="siteplan-floor-codes">
                    {activeFloorRow.frontRooms.map((rm) => {
                      const isSel = selectedRoom?.code === rm.code;
                      return (
                        <button
                          key={rm.code}
                          type="button"
                          className={`siteplan-floor-code-btn ${isSel ? 'is-selected' : ''}`}
                          aria-pressed={isSel}
                          onClick={() => triggerRoomByCode(rm.code)}
                        >
                          {rm.code}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <SpotDetailContent
              selected={selectedSpot}
              copiedSpotKey={copiedSpotKey}
              onShareSpot={onShareSpot}
              onFocusParking={onSelectParking}
              onJumpRoomByCode={(code) => triggerRoomByCode(code)}
              inline
            />
          </div>
        ) : (
          <div className="siteplan-explorer">
            {/* Minimalist Single-Row Underline Tabs (WCAG 1.4.1) */}
            <div
              className="siteplan-tabs"
              role="tablist"
              aria-label="選擇園區分區或設施"
            >
              {EXPLORER_TABS.map((tab) => {
                const isActive = explorerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`siteplan-tab-${tab.id}`}
                    aria-selected={isActive}
                    className={`siteplan-tab-btn ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleExplorerTabChange(tab.id)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              className="siteplan-explorer-scroll"
              role="tabpanel"
              aria-labelledby={`siteplan-tab-${explorerTab}`}
            >
              {/* Tab 1: ALL 3 Main Lodge Floors Simultaneously — Clean Hairline Editorial Grid */}
              {explorerTab === 'lodge' && (
                <div className="siteplan-lodge-matrix">
                  <div className="siteplan-matrix-head" aria-hidden="true">
                    <span className="siteplan-matrix-floor-col">樓層</span>
                    <span className="siteplan-matrix-group-col">前排・面山谷</span>
                    <span className="siteplan-matrix-group-col">後排・面樹林</span>
                  </div>

                  <div className="siteplan-matrix-rows">
                    {LODGE_ALL_FLOORS.map((floorSpec) => (
                      <div key={floorSpec.floor} className="siteplan-matrix-row">
                        <div className="siteplan-matrix-floor-label">
                          <strong>{floorSpec.floor}</strong>
                          <span>{floorSpec.accessShort}</span>
                        </div>

                        <div className="siteplan-matrix-pair">
                          {floorSpec.frontRooms.map((rm) => {
                            const room = roomsByCode.get(rm.code);
                            if (!room) return null;
                            const isSel = selectedRoomId === room.id;
                            return (
                              <button
                                key={rm.code}
                                type="button"
                                className={`siteplan-room-cell ${isSel ? 'is-selected' : ''}`}
                                aria-label={`本館 ${floorSpec.floor} 前排 ${rm.code} ${rm.capLabel}`}
                                onClick={() => onSelectRoom(room)}
                              >
                                <strong>{rm.code}</strong>
                                <span>{rm.capLabel}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div
                          className={`siteplan-matrix-pair is-rear-col ${floorSpec.rearRooms.length === 1 ? 'is-single' : ''}`}
                        >
                          {floorSpec.rearRooms.map((rm) => {
                            const room = roomsByCode.get(rm.code);
                            if (!room) return null;
                            const isSel = selectedRoomId === room.id;
                            return (
                              <button
                                key={rm.code}
                                type="button"
                                className={`siteplan-room-cell ${isSel ? 'is-selected' : ''}`}
                                aria-label={`本館 ${floorSpec.floor} 後排 ${rm.code} ${rm.capLabel}`}
                                onClick={() => onSelectRoom(room)}
                              >
                                <strong>{rm.code}</strong>
                                <span>{rm.capLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="siteplan-matrix-caption">
                    前後同側可連通 6 人：A⇄A1・B⇄B1・C⇄C1・D⇄D1・E⇄E1
                  </p>
                </div>
              )}

              {/* Tab 2: Detached Villa & Cabins — Hairline Editorial List */}
              {explorerTab === 'cabins' && (
                <div className="siteplan-list-stack">
                  {detachedRooms.map(renderDetachedRow)}
                </div>
              )}

              {/* Tab 3: Public Facilities — Hairline Editorial List */}
              {explorerTab === 'facilities' && (
                <div className="siteplan-list-stack">
                  {PUBLIC_FACILITIES.map(renderFacilityRow)}
                </div>
              )}

              {/* Tab 4: 3 Free Parking Lots — Hairline Editorial List */}
              {explorerTab === 'parking' && (
                <div className="siteplan-list-stack">
                  {PARKING_SPOTS.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      className={`siteplan-park-row ${selectedParkingId === spot.id ? 'is-selected' : ''}`}
                      onClick={() => onSelectParking(spot)}
                    >
                      <span className="siteplan-park-p" aria-hidden="true">
                        P
                      </span>
                      <div className="siteplan-park-info">
                        <div className="siteplan-park-title">
                          <strong>{spot.title}</strong>
                          <span>約 {spot.capacity} 位</span>
                        </div>
                        <div className="siteplan-park-best">{spot.bestFor}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
