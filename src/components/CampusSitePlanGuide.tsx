import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Footprints,
  Link2,
  Maximize2,
  Minimize2,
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
  type MapPinIconKind,
  type ViewBoxRect,
} from '../data/campusSitePlanData';
import { SpotDetailContent, type SelectedSpot } from './SpotDetailSheet';
import campusMapUrl from '../assets/youedd-arch-map.jpg';

type ExplorerTab = 'lodge' | 'cabins' | 'facilities' | 'parking';

interface HoveredMapSpot {
  id: string;
  eyebrow: string;
  title: string;
  sub: string;
  x: number;
  y: number;
}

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

const MAIN_LODGE_PIN = {
  id: 'main-lodge',
  x: 538,
  y: 224,
  eyebrow: '侑德心悅・主建築',
  title: '本館 1F–3F 套房',
  sub: '共 11 間套房 · 前排面山谷／後排面樹林',
};

function renderUnifiedPinIcon(kind: MapPinIconKind) {
  if (kind === 'lodge') {
    return (
      <path
        d="M-4.4 4.4 V-4.2 H4.4 V4.4 M-2.1 -1.8 H-0.6 M0.6 -1.8 H2.1 M-2.1 0.8 H-0.6 M0.6 0.8 H2.1 M-1.1 4.4 V2.5 H1.1 V4.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'deck') {
    return (
      <path
        d="M-4.8 2.6 L-1.6 -2.4 L1.1 1.1 L3 -1.2 L4.8 2.6 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'dining') {
    return (
      <path
        d="M-2.8 -4 V4 M-4.3 -4 V-1.2 A1.5 1.5 0 0 0 -1.3 -1.2 V-4 M2.5 -4 V4 M2.5 -4 C4.3 -4 4.3 -0.5 2.5 -0.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  return (
    <path
      d="M-4.6 0.3 L0 -4.1 L4.6 0.3 M-3.1 -0.9 V4.1 H3.1 V-0.9"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

type MobileMapMode = 'compact' | 'balanced' | 'expanded';

const FULL_ASPECT = FULL_SITEPLAN_VIEWBOX.w / FULL_SITEPLAN_VIEWBOX.h;
const MOBILE_OVERVIEW_CENTER_X = 472;

function getActiveAspect(isMobile: boolean, stageW: number, stageH: number): number {
  if (!isMobile || stageW <= 0 || stageH <= 0) return FULL_ASPECT;
  return Math.max(0.55, Math.min(FULL_ASPECT, stageW / stageH));
}

function clampViewBoxForAspect(vb: ViewBoxRect, aspect: number): ViewBoxRect {
  const safeAspect = Math.max(0.55, Math.min(FULL_ASPECT, aspect));
  const maxH = FULL_SITEPLAN_VIEWBOX.h;
  const maxW = Math.min(FULL_SITEPLAN_VIEWBOX.w, maxH * safeAspect);
  const minH = safeAspect < FULL_ASPECT - 0.05 ? maxH * 0.42 : maxH * 0.5;
  const minW = minH * safeAspect;
  let w = Math.max(minW, Math.min(maxW, vb.w));
  let h = w / safeAspect;
  if (h > maxH) {
    h = maxH;
    w = Math.min(FULL_SITEPLAN_VIEWBOX.w, h * safeAspect);
  }
  const maxX = Math.max(0, FULL_SITEPLAN_VIEWBOX.w - w);
  const maxY = Math.max(0, FULL_SITEPLAN_VIEWBOX.h - h);
  return {
    x: Math.max(0, Math.min(maxX, vb.x)),
    y: Math.max(0, Math.min(maxY, vb.y)),
    w,
    h,
  };
}

function getOverviewViewBox(aspect: number): ViewBoxRect {
  if (aspect >= FULL_ASPECT - 0.05) return FULL_SITEPLAN_VIEWBOX;
  const h = FULL_SITEPLAN_VIEWBOX.h;
  const w = Math.min(FULL_SITEPLAN_VIEWBOX.w, h * aspect);
  const x = Math.max(0, Math.min(FULL_SITEPLAN_VIEWBOX.w - w, MOBILE_OVERVIEW_CENTER_X - w / 2));
  return { x, y: 0, w, h };
}

function adaptFocusViewBox(target: ViewBoxRect, aspect: number): ViewBoxRect {
  if (aspect >= FULL_ASPECT - 0.05) {
    return clampViewBoxForAspect(target, FULL_ASPECT);
  }
  const cx = target.x + target.w / 2;
  const cy = target.y + target.h / 2;
  const h = Math.min(FULL_SITEPLAN_VIEWBOX.h, Math.max(target.h * 1.18, 360));
  const w = Math.min(FULL_SITEPLAN_VIEWBOX.w, h * aspect);
  return clampViewBoxForAspect({ x: cx - w / 2, y: cy - h / 2, w, h }, aspect);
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
  const [mobileMapMode, setMobileMapMode] = useState<MobileMapMode>('balanced');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 859px)').matches : false
  );
  const [viewBox, setViewBox] = useState<ViewBoxRect>(FULL_SITEPLAN_VIEWBOX);
  const [hoveredSpot, setHoveredSpot] = useState<HoveredMapSpot | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const hoverCloseTimerRef = useRef<number | null>(null);
  const viewBoxRef = useRef<ViewBoxRect>(FULL_SITEPLAN_VIEWBOX);
  const activeAspectRef = useRef<number>(FULL_ASPECT);
  const hasMeasuredStageRef = useRef<boolean>(false);
  const animFrameRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const sheetDragStartYRef = useRef<number | null>(null);
  const sheetSwipedRef = useRef<boolean>(false);

  const stageRef = useRef<HTMLElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const panelScrollRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<ExplorerTab, HTMLButtonElement | null>>>({});
  const hoverTooltipId = useId();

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

  const activeAspect = useMemo(
    () => getActiveAspect(isMobileViewport, stageSize.w, stageSize.h),
    [isMobileViewport, stageSize.w, stageSize.h]
  );
  const overviewViewBox = useMemo(() => getOverviewViewBox(activeAspect), [activeAspect]);
  const homeViewBox = useMemo(() => {
    if (isMobileViewport && selectedSpotId && SPOT_FOCUS_VIEWBOXES[selectedSpotId]) {
      return adaptFocusViewBox(SPOT_FOCUS_VIEWBOXES[selectedSpotId], activeAspect);
    }
    return overviewViewBox;
  }, [isMobileViewport, selectedSpotId, activeAspect, overviewViewBox]);
  const isPannable =
    viewBox.w < FULL_SITEPLAN_VIEWBOX.w - 6 || viewBox.h < FULL_SITEPLAN_VIEWBOX.h - 6;
  const isViewModified =
    Math.abs(viewBox.w - homeViewBox.w) > 16 ||
    Math.abs(viewBox.h - homeViewBox.h) > 16 ||
    Math.abs(viewBox.x - homeViewBox.x) > 24 ||
    Math.abs(viewBox.y - homeViewBox.y) > 24;

  // Track responsive breakpoint for mobile Proposal A big-canvas viewBox & drawer
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 859px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Track rendered stage dimensions for aspect-matched mobile canvas & crisp HTML tooltip placement
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setStageSize((prev) =>
        Math.abs(prev.w - r.width) < 0.5 && Math.abs(prev.h - r.height) < 0.5
          ? prev
          : { w: r.width, h: r.height }
      );
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep viewBox seamlessly matched to stage aspect ratio on mobile resize / drawer height toggle
  useEffect(() => {
    if (stageSize.w === 0 || stageSize.h === 0) return;
    const prevAspect = activeAspectRef.current;
    activeAspectRef.current = activeAspect;

    if (!hasMeasuredStageRef.current) {
      hasMeasuredStageRef.current = true;
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      const focusTarget = selectedSpotId ? SPOT_FOCUS_VIEWBOXES[selectedSpotId] : null;
      const initial = focusTarget
        ? adaptFocusViewBox(focusTarget, activeAspect)
        : getOverviewViewBox(activeAspect);
      viewBoxRef.current = initial;
      setViewBox(initial);
      return;
    }

    if (Math.abs(prevAspect - activeAspect) < 0.008) return;
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    const focusTarget = selectedSpotId ? SPOT_FOCUS_VIEWBOXES[selectedSpotId] : null;
    if (focusTarget) {
      const refocused = adaptFocusViewBox(focusTarget, activeAspect);
      viewBoxRef.current = refocused;
      setViewBox(refocused);
      return;
    }

    const cur = viewBoxRef.current;
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    const nextH = cur.h;
    const nextW = nextH * activeAspect;
    const next = clampViewBoxForAspect(
      { x: cx - nextW / 2, y: cy - nextH / 2, w: nextW, h: nextH },
      activeAspect
    );
    viewBoxRef.current = next;
    setViewBox(next);
  }, [activeAspect, stageSize.w, stageSize.h, selectedSpotId]);

  // WCAG 1.4.13 Dismissible: Escape dismisses open hover tooltip without moving pointer/focus
  useEffect(() => {
    if (!hoveredSpot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHoveredSpot(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hoveredSpot]);

  useEffect(() => {
    return () => {
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  const cancelHoverClose = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const openHoverSpot = useCallback(
    (spot: HoveredMapSpot) => {
      cancelHoverClose();
      setHoveredSpot(spot);
    },
    [cancelHoverClose]
  );

  const scheduleHoverClose = useCallback(() => {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredSpot(null);
      hoverCloseTimerRef.current = null;
    }, 110);
  }, [cancelHoverClose]);

  const clearHoverImmediately = useCallback(() => {
    cancelHoverClose();
    setHoveredSpot(null);
  }, [cancelHoverClose]);

  const tooltipPos = useMemo(() => {
    if (!hoveredSpot || stageSize.w === 0 || stageSize.h === 0) return null;
    const scale = Math.min(stageSize.w / viewBox.w, stageSize.h / viewBox.h);
    const offsetX = (stageSize.w - viewBox.w * scale) / 2;
    const offsetY = (stageSize.h - viewBox.h * scale) / 2;
    const rawX = offsetX + (hoveredSpot.x - viewBox.x) * scale;
    const rawY = offsetY + (hoveredSpot.y - viewBox.y) * scale;
    const halfCard = 108;
    const clampedX = Math.max(halfCard, Math.min(stageSize.w - halfCard, rawX));
    const placeBelow = rawY < 86;
    return {
      left: clampedX,
      top: placeBelow ? rawY + 18 : rawY - 18,
      placeBelow,
      arrowOffset: Math.max(-72, Math.min(72, rawX - clampedX)),
    };
  }, [hoveredSpot, stageSize, viewBox]);

  const animateViewBoxTo = useCallback((target: ViewBoxRect) => {
    const clampedTarget = clampViewBoxForAspect(target, activeAspectRef.current);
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
  }, []);

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  // Sync explorer tab context & smooth camera focus whenever selection changes
  useEffect(() => {
    clearHoverImmediately();
    const curAspect = activeAspectRef.current;
    if (!selectedSpot) {
      if (hasMeasuredStageRef.current) {
        animateViewBoxTo(getOverviewViewBox(curAspect));
      }
      return;
    }

    // If user tapped a pin while map was in full expanded mode, gently bring detail sheet into view
    if (isMobileViewport) {
      setMobileMapMode((prev) => (prev === 'expanded' ? 'balanced' : prev));
    }

    if (selectedSpot.kind === 'room') {
      setExplorerTab(selectedSpot.room.building === 'xinyue' ? 'lodge' : 'cabins');
    } else if (selectedSpot.kind === 'facility') {
      setExplorerTab('facilities');
    } else {
      setExplorerTab('parking');
    }

    if (hasMeasuredStageRef.current) {
      const focusTarget = selectedSpotId ? SPOT_FOCUS_VIEWBOXES[selectedSpotId] : null;
      animateViewBoxTo(
        focusTarget ? adaptFocusViewBox(focusTarget, curAspect) : getOverviewViewBox(curAspect)
      );
    }
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [selectedSpot, selectedSpotId, isMobileViewport, animateViewBoxTo, clearHoverImmediately]);

  const handleExplorerTabChange = (tab: ExplorerTab) => {
    setExplorerTab(tab);
    tabRefs.current[tab]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  };

  const triggerRoomByCode = (code: string) => {
    clearHoverImmediately();
    const room = roomsByCode.get(code);
    if (room) onSelectRoom(room);
  };

  const triggerParkingById = (id: ParkingSpotId) => {
    clearHoverImmediately();
    const spot = parkingById.get(id);
    if (spot) onSelectParking(spot);
  };

  const handleTapMainLodgeBuilding = () => {
    clearHoverImmediately();
    setExplorerTab('lodge');
    if (isMobileViewport) {
      setMobileMapMode((prev) => (prev === 'expanded' ? 'balanced' : prev));
    }
    if (selectedSpot) {
      onClearSelection();
    }
    animateViewBoxTo(
      adaptFocusViewBox({ x: 180, y: 60, w: 680, h: 382.5 }, activeAspectRef.current)
    );
  };

  const handleZoomStep = (factor: number) => {
    clearHoverImmediately();
    const cur = viewBoxRef.current;
    const aspect = activeAspectRef.current;
    const nextW = cur.w * factor;
    const nextH = nextW / aspect;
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
    clearHoverImmediately();
    animateViewBoxTo(homeViewBox);
  };

  const handleToggleMobileMapSize = () => {
    clearHoverImmediately();
    setMobileMapMode((prev) => (prev === 'expanded' ? 'balanced' : 'expanded'));
  };

  const handleCycleMobileSheet = () => {
    if (sheetSwipedRef.current) {
      sheetSwipedRef.current = false;
      return;
    }
    setMobileMapMode((prev) => {
      if (prev === 'expanded') return 'balanced';
      if (prev === 'balanced') return 'compact';
      return 'balanced';
    });
  };

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    sheetDragStartYRef.current = e.clientY;
    sheetSwipedRef.current = false;
  };

  const handleSheetPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (sheetDragStartYRef.current === null) return;
    const dy = e.clientY - sheetDragStartYRef.current;
    sheetDragStartYRef.current = null;
    if (Math.abs(dy) < 24) return;
    sheetSwipedRef.current = true;
    if (dy > 0) {
      // Swipe down -> enlarge map
      setMobileMapMode((prev) => (prev === 'compact' ? 'balanced' : 'expanded'));
    } else {
      // Swipe up -> enlarge list/detail panel
      setMobileMapMode((prev) => (prev === 'expanded' ? 'balanced' : 'compact'));
    }
  };

  const handleStageClickCapture = (e: React.MouseEvent<HTMLElement>) => {
    if (!suppressNextClickRef.current) return;
    suppressNextClickRef.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  // Touch pinch-to-zoom & single-finger pan handlers on SVG stage
  const handleStagePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.pointerType === 'touch') {
      clearHoverImmediately();
    }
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
    } else if (
      pts.length === 1 &&
      (viewBoxRef.current.w < FULL_SITEPLAN_VIEWBOX.w - 6 ||
        viewBoxRef.current.h < FULL_SITEPLAN_VIEWBOX.h - 6)
    ) {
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

  const handleStagePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const g = gestureRef.current;
    const aspect = activeAspectRef.current;
    if (g.mode === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const scale = g.startDist / dist;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const anchorRelX = (g.startMidX - rect.left) / rect.width;
      const anchorRelY = (g.startMidY - rect.top) / rect.height;
      const nextW = g.startVb.w * scale;
      const nextH = nextW / aspect;
      const panDx = ((g.startMidX - midX) / rect.width) * nextW;
      const panDy = ((g.startMidY - midY) / rect.height) * nextH;

      const next = clampViewBoxForAspect(
        {
          x: g.startVb.x + anchorRelX * (g.startVb.w - nextW) + panDx,
          y: g.startVb.y + anchorRelY * (g.startVb.h - nextH) + panDy,
          w: nextW,
          h: nextH,
        },
        aspect
      );
      viewBoxRef.current = next;
      setViewBox(next);
    } else if (g.mode === 'pan' && pointersRef.current.size === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      g.moved = true;
      clearHoverImmediately();
      const svgDx = (dx / rect.width) * g.startVb.w;
      const svgDy = (dy / rect.height) * g.startVb.h;
      const next = clampViewBoxForAspect(
        {
          x: g.startVb.x - svgDx,
          y: g.startVb.y - svgDy,
          w: g.startVb.w,
          h: g.startVb.h,
        },
        aspect
      );
      viewBoxRef.current = next;
      setViewBox(next);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const wasMoved = gestureRef.current.moved;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2 && gestureRef.current.mode === 'pinch') {
      gestureRef.current.mode = 'none';
    }
    if (pointersRef.current.size === 0) {
      gestureRef.current.mode = 'none';
      gestureRef.current.moved = false;
      if (wasMoved) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 80);
      }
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
    return isMobileViewport
      ? '單指滑動看全區 · 點選圖示看房型'
      : '懸停或點選地圖圖示查看房型與實景';
  }, [activeRoute, selectedSpot, isCookingVisible, isMobileViewport]);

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
    <div className={`siteplan-layout is-mobile-${mobileMapMode}`}>
      {/* ==================== TOP (MOBILE) / LEFT (DESKTOP) PURE HAND-PAINTED SITE PLAN ==================== */}
      <div className="siteplan-stage-col">
        <section
          ref={stageRef}
          className="siteplan-stage"
          aria-label="拉拉山・侑德心悅與侑德園手繪園區導覽圖"
          onClickCapture={handleStageClickCapture}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
        >
          {/* High-Res Watercolor Canvas + Unified Proposal B Minimal Icon Pins + 52% Vermilion Spotlight */}
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.w.toFixed(1)} ${viewBox.h.toFixed(1)}`}
            className={`siteplan-svg ${isPannable ? 'is-pannable' : ''}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="拉拉山・侑德心悅與侑德園手繪園區座落圖"
          >
            <defs>
              {/* Crisp Japanese vermilion outer halo for high contrast against green trees & cedar wood */}
              <filter id="sp-vermilion-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow
                  dx="0"
                  dy="0"
                  stdDeviation="5"
                  floodColor="#e04f3e"
                  floodOpacity="0.72"
                />
              </filter>

              <filter id="sp-pin-shadow" x="-35%" y="-35%" width="170%" height="170%">
                <feDropShadow
                  dx="0"
                  dy="1.6"
                  stdDeviation="2.2"
                  floodColor="#141614"
                  floodOpacity="0.28"
                />
              </filter>

              <filter id="sp-mask-soft" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="10" />
              </filter>

              {/* Soft directional sightline cone gradients: Front Valley (down) vs Rear Forest (up) */}
              <linearGradient id="sp-sight-down" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fffaf0" stopOpacity="0.72" />
                <stop offset="45%" stopColor="#e04f3e" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#c93b2b" stopOpacity="0" />
              </linearGradient>

              <linearGradient id="sp-sight-up" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#fffaf0" stopOpacity="0.75" />
                <stop offset="48%" stopColor="#e04f3e" stopOpacity="0.36" />
                <stop offset="100%" stopColor="#c93b2b" stopOpacity="0" />
              </linearGradient>

              {/* 52% Deep Spotlight Mask: white = dimmed surroundings, black = 100% vivid original art */}
              <mask id="sp-spotlight-mask">
                <rect x="0" y="0" width="960" height="540" fill="#ffffff" />

                {selectedBuildingSpot && (
                  <polygon points={selectedBuildingSpot.polygon} fill="#000000" />
                )}

                {activeLodgeHighlight && activeLodgeHighlight.row === 'front' && (
                  <>
                    <polygon points={MAIN_LODGE_OUTLINE_POLYGON} fill="#8a8a8a" />
                    <rect
                      x={activeLodgeHighlight.rect.x - 3}
                      y={activeLodgeHighlight.rect.y - 3}
                      width={activeLodgeHighlight.rect.w + 6}
                      height={activeLodgeHighlight.rect.h + 6}
                      rx="5"
                      fill="#000000"
                    />
                    <ellipse
                      cx={activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2}
                      cy={activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h + 24}
                      rx="46"
                      ry="28"
                      fill="#353535"
                      filter="url(#sp-mask-soft)"
                    />
                  </>
                )}

                {activeLodgeHighlight && activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor && (
                  <>
                    <polygon points={MAIN_LODGE_OUTLINE_POLYGON} fill="#8a8a8a" />
                    <ellipse
                      cx={activeLodgeHighlight.rearAnchor.x}
                      cy={activeLodgeHighlight.rearAnchor.y - 12}
                      rx="72"
                      ry="46"
                      fill="#000000"
                      filter="url(#sp-mask-soft)"
                    />
                  </>
                )}

                {activeParkingPad && (
                  <polygon
                    points={activeParkingPad.polygon}
                    fill={selectedParkingId ? '#000000' : '#424242'}
                  />
                )}

                {isCookingVisible &&
                  COOKING_SPOT_MARKERS.map((spot) => (
                    <circle key={`mask-${spot.id}`} cx={spot.x} cy={spot.y} r="32" fill="#000000" />
                  ))}
              </mask>
            </defs>

            {/* 1. Original Lossless 2720x1530 Hand-Painted Campus Illustration */}
            <rect x="0" y="0" width="960" height="540" fill="#f6f4ef" />
            <image
              href={campusMapUrl}
              x="0"
              y="0"
              width="960"
              height="540"
              preserveAspectRatio="none"
            />

            {/* 2. Deep 52% Spotlight Veil (Zero dim when idle; strong unmistakable focus when selected) */}
            {hasSpotlight && (
              <rect
                x="0"
                y="0"
                width="960"
                height="540"
                fill={isCookingVisible ? 'rgba(14, 18, 16, 0.38)' : 'rgba(14, 18, 16, 0.52)'}
                mask="url(#sp-spotlight-mask)"
                pointerEvents="none"
              />
            )}

            {/* 3. Parking Pads (Hit Polygons + Unified Idle Minimal P Badges) */}
            {PARKING_MAP_PADS.map((pad) => {
              const isDirectSelected = selectedParkingId === pad.id;
              const isRouteLinked = highlightedParkingId === pad.id;
              const isHovered = hoveredSpot?.id === pad.id;
              const hoverPayload: HoveredMapSpot = {
                id: pad.id,
                eyebrow: '免費停車場',
                title: pad.shortLabel,
                sub: pad.hoverSub,
                x: pad.pinX,
                y: pad.pinY,
              };

              return (
                <g
                  key={`pad-${pad.id}`}
                  className={`siteplan-hit ${isRouteLinked ? 'is-selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={pad.ariaLabel}
                  aria-describedby={isHovered ? hoverTooltipId : undefined}
                  onClick={() => triggerParkingById(pad.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && triggerParkingById(pad.id)}
                  onPointerEnter={(e) => e.pointerType !== 'touch' && openHoverSpot(hoverPayload)}
                  onPointerLeave={scheduleHoverClose}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && openHoverSpot(hoverPayload)}
                  onBlur={scheduleHoverClose}
                >
                  {isDirectSelected && (
                    <polygon
                      points={pad.polygon}
                      fill="none"
                      stroke="#fffbf2"
                      strokeWidth="3.6"
                      strokeLinejoin="round"
                      filter="url(#sp-vermilion-glow)"
                      pointerEvents="none"
                    />
                  )}
                  <polygon
                    points={pad.polygon}
                    className={`siteplan-poly-hit ${isRouteLinked ? 'is-active-pad' : ''}`}
                    fill="rgba(255, 255, 255, 0.001)"
                    stroke={
                      isDirectSelected
                        ? '#c93b2b'
                        : isRouteLinked
                          ? 'rgba(255, 251, 242, 0.85)'
                          : 'transparent'
                    }
                    strokeWidth={isDirectSelected ? 2.2 : isRouteLinked ? 1.6 : 0}
                    strokeDasharray={isRouteLinked && !isDirectSelected ? '4 3' : undefined}
                    strokeLinejoin="round"
                  />

                  {/* Unified Idle Minimal P Pin (automatically hides when spotlight is active) */}
                  {!hasSpotlight && (
                    <g transform={`translate(${pad.pinX}, ${pad.pinY})`}>
                      <circle r="22" fill="transparent" />
                      <g filter="url(#sp-pin-shadow)">
                        <g className={`siteplan-idle-pin is-parking ${isHovered ? 'is-hovered' : ''}`}>
                          <circle className="siteplan-idle-pin-bg" r="9.4" />
                          <text
                            x="0"
                            y="3.5"
                            textAnchor="middle"
                            className="siteplan-idle-pin-p"
                            fontSize="10"
                            fontWeight="700"
                          >
                            P
                          </text>
                        </g>
                      </g>
                    </g>
                  )}
                </g>
              );
            })}

            {/* 4. Detached Buildings & Facilities (Hit Polygons + Unified Idle Icon Pins + Spotlight Focus) */}
            {BUILDING_HOTSPOTS.map((spot) => {
              const isSelected = selectedSpotId === spot.id;
              const isHovered = hoveredSpot?.id === spot.id;
              const hoverPayload: HoveredMapSpot = {
                id: spot.id,
                eyebrow: spot.hoverEyebrow,
                title: spot.shortLabel,
                sub: spot.hoverSub,
                x: spot.beaconX,
                y: spot.beaconY,
              };
              const onActivate = () => {
                clearHoverImmediately();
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
                  aria-describedby={isHovered ? hoverTooltipId : undefined}
                  onClick={onActivate}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onActivate()}
                  onPointerEnter={(e) => e.pointerType !== 'touch' && openHoverSpot(hoverPayload)}
                  onPointerLeave={scheduleHoverClose}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && openHoverSpot(hoverPayload)}
                  onBlur={scheduleHoverClose}
                >
                  {isSelected && (
                    <>
                      <polygon
                        points={spot.polygon}
                        fill="none"
                        stroke="#e04f3e"
                        strokeWidth="5.2"
                        strokeOpacity="0.46"
                        strokeLinejoin="round"
                        filter="url(#sp-vermilion-glow)"
                        pointerEvents="none"
                      />
                      <polygon
                        points={spot.polygon}
                        fill="none"
                        stroke="#fffbf2"
                        strokeWidth="3.6"
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                    </>
                  )}

                  <polygon
                    points={spot.polygon}
                    className="siteplan-bldg-poly"
                    fill="rgba(255, 255, 255, 0.001)"
                    stroke={isSelected ? '#c93b2b' : 'transparent'}
                    strokeWidth={isSelected ? 2.1 : 0}
                    strokeLinejoin="round"
                  />

                  {/* Unified Proposal B Minimal Icon Pin (visible at rest; hides once spotlight opens) */}
                  {!hasSpotlight && (
                    <g transform={`translate(${spot.beaconX}, ${spot.beaconY})`}>
                      <circle r="22" fill="transparent" />
                      <g filter="url(#sp-pin-shadow)">
                        <g className={`siteplan-idle-pin ${isHovered ? 'is-hovered' : ''}`}>
                          <circle className="siteplan-idle-pin-bg" r="10.2" />
                          {renderUnifiedPinIcon(spot.icon)}
                        </g>
                      </g>
                    </g>
                  )}

                  {/* Refined pulsing vermilion locator beacon when selected */}
                  {isSelected && (
                    <g
                      transform={`translate(${spot.beaconX}, ${spot.beaconY})`}
                      pointerEvents="none"
                    >
                      <circle
                        r="14"
                        fill="rgba(224, 79, 62, 0.34)"
                        className="siteplan-pulse-ring"
                      />
                      <circle
                        r="6"
                        fill="#c93b2b"
                        stroke="#fffbf2"
                        strokeWidth="2.2"
                        filter="url(#sp-pin-shadow)"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* 5. Main Lodge (1F–3F) Hit Polygon + Unified Matching Icon Pin */}
            {(() => {
              const isHovered = hoveredSpot?.id === MAIN_LODGE_PIN.id;
              return (
                <g
                  className="siteplan-hit"
                  role="button"
                  tabIndex={0}
                  aria-label="侑德心悅本館（1F～3F 共 11 間套房）"
                  aria-describedby={isHovered ? hoverTooltipId : undefined}
                  onClick={handleTapMainLodgeBuilding}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleTapMainLodgeBuilding()}
                  onPointerEnter={(e) => e.pointerType !== 'touch' && openHoverSpot(MAIN_LODGE_PIN)}
                  onPointerLeave={scheduleHoverClose}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && openHoverSpot(MAIN_LODGE_PIN)}
                  onBlur={scheduleHoverClose}
                >
                  <polygon
                    points={MAIN_LODGE_OUTLINE_POLYGON}
                    className="siteplan-bldg-poly"
                    fill="rgba(255, 255, 255, 0.001)"
                    stroke="transparent"
                    strokeWidth="0"
                    strokeLinejoin="round"
                  />

                  {/* Unified Matching Minimal Building Pin (same calm warm-ivory & sumi-ink style as all cabins!) */}
                  {!hasSpotlight && (
                    <g transform={`translate(${MAIN_LODGE_PIN.x}, ${MAIN_LODGE_PIN.y})`}>
                      <circle r="22" fill="transparent" />
                      <g filter="url(#sp-pin-shadow)">
                        <g className={`siteplan-idle-pin ${isHovered ? 'is-hovered' : ''}`}>
                          <circle className="siteplan-idle-pin-bg" r="10.2" />
                          {renderUnifiedPinIcon('lodge')}
                        </g>
                      </g>
                    </g>
                  )}
                </g>
              );
            })()}

            {/* 5B. Main Lodge FRONT Valley Room: Illuminated Front Window + Downward Valley Sightline Fan */}
            {activeLodgeHighlight && activeLodgeHighlight.row === 'front' && (() => {
              const { rect, code } = activeLodgeHighlight;
              const cx = rect.x + rect.w / 2;
              const bottomY = rect.y + rect.h;
              return (
                <g pointerEvents="none">
                  <path
                    d={`M ${cx - 22} ${bottomY} L ${cx + 22} ${bottomY} L ${cx + 50} ${bottomY + 46} Q ${cx} ${bottomY + 56} ${cx - 50} ${bottomY + 46} Z`}
                    fill="url(#sp-sight-down)"
                  />
                  <text
                    x={cx}
                    y={bottomY + 26}
                    textAnchor="middle"
                    fill="#fffbf2"
                    fontSize="10.5"
                    fontWeight="700"
                    stroke="rgba(20, 18, 16, 0.72)"
                    strokeWidth="2.8"
                    paintOrder="stroke"
                  >
                    ▼ 面山谷
                  </text>

                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.w}
                    height={rect.h}
                    rx="4"
                    fill="none"
                    stroke="#e04f3e"
                    strokeWidth="5"
                    strokeOpacity="0.5"
                    filter="url(#sp-vermilion-glow)"
                  />
                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.w}
                    height={rect.h}
                    rx="4"
                    fill="none"
                    stroke="#fffbf2"
                    strokeWidth="3.4"
                  />
                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.w}
                    height={rect.h}
                    rx="4"
                    fill="rgba(201, 59, 43, 0.08)"
                    stroke="#c93b2b"
                    strokeWidth="2"
                  />

                  <g
                    transform={`translate(${cx}, ${rect.y + rect.h / 2})`}
                    filter="url(#sp-pin-shadow)"
                  >
                    <rect
                      x="-15"
                      y="-10"
                      width="30"
                      height="20"
                      rx="10"
                      fill="#c93b2b"
                      stroke="#fffbf2"
                      strokeWidth="1.6"
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11.5"
                      fontWeight="800"
                    >
                      {code}
                    </text>
                  </g>
                </g>
              );
            })()}

            {/* 5C. Main Lodge REAR Forest Room: Subtle X-Ray Floor Band + Curved Depth Link + North Forest Sightline Fan */}
            {activeLodgeHighlight && activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor && (() => {
              const { rect, rearAnchor, code, floor, side } = activeLodgeHighlight;
              const rx = rearAnchor.x;
              const ry = rearAnchor.y;
              const floorAnchorX =
                side === 'left' ? rect.x + 10 : side === 'right' ? rect.x + rect.w - 10 : rect.x + rect.w / 2;
              const floorAnchorY = rect.y + rect.h / 2;
              const ctrlX = side === 'left' ? rect.x - 16 : side === 'right' ? rect.x + rect.w + 16 : rx;
              const ctrlY = (floorAnchorY + ry) / 2;
              const rearLabel = `▲ ${code}・${floor} 後排面樹林`;
              const badgeW = Math.max(106, rearLabel.length * 10 + 18);

              return (
                <g pointerEvents="none">
                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.w}
                    height={rect.h}
                    rx="4"
                    fill="rgba(201, 59, 43, 0.16)"
                    stroke="rgba(255, 251, 242, 0.85)"
                    strokeWidth="1.6"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={rect.x + rect.w / 2}
                    y={rect.y + rect.h / 2 + 4}
                    textAnchor="middle"
                    fill="#fffbf2"
                    fontSize="10"
                    fontWeight="700"
                    stroke="rgba(20, 18, 16, 0.65)"
                    strokeWidth="2.5"
                    paintOrder="stroke"
                  >
                    {floor} 背面
                  </text>

                  <path
                    d={`M ${floorAnchorX} ${floorAnchorY} Q ${ctrlX} ${ctrlY} ${rx} ${ry + 12}`}
                    fill="none"
                    stroke="rgba(255, 251, 242, 0.9)"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${floorAnchorX} ${floorAnchorY} Q ${ctrlX} ${ctrlY} ${rx} ${ry + 12}`}
                    fill="none"
                    stroke="#c93b2b"
                    strokeWidth="1.9"
                    strokeDasharray="4 3.5"
                    strokeLinecap="round"
                  />

                  <path
                    d={`M ${rx - 22} ${ry - 8} L ${rx + 22} ${ry - 8} L ${rx + 56} ${ry - 56} Q ${rx} ${ry - 66} ${rx - 56} ${ry - 56} Z`}
                    fill="url(#sp-sight-up)"
                  />

                  <g transform={`translate(${rx}, ${ry})`} filter="url(#sp-pin-shadow)">
                    <rect
                      x={-badgeW / 2}
                      y="-12"
                      width={badgeW}
                      height="24"
                      rx="12"
                      fill="#c93b2b"
                      stroke="#fffbf2"
                      strokeWidth="1.8"
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="800"
                    >
                      {rearLabel}
                    </text>
                  </g>
                </g>
              );
            })()}

            {/* 6. Contextual Animated Walking Route (Crisp Ivory Halo + Japanese Vermilion Dashed Line) */}
            {activeRoute && (
              <g pointerEvents="none" className="siteplan-route-layer">
                <path
                  d={pointsToSvgPath(activeRoute.points)}
                  fill="none"
                  stroke="rgba(255, 251, 242, 0.94)"
                  strokeWidth="5.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={pointsToSvgPath(activeRoute.points)}
                  fill="none"
                  stroke="#c93b2b"
                  strokeWidth="2.8"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="siteplan-route-dash"
                />
                <circle
                  cx={activeRoute.points[activeRoute.points.length - 1][0]}
                  cy={activeRoute.points[activeRoute.points.length - 1][1]}
                  r="4.8"
                  fill="#c93b2b"
                  stroke="#fffbf2"
                  strokeWidth="2"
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
                  r="17"
                  fill="rgba(224, 79, 62, 0.32)"
                  className="siteplan-pulse-ring"
                />
                <circle
                  r="11"
                  fill="#c93b2b"
                  stroke="#fffbf2"
                  strokeWidth="2"
                  filter="url(#sp-pin-shadow)"
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11.5"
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
                      r="11"
                      fill="#c93b2b"
                      stroke="#fffbf2"
                      strokeWidth="2"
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

          {/* Custom Japanese Editorial Hover Tooltip (WCAG 1.4.13 Hoverable, Dismissible via Escape, Crisp Native Typography) */}
          {hoveredSpot && tooltipPos && (
            <div
              id={hoverTooltipId}
              role="tooltip"
              className={`siteplan-hover-card ${tooltipPos.placeBelow ? 'is-below' : 'is-above'}`}
              style={{
                left: `${tooltipPos.left}px`,
                top: `${tooltipPos.top}px`,
              }}
              onPointerEnter={cancelHoverClose}
              onPointerLeave={scheduleHoverClose}
            >
              <span
                className="siteplan-hover-arrow"
                style={{ transform: `translateX(${tooltipPos.arrowOffset}px) rotate(45deg)` }}
                aria-hidden="true"
              />
              <div className="siteplan-hover-eyebrow">
                <span className="siteplan-hover-dot" aria-hidden="true" />
                <span>{hoveredSpot.eyebrow}</span>
              </div>
              <div className="siteplan-hover-title">{hoveredSpot.title}</div>
              <div className="siteplan-hover-sub">{hoveredSpot.sub}</div>
            </div>
          )}
        </section>

        {/* Off-Map Minimalist Context Bar — Never overlaps the hand-painted map */}
        <div className="siteplan-context-bar" role="status" aria-live="polite">
          <div className={`siteplan-context-msg ${activeRoute || selectedSpot ? 'is-active' : ''}`}>
            {activeRoute && <Footprints size={13} aria-hidden="true" />}
            <span>{contextMessage}</span>
          </div>

          <div className="siteplan-context-actions">
            {isViewModified && (
              <button
                type="button"
                className="siteplan-context-reset"
                onClick={handleResetOverview}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>重設視角</span>
              </button>
            )}

            <button
              type="button"
              className="siteplan-mobile-size-btn"
              aria-label={mobileMapMode === 'expanded' ? '縮小地圖回到標準比例' : '放大園區地圖畫布'}
              aria-pressed={mobileMapMode === 'expanded'}
              onClick={handleToggleMobileMapSize}
            >
              {mobileMapMode === 'expanded' ? (
                <>
                  <Minimize2 size={12} aria-hidden="true" />
                  <span>縮小地圖</span>
                </>
              ) : (
                <>
                  <Maximize2 size={12} aria-hidden="true" />
                  <span>放大地圖</span>
                </>
              )}
            </button>

            <div className="siteplan-context-zoom" role="group" aria-label="縮放園區導覽圖">
              <button
                type="button"
                className="siteplan-context-icon-btn"
                aria-label="縮小導覽圖"
                onClick={() => handleZoomStep(1.28)}
              >
                <Minus size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="siteplan-context-icon-btn"
                aria-label="放大導覽圖"
                onClick={() => handleZoomStep(0.78)}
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
        <button
          type="button"
          className="siteplan-sheet-handle"
          aria-label={
            mobileMapMode === 'expanded'
              ? '展開下方房型清單'
              : mobileMapMode === 'balanced'
                ? '放大下方清單高度'
                : '還原大畫布地圖高度'
          }
          onClick={handleCycleMobileSheet}
          onPointerDown={handleSheetPointerDown}
          onPointerUp={handleSheetPointerUp}
        >
          <span className="siteplan-sheet-pill" aria-hidden="true" />
          <span className="siteplan-sheet-label">
            {mobileMapMode === 'expanded' ? (
              <>
                <ChevronUp size={12} aria-hidden="true" />
                <span>展開清單</span>
              </>
            ) : mobileMapMode === 'compact' ? (
              <>
                <ChevronDown size={12} aria-hidden="true" />
                <span>還原大地圖</span>
              </>
            ) : (
              <>
                <ChevronUp size={12} aria-hidden="true" />
                <span>調整高度</span>
              </>
            )}
          </span>
        </button>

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

            {/* Embedded Top-Down Architectural 2-Row Floor Plan (North Rear Forest vs South Front Valley, Off-Map!) */}
            {activeLodgeHighlight && activeFloorRow && (
              <div
                className="siteplan-floorplan"
                aria-label={`本館 ${activeFloorRow.floor} 前後排俯視平面示意圖`}
              >
                <div className="siteplan-floorplan-dir is-north">
                  ▲ 北・後排面樹林（建築背面）
                </div>

                <div
                  className={`siteplan-floorplan-row ${activeFloorRow.rearRooms.length === 1 ? 'is-single' : ''}`}
                >
                  {activeFloorRow.rearRooms.map((rm) => {
                    const isSel = selectedRoom?.code === rm.code;
                    return (
                      <button
                        key={rm.code}
                        type="button"
                        className={`siteplan-floorplan-cell ${isSel ? 'is-selected' : ''}`}
                        aria-pressed={isSel}
                        onClick={() => triggerRoomByCode(rm.code)}
                      >
                        <strong>{rm.code}</strong>
                        <span>{rm.capLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="siteplan-floorplan-links" aria-hidden="true">
                  {activeFloorRow.frontRooms.map((frontRm, idx) => {
                    const hasConn = activeFloorRow.connectingCodes.some(
                      ([f]) => f === frontRm.code
                    );
                    return (
                      <span key={idx} className="siteplan-floorplan-link-slot">
                        {hasConn ? (
                          <>
                            <Link2 size={10} />
                            <span>連通</span>
                          </>
                        ) : null}
                      </span>
                    );
                  })}
                </div>

                <div className="siteplan-floorplan-row">
                  {activeFloorRow.frontRooms.map((rm) => {
                    const isSel = selectedRoom?.code === rm.code;
                    return (
                      <button
                        key={rm.code}
                        type="button"
                        className={`siteplan-floorplan-cell ${isSel ? 'is-selected' : ''}`}
                        aria-pressed={isSel}
                        onClick={() => triggerRoomByCode(rm.code)}
                      >
                        <strong>{rm.code}</strong>
                        <span>{rm.capLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="siteplan-floorplan-dir is-south">
                  ▼ 南・前排面山谷雲海（建築正面）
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
