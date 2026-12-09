import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Compass,
  Flame,
  Footprints,
  Link2,
  Maximize2,
  Minus,
  ParkingSquare,
  Plus,
  Share2,
  Trees,
  Users,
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

  // Cooking markers ONLY appear when the user opens "戶外烹煮／泡茶區" inside Facilities
  const isCookingVisible = selectedFacilityId === 'cook-areas';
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

  // Sync explorer tab context & smooth local camera focus whenever selection changes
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
    animateViewBoxTo({ x: 260, y: 76, w: 580, h: 326 });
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
    if ((e.target as HTMLElement).closest('button, .siteplan-compass-card')) return;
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
        pillText: lodgeSpec ? `本館 ${lodgeSpec.positionLabel}` : '侑德園・獨棟',
        pillClass: 'is-room-neutral',
        title: room.name,
      };
    }
    if (selected.kind === 'parking') {
      return {
        pillText: `免費停車場・約 ${selected.spot.capacity} 車位`,
        pillClass: 'is-parking',
        title: selected.spot.title,
      };
    }
    return {
      pillText: selected.facility.badge,
      pillClass: 'is-facility',
      title: selected.facility.title,
    };
  };

  const detailMeta = selectedSpot ? renderDetailHeaderMeta(selectedSpot) : null;
  const shareInfo = selectedSpot ? getSelectedShareInfo(selectedSpot) : null;
  const isShareCopied = Boolean(shareInfo && copiedSpotKey === shareInfo.key);

  const renderDetachedCard = (room: GuestRoom) => {
    const cover = room.photos?.[0];
    const isUpper = room.zoneId === 'upper-cabins';
    const hasTiers = Boolean(room.rateTiers?.length);
    return (
      <button
        key={room.id}
        type="button"
        className={`siteplan-list-card ${selectedRoomId === room.id ? 'is-selected' : ''}`}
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
            <Camera size={18} aria-hidden="true" />
          )}
          <span className="siteplan-tier-badge">
            {isUpper ? '上層' : '下層'}
          </span>
        </div>
        <div className="siteplan-list-body">
          <div className="siteplan-list-title">{room.name.replace('侑德園・', '')}</div>
          <div className="siteplan-list-meta">
            <span>
              <Users size={12} aria-hidden="true" />
              {room.standardCapacity}
              {room.maxCapacity > room.standardCapacity ? `~${room.maxCapacity}` : ''}人
            </span>
            <span>·</span>
            <strong>
              平日 ${room.standardRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </strong>
          </div>
          <div className="siteplan-list-sub">{room.highlights.slice(0, 2).join('・')}</div>
        </div>
      </button>
    );
  };

  const renderFacilityCard = (fac: FacilityInfo) => {
    const cover = fac.photos?.[0];
    return (
      <button
        key={fac.id}
        type="button"
        className={`siteplan-list-card ${selectedFacilityId === fac.id ? 'is-selected' : ''}`}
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
            <Compass size={18} aria-hidden="true" />
          )}
          <span className="siteplan-tier-badge">{fac.badge}</span>
        </div>
        <div className="siteplan-list-body">
          <div className="siteplan-list-title">{fac.title}</div>
          <div className="siteplan-list-sub">{fac.highlights.slice(0, 2).join('・')}</div>
        </div>
      </button>
    );
  };

  const pillWidth = (text: string) => Math.max(66, text.length * 13 + 22);

  return (
    <div className="siteplan-layout">
      {/* ==================== TOP (MOBILE) / LEFT (DESKTOP) WATERCOLOR SITE PLAN ==================== */}
      <div className="siteplan-stage-col">
        <section
          className="siteplan-stage is-watercolor"
          aria-label="拉拉山・侑德心悅與侑德園手繪水彩園區導覽圖"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          {/* Minimal Corner Controls — Zero cooking button clutter */}
          <div className="siteplan-hud-left">
            {isZoomed ? (
              <button
                type="button"
                className="siteplan-pill-btn is-primary"
                onClick={handleResetOverview}
              >
                <Maximize2 size={13} aria-hidden="true" />
                <span>回全區</span>
              </button>
            ) : (
              <span className="siteplan-compass-chip">
                <Compass size={12} aria-hidden="true" />
                北高南低・面南賞雲海
              </span>
            )}
          </div>

          <div className="siteplan-hud-right">
            <div className="siteplan-zoom-group" role="group" aria-label="縮放園區導覽圖">
              <button
                type="button"
                className="siteplan-zoom-btn"
                aria-label="放大導覽圖"
                onClick={() => handleZoomStep(0.76)}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="siteplan-zoom-btn"
                aria-label="縮小導覽圖"
                onClick={() => handleZoomStep(1.3)}
              >
                <Minus size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Hand-Painted Watercolor Base Map + Locked Vector Interactive Overlays */}
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.w.toFixed(1)} ${viewBox.h.toFixed(1)}`}
            className={`siteplan-svg ${isZoomed ? 'is-pannable' : ''}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="拉拉山・侑德心悅與侑德園手繪水彩園區座落圖"
          >
            <defs>
              <filter id="sp-focus-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="5" floodColor="#0f5f56" floodOpacity="0.48" />
              </filter>
              <filter id="sp-pill-shadow" x="-15%" y="-20%" width="130%" height="150%">
                <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1c2a24" floodOpacity="0.22" />
              </filter>
              {/* Soft diagonal stripe pattern to distinguish Rear Forest rooms on Main Lodge */}
              <pattern
                id="sp-rear-hatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="8" height="8" fill="rgba(31, 122, 110, 0.34)" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255, 255, 255, 0.45)" strokeWidth="2" />
              </pattern>
            </defs>

            {/* 1. Hand-Drawn Japanese Architectural Pen-and-Wash Base Map (Exact Real Layout) */}
            <rect x="0" y="0" width="960" height="540" fill="#fbf9f4" />
            <image
              href={campusMapUrl}
              x="0"
              y="0"
              width="960"
              height="540"
              preserveAspectRatio="none"
            />

            {/* 2. Parking Pad Full-Area Highlights (Interactive) */}
            {PARKING_MAP_PADS.map((pad) => {
              const active = highlightedParkingId === pad.id;
              return (
                <polygon
                  key={`pad-${pad.id}`}
                  points={pad.polygon}
                  className={`siteplan-poly-hit ${active ? 'is-active-pad' : ''}`}
                  fill={active ? 'rgba(31, 122, 110, 0.32)' : 'transparent'}
                  stroke={active ? '#1f7a6e' : 'transparent'}
                  strokeWidth={active ? 2.4 : 0}
                  strokeLinejoin="round"
                  role="button"
                  tabIndex={0}
                  aria-label={pad.ariaLabel}
                  onClick={() => triggerParkingById(pad.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById(pad.id)}
                />
              );
            })}

            {/* 3. Detached Villa, Cabins, Dining & Viewing Deck — Full Building Footprint Highlights */}
            {BUILDING_HOTSPOTS.map((spot) => {
              const isSelected = selectedSpotId === spot.id;
              const onActivate = () => {
                if (spot.kind === 'room' && spot.code) {
                  triggerRoomByCode(spot.code);
                } else if (spot.kind === 'facility') {
                  onSelectFacility(spot.id);
                }
              };
              const pw = pillWidth(spot.shortLabel);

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
                  {/* Full building footprint overlay */}
                  <polygon
                    points={spot.polygon}
                    className="siteplan-bldg-poly"
                    fill={isSelected ? 'rgba(31, 122, 110, 0.44)' : 'rgba(255, 255, 255, 0.001)'}
                    stroke={isSelected ? '#ffffff' : 'transparent'}
                    strokeWidth={isSelected ? 3.2 : 0}
                    strokeLinejoin="round"
                    filter={isSelected ? 'url(#sp-focus-glow)' : undefined}
                  />
                  {isSelected && (
                    <polygon
                      points={spot.polygon}
                      fill="none"
                      stroke="#1f7a6e"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  )}

                  {/* Clean floating landmark pill */}
                  <g
                    transform={`translate(${spot.labelX}, ${spot.labelY})`}
                    filter="url(#sp-pill-shadow)"
                  >
                    <rect
                      x={-pw / 2}
                      y="-11"
                      width={pw}
                      height="22"
                      rx="11"
                      fill={isSelected ? '#1f7a6e' : 'rgba(255, 253, 248, 0.94)'}
                      stroke={isSelected ? '#ffffff' : 'rgba(30, 58, 52, 0.28)'}
                      strokeWidth={isSelected ? 1.8 : 1.1}
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill={isSelected ? '#ffffff' : '#1d322c'}
                      fontSize="11.5"
                      fontWeight="700"
                    >
                      {spot.shortLabel}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 4. Main Lodge (侑德心悅本館 1F-3F) Interactive Silhouette & Exact Floor/Side/Front-Rear Highlight */}
            <g
              className="siteplan-hit"
              role="button"
              tabIndex={0}
              aria-label="侑德心悅本館（1F～3F 共 11 間套房）"
              onClick={handleTapMainLodgeBuilding}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleTapMainLodgeBuilding()}
            >
              {/* Whole-building hover/click hit target */}
              <polygon
                points={MAIN_LODGE_OUTLINE_POLYGON}
                className="siteplan-bldg-poly"
                fill="rgba(255, 255, 255, 0.001)"
                stroke={
                  !activeLodgeHighlight && explorerTab === 'lodge' && !selectedSpot
                    ? 'rgba(31, 122, 110, 0.35)'
                    : 'transparent'
                }
                strokeWidth="2"
                strokeLinejoin="round"
              />

              {/* Default Main Lodge Overview Pill (hidden when a specific Lodge room callout is shown) */}
              {!activeLodgeHighlight && (
                <g transform="translate(538, 150)" filter="url(#sp-pill-shadow)">
                  <rect
                    x="-50"
                    y="-12"
                    width="100"
                    height="24"
                    rx="12"
                    fill="#1e3a34"
                    stroke="#ffffff"
                    strokeWidth="1.6"
                  />
                  <text
                    x="0"
                    y="4"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="12"
                    fontWeight="800"
                  >
                    本館 1F–3F
                  </text>
                </g>
              )}
            </g>

            {/* 4B. Active Main Lodge Room Full-Zone Highlight (Floor + Left/Right + Front Solid vs Rear Dashed) */}
            {activeLodgeHighlight && (
              <g pointerEvents="none">
                {/* Subtle dim outline around full building so the highlighted room stands out */}
                <polygon
                  points={MAIN_LODGE_OUTLINE_POLYGON}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.55)"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />

                {/* Full-zone highlight covering the entire floor half-wing (or rear zone) */}
                <rect
                  x={activeLodgeHighlight.rect.x}
                  y={activeLodgeHighlight.rect.y}
                  width={activeLodgeHighlight.rect.w}
                  height={activeLodgeHighlight.rect.h}
                  rx="4"
                  fill={
                    activeLodgeHighlight.row === 'rear'
                      ? 'url(#sp-rear-hatch)'
                      : 'rgba(31, 122, 110, 0.54)'
                  }
                  stroke="#ffffff"
                  strokeWidth="2.8"
                  strokeDasharray={activeLodgeHighlight.row === 'rear' ? '6 3.5' : undefined}
                  filter="url(#sp-focus-glow)"
                />
                <rect
                  x={activeLodgeHighlight.rect.x}
                  y={activeLodgeHighlight.rect.y}
                  width={activeLodgeHighlight.rect.w}
                  height={activeLodgeHighlight.rect.h}
                  rx="4"
                  fill="none"
                  stroke="#1f7a6e"
                  strokeWidth="1.3"
                  strokeDasharray={activeLodgeHighlight.row === 'rear' ? '6 3.5' : undefined}
                />

                {/* Room code badge centered inside the glowing zone */}
                <text
                  x={activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2}
                  y={activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h / 2 + 5}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="14"
                  fontWeight="900"
                  stroke="#103d37"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {activeLodgeHighlight.code}
                </text>

                {/* Crisp directional callout pill explaining Floor + Front/Rear + Left/Right */}
                {(() => {
                  const text = activeLodgeHighlight.calloutLabel;
                  const cw = Math.max(146, text.length * 12 + 18);
                  const cx = Math.max(cw / 2 + 10, Math.min(950 - cw / 2, activeLodgeHighlight.calloutX));
                  const cy = activeLodgeHighlight.calloutY;
                  return (
                    <g transform={`translate(${cx}, ${cy})`} filter="url(#sp-pill-shadow)">
                      <rect
                        x={-cw / 2}
                        y="-13"
                        width={cw}
                        height="26"
                        rx="13"
                        fill="#1e3a34"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11.5"
                        fontWeight="800"
                      >
                        {text}
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}

            {/* 5. Contextual Animated Walking Route from Recommended Parking Lot */}
            {activeRoute && (
              <g pointerEvents="none" className="siteplan-route-layer">
                <path
                  d={pointsToSvgPath(activeRoute.points)}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.92"
                />
                <path
                  d={pointsToSvgPath(activeRoute.points)}
                  fill="none"
                  stroke="#1f7a6e"
                  strokeWidth="3.6"
                  strokeDasharray="7 6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="siteplan-route-dash"
                />
                <circle
                  cx={activeRoute.points[0][0]}
                  cy={activeRoute.points[0][1]}
                  r="5.5"
                  fill="#1d63b8"
                  stroke="#ffffff"
                  strokeWidth="2.2"
                />
                <circle
                  cx={activeRoute.points[activeRoute.points.length - 1][0]}
                  cy={activeRoute.points[activeRoute.points.length - 1][1]}
                  r="6"
                  fill="#1f7a6e"
                  stroke="#ffffff"
                  strokeWidth="2.2"
                />
              </g>
            )}

            {/* 6. Three Crisp Blue Parking Badges */}
            {PARKING_MAP_PADS.map((p) => {
              const active = highlightedParkingId === p.id;
              return (
                <g
                  key={p.id}
                  className="siteplan-hit"
                  transform={`translate(${p.pinX}, ${p.pinY})`}
                  role="button"
                  tabIndex={0}
                  aria-label={p.ariaLabel}
                  onClick={() => triggerParkingById(p.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById(p.id)}
                >
                  {active && (
                    <circle
                      r="22"
                      fill="rgba(31, 122, 110, 0.26)"
                      className="siteplan-pulse-ring"
                    />
                  )}
                  <circle
                    r="13.5"
                    fill={active ? '#1f7a6e' : '#1d63b8'}
                    stroke="#ffffff"
                    strokeWidth="2.4"
                    filter="url(#sp-pill-shadow)"
                  />
                  <text x="0" y="4.5" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="900">
                    P
                  </text>
                  <rect
                    x="7"
                    y="5"
                    width={p.cap.length > 1 ? 20 : 15}
                    height="14"
                    rx="7"
                    fill="#ffffff"
                    stroke={active ? '#1f7a6e' : '#1d63b8'}
                    strokeWidth="1.3"
                  />
                  <text
                    x={p.cap.length > 1 ? 17 : 14.5}
                    y="15"
                    textAnchor="middle"
                    fill={active ? '#1f7a6e' : '#1d63b8'}
                    fontSize="9.5"
                    fontWeight="800"
                  >
                    {p.cap}
                  </text>
                </g>
              );
            })}

            {/* 7. Six Cooking / Tea Spots — Shown ONLY when user selects "戶外烹煮／泡茶區" in Facilities */}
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
                      r="12"
                      fill="#b45309"
                      stroke="#ffffff"
                      strokeWidth="2.2"
                      filter="url(#sp-pill-shadow)"
                    />
                    <g transform="translate(-6, -6)" color="#ffffff">
                      <Flame size={12} />
                    </g>
                  </g>
                ))}
              </g>
            )}
          </svg>

          {/* Contextual Compact 2×2 Main Lodge Floor Compass (appears ONLY when a Main Lodge room is selected) */}
          {activeLodgeHighlight && activeFloorRow && (
            <aside
              className="siteplan-compass-card"
              aria-label={`本館 ${activeFloorRow.floor} 前後左右方位圖`}
            >
              <div className="siteplan-compass-head">
                <strong>本館 {activeFloorRow.floor}</strong>
                <span>前後左右</span>
              </div>

              <div className="siteplan-compass-dir">
                <Trees size={10} aria-hidden="true" />
                <span>後排・樹林</span>
              </div>

              <div
                className={`siteplan-compass-row ${activeFloorRow.rearRooms.length === 1 ? 'is-single' : ''}`}
              >
                {activeFloorRow.rearRooms.map((rm) => {
                  const isSel = selectedRoom?.code === rm.code;
                  return (
                    <button
                      key={rm.code}
                      type="button"
                      className={`siteplan-compass-cell ${isSel ? 'is-selected' : ''}`}
                      aria-pressed={isSel}
                      onClick={() => triggerRoomByCode(rm.code)}
                    >
                      {rm.code}
                    </button>
                  );
                })}
              </div>

              <div className="siteplan-compass-links" aria-hidden="true">
                {activeFloorRow.frontRooms.map((frontRm, idx) => {
                  const hasConn = activeFloorRow.connectingCodes.some(
                    ([f]) => f === frontRm.code
                  );
                  return (
                    <span key={idx} className="siteplan-compass-link-slot">
                      {hasConn ? <Link2 size={10} /> : null}
                    </span>
                  );
                })}
              </div>

              <div className="siteplan-compass-row">
                {activeFloorRow.frontRooms.map((rm) => {
                  const isSel = selectedRoom?.code === rm.code;
                  return (
                    <button
                      key={rm.code}
                      type="button"
                      className={`siteplan-compass-cell ${isSel ? 'is-selected' : ''}`}
                      aria-pressed={isSel}
                      onClick={() => triggerRoomByCode(rm.code)}
                    >
                      {rm.code}
                    </button>
                  );
                })}
              </div>

              <div className="siteplan-compass-dir is-valley">
                <span>▼ 前排・山谷</span>
              </div>
            </aside>
          )}
        </section>

        {/* Non-overlapping Walking Route Status Strip beneath the Map */}
        {activeRoute && (
          <div className="siteplan-route-strip" role="status" aria-live="polite">
            <Footprints size={14} aria-hidden="true" />
            <span>{activeRoute.badge}</span>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM (MOBILE) / RIGHT (DESKTOP) INDEPENDENT PANEL ==================== */}
      <section
        className="siteplan-panel"
        aria-label={selectedSpot ? '選取點位詳細資訊' : '分區與房型快速瀏覽'}
      >
        {selectedSpot && detailMeta && shareInfo ? (
          <div className="siteplan-detail-wrap" ref={panelScrollRef}>
            <div className="siteplan-detail-bar">
              <button
                type="button"
                className="siteplan-back-btn"
                onClick={onClearSelection}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>返回選區</span>
              </button>

              <button
                type="button"
                className={`siteplan-mini-share ${isShareCopied ? 'is-copied' : ''}`}
                aria-label={`複製 ${shareInfo.title} 分享連結`}
                onClick={() => onShareSpot(shareInfo.key, shareInfo.title)}
              >
                {isShareCopied ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
                <span>{isShareCopied ? '已複製' : '分享位置'}</span>
              </button>
            </div>

            <div className="siteplan-detail-title-block">
              <span className={`guide-sheet-pill ${detailMeta.pillClass}`}>
                {detailMeta.pillText}
              </span>
              <h2>{detailMeta.title}</h2>
            </div>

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
            {/* Single-Row Scrollable Zone Tabs (border-bottom underline indicator per WCAG 1.4.1) */}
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
              {/* Tab 1: ALL 3 Main Lodge Floors Simultaneously (Option 1 Upgraded — ZERO floor switching!) */}
              {explorerTab === 'lodge' && (
                <div className="siteplan-lodge-matrix">
                  <div className="siteplan-matrix-head" aria-hidden="true">
                    <span className="siteplan-matrix-floor-col">樓層</span>
                    <span className="siteplan-matrix-group-col">前排・面山谷（左 / 右）</span>
                    <span className="siteplan-matrix-group-col">後排・面樹林（左 / 右）</span>
                  </div>

                  <div className="siteplan-matrix-rows">
                    {LODGE_ALL_FLOORS.map((floorSpec) => (
                      <div key={floorSpec.floor} className="siteplan-matrix-row">
                        <div className="siteplan-matrix-floor-label">
                          <strong>{floorSpec.floor}</strong>
                          <span>{floorSpec.accessShort}</span>
                        </div>

                        {/* Front Valley Wing (Left -> Right) */}
                        <div className="siteplan-matrix-pair">
                          {floorSpec.frontRooms.map((rm) => {
                            const room = roomsByCode.get(rm.code);
                            if (!room) return null;
                            const isSel = selectedRoomId === room.id;
                            return (
                              <button
                                key={rm.code}
                                type="button"
                                className={`siteplan-room-chip ${isSel ? 'is-selected' : ''}`}
                                aria-label={`本館 ${floorSpec.floor} 前排 ${rm.code} ${rm.capLabel}`}
                                onClick={() => onSelectRoom(room)}
                              >
                                <strong>{rm.code}</strong>
                                <span>{rm.capLabel}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Rear Forest Wing (Left -> Right, or centered single for 3F E1) */}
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
                                className={`siteplan-room-chip ${isSel ? 'is-selected' : ''}`}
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

                  <div className="siteplan-matrix-foot">
                    <Link2 size={12} aria-hidden="true" />
                    <span>前後同側可連通成 6 人空間：A⇄A1、B⇄B1、C⇄C1、D⇄D1、E⇄E1</span>
                  </div>
                </div>
              )}

              {/* Tab 2: Detached Villa & Cabins */}
              {explorerTab === 'cabins' && (
                <div className="siteplan-list-stack">
                  <p className="siteplan-explorer-hint">
                    點任一獨棟木屋，上方地圖立即高亮整棟位置並標示最近停車步行路線。
                  </p>
                  {detachedRooms.map(renderDetachedCard)}
                </div>
              )}

              {/* Tab 3: Public Facilities (includes 6 Outdoor Cooking Spots!) */}
              {explorerTab === 'facilities' && (
                <div className="siteplan-list-stack">
                  <p className="siteplan-explorer-hint">
                    點選設施查看官網實景照與園區座落位置（點「戶外烹煮區」會在地圖一次標出全部 6 處）。
                  </p>
                  {PUBLIC_FACILITIES.map(renderFacilityCard)}
                </div>
              )}

              {/* Tab 4: 3 Free Parking Lots */}
              {explorerTab === 'parking' && (
                <div className="siteplan-list-stack">
                  <p className="siteplan-explorer-hint">
                    全園區共 3 處免費停車場（約 14 車位），依入住房型停放搬行李最輕鬆。
                  </p>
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
                          <span>約 {spot.capacity} 車位</span>
                        </div>
                        <div className="siteplan-park-best">
                          <ParkingSquare size={12} aria-hidden="true" />
                          <span>{spot.bestFor}</span>
                        </div>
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
