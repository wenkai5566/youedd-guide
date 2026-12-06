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
  Users,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PUBLIC_FACILITIES,
  ROOM_CATEGORY_META,
  type FacilityInfo,
  type GuestRoom,
  type ParkingSpotId,
  type ParkingSpotInfo,
} from '../data/campusGuideData';
import {
  COOKING_SPOT_MARKERS,
  FULL_SITEPLAN_VIEWBOX,
  LODGE_FLOOR_PLANS,
  pointsToSvgPath,
  SPOT_FOCUS_VIEWBOXES,
  WALKING_ROUTES,
  type ViewBoxRect,
} from '../data/campusSitePlanData';
import { SpotDetailContent, type SelectedSpot } from './SpotDetailSheet';

type ExplorerTab = 'lodge' | 'cabins' | 'facilities' | 'parking';
type LodgeFloorKey = '3F' | '2F' | '1F';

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
  { id: 'lodge', label: '本館 1F-3F' },
  { id: 'cabins', label: '獨棟木屋' },
  { id: 'facilities', label: '公共設施' },
  { id: 'parking', label: '停車場' },
];

const LODGE_FLOORS_ORDER: LodgeFloorKey[] = ['3F', '2F', '1F'];

const BOTANICAL_TREES: Array<{ x: number; y: number; r: number }> = [
  { x: 102, y: 74, r: 16 },
  { x: 146, y: 62, r: 13 },
  { x: 245, y: 58, r: 15 },
  { x: 355, y: 54, r: 14 },
  { x: 472, y: 48, r: 16 },
  { x: 642, y: 52, r: 14 },
  { x: 842, y: 76, r: 17 },
  { x: 882, y: 122, r: 15 },
  { x: 696, y: 196, r: 15 },
  { x: 722, y: 224, r: 12 },
  { x: 904, y: 248, r: 14 },
  { x: 896, y: 368, r: 16 },
  { x: 774, y: 398, r: 15 },
  { x: 112, y: 416, r: 14 },
];

function clampViewBox(vb: ViewBoxRect): ViewBoxRect {
  const minW = FULL_SITEPLAN_VIEWBOX.w * 0.42;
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
  const [activeFloor, setActiveFloor] = useState<LodgeFloorKey>('1F');
  const [showCookingLayer, setShowCookingLayer] = useState(false);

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

  const selectedRoomId = selectedSpot?.kind === 'room' ? selectedSpot.room.id : null;
  const selectedParkingId = selectedSpot?.kind === 'parking' ? selectedSpot.spot.id : null;
  const selectedFacilityId = selectedSpot?.kind === 'facility' ? selectedSpot.facility.id : null;
  const selectedSpotId = getSelectedSpotId(selectedSpot);

  const activeRoute = selectedSpotId ? WALKING_ROUTES[selectedSpotId] ?? null : null;
  const highlightedParkingId: ParkingSpotId | null =
    selectedParkingId ?? activeRoute?.parkingId ?? null;
  const isCookingVisible = showCookingLayer || selectedFacilityId === 'cook-areas';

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

  // Sync Main Lodge floor, explorer tab context, and smooth local camera focus when selection changes
  useEffect(() => {
    if (!selectedSpot) {
      animateViewBoxTo(FULL_SITEPLAN_VIEWBOX);
      return;
    }

    if (selectedSpot.kind === 'room') {
      const { room } = selectedSpot;
      if (room.building === 'xinyue') {
        if (room.floorLabel === '1F' || room.floorLabel === '2F' || room.floorLabel === '3F') {
          setActiveFloor(room.floorLabel);
        }
        setExplorerTab('lodge');
      } else {
        setExplorerTab('cabins');
      }
    } else if (selectedSpot.kind === 'facility') {
      setExplorerTab('facilities');
    } else {
      setExplorerTab('parking');
    }

    const focusTarget = selectedSpotId ? SPOT_FOCUS_VIEWBOXES[selectedSpotId] : null;
    animateViewBoxTo(focusTarget ?? FULL_SITEPLAN_VIEWBOX);

    // Reset detail panel scroll to top when switching spots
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

  const handleFloorChange = (floor: LodgeFloorKey) => {
    setActiveFloor(floor);
    if (selectedSpot?.kind === 'room' && selectedSpot.room.building === 'xinyue') {
      onClearSelection();
    }
  };

  const currentFloorPlan = LODGE_FLOOR_PLANS[activeFloor];
  const isRoomSelected = (code: string) => {
    const room = roomsByCode.get(code);
    return Boolean(room && room.id === selectedRoomId);
  };

  const renderDetailHeaderMeta = (selected: SelectedSpot) => {
    if (selected.kind === 'room') {
      const { room } = selected;
      const cat = ROOM_CATEGORY_META[room.category];
      return {
        pillText: room.building === 'xinyue' ? `本館 ${room.floorLabel}` : '侑德園・獨棟',
        pillStyle: { backgroundColor: cat.cssSoft, color: cat.cssFill },
        pillClass: '',
        title: room.name,
      };
    }
    if (selected.kind === 'parking') {
      return {
        pillText: `免費停車場・約 ${selected.spot.capacity} 車位`,
        pillStyle: undefined,
        pillClass: 'is-parking',
        title: selected.spot.title,
      };
    }
    return {
      pillText: selected.facility.badge,
      pillStyle: undefined,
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
          <span className={`siteplan-tier-badge ${isUpper ? 'is-upper' : 'is-lower'}`}>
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
          <span className="siteplan-tier-badge is-facility">{fac.badge}</span>
        </div>
        <div className="siteplan-list-body">
          <div className="siteplan-list-title">{fac.title}</div>
          <div className="siteplan-list-sub">{fac.highlights.slice(0, 2).join('・')}</div>
        </div>
      </button>
    );
  };

  return (
    <div className="siteplan-layout">
      {/* ==================== TOP (MOBILE) / LEFT (DESKTOP) ARCHITECTURAL SITE PLAN ==================== */}
      <div className="siteplan-stage-col">
        <section
          className="siteplan-stage"
          aria-label="拉拉山・侑德心悅與侑德園建築配置座落圖"
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          {/* Minimal Corner Controls (Zero center obstruction) */}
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
            <button
              type="button"
              className={`siteplan-pill-btn ${isCookingVisible ? 'is-cook-on' : ''}`}
              aria-pressed={isCookingVisible}
              onClick={() => setShowCookingLayer((v) => !v)}
            >
              <Flame size={13} aria-hidden="true" />
              <span>烹煮區</span>
              <span className="siteplan-pill-count">6</span>
            </button>

            <div className="siteplan-zoom-group" role="group" aria-label="縮放園區平面圖">
              <button
                type="button"
                className="siteplan-zoom-btn"
                aria-label="放大平面圖"
                onClick={() => handleZoomStep(0.76)}
              >
                <Plus size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="siteplan-zoom-btn"
                aria-label="縮小平面圖"
                onClick={() => handleZoomStep(1.3)}
              >
                <Minus size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Pure Vector Japanese Boutique Resort Architectural Site Plan */}
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.w.toFixed(1)} ${viewBox.h.toFixed(1)}`}
            className={`siteplan-svg ${isZoomed ? 'is-pannable' : ''}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="拉拉山・侑德心悅與侑德園俯瞰建築配置圖"
          >
            <defs>
              {/* Delicate soft architectural drop shadow */}
              <filter id="sp-soft-shadow" x="-12%" y="-12%" width="128%" height="132%">
                <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#23322c" floodOpacity="0.11" />
              </filter>
              {/* Focused room/building gentle glow */}
              <filter id="sp-focus-glow" x="-18%" y="-18%" width="136%" height="136%">
                <feDropShadow dx="0" dy="2" stdDeviation="6" floodColor="#1f7a6e" floodOpacity="0.32" />
              </filter>
              {/* Slatted timber pattern for Grand Viewing Deck */}
              <pattern id="sp-deck-slats" width="8" height="8" patternUnits="userSpaceOnUse">
                <rect width="8" height="8" fill="#ece4d6" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#d4c8b4" strokeWidth="1" />
              </pattern>
              {/* Subtle diagonal hatch for lower sheltered cooking veranda */}
              <pattern
                id="sp-veranda-hatch"
                width="7"
                height="7"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(35)"
              >
                <rect width="7" height="7" fill="#ebe5da" />
                <line x1="0" y1="0" x2="0" y2="7" stroke="#c8beac" strokeWidth="1.1" />
              </pattern>
              {/* South mountain valley gentle mist gradient */}
              <linearGradient id="sp-valley-mist" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#edf2e8" stopOpacity="0" />
                <stop offset="55%" stopColor="#e2ebe6" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#d7e4df" stopOpacity="0.95" />
              </linearGradient>
            </defs>

            {/* 1. Warm Washi Linen Paper Base */}
            <rect x="0" y="0" width="960" height="560" fill="#f5f1e8" />

            {/* 2. Four-Tier Terraced Hillside Contours (North Uphill -> South Valley) */}
            {/* Tier 4 (North Uphill Slope & Rear 3F Ridge) */}
            <path
              d="M 0,0 L 960,0 L 960,152 Q 720,136 470,144 Q 230,152 0,188 Z"
              fill="#d9e4d3"
            />
            <path
              d="M 0,188 Q 230,152 470,144 Q 720,136 960,152"
              fill="none"
              stroke="#b8c9b1"
              strokeWidth="1.2"
            />

            {/* Tier 3/2 (Upper Main Terrace: Upper Parking, Villa, Upper Cabin, Main Lodge, Dining) */}
            <path
              d="M 0,188 Q 230,152 470,144 Q 720,136 960,152 L 960,348 Q 760,330 560,350 Q 320,362 0,340 Z"
              fill="#e5ede0"
            />
            <path
              d="M 0,340 Q 320,362 560,350 Q 760,330 960,348"
              fill="none"
              stroke="#c1d0ba"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />

            {/* Tier 1 (Lower Terrace: Lower Parking & Lower View Cabins) */}
            <path
              d="M 0,340 Q 320,362 560,350 Q 760,330 960,348 L 960,478 Q 660,502 380,492 Q 160,482 0,456 Z"
              fill="#eef3ea"
            />
            <path
              d="M 0,456 Q 160,482 380,492 Q 660,502 960,478"
              fill="none"
              stroke="#cbd7c5"
              strokeWidth="1.1"
            />

            {/* South Mountain Valley Horizon Mist Band */}
            <rect x="0" y="476" width="960" height="84" fill="url(#sp-valley-mist)" />
            <path
              d="M 0,528 Q 190,506 375,522 T 760,516 T 960,526 L 960,560 L 0,560 Z"
              fill="#d1dfd9"
              opacity="0.55"
            />
            <text
              x="480"
              y="544"
              textAnchor="middle"
              className="siteplan-valley-caption"
            >
              ▼ 正南方向・180° 拉拉山谷雲海景觀
            </text>

            {/* Subtle Editorial Tier Elevation Whispers */}
            <text x="20" y="34" className="siteplan-tier-whisper">上坡・3F 車道</text>
            <text x="16" y="328" className="siteplan-tier-whisper">上層區</text>
            <text x="16" y="446" className="siteplan-tier-whisper">下層木屋區</text>

          {/* 3. Minimalist Japanese Architectural Conifer Canopies */}
          <g pointerEvents="none" opacity="0.72">
            {BOTANICAL_TREES.map((t, idx) => (
              <g key={idx} transform={`translate(${t.x}, ${t.y})`}>
                <circle r={t.r} fill="#bfd0b6" />
                <circle r={t.r * 0.68} fill="#a8be9e" />
                <circle r="1.8" fill="#6d8466" />
              </g>
            ))}
          </g>

          {/* 4. Winding Access Driveway & Rear Ascending 3F Road */}
          <g pointerEvents="none">
            {/* Main winding road from SE entrance -> lower parking -> west hairpin -> upper parking */}
            <path
              d="M 656,482 C 510,486 355,478 212,436 C 122,408 66,356 64,274 C 62,212 90,174 148,158 C 260,128 415,98 560,96 L 722,96"
              fill="none"
              stroke="#cbc3b4"
              strokeWidth="30"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 656,482 C 510,486 355,478 212,436 C 122,408 66,356 64,274 C 62,212 90,174 148,158 C 260,128 415,98 560,96 L 722,96"
              fill="none"
              stroke="#e8e2d5"
              strokeWidth="26"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 656,482 C 510,486 355,478 212,436 C 122,408 66,356 64,274 C 62,212 90,174 148,158 C 260,128 415,98 560,96 L 722,96"
              fill="none"
              stroke="#c4baa8"
              strokeWidth="1.2"
              strokeDasharray="6 7"
            />

            {/* Upper pedestrian walkway connecting Upper Parking -> Villa -> Cabin -> Main Lodge -> Dining */}
            <path
              d="M 196,294 L 242,310 L 634,310 L 748,246"
              fill="none"
              stroke="#f2ede2"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 196,294 L 242,310 L 634,310 L 748,246"
              fill="none"
              stroke="#cfc7b7"
              strokeWidth="1"
              strokeDasharray="3 4"
            />

            {/* Entrance Signboard Marker */}
            <g transform="translate(626, 466)">
              <rect x="-42" y="-11" width="84" height="20" rx="4" fill="#4f3727" />
              <text x="0" y="2.5" textAnchor="middle" fill="#fbf8f2" fontSize="9.5" fontWeight="700">
                園區入口招牌
              </text>
            </g>
          </g>

          {/* 5. Architectural Stairs & Rear 2F/3F Skybridges */}
          <g pointerEvents="none" className="siteplan-arch-links">
            {/* Rear 2F Walkway behind Main Lodge */}
            <rect
              x="448"
              y="162"
              width="168"
              height="14"
              rx="2"
              fill={activeFloor === '2F' ? '#d4ebe6' : '#e5dfd3'}
              stroke={activeFloor === '2F' ? '#1f7a6e' : '#b7ae9e'}
              strokeWidth="1"
            />
            {/* 3F Rear Skybridge connecting rear 3F driveway to Main Lodge */}
            <rect
              x="560"
              y="108"
              width="20"
              height="76"
              rx="2"
              fill={activeFloor === '3F' ? '#d4ebe6' : '#e5dfd3'}
              stroke={activeFloor === '3F' ? '#1f7a6e' : '#9e9586'}
              strokeWidth="1.1"
            />
            {/* East Hillside Steps beside Main Lodge */}
            <g transform="translate(632, 134)">
              <rect x="0" y="0" width="16" height="156" rx="2" fill="#e5dfd3" stroke="#b5ac9c" strokeWidth="1" />
              {Array.from({ length: 14 }, (_, i) => (
                <line
                  key={i}
                  x1="2"
                  y1={8 + i * 10.5}
                  x2="14"
                  y2={8 + i * 10.5}
                  stroke="#9c9384"
                  strokeWidth="0.9"
                />
              ))}
            </g>
            {/* Open Wooden Stairs (Lower Parking -> Upper Terrace) */}
            <g transform="translate(302, 344)">
              <rect x="0" y="0" width="54" height="18" rx="2" fill="#dfd0bc" stroke="#a68a6b" strokeWidth="1" />
              {Array.from({ length: 6 }, (_, i) => (
                <line
                  key={i}
                  x1={8 + i * 7.5}
                  y1="2"
                  x2={8 + i * 7.5}
                  y2="16"
                  stroke="#8b6f52"
                  strokeWidth="1"
                />
              ))}
            </g>
            {/* Side Viewing Deck / Owner's House (muted architectural reference) */}
            <g opacity="0.68">
              <rect
                x="614"
                y="358"
                width="74"
                height="56"
                rx="4"
                fill="#e2dad0"
                stroke="#b7aea0"
                strokeWidth="1"
              />
              <text x="651" y="389" textAnchor="middle" fill="#776f63" fontSize="9.5" fontWeight="600">
                側邊露台
              </text>
              {/* East Open Stairs */}
              <rect x="698" y="352" width="15" height="62" rx="2" fill="#dfd0bc" stroke="#a68a6b" strokeWidth="0.9" />
              {Array.from({ length: 6 }, (_, i) => (
                <line
                  key={i}
                  x1="700"
                  y1={360 + i * 9}
                  x2="711"
                  y2={360 + i * 9}
                  stroke="#8b6f52"
                  strokeWidth="0.9"
                />
              ))}
            </g>
          </g>

          {/* 6. Three Free Parking Pads (Interactive) */}
          {/* 6A. Upper Main Parking (10 cars) */}
          <g
            className={`siteplan-hit ${highlightedParkingId === 'parking-main' ? 'is-active-pad' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="上層大停車場（約10車位）"
            onClick={() => triggerParkingById('parking-main')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById('parking-main')}
          >
            <rect
              x="92"
              y="186"
              width="116"
              height="118"
              rx="10"
              fill={highlightedParkingId === 'parking-main' ? '#dceee9' : '#e8e2d5'}
              stroke={highlightedParkingId === 'parking-main' ? '#1f7a6e' : '#bfb7a6'}
              strokeWidth={highlightedParkingId === 'parking-main' ? 2.4 : 1.2}
            />
            {/* Neat architectural parking stall hairlines */}
            <g stroke="#c6beae" strokeWidth="1" pointerEvents="none">
              <line x1="106" y1="276" x2="106" y2="296" />
              <line x1="128" y1="276" x2="128" y2="296" />
              <line x1="150" y1="276" x2="150" y2="296" />
              <line x1="172" y1="276" x2="172" y2="296" />
              <line x1="194" y1="276" x2="194" y2="296" />
            </g>
            <text x="150" y="210" textAnchor="middle" className="siteplan-pad-label">
              上層主停車場
            </text>
          </g>

          {/* 6B. Lower Cabin Parking (2 cars) */}
          <g
            className={`siteplan-hit ${highlightedParkingId === 'parking-lower' ? 'is-active-pad' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="景觀木屋前停車場（約2車位）"
            onClick={() => triggerParkingById('parking-lower')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById('parking-lower')}
          >
            <rect
              x="176"
              y="358"
              width="110"
              height="52"
              rx="9"
              fill={highlightedParkingId === 'parking-lower' ? '#dceee9' : '#e8e2d5'}
              stroke={highlightedParkingId === 'parking-lower' ? '#1f7a6e' : '#bfb7a6'}
              strokeWidth={highlightedParkingId === 'parking-lower' ? 2.4 : 1.2}
            />
            <text x="231" y="376" textAnchor="middle" className="siteplan-pad-label">
              下層木屋停車
            </text>
          </g>

          {/* 6C. Rear 3F Top Parking (2 cars) */}
          <g
            className={`siteplan-hit ${highlightedParkingId === 'parking-rear' ? 'is-active-pad' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="後方高處小平台停車場（約2車位，直達3F）"
            onClick={() => triggerParkingById('parking-rear')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById('parking-rear')}
          >
            <rect
              x="690"
              y="68"
              width="106"
              height="54"
              rx="9"
              fill={highlightedParkingId === 'parking-rear' ? '#dceee9' : '#e8e2d5'}
              stroke={highlightedParkingId === 'parking-rear' ? '#1f7a6e' : '#bfb7a6'}
              strokeWidth={highlightedParkingId === 'parking-rear' ? 2.4 : 1.2}
            />
            <text x="743" y="86" textAnchor="middle" className="siteplan-pad-label">
              後方 3F 停車
            </text>
          </g>

          {/* 7. Upper Terrace Buildings */}
          {/* 7A. 獨棟別墅 (8~10人) */}
          <g
            className={`siteplan-hit ${isRoomSelected('獨棟別墅') ? 'is-selected' : ''}`}
            filter={isRoomSelected('獨棟別墅') ? 'url(#sp-focus-glow)' : 'url(#sp-soft-shadow)'}
            role="button"
            tabIndex={0}
            aria-label="侑德園・獨棟別墅（8~10人）"
            onClick={() => triggerRoomByCode('獨棟別墅')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerRoomByCode('獨棟別墅')}
          >
            {/* Front patio */}
            <rect x="252" y="274" width="92" height="28" rx="4" fill="#efe9dd" stroke="#c8beac" strokeWidth="1" />
            {/* Main roof footprint */}
            <rect
              x="252"
              y="200"
              width="92"
              height="74"
              rx="6"
              fill={isRoomSelected('獨棟別墅') ? '#1f7a6e' : '#dfc19f'}
              stroke={isRoomSelected('獨棟別墅') ? '#ffffff' : '#8f6b47'}
              strokeWidth={isRoomSelected('獨棟別墅') ? 2.6 : 1.4}
            />
            {/* Architectural gable ridge line */}
            <line
              x1="258"
              y1="237"
              x2="338"
              y2="237"
              stroke={isRoomSelected('獨棟別墅') ? 'rgba(255,255,255,0.45)' : 'rgba(122,88,54,0.35)'}
              strokeWidth="1.2"
            />
            <text
              x="298"
              y="233"
              textAnchor="middle"
              className={`siteplan-bldg-title ${isRoomSelected('獨棟別墅') ? 'is-light' : ''}`}
            >
              獨棟別墅
            </text>
            <text
              x="298"
              y="251"
              textAnchor="middle"
              className={`siteplan-bldg-sub ${isRoomSelected('獨棟別墅') ? 'is-light' : ''}`}
            >
              8~10人包棟
            </text>
          </g>

          {/* 7B. 獨棟木屋 (2~4人) */}
          <g
            className={`siteplan-hit ${isRoomSelected('獨棟木屋') ? 'is-selected' : ''}`}
            filter={isRoomSelected('獨棟木屋') ? 'url(#sp-focus-glow)' : 'url(#sp-soft-shadow)'}
            role="button"
            tabIndex={0}
            aria-label="侑德園・獨棟小木屋（2~4人）"
            onClick={() => triggerRoomByCode('獨棟木屋')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerRoomByCode('獨棟木屋')}
          >
            <rect x="358" y="274" width="72" height="26" rx="4" fill="#efe9dd" stroke="#c8beac" strokeWidth="1" />
            <rect
              x="358"
              y="206"
              width="72"
              height="68"
              rx="6"
              fill={isRoomSelected('獨棟木屋') ? '#1f7a6e' : '#d5b38c'}
              stroke={isRoomSelected('獨棟木屋') ? '#ffffff' : '#836443'}
              strokeWidth={isRoomSelected('獨棟木屋') ? 2.6 : 1.4}
            />
            <line
              x1="364"
              y1="240"
              x2="424"
              y2="240"
              stroke={isRoomSelected('獨棟木屋') ? 'rgba(255,255,255,0.45)' : 'rgba(110,80,48,0.35)'}
              strokeWidth="1.2"
            />
            <text
              x="394"
              y="236"
              textAnchor="middle"
              className={`siteplan-bldg-title ${isRoomSelected('獨棟木屋') ? 'is-light' : ''}`}
            >
              獨棟木屋
            </text>
            <text
              x="394"
              y="253"
              textAnchor="middle"
              className={`siteplan-bldg-sub ${isRoomSelected('獨棟木屋') ? 'is-light' : ''}`}
            >
              2~4人
            </text>
          </g>

          {/* 7C. 侑德心悅本館 (Architectural Multi-Floor Plan synced with 1F / 2F / 3F!) */}
          <g filter="url(#sp-soft-shadow)">
            {/* Outer Main Lodge Building Footprint */}
            <rect
              x="448"
              y="184"
              width="168"
              height="120"
              rx="7"
              fill="#fffdf9"
              stroke="#6d665c"
              strokeWidth="1.6"
            />
            {/* Editorial Floor Tag atop Main Lodge */}
            <rect x="488" y="169" width="88" height="19" rx="9.5" fill="#1e3a34" />
            <text x="532" y="182" textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700">
              本館 {activeFloor} 平面
            </text>

            {/* Rear Row Rooms (Forest View, 2P) */}
            {currentFloorPlan.rearRooms.map((rm) => {
              const sel = isRoomSelected(rm.code);
              return (
                <g
                  key={rm.code}
                  className={`siteplan-hit ${sel ? 'is-selected' : ''}`}
                  filter={sel ? 'url(#sp-focus-glow)' : undefined}
                  role="button"
                  tabIndex={0}
                  aria-label={`本館 ${activeFloor} ${rm.code} ${rm.sub}`}
                  onClick={() => triggerRoomByCode(rm.code)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerRoomByCode(rm.code)}
                >
                  <rect
                    x={rm.x}
                    y={rm.y}
                    width={rm.w}
                    height={rm.h}
                    rx="4"
                    fill={sel ? '#1f7a6e' : '#e4edf5'}
                    stroke={sel ? '#ffffff' : '#6c8aa6'}
                    strokeWidth={sel ? 2.4 : 1.1}
                  />
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + 22}
                    textAnchor="middle"
                    className={`siteplan-room-code ${sel ? 'is-light' : ''}`}
                  >
                    {rm.code}
                  </text>
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + 37}
                    textAnchor="middle"
                    className={`siteplan-room-sub ${sel ? 'is-light' : ''}`}
                  >
                    {rm.sub}
                  </text>
                </g>
              );
            })}

            {/* Front Row Rooms (180° Mountain Valley View, 4P) */}
            {currentFloorPlan.frontRooms.map((rm) => {
              const sel = isRoomSelected(rm.code);
              return (
                <g
                  key={rm.code}
                  className={`siteplan-hit ${sel ? 'is-selected' : ''}`}
                  filter={sel ? 'url(#sp-focus-glow)' : undefined}
                  role="button"
                  tabIndex={0}
                  aria-label={`本館 ${activeFloor} ${rm.code} ${rm.sub}`}
                  onClick={() => triggerRoomByCode(rm.code)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerRoomByCode(rm.code)}
                >
                  <rect
                    x={rm.x}
                    y={rm.y}
                    width={rm.w}
                    height={rm.h}
                    rx="4"
                    fill={sel ? '#1f7a6e' : '#deeee9'}
                    stroke={sel ? '#ffffff' : '#4a8e82'}
                    strokeWidth={sel ? 2.4 : 1.15}
                  />
                  {/* Subtle south panoramic window bar */}
                  <line
                    x1={rm.x + 12}
                    y1={rm.y + rm.h - 2}
                    x2={rm.x + rm.w - 12}
                    y2={rm.y + rm.h - 2}
                    stroke={sel ? '#99f6e4' : '#1f7a6e'}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + 24}
                    textAnchor="middle"
                    className={`siteplan-room-code ${sel ? 'is-light' : ''}`}
                  >
                    {rm.code}
                  </text>
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + 39}
                    textAnchor="middle"
                    className={`siteplan-room-sub ${sel ? 'is-light' : ''}`}
                  >
                    {rm.sub}
                  </text>
                </g>
              );
            })}

            {/* Connecting Door Notches between Front & Rear Rooms */}
            {currentFloorPlan.connectingPairs.map((pair) => (
              <g key={pair.label} transform={`translate(${pair.x}, ${pair.y})`} pointerEvents="none">
                <rect x="-9" y="-6" width="18" height="12" rx="6" fill="#fffdf9" stroke="#1f7a6e" strokeWidth="1" />
                <text x="0" y="3" textAnchor="middle" fill="#1f7a6e" fontSize="8.5" fontWeight="800">
                  ⇄
                </text>
              </g>
            ))}
          </g>

          {/* 7D. 餐廳（早餐／烹煮區）與棚下區 */}
          <g
            className={`siteplan-hit ${selectedFacilityId === 'dining' ? 'is-selected' : ''}`}
            filter={selectedFacilityId === 'dining' ? 'url(#sp-focus-glow)' : 'url(#sp-soft-shadow)'}
            role="button"
            tabIndex={0}
            aria-label="餐廳（早餐／烹煮區）與棚下區"
            onClick={() => onSelectFacility('dining')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFacility('dining')}
          >
            {/* Lower sheltered veranda hatch */}
            <rect
              x="784"
              y="268"
              width="94"
              height="48"
              rx="5"
              fill={selectedFacilityId === 'dining' ? '#d4ebe6' : 'url(#sp-veranda-hatch)'}
              stroke={selectedFacilityId === 'dining' ? '#1f7a6e' : '#a69d8e'}
              strokeWidth="1.2"
              strokeDasharray="4 2"
            />
            <text x="831" y="296" textAnchor="middle" fill="#5e574d" fontSize="9.5" fontWeight="700">
              棚下烹煮區
            </text>
            {/* Main Dining Hall */}
            <rect
              x="748"
              y="194"
              width="124"
              height="66"
              rx="6"
              fill={selectedFacilityId === 'dining' ? '#1f7a6e' : '#e0c6a2'}
              stroke={selectedFacilityId === 'dining' ? '#ffffff' : '#8d6e4a'}
              strokeWidth={selectedFacilityId === 'dining' ? 2.6 : 1.4}
            />
            <line
              x1="756"
              y1="227"
              x2="864"
              y2="227"
              stroke={selectedFacilityId === 'dining' ? 'rgba(255,255,255,0.4)' : 'rgba(122,92,58,0.3)'}
              strokeWidth="1.2"
            />
            <text
              x="810"
              y="223"
              textAnchor="middle"
              className={`siteplan-bldg-title ${selectedFacilityId === 'dining' ? 'is-light' : ''}`}
            >
              餐廳（早餐區）
            </text>
            <text
              x="810"
              y="241"
              textAnchor="middle"
              className={`siteplan-bldg-sub ${selectedFacilityId === 'dining' ? 'is-light' : ''}`}
            >
              用餐・室內烹煮
            </text>
          </g>

          {/* 8. 大觀景平台 (Upper Terrace South Edge) & 下層景觀木屋 */}
          {/* 8A. 大觀景平台 */}
          <g
            className={`siteplan-hit ${selectedFacilityId === 'deck' ? 'is-selected' : ''}`}
            filter={selectedFacilityId === 'deck' ? 'url(#sp-focus-glow)' : 'url(#sp-soft-shadow)'}
            role="button"
            tabIndex={0}
            aria-label="大觀景平台（180° 山谷雲海）"
            onClick={() => onSelectFacility('deck')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectFacility('deck')}
          >
            <rect
              x="374"
              y="320"
              width="216"
              height="36"
              rx="5"
              fill={selectedFacilityId === 'deck' ? '#1f7a6e' : 'url(#sp-deck-slats)'}
              stroke={selectedFacilityId === 'deck' ? '#ffffff' : '#968773'}
              strokeWidth={selectedFacilityId === 'deck' ? 2.4 : 1.3}
            />
            <text
              x="482"
              y="342"
              textAnchor="middle"
              className={`siteplan-deck-label ${selectedFacilityId === 'deck' ? 'is-light' : ''}`}
            >
              大觀景平台・180° 山谷雲海
            </text>
          </g>

          {/* 8B. 下層左棟：景觀四人兩房木屋 */}
          <g
            className={`siteplan-hit ${isRoomSelected('景觀四人兩房木屋') ? 'is-selected' : ''}`}
            filter={isRoomSelected('景觀四人兩房木屋') ? 'url(#sp-focus-glow)' : 'url(#sp-soft-shadow)'}
            role="button"
            tabIndex={0}
            aria-label="侑德園・景觀四人兩房木屋（下層）"
            onClick={() => triggerRoomByCode('景觀四人兩房木屋')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerRoomByCode('景觀四人兩房木屋')}
          >
            <rect
              x="374"
              y="370"
              width="102"
              height="64"
              rx="6"
              fill={isRoomSelected('景觀四人兩房木屋') ? '#1f7a6e' : '#d5b38c'}
              stroke={isRoomSelected('景觀四人兩房木屋') ? '#ffffff' : '#836443'}
              strokeWidth={isRoomSelected('景觀四人兩房木屋') ? 2.6 : 1.4}
            />
            <line
              x1="388"
              y1="431"
              x2="462"
              y2="431"
              stroke={isRoomSelected('景觀四人兩房木屋') ? '#99f6e4' : '#527345'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <text
              x="425"
              y="398"
              textAnchor="middle"
              className={`siteplan-bldg-title ${isRoomSelected('景觀四人兩房木屋') ? 'is-light' : ''}`}
            >
              景觀四人兩房
            </text>
            <text
              x="425"
              y="416"
              textAnchor="middle"
              className={`siteplan-bldg-sub ${isRoomSelected('景觀四人兩房木屋') ? 'is-light' : ''}`}
            >
              下層・雙臥室
            </text>
          </g>

          {/* 8C. 下層右棟：景觀四人木屋 */}
          <g
            className={`siteplan-hit ${isRoomSelected('景觀四人木屋') ? 'is-selected' : ''}`}
            filter={isRoomSelected('景觀四人木屋') ? 'url(#sp-focus-glow)' : 'url(#sp-soft-shadow)'}
            role="button"
            tabIndex={0}
            aria-label="侑德園・景觀木屋（2~4人，下層）"
            onClick={() => triggerRoomByCode('景觀四人木屋')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerRoomByCode('景觀四人木屋')}
          >
            <rect
              x="488"
              y="370"
              width="102"
              height="64"
              rx="6"
              fill={isRoomSelected('景觀四人木屋') ? '#1f7a6e' : '#d5b38c'}
              stroke={isRoomSelected('景觀四人木屋') ? '#ffffff' : '#836443'}
              strokeWidth={isRoomSelected('景觀四人木屋') ? 2.6 : 1.4}
            />
            <line
              x1="502"
              y1="431"
              x2="576"
              y2="431"
              stroke={isRoomSelected('景觀四人木屋') ? '#99f6e4' : '#527345'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <text
              x="539"
              y="398"
              textAnchor="middle"
              className={`siteplan-bldg-title ${isRoomSelected('景觀四人木屋') ? 'is-light' : ''}`}
            >
              景觀四人木屋
            </text>
            <text
              x="539"
              y="416"
              textAnchor="middle"
              className={`siteplan-bldg-sub ${isRoomSelected('景觀四人木屋') ? 'is-light' : ''}`}
            >
              下層・2~4人
            </text>
          </g>

          {/* 9. Contextual Animated Walking Route from Recommended Parking Lot */}
          {activeRoute && (
            <g pointerEvents="none" className="siteplan-route-layer">
              <path
                d={pointsToSvgPath(activeRoute.points)}
                fill="none"
                stroke="#ffffff"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.88"
              />
              <path
                d={pointsToSvgPath(activeRoute.points)}
                fill="none"
                stroke="#1f7a6e"
                strokeWidth="3.4"
                strokeDasharray="7 6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="siteplan-route-dash"
              />
              {/* Start & Destination Markers */}
              <circle
                cx={activeRoute.points[0][0]}
                cy={activeRoute.points[0][1]}
                r="5.5"
                fill="#1d63b8"
                stroke="#ffffff"
                strokeWidth="2"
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

          {/* 10. Three Crisp Blue Parking Badges */}
          {[
            { id: 'parking-main' as const, x: 150, y: 244, cap: '10', label: '上層大停車場（10車）' },
            { id: 'parking-lower' as const, x: 231, y: 394, cap: '2', label: '下層木屋停車場（2車）' },
            { id: 'parking-rear' as const, x: 743, y: 102, cap: '2', label: '後方 3F 停車場（2車）' },
          ].map((p) => {
            const active = highlightedParkingId === p.id;
            return (
              <g
                key={p.id}
                className="siteplan-hit"
                transform={`translate(${p.x}, ${p.y})`}
                role="button"
                tabIndex={0}
                aria-label={p.label}
                onClick={() => triggerParkingById(p.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById(p.id)}
              >
                {active && (
                  <circle
                    r="21"
                    fill="rgba(31, 122, 110, 0.22)"
                    className="siteplan-pulse-ring"
                  />
                )}
                <circle
                  r="14"
                  fill={active ? '#1f7a6e' : '#1d63b8'}
                  stroke="#ffffff"
                  strokeWidth="2.4"
                />
                <text x="0" y="4.5" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="900">
                  P
                </text>
                <rect
                  x="7"
                  y="6"
                  width={p.cap.length > 1 ? 20 : 15}
                  height="14"
                  rx="7"
                  fill="#ffffff"
                  stroke={active ? '#1f7a6e' : '#1d63b8'}
                  strokeWidth="1.3"
                />
                <text
                  x={p.cap.length > 1 ? 17 : 14.5}
                  y="16"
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

          {/* 11. Contextual 6 Outdoor Cooking / Tea Spots Layer */}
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
                    r="11.5"
                    fill={selectedFacilityId === 'cook-areas' ? '#b45309' : '#fffdf9'}
                    stroke="#b45309"
                    strokeWidth="2"
                  />
                  <g
                    transform="translate(-5.5, -5.5)"
                    color={selectedFacilityId === 'cook-areas' ? '#ffffff' : '#b45309'}
                  >
                    <Flame size={11} />
                  </g>
                </g>
              ))}
            </g>
          )}
          </svg>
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
              <span
                className={`guide-sheet-pill ${detailMeta.pillClass}`}
                style={detailMeta.pillStyle}
              >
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
              {/* Tab 1: Main Lodge 1F-3F Visual Floorplan Room Picker */}
              {explorerTab === 'lodge' && (
                <div className="siteplan-lodge-picker">
                  <div className="siteplan-floor-bar">
                    <div className="siteplan-floor-pills" role="group" aria-label="切換本館樓層">
                      {LODGE_FLOORS_ORDER.map((fl) => (
                        <button
                          key={fl}
                          type="button"
                          aria-pressed={activeFloor === fl}
                          className={`siteplan-floor-pill ${activeFloor === fl ? 'is-active' : ''}`}
                          onClick={() => handleFloorChange(fl)}
                        >
                          {fl}
                        </button>
                      ))}
                    </div>
                    <span className="siteplan-floor-badge">{currentFloorPlan.accessBadge}</span>
                  </div>

                  <p className="siteplan-floor-note">{currentFloorPlan.accessDetail}</p>

                  {/* Mini 2-Row Architectural Room Grid matching the Top Map */}
                  <div className="siteplan-mini-plan">
                    <div className="siteplan-mini-row-head">
                      <span>後排・樹林靜謐 2 人套房</span>
                    </div>
                    <div
                      className={`siteplan-mini-grid ${currentFloorPlan.rearRooms.length === 1 ? 'is-single' : ''}`}
                    >
                      {currentFloorPlan.rearRooms.map((rm) => {
                        const room = roomsByCode.get(rm.code);
                        if (!room) return null;
                        return (
                          <button
                            key={rm.code}
                            type="button"
                            className="siteplan-room-tile is-rear"
                            onClick={() => onSelectRoom(room)}
                          >
                            <div className="siteplan-room-tile-top">
                              <strong>{room.code}</strong>
                              <span>{room.standardCapacity}人</span>
                            </div>
                            <span className="siteplan-room-tile-sub">{rm.sub}</span>
                            <span className="siteplan-room-tile-price">
                              平日 ${room.standardRate.toLocaleString()}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="siteplan-conn-strip" aria-hidden="true">
                      {currentFloorPlan.connectingPairs.map((pair) => (
                        <span key={pair.label} className="siteplan-conn-chip">
                          <Link2 size={11} />
                          {pair.label} 可連通 6 人
                        </span>
                      ))}
                    </div>

                    <div className="siteplan-mini-row-head is-valley">
                      <span>前排・面向 180° 山谷 4 人套房</span>
                    </div>
                    <div className="siteplan-mini-grid">
                      {currentFloorPlan.frontRooms.map((rm) => {
                        const room = roomsByCode.get(rm.code);
                        if (!room) return null;
                        return (
                          <button
                            key={rm.code}
                            type="button"
                            className="siteplan-room-tile is-front"
                            onClick={() => onSelectRoom(room)}
                          >
                            <div className="siteplan-room-tile-top">
                              <strong>{room.code}</strong>
                              <span>
                                {room.standardCapacity}
                                {room.maxCapacity > room.standardCapacity
                                  ? `~${room.maxCapacity}`
                                  : ''}
                                人
                              </span>
                            </div>
                            <span className="siteplan-room-tile-sub">{rm.sub}</span>
                            <span className="siteplan-room-tile-price">
                              平日 ${room.standardRate.toLocaleString()}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="siteplan-mini-valley-bar">
                      ▼ 面向正南 180° 拉拉山谷雲海
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Detached Villa & Cabins */}
              {explorerTab === 'cabins' && (
                <div className="siteplan-list-stack">
                  <p className="siteplan-explorer-hint">
                    點任一獨棟木屋，上方地圖立即聚焦並標示最近停車步行路線。
                  </p>
                  {detachedRooms.map(renderDetachedCard)}
                </div>
              )}

              {/* Tab 3: Public Facilities */}
              {explorerTab === 'facilities' && (
                <div className="siteplan-list-stack">
                  <p className="siteplan-explorer-hint">
                    點選設施查看官網實景照與園區座落位置。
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
