import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Flame,
  Footprints,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PUBLIC_FACILITIES,
  getRoomStartingRates,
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
  SPOT_FOCUS_VIEWBOXES,
  WALKING_ROUTES,
  type MapPinIconKind,
  type ViewBoxRect,
} from '../data/campusSitePlanData';
import { SpotDetailContent, type SelectedSpot } from './SpotDetailSheet';
import campusMapUrl from '../assets/youedd-arch-map.webp';

type ExplorerTab = 'lodge' | 'cabins' | 'facilities' | 'parking';

interface HoveredMapSpot {
  id: string;
  label: string;
  meta?: string;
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

const MAIN_LODGE_PIN: HoveredMapSpot = {
  id: 'main-lodge',
  x: 538,
  y: 224,
  label: '本館套房',
  meta: '11 間',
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

const FULL_ASPECT = FULL_SITEPLAN_VIEWBOX.w / FULL_SITEPLAN_VIEWBOX.h;
const MAX_MOBILE_STRIP_ASPECT = 2.15;
const MOBILE_OVERVIEW_CENTER_X = 472;

function getActiveAspect(isMobile: boolean, stageW: number, stageH: number): number {
  if (!isMobile || stageW <= 0 || stageH <= 0) return FULL_ASPECT;
  return Math.max(0.55, Math.min(MAX_MOBILE_STRIP_ASPECT, stageW / stageH));
}

function clampViewBoxForAspect(vb: ViewBoxRect, aspect: number): ViewBoxRect {
  const safeAspect = Math.max(0.55, Math.min(MAX_MOBILE_STRIP_ASPECT, aspect));
  const maxH = FULL_SITEPLAN_VIEWBOX.h;
  const maxW = Math.min(FULL_SITEPLAN_VIEWBOX.w, maxH * safeAspect);
  const minH = safeAspect < FULL_ASPECT - 0.05 ? maxH * 0.42 : maxH * 0.48;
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
  if (aspect >= FULL_ASPECT - 0.05 && aspect <= FULL_ASPECT + 0.05) return FULL_SITEPLAN_VIEWBOX;
  if (aspect > FULL_ASPECT + 0.05) {
    const w = FULL_SITEPLAN_VIEWBOX.w;
    const h = w / aspect;
    return { x: 0, y: Math.max(0, (FULL_SITEPLAN_VIEWBOX.h - h) / 2), w, h };
  }
  const h = FULL_SITEPLAN_VIEWBOX.h;
  const w = Math.min(FULL_SITEPLAN_VIEWBOX.w, h * aspect);
  const x = Math.max(0, Math.min(FULL_SITEPLAN_VIEWBOX.w - w, MOBILE_OVERVIEW_CENTER_X - w / 2));
  return { x, y: 0, w, h };
}

function adaptFocusViewBox(
  target: ViewBoxRect,
  aspect: number,
  anchor?: { x: number; y: number } | null
): ViewBoxRect {
  if (aspect >= FULL_ASPECT - 0.05) {
    const cx = target.x + target.w / 2;
    const cy = target.y + target.h / 2;
    const w = Math.min(FULL_SITEPLAN_VIEWBOX.w, target.w);
    const h = w / aspect;
    return clampViewBoxForAspect({ x: cx - w / 2, y: cy - h / 2, w, h }, aspect);
  }
  const cx = anchor ? anchor.x : target.x + target.w / 2;
  const cy = anchor ? anchor.y : target.y + target.h / 2;
  const h = Math.min(FULL_SITEPLAN_VIEWBOX.h, Math.max(target.h * 1.18, 380));
  const w = Math.min(FULL_SITEPLAN_VIEWBOX.w, h * aspect);
  return clampViewBoxForAspect({ x: cx - w / 2, y: cy - h / 2, w, h }, aspect);
}

function getPolygonEllipse(
  polygon: string,
  padX = 28,
  padY = 19
): { cx: number; cy: number; rx: number; ry: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pair of polygon.trim().split(/\s+/)) {
    const [xStr, yStr] = pair.split(',');
    const x = Number(xStr);
    const y = Number(yStr);
    if (!Number.isNaN(x) && !Number.isNaN(y)) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    rx: (maxX - minX) / 2 + padX,
    ry: (maxY - minY) / 2 + padY,
  };
}

function makeSvgButtonKeyHandlers(action: () => void) {
  return {
    onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        action();
      } else if (e.key === ' ') {
        e.preventDefault();
      }
    },
    onKeyUp: (e: React.KeyboardEvent<SVGGElement>) => {
      if (e.key === ' ') {
        e.preventDefault();
        action();
      }
    },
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
  const [lodgeFloorFilter, setLodgeFloorFilter] = useState<'all' | '3F' | '2F' | '1F'>('all');
  const [isMobileMapExpanded, setIsMobileMapExpanded] = useState<boolean>(false);
  const [isMobileScrolledPastMap, setIsMobileScrolledPastMap] = useState<boolean>(false);
  const [isMobileScrolledPastTitle, setIsMobileScrolledPastTitle] = useState<boolean>(false);
  const [detailFloorOverride, setDetailFloorOverride] = useState<{
    roomId: string;
    floor: '3F' | '2F' | '1F';
  } | null>(null);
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
  const savedOverviewScrollRef = useRef<number>(0);
  const keepExpandedOnNextSelectRef = useRef<boolean>(false);
  const lastTouchTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const layoutScrollRef = useRef<HTMLDivElement | null>(null);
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

  const isMobileDetailStrip = Boolean(
    isMobileViewport && selectedSpot && selectedSpot.kind !== 'parking'
  );
  const isMobileParkingFocus = Boolean(
    isMobileViewport && selectedSpot && selectedSpot.kind === 'parking'
  );

  const selectedBuildingSpot = useMemo(
    () => (selectedSpotId ? BUILDING_HOTSPOTS.find((b) => b.id === selectedSpotId) ?? null : null),
    [selectedSpotId]
  );

  const activeLodgeHighlight =
    selectedRoom?.building === 'xinyue'
      ? LODGE_ROOM_HIGHLIGHTS[selectedRoom.code] ?? null
      : null;

  const activeDetailFloor: '3F' | '2F' | '1F' | null = activeLodgeHighlight
    ? detailFloorOverride?.roomId === selectedRoomId
      ? detailFloorOverride.floor
      : activeLodgeHighlight.floor
    : null;

  const activeFloorRow = useMemo(
    () =>
      activeDetailFloor
        ? LODGE_ALL_FLOORS.find((f) => f.floor === activeDetailFloor) ?? null
        : null,
    [activeDetailFloor]
  );

  const activeRoute = selectedSpotId ? WALKING_ROUTES[selectedSpotId] ?? null : null;
  const activeParkingPad = useMemo(
    () =>
      selectedParkingId
        ? PARKING_MAP_PADS.find((p) => p.id === selectedParkingId) ?? null
        : null,
    [selectedParkingId]
  );

  // Cooking markers ONLY appear when user selects "園區戶外烹煮／泡茶區"
  const isCookingVisible = selectedFacilityId === 'cook-areas';
  const hasSpotlight = Boolean(
    selectedBuildingSpot || activeLodgeHighlight || selectedParkingId || isCookingVisible
  );

  const selectedFocalAnchor = useMemo(() => {
    if (selectedBuildingSpot) {
      return { x: selectedBuildingSpot.beaconX, y: selectedBuildingSpot.beaconY };
    }
    if (activeLodgeHighlight) {
      if (activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor) {
        return { x: activeLodgeHighlight.rearAnchor.x, y: activeLodgeHighlight.rearAnchor.y };
      }
      return {
        x: activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2,
        y: activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h / 2,
      };
    }
    if (activeParkingPad) {
      return { x: activeParkingPad.pinX, y: activeParkingPad.pinY };
    }
    return null;
  }, [selectedBuildingSpot, activeLodgeHighlight, activeParkingPad]);

  const activeAspect = useMemo(
    () => getActiveAspect(isMobileViewport, stageSize.w, stageSize.h),
    [isMobileViewport, stageSize.w, stageSize.h]
  );
  const overviewViewBox = useMemo(() => getOverviewViewBox(activeAspect), [activeAspect]);
  const homeViewBox = useMemo(() => {
    if (isMobileViewport && selectedSpotId && SPOT_FOCUS_VIEWBOXES[selectedSpotId]) {
      return adaptFocusViewBox(
        SPOT_FOCUS_VIEWBOXES[selectedSpotId],
        activeAspect,
        selectedFocalAnchor
      );
    }
    return overviewViewBox;
  }, [isMobileViewport, selectedSpotId, activeAspect, selectedFocalAnchor, overviewViewBox]);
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

  // Preload hero WebP campus map with high fetch priority for fast LCP
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (document.querySelector(`link[rel="preload"][href="${campusMapUrl}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = campusMapUrl;
    link.setAttribute('fetchpriority', 'high');
    document.head.appendChild(link);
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
        ? adaptFocusViewBox(focusTarget, activeAspect, selectedFocalAnchor)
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
      const refocused = adaptFocusViewBox(focusTarget, activeAspect, selectedFocalAnchor);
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
  }, [activeAspect, stageSize.w, stageSize.h, selectedSpotId, selectedFocalAnchor]);

  // Escape dismisses open hover tooltip (WCAG 1.4.13) or returns from spotlight selection (when no lightbox dialog is open)
  useEffect(() => {
    if (!hoveredSpot && !selectedSpot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      if (hoveredSpot) {
        setHoveredSpot(null);
      } else if (selectedSpot) {
        onClearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hoveredSpot, selectedSpot, onClearSelection]);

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
      if (hasSpotlight) return;
      cancelHoverClose();
      setHoveredSpot(spot);
    },
    [hasSpotlight, cancelHoverClose]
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

  // Smooth desktop cursor-anchored wheel / trackpad pinch zoom on the map stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el || isMobileViewport) return;

    const onWheel = (e: WheelEvent) => {
      const svgEl = svgRef.current;
      if (!svgEl) return;
      e.preventDefault();
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      clearHoverImmediately();

      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const cur = viewBoxRef.current;
      const aspect = activeAspectRef.current;
      const delta = Math.max(-120, Math.min(120, e.deltaY));
      const factor = Math.exp(delta * 0.0022);
      const nextW = cur.w * factor;
      const nextH = nextW / aspect;

      const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      const next = clampViewBoxForAspect(
        {
          x: cur.x + relX * (cur.w - nextW),
          y: cur.y + relY * (cur.h - nextH),
          w: nextW,
          h: nextH,
        },
        aspect
      );
      viewBoxRef.current = next;
      setViewBox(next);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isMobileViewport, clearHoverImmediately]);

  const selectedBuildingEllipse = useMemo(
    () => (selectedBuildingSpot ? getPolygonEllipse(selectedBuildingSpot.polygon, 28, 19) : null),
    [selectedBuildingSpot]
  );

  const activeParkingEllipse = useMemo(
    () => (activeParkingPad ? getPolygonEllipse(activeParkingPad.polygon, 16, 12) : null),
    [activeParkingPad]
  );

  const selectedFocusTag = useMemo(() => {
    if (selectedBuildingSpot) {
      return {
        key: selectedBuildingSpot.id,
        label: selectedBuildingSpot.shortLabel,
        x: selectedBuildingSpot.beaconX,
        y: selectedBuildingSpot.beaconY,
        liftPx: 19,
      };
    }
    if (activeLodgeHighlight) {
      if (activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor) {
        return {
          key: `lodge-${activeLodgeHighlight.code}`,
          label: `${activeLodgeHighlight.floor} ${activeLodgeHighlight.code}・面樹林`,
          x: activeLodgeHighlight.rearAnchor.x,
          y: activeLodgeHighlight.rearAnchor.y,
          liftPx: 19,
        };
      }
      const { rect, floor, code } = activeLodgeHighlight;
      return {
        key: `lodge-${code}`,
        label: `${floor} ${code}・面山谷`,
        x: rect.x + rect.w / 2,
        y: rect.y + rect.h / 2,
        liftPx: 19,
      };
    }
    if (selectedParkingId && activeParkingPad) {
      return {
        key: activeParkingPad.id,
        label: activeParkingPad.shortLabel,
        x: activeParkingPad.pinX,
        y: activeParkingPad.pinY,
        liftPx: 23,
      };
    }
    return null;
  }, [selectedBuildingSpot, activeLodgeHighlight, selectedParkingId, activeParkingPad]);

  // Unified Floating Editorial Pill: shared visual language for both idle hover & selected spotlight
  const activeMapPill = useMemo(() => {
    if (hasSpotlight) {
      if (!selectedFocusTag) return null;
      return {
        mode: 'selected' as const,
        key: selectedFocusTag.key,
        label: selectedFocusTag.label,
        meta: undefined as string | undefined,
        x: selectedFocusTag.x,
        y: selectedFocusTag.y,
        liftPx: selectedFocusTag.liftPx,
      };
    }
    if (!hoveredSpot) return null;
    return {
      mode: 'hover' as const,
      key: `hover-${hoveredSpot.id}`,
      label: hoveredSpot.label,
      meta: hoveredSpot.meta,
      x: hoveredSpot.x,
      y: hoveredSpot.y,
      liftPx: 18,
    };
  }, [hasSpotlight, selectedFocusTag, hoveredSpot]);

  const mapPillPos = useMemo(() => {
    if (!activeMapPill || stageSize.w === 0 || stageSize.h === 0) return null;
    const scale = Math.min(stageSize.w / viewBox.w, stageSize.h / viewBox.h);
    const offsetX = (stageSize.w - viewBox.w * scale) / 2;
    const offsetY = (stageSize.h - viewBox.h * scale) / 2;
    const rawX = offsetX + (activeMapPill.x - viewBox.x) * scale;
    const rawY = offsetY + (activeMapPill.y - viewBox.y) * scale;
    if (rawX < -24 || rawX > stageSize.w + 24 || rawY < -24 || rawY > stageSize.h + 24) {
      return null;
    }
    const combinedChars =
      activeMapPill.label.length + (activeMapPill.meta ? activeMapPill.meta.length + 2 : 0);
    const maxHalfW = Math.max(58, stageSize.w / 2 - 10);
    const estHalfW = Math.min(maxHalfW, Math.min(142, Math.max(58, combinedChars * 7.2 + 22)));
    const clampedX = Math.max(estHalfW + 8, Math.min(stageSize.w - estHalfW - 8, rawX));
    const placeBelow = rawY < 56;
    return {
      left: clampedX,
      top: placeBelow ? rawY + activeMapPill.liftPx : rawY - activeMapPill.liftPx,
      placeBelow,
      arrowOffset: Math.max(-(estHalfW - 18), Math.min(estHalfW - 18, rawX - clampedX)),
    };
  }, [activeMapPill, stageSize, viewBox]);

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

  // Ordered lodge rooms (3F -> 2F -> 1F) for effortless prev/next browsing
  const orderedLodgeRooms = useMemo(() => {
    const list: GuestRoom[] = [];
    for (const fl of LODGE_ALL_FLOORS) {
      for (const rm of [...fl.frontRooms, ...fl.rearRooms]) {
        const found = roomsByCode.get(rm.code);
        if (found) list.push(found);
      }
    }
    return list;
  }, [roomsByCode]);

  const siblingNav = useMemo(() => {
    if (!selectedSpot) return null;
    if (selectedSpot.kind === 'room') {
      const list =
        selectedSpot.room.building === 'xinyue' ? orderedLodgeRooms : detachedRooms;
      const idx = list.findIndex((r) => r.id === selectedSpot.room.id);
      if (idx === -1 || list.length <= 1) return null;
      const prevRoom = list[(idx - 1 + list.length) % list.length];
      const nextRoom = list[(idx + 1) % list.length];
      return {
        index: idx + 1,
        total: list.length,
        prevLabel: prevRoom.name,
        nextLabel: nextRoom.name,
        goPrev: (stayExpanded = false) => {
          if (stayExpanded) keepExpandedOnNextSelectRef.current = true;
          onSelectRoom(prevRoom);
        },
        goNext: (stayExpanded = false) => {
          if (stayExpanded) keepExpandedOnNextSelectRef.current = true;
          onSelectRoom(nextRoom);
        },
      };
    }
    if (selectedSpot.kind === 'facility') {
      const idx = PUBLIC_FACILITIES.findIndex((f) => f.id === selectedSpot.facility.id);
      if (idx === -1 || PUBLIC_FACILITIES.length <= 1) return null;
      const prevFac =
        PUBLIC_FACILITIES[(idx - 1 + PUBLIC_FACILITIES.length) % PUBLIC_FACILITIES.length];
      const nextFac = PUBLIC_FACILITIES[(idx + 1) % PUBLIC_FACILITIES.length];
      return {
        index: idx + 1,
        total: PUBLIC_FACILITIES.length,
        prevLabel: prevFac.title,
        nextLabel: nextFac.title,
        goPrev: (stayExpanded = false) => {
          if (stayExpanded) keepExpandedOnNextSelectRef.current = true;
          onSelectFacility(prevFac.id);
        },
        goNext: (stayExpanded = false) => {
          if (stayExpanded) keepExpandedOnNextSelectRef.current = true;
          onSelectFacility(nextFac.id);
        },
      };
    }
    const idx = PARKING_SPOTS.findIndex((p) => p.id === selectedSpot.spot.id);
    if (idx === -1 || PARKING_SPOTS.length <= 1) return null;
    const prevPark = PARKING_SPOTS[(idx - 1 + PARKING_SPOTS.length) % PARKING_SPOTS.length];
    const nextPark = PARKING_SPOTS[(idx + 1) % PARKING_SPOTS.length];
    return {
      index: idx + 1,
      total: PARKING_SPOTS.length,
      prevLabel: prevPark.title,
      nextLabel: nextPark.title,
      goPrev: (stayExpanded = false) => {
        if (stayExpanded) keepExpandedOnNextSelectRef.current = true;
        onSelectParking(prevPark);
      },
      goNext: (stayExpanded = false) => {
        if (stayExpanded) keepExpandedOnNextSelectRef.current = true;
        onSelectParking(nextPark);
      },
    };
  }, [
    selectedSpot,
    orderedLodgeRooms,
    detachedRooms,
    onSelectRoom,
    onSelectFacility,
    onSelectParking,
  ]);

  // Sync explorer tab context & smooth camera focus whenever selection changes
  useEffect(() => {
    clearHoverImmediately();
    const shouldKeepExpanded = keepExpandedOnNextSelectRef.current;
    keepExpandedOnNextSelectRef.current = false;
    if (!shouldKeepExpanded) {
      setIsMobileMapExpanded(false);
    }
    setIsMobileScrolledPastTitle(false);

    const curAspect = activeAspectRef.current;
    if (!selectedSpot) {
      if (hasMeasuredStageRef.current) {
        animateViewBoxTo(getOverviewViewBox(curAspect));
      }
      // Restore guest's previous overview list scroll position seamlessly on mobile Back
      const restoreY = savedOverviewScrollRef.current;
      window.requestAnimationFrame(() => {
        layoutScrollRef.current?.scrollTo({ top: restoreY, behavior: 'auto' });
        setIsMobileScrolledPastMap(restoreY > 130);
      });
      return;
    }

    setIsMobileScrolledPastMap(false);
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
        focusTarget
          ? adaptFocusViewBox(focusTarget, curAspect, selectedFocalAnchor)
          : getOverviewViewBox(curAspect)
      );
    }
    if (!shouldKeepExpanded) {
      layoutScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      panelScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [
    selectedSpot,
    selectedSpotId,
    selectedFocalAnchor,
    animateViewBoxTo,
    clearHoverImmediately,
  ]);

  const handleLayoutScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!isMobileViewport || isMobileMapExpanded) return;
    const top = e.currentTarget.scrollTop;
    if (!selectedSpot) {
      savedOverviewScrollRef.current = top;
    }
    const pastMap = top > 130;
    const pastTitle = Boolean(selectedSpot && top > 275);
    setIsMobileScrolledPastMap((prev) => (prev === pastMap ? prev : pastMap));
    setIsMobileScrolledPastTitle((prev) => (prev === pastTitle ? prev : pastTitle));
  };

  const handleJumpToMobileMap = () => {
    savedOverviewScrollRef.current = 0;
    layoutScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSpotlightBackdropClick = () => {
    if ((isMobileDetailStrip || isMobileParkingFocus) && !isMobileMapExpanded) {
      setIsMobileMapExpanded(true);
      return;
    }
    if (isMobileViewport && isMobileMapExpanded) {
      keepExpandedOnNextSelectRef.current = true;
    }
    onClearSelection();
  };

  const handleFocusedShieldClick = (e: React.MouseEvent<SVGElement>) => {
    e.stopPropagation();
    if ((isMobileDetailStrip || isMobileParkingFocus) && !isMobileMapExpanded) {
      setIsMobileMapExpanded(true);
    }
  };

  const handleExplorerTabChange = (tab: ExplorerTab) => {
    setExplorerTab(tab);
    tabRefs.current[tab]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'smooth',
    });
  };

  const triggerRoomByCode = (code: string, fromExpandedMap = false) => {
    clearHoverImmediately();
    const room = roomsByCode.get(code);
    if (!room) return;
    if (fromExpandedMap && isMobileViewport && isMobileMapExpanded) {
      keepExpandedOnNextSelectRef.current = true;
    }
    onSelectRoom(room);
  };

  const triggerParkingById = (id: ParkingSpotId, fromExpandedMap = false) => {
    clearHoverImmediately();
    const spot = parkingById.get(id);
    if (!spot) return;
    if (fromExpandedMap && isMobileViewport && isMobileMapExpanded) {
      keepExpandedOnNextSelectRef.current = true;
    }
    onSelectParking(spot);
  };

  const triggerFacilityById = (id: string, fromExpandedMap = false) => {
    clearHoverImmediately();
    if (fromExpandedMap && isMobileViewport && isMobileMapExpanded) {
      keepExpandedOnNextSelectRef.current = true;
    }
    onSelectFacility(id);
  };

  const handleTapMainLodgeBuilding = () => {
    clearHoverImmediately();
    if (isMobileViewport && isMobileMapExpanded) {
      // Spotlight Room E (top front flagship) right inside expanded map so guest can browse lodge rooms
      keepExpandedOnNextSelectRef.current = true;
      const firstRoom = orderedLodgeRooms[0];
      if (firstRoom) {
        onSelectRoom(firstRoom);
        return;
      }
    }
    setExplorerTab('lodge');
    setIsMobileMapExpanded(false);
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

  const handleResetFullCampus = () => {
    clearHoverImmediately();
    animateViewBoxTo(overviewViewBox);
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
      (!isMobileViewport || isMobileMapExpanded) &&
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
      } else if (
        e.pointerType === 'touch' &&
        isMobileViewport &&
        isMobileMapExpanded &&
        !(e.target as HTMLElement).closest('button, [role="button"]')
      ) {
        // Native double-tap zoom toggle inside mobile expanded full-screen map
        const now = performance.now();
        const prev = lastTouchTapRef.current;
        if (
          prev &&
          now - prev.time < 290 &&
          Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 32
        ) {
          lastTouchTapRef.current = null;
          if (viewBoxRef.current.w < overviewViewBox.w * 0.85) {
            handleResetFullCampus();
          } else {
            handleZoomStep(0.62);
          }
        } else {
          lastTouchTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    }
  };

  const renderDetailHeaderMeta = (selected: SelectedSpot) => {
    if (selected.kind === 'room') {
      const { room } = selected;
      const lodgeSpec =
        room.building === 'xinyue' ? LODGE_ROOM_HIGHLIGHTS[room.code] : null;
      return {
        eyebrow: lodgeSpec ? `本館 ${lodgeSpec.positionLabel}` : '獨棟木屋',
        title: room.name,
      };
    }
    if (selected.kind === 'parking') {
      return {
        eyebrow: `免費停車・約 ${selected.spot.capacity} 位`,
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
      return `${selectedSpot.spot.title}（約 ${selectedSpot.spot.capacity} 位）`;
    }
    if (selectedSpot?.kind === 'facility') {
      return isCookingVisible ? '戶外烹煮／泡茶區（6 處）' : selectedSpot.facility.title;
    }
    return '點選地圖查看房型';
  }, [activeRoute, selectedSpot, isCookingVisible]);

  const renderLodgeRow = (
    room: GuestRoom,
    isFront: boolean,
    capLabel: string,
    eager = false
  ) => {
    const cover = room.photos?.[0];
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
              loading={eager ? 'eager' : 'lazy'}
              referrerPolicy="no-referrer"
            />
          ) : (
            <Camera size={16} aria-hidden="true" />
          )}
        </div>
        <div className="siteplan-list-body">
          <div className="siteplan-list-eyebrow-row">
            <span className={`siteplan-dir-badge ${isFront ? 'is-front' : 'is-rear'}`}>
              {isFront ? '面山谷' : '面樹林'}
            </span>
            {room.connectingRoomCode ? (
              <span className="siteplan-conn-hint">
                連通 {room.connectingRoomCode}
              </span>
            ) : (
              room.highlights.includes('獨立陽台') && (
                <span className="siteplan-conn-hint">獨立陽台</span>
              )
            )}
          </div>
          <div className="siteplan-list-title">{room.name}</div>
          <div className="siteplan-list-meta">
            <span>{capLabel}</span>
            <span aria-hidden="true">·</span>
            <span>平日 ${room.standardRate.toLocaleString()}</span>
          </div>
        </div>
        <ChevronRight size={16} className="siteplan-list-chevron" aria-hidden="true" />
      </button>
    );
  };

  const renderDetachedRow = (room: GuestRoom) => {
    const cover = room.photos?.[0];
    const isUpper = room.zoneId === 'upper-cabins';
    const { standardRate, hasTiers } = getRoomStartingRates(room);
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
          <div className="siteplan-list-title">{room.name}</div>
          <div className="siteplan-list-meta">
            <span>
              {room.standardCapacity}
              {room.maxCapacity > room.standardCapacity ? `–${room.maxCapacity}` : ''} 人
            </span>
            <span aria-hidden="true">·</span>
            <span>
              平日 ${standardRate.toLocaleString()}
              {hasTiers ? ' 起' : ''}
            </span>
          </div>
        </div>
        <ChevronRight size={16} className="siteplan-list-chevron" aria-hidden="true" />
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
        <ChevronRight size={16} className="siteplan-list-chevron" aria-hidden="true" />
      </button>
    );
  };

  const layoutClasses = [
    'siteplan-layout',
    isMobileDetailStrip ? 'is-mobile-detail-strip' : '',
    isMobileViewport && isMobileMapExpanded ? 'is-mobile-map-expanded' : '',
    isMobileParkingFocus ? 'is-mobile-parking-focus' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={layoutScrollRef}
      className={layoutClasses}
      onScroll={handleLayoutScroll}
    >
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
              <filter id="sp-pin-shadow" x="-35%" y="-35%" width="170%" height="170%">
                <feDropShadow
                  dx="0"
                  dy="1.6"
                  stdDeviation="2.2"
                  floodColor="#141614"
                  floodOpacity="0.28"
                />
              </filter>

              {/* Organic feathered spotlight blur in userSpaceOnUse to prevent clipping artifacts */}
              <filter
                id="sp-spotlight-feather"
                filterUnits="userSpaceOnUse"
                x="-120"
                y="-120"
                width="1200"
                height="780"
              >
                <feGaussianBlur stdDeviation="17" />
              </filter>

              {/* Soft radial warm mountain sunlight lift on focused spot */}
              <radialGradient id="sp-sunlight-lift" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fff8e8" stopOpacity="0.2" />
                <stop offset="60%" stopColor="#fff8e8" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#fff8e8" stopOpacity="0" />
              </radialGradient>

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

              <linearGradient id="sp-sky-bleed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f4f1ea" stopOpacity="1" />
                <stop offset="100%" stopColor="#f4f1ea" stopOpacity="0" />
              </linearGradient>

              {/* Feathered Organic Spotlight Mask: white = softly dimmed surroundings, black = 100% vivid watercolor */}
              <mask
                id="sp-spotlight-mask"
                maskUnits="userSpaceOnUse"
                x="-600"
                y="-600"
                width="2160"
                height="1740"
              >
                <rect x="-600" y="-600" width="2160" height="1740" fill="#ffffff" />

                {selectedBuildingEllipse && (
                  <ellipse
                    cx={selectedBuildingEllipse.cx}
                    cy={selectedBuildingEllipse.cy}
                    rx={selectedBuildingEllipse.rx}
                    ry={selectedBuildingEllipse.ry}
                    fill="#000000"
                    filter="url(#sp-spotlight-feather)"
                  />
                )}

                {activeLodgeHighlight && activeLodgeHighlight.row === 'front' && (
                  <>
                    <polygon
                      points={MAIN_LODGE_OUTLINE_POLYGON}
                      fill="#969696"
                      filter="url(#sp-spotlight-feather)"
                    />
                    <ellipse
                      cx={activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2}
                      cy={activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h / 2}
                      rx={activeLodgeHighlight.rect.w * 0.85}
                      ry={activeLodgeHighlight.rect.h * 1.05}
                      fill="#000000"
                      filter="url(#sp-spotlight-feather)"
                    />
                    <ellipse
                      cx={activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2}
                      cy={activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h + 26}
                      rx="52"
                      ry="32"
                      fill="#3c3c3c"
                      filter="url(#sp-spotlight-feather)"
                    />
                  </>
                )}

                {activeLodgeHighlight && activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor && (
                  <>
                    <polygon
                      points={MAIN_LODGE_OUTLINE_POLYGON}
                      fill="#969696"
                      filter="url(#sp-spotlight-feather)"
                    />
                    <ellipse
                      cx={activeLodgeHighlight.rect.x + activeLodgeHighlight.rect.w / 2}
                      cy={activeLodgeHighlight.rect.y + activeLodgeHighlight.rect.h / 2}
                      rx={activeLodgeHighlight.rect.w * 0.72}
                      ry={activeLodgeHighlight.rect.h * 0.82}
                      fill="#4c4c4c"
                      filter="url(#sp-spotlight-feather)"
                    />
                    <ellipse
                      cx={activeLodgeHighlight.rearAnchor.x}
                      cy={activeLodgeHighlight.rearAnchor.y - 12}
                      rx="78"
                      ry="52"
                      fill="#000000"
                      filter="url(#sp-spotlight-feather)"
                    />
                  </>
                )}

                {activeParkingEllipse && (
                  <ellipse
                    cx={activeParkingEllipse.cx}
                    cy={activeParkingEllipse.cy}
                    rx={activeParkingEllipse.rx}
                    ry={activeParkingEllipse.ry}
                    fill="#000000"
                    filter="url(#sp-spotlight-feather)"
                  />
                )}

                {isCookingVisible &&
                  COOKING_SPOT_MARKERS.map((spot) => (
                    <circle
                      key={`mask-${spot.id}`}
                      cx={spot.x}
                      cy={spot.y}
                      r="36"
                      fill="#000000"
                      filter="url(#sp-spotlight-feather)"
                    />
                  ))}
              </mask>
            </defs>

            {/* 1. Original Lossless 2720x1530 Hand-Painted Campus Illustration */}
            <rect x="-600" y="-600" width="2160" height="1740" fill="#f4f1ea" />
            <image
              href={campusMapUrl}
              x="0"
              y="0"
              width="960"
              height="540"
              preserveAspectRatio="none"
              onClick={
                isMobileViewport && !isMobileMapExpanded && !hasSpotlight
                  ? () => setIsMobileMapExpanded(true)
                  : undefined
              }
            />
            <rect x="0" y="0" width="960" height="22" fill="url(#sp-sky-bleed)" pointerEvents="none" />

            {/* 2. Organic Feathered Spotlight Veil (Zero dim when idle; clicking dimmed area returns to overview, or expands mobile compact strip) */}
            {hasSpotlight && (
              <>
                <rect
                  x="-600"
                  y="-600"
                  width="2160"
                  height="1740"
                  className="siteplan-spotlight-dismiss"
                  fill={isCookingVisible ? 'rgba(14, 18, 16, 0.36)' : 'rgba(14, 18, 16, 0.48)'}
                  mask="url(#sp-spotlight-mask)"
                  onClick={handleSpotlightBackdropClick}
                />
                {selectedBuildingEllipse && (
                  <ellipse
                    cx={selectedBuildingEllipse.cx}
                    cy={selectedBuildingEllipse.cy}
                    rx={selectedBuildingEllipse.rx * 1.05}
                    ry={selectedBuildingEllipse.ry * 1.05}
                    fill="url(#sp-sunlight-lift)"
                    pointerEvents="none"
                  />
                )}
                {selectedParkingId && activeParkingEllipse && (
                  <ellipse
                    cx={activeParkingEllipse.cx}
                    cy={activeParkingEllipse.cy}
                    rx={activeParkingEllipse.rx * 1.05}
                    ry={activeParkingEllipse.ry * 1.05}
                    fill="url(#sp-sunlight-lift)"
                    pointerEvents="none"
                  />
                )}
              </>
            )}

            {/* 3–5. Idle Campus Hotspots & Unified Minimal Pins (Active ONLY in overview; hidden during spotlight so hover never fires on dimmed spots and clicking dimmed areas returns) */}
            {!hasSpotlight && (
              <>
                {/* 3. Parking Pads */}
                {PARKING_MAP_PADS.map((pad) => {
                  const isHovered = hoveredSpot?.id === pad.id;
                  const hoverPayload: HoveredMapSpot = {
                    id: pad.id,
                    label: pad.shortLabel,
                    meta: pad.hoverSub.split('·')[0].trim(),
                    x: pad.pinX,
                    y: pad.pinY,
                  };
                  const onActivate = () => triggerParkingById(pad.id, true);

                  return (
                    <g
                      key={`pad-${pad.id}`}
                      className="siteplan-hit"
                      role="button"
                      tabIndex={0}
                      aria-label={pad.ariaLabel}
                      aria-describedby={isHovered ? hoverTooltipId : undefined}
                      onClick={onActivate}
                      {...makeSvgButtonKeyHandlers(onActivate)}
                      onPointerEnter={(e) => e.pointerType !== 'touch' && openHoverSpot(hoverPayload)}
                      onPointerLeave={scheduleHoverClose}
                      onFocus={(e) => e.currentTarget.matches(':focus-visible') && openHoverSpot(hoverPayload)}
                      onBlur={scheduleHoverClose}
                    >
                      <polygon
                        points={pad.polygon}
                        className="siteplan-poly-hit"
                        fill="rgba(255, 255, 255, 0.001)"
                        stroke="transparent"
                        strokeWidth={0}
                        strokeLinejoin="round"
                      />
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
                    </g>
                  );
                })}

                {/* 4. Detached Buildings & Facilities */}
                {BUILDING_HOTSPOTS.map((spot) => {
                  const isHovered = hoveredSpot?.id === spot.id;
                  const hoverPayload: HoveredMapSpot = {
                    id: spot.id,
                    label: spot.shortLabel,
                    meta: spot.hoverSub.split('·')[0].trim(),
                    x: spot.beaconX,
                    y: spot.beaconY,
                  };
                  const onActivate = () => {
                    clearHoverImmediately();
                    if (spot.kind === 'room' && spot.code) {
                      triggerRoomByCode(spot.code, true);
                    } else if (spot.kind === 'facility') {
                      triggerFacilityById(spot.id, true);
                    }
                  };

                  return (
                    <g
                      key={spot.id}
                      className="siteplan-hit"
                      role="button"
                      tabIndex={0}
                      aria-label={spot.label}
                      aria-describedby={isHovered ? hoverTooltipId : undefined}
                      onClick={onActivate}
                      {...makeSvgButtonKeyHandlers(onActivate)}
                      onPointerEnter={(e) => e.pointerType !== 'touch' && openHoverSpot(hoverPayload)}
                      onPointerLeave={scheduleHoverClose}
                      onFocus={(e) => e.currentTarget.matches(':focus-visible') && openHoverSpot(hoverPayload)}
                      onBlur={scheduleHoverClose}
                    >
                      <polygon
                        points={spot.polygon}
                        className="siteplan-bldg-poly"
                        fill="rgba(255, 255, 255, 0.001)"
                        stroke="transparent"
                        strokeWidth={0}
                        strokeLinejoin="round"
                      />
                      <g transform={`translate(${spot.beaconX}, ${spot.beaconY})`}>
                        <circle r="22" fill="transparent" />
                        <g filter="url(#sp-pin-shadow)">
                          <g className={`siteplan-idle-pin ${isHovered ? 'is-hovered' : ''}`}>
                            <circle className="siteplan-idle-pin-bg" r="10.2" />
                            {renderUnifiedPinIcon(spot.icon)}
                          </g>
                        </g>
                      </g>
                    </g>
                  );
                })}

                {/* 5. Main Lodge (1F–3F) */}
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
                      {...makeSvgButtonKeyHandlers(handleTapMainLodgeBuilding)}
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
                      <g transform={`translate(${MAIN_LODGE_PIN.x}, ${MAIN_LODGE_PIN.y})`}>
                        <circle r="22" fill="transparent" />
                        <g filter="url(#sp-pin-shadow)">
                          <g className={`siteplan-idle-pin ${isHovered ? 'is-hovered' : ''}`}>
                            <circle className="siteplan-idle-pin-bg" r="10.2" />
                            {renderUnifiedPinIcon('lodge')}
                          </g>
                        </g>
                      </g>
                    </g>
                  );
                })()}
              </>
            )}

            {/* 5A. Focused Detached Building / Facility: Keep bright footprint clickable without dismissing + Pulsing Beacon */}
            {selectedBuildingSpot && (
              <g>
                <polygon
                  points={selectedBuildingSpot.polygon}
                  className="siteplan-focused-shield"
                  fill="rgba(255, 255, 255, 0.001)"
                  onClick={handleFocusedShieldClick}
                />
                <g
                  transform={`translate(${selectedBuildingSpot.beaconX}, ${selectedBuildingSpot.beaconY})`}
                  pointerEvents="none"
                >
                  <circle
                    r="15"
                    fill="rgba(224, 79, 62, 0.34)"
                    className="siteplan-pulse-ring"
                  />
                  <circle
                    r="6.2"
                    fill="#c93b2b"
                    stroke="#fffbf2"
                    strokeWidth="2.2"
                    filter="url(#sp-pin-shadow)"
                  />
                </g>
              </g>
            )}

            {/* 5B. Main Lodge Focused Shield (prevents clicking highlighted Main Lodge itself from dismissing) */}
            {activeLodgeHighlight && (
              <g>
                <polygon
                  points={MAIN_LODGE_OUTLINE_POLYGON}
                  className="siteplan-focused-shield"
                  fill="rgba(255, 255, 255, 0.001)"
                  onClick={handleFocusedShieldClick}
                />
                {activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor && (
                  <circle
                    cx={activeLodgeHighlight.rearAnchor.x}
                    cy={activeLodgeHighlight.rearAnchor.y}
                    r="36"
                    className="siteplan-focused-shield"
                    fill="rgba(255, 255, 255, 0.001)"
                    onClick={handleFocusedShieldClick}
                  />
                )}
              </g>
            )}

            {/* 5C. Main Lodge FRONT Valley Room: Soft Warm Window Glow + Downward Valley Sightline Fan + Pulsing Beacon */}
            {activeLodgeHighlight && activeLodgeHighlight.row === 'front' && (() => {
              const { rect } = activeLodgeHighlight;
              const cx = rect.x + rect.w / 2;
              const cy = rect.y + rect.h / 2;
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

                  {/* Soft warm interior glow — zero rectangular border */}
                  <ellipse
                    cx={cx}
                    cy={cy}
                    rx={rect.w * 0.68}
                    ry={rect.h * 0.78}
                    fill="url(#sp-sunlight-lift)"
                  />

                  {/* Unified pulsing vermilion locator beacon */}
                  <g transform={`translate(${cx}, ${cy})`}>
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
                </g>
              );
            })()}

            {/* 5D. Main Lodge REAR Forest Room: Soft Floor Depth Cue + Curved Link + North Forest Sightline Fan + Beacon */}
            {activeLodgeHighlight && activeLodgeHighlight.row === 'rear' && activeLodgeHighlight.rearAnchor && (() => {
              const { rect, rearAnchor, floor, side } = activeLodgeHighlight;
              const rx = rearAnchor.x;
              const ry = rearAnchor.y;
              const floorAnchorX =
                side === 'left' ? rect.x + 12 : side === 'right' ? rect.x + rect.w - 12 : rect.x + rect.w / 2;
              const floorAnchorY = rect.y + rect.h / 2;
              const ctrlX = side === 'left' ? rect.x - 16 : side === 'right' ? rect.x + rect.w + 16 : rx;
              const ctrlY = (floorAnchorY + ry) / 2;

              return (
                <g pointerEvents="none">
                  {/* Subtle borderless floor-level depth cue */}
                  <ellipse
                    cx={rect.x + rect.w / 2}
                    cy={floorAnchorY}
                    rx={rect.w * 0.56}
                    ry={rect.h * 0.52}
                    fill="rgba(255, 248, 232, 0.24)"
                  />
                  <text
                    x={rect.x + rect.w / 2}
                    y={floorAnchorY + 4}
                    textAnchor="middle"
                    fill="#fffbf2"
                    fontSize="10"
                    fontWeight="700"
                    stroke="rgba(20, 18, 16, 0.68)"
                    strokeWidth="2.6"
                    paintOrder="stroke"
                  >
                    {floor} 背面
                  </text>

                  <path
                    d={`M ${floorAnchorX} ${floorAnchorY} Q ${ctrlX} ${ctrlY} ${rx} ${ry + 6}`}
                    fill="none"
                    stroke="rgba(255, 251, 242, 0.9)"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${floorAnchorX} ${floorAnchorY} Q ${ctrlX} ${ctrlY} ${rx} ${ry + 6}`}
                    fill="none"
                    stroke="#c93b2b"
                    strokeWidth="1.9"
                    strokeDasharray="4 3.5"
                    strokeLinecap="round"
                  />

                  <path
                    d={`M ${rx - 22} ${ry - 4} L ${rx + 22} ${ry - 4} L ${rx + 56} ${ry - 52} Q ${rx} ${ry - 62} ${rx - 56} ${ry - 52} Z`}
                    fill="url(#sp-sight-up)"
                  />

                  {/* Unified pulsing vermilion locator beacon behind north roof */}
                  <g transform={`translate(${rx}, ${ry})`}>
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
                </g>
              );
            })()}

            {/* 6. Contextual Parking Pin — Shown ONLY when user directly selects a parking lot (or taps 建議停車) */}
            {activeParkingPad && (
              <g>
                <polygon
                  points={activeParkingPad.polygon}
                  className="siteplan-focused-shield"
                  fill="rgba(255, 255, 255, 0.001)"
                  onClick={(e) => e.stopPropagation()}
                />
                <g
                  transform={`translate(${activeParkingPad.pinX}, ${activeParkingPad.pinY})`}
                  pointerEvents="none"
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
              </g>
            )}

            {/* 8. Six Cooking / Tea Spots — Shown ONLY when user selects "園區戶外烹煮／泡茶區" */}
            {isCookingVisible && (
              <g className="siteplan-cook-layer">
                {COOKING_SPOT_MARKERS.map((spot) => (
                  <g
                    key={spot.id}
                    className="siteplan-focused-shield"
                    transform={`translate(${spot.x}, ${spot.y})`}
                    onClick={handleFocusedShieldClick}
                  >
                    <circle
                      r="11"
                      fill="#c93b2b"
                      stroke="#fffbf2"
                      strokeWidth="2"
                      filter="url(#sp-pin-shadow)"
                    />
                    <g transform="translate(-5.5, -5.5)" color="#ffffff" pointerEvents="none">
                      <Flame size={11} />
                    </g>
                  </g>
                ))}
              </g>
            )}
          </svg>

          {/* Unified Floating Editorial Map Pill (Shared design for both idle hover tooltip & selected spotlight nameplate; zero duplicate red dot) */}
          {activeMapPill && mapPillPos && (
            <div
              key={activeMapPill.key}
              id={activeMapPill.mode === 'hover' ? hoverTooltipId : undefined}
              role={activeMapPill.mode === 'hover' ? 'tooltip' : undefined}
              aria-hidden={activeMapPill.mode === 'selected' ? true : undefined}
              className={`siteplan-map-pill ${activeMapPill.mode === 'hover' ? 'is-hover' : 'is-selected'} ${mapPillPos.placeBelow ? 'is-below' : 'is-above'}`}
              style={{
                left: `${mapPillPos.left}px`,
                top: `${mapPillPos.top}px`,
              }}
              onPointerEnter={activeMapPill.mode === 'hover' ? cancelHoverClose : undefined}
              onPointerLeave={activeMapPill.mode === 'hover' ? scheduleHoverClose : undefined}
            >
              <span
                className="siteplan-map-pill-arrow"
                style={{ transform: `translateX(${mapPillPos.arrowOffset}px) rotate(45deg)` }}
                aria-hidden="true"
              />
              <span className="siteplan-map-pill-title">{activeMapPill.label}</span>
              {activeMapPill.meta && (
                <>
                  <span className="siteplan-map-pill-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="siteplan-map-pill-meta">{activeMapPill.meta}</span>
                </>
              )}
            </div>
          )}

          {/* Mobile Map Expand Pill (Available in both overview & detail strip) */}
          {isMobileViewport && !isMobileMapExpanded && (
            <button
              type="button"
              className="siteplan-strip-expand-btn"
              onClick={() => setIsMobileMapExpanded(true)}
            >
              <Maximize2 size={12} aria-hidden="true" />
              <span>展開地圖</span>
            </button>
          )}

          {/* Mobile Expanded Full-Screen Map HUD (Apple Maps-grade one-thumb controls) */}
          {isMobileViewport && isMobileMapExpanded && (
            <>
              <button
                type="button"
                className="siteplan-mobile-map-close"
                aria-label={selectedSpot ? '關閉全螢幕地圖並回到詳情' : '關閉全螢幕地圖並回到清單'}
                onClick={() => setIsMobileMapExpanded(false)}
              >
                <X size={16} aria-hidden="true" />
                <span>關閉</span>
              </button>

              {/* Right-Thumb Zoom & Full-Campus Reset Controls (44x44px each) */}
              <div
                className="siteplan-mobile-map-tools"
                role="group"
                aria-label="縮放與重設園區地圖"
              >
                <button
                  type="button"
                  className="siteplan-mobile-tool-btn"
                  aria-label="放大園區地圖"
                  onClick={() => handleZoomStep(0.74)}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="siteplan-mobile-tool-btn"
                  aria-label="縮小園區地圖"
                  onClick={() => handleZoomStep(1.32)}
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="siteplan-mobile-tool-btn is-text"
                  aria-label="檢視全園區"
                  onClick={handleResetFullCampus}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>全區</span>
                </button>
              </div>

              {/* Bottom Floating Preview Card (when spot selected) or Overview Return Pill */}
              {selectedSpot && detailMeta ? (
                <div className="siteplan-mobile-map-card">
                  <div className="siteplan-mobile-map-card-top">
                    {selectedSpot.kind === 'room' && selectedSpot.room.photos?.[0] ? (
                      <img
                        src={selectedSpot.room.photos[0]}
                        alt=""
                        className="siteplan-mobile-map-thumb"
                        referrerPolicy="no-referrer"
                      />
                    ) : selectedSpot.kind === 'facility' && selectedSpot.facility.photos?.[0] ? (
                      <img
                        src={selectedSpot.facility.photos[0]}
                        alt=""
                        className="siteplan-mobile-map-thumb"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="siteplan-mobile-map-badge" aria-hidden="true">
                        P
                      </span>
                    )}

                    <div className="siteplan-mobile-map-card-info">
                      <span className="siteplan-mobile-map-eyebrow">{detailMeta.eyebrow}</span>
                      <strong>{detailMeta.title}</strong>
                      <span className="siteplan-mobile-map-sub">
                        {selectedSpot.kind === 'room'
                          ? (() => {
                              const { standardRate, hasTiers } = getRoomStartingRates(
                                selectedSpot.room
                              );
                              return `平日 $${standardRate.toLocaleString()}${hasTiers ? ' 起' : ''}${activeRoute ? ` · ${activeRoute.badge}` : ''}`;
                            })()
                          : contextMessage}
                      </span>
                    </div>
                  </div>

                  <div className="siteplan-mobile-map-card-actions">
                    {siblingNav && (
                      <div className="siteplan-mobile-map-switcher" role="group" aria-label="切換其他點位">
                        <button
                          type="button"
                          className="siteplan-mobile-map-nav-btn"
                          aria-label={`上一個：${siblingNav.prevLabel}`}
                          onClick={() => siblingNav.goPrev(true)}
                        >
                          <ChevronLeft size={18} aria-hidden="true" />
                        </button>
                        <span className="siteplan-mobile-map-count">
                          {siblingNav.index} / {siblingNav.total}
                        </span>
                        <button
                          type="button"
                          className="siteplan-mobile-map-nav-btn"
                          aria-label={`下一個：${siblingNav.nextLabel}`}
                          onClick={() => siblingNav.goNext(true)}
                        >
                          <ChevronRight size={18} aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      className="siteplan-mobile-map-detail-cta"
                      onClick={() => setIsMobileMapExpanded(false)}
                    >
                      <ChevronUp size={15} aria-hidden="true" />
                      <span>查看詳情</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="siteplan-mobile-reopen-btn"
                  onClick={() => setIsMobileMapExpanded(false)}
                >
                  <ChevronUp size={15} aria-hidden="true" />
                  <span>回到清單</span>
                </button>
              )}
            </>
          )}
        </section>

        {/* Off-Map Minimalist Context Bar — Desktop only (mobile expanded map uses floating card) */}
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
                <span>重設</span>
              </button>
            )}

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
        aria-label={selectedSpot ? '選取點位詳情' : '分區與房型'}
        {...(isMobileViewport && isMobileMapExpanded ? ({ inert: '' } as Record<string, string>) : {})}
      >
        {selectedSpot && detailMeta && shareInfo ? (
          <div className="siteplan-detail-wrap" ref={panelScrollRef}>
            <div className={`siteplan-detail-bar ${isMobileScrolledPastMap ? 'is-stuck' : ''}`}>
              <button
                type="button"
                className="siteplan-back-btn"
                onClick={onClearSelection}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>返回</span>
              </button>

              {isMobileViewport && (
                <span
                  className={`siteplan-detail-sticky-title ${isMobileScrolledPastTitle ? 'is-visible' : ''}`}
                  aria-hidden={!isMobileScrolledPastTitle}
                >
                  {detailMeta.title}
                </span>
              )}

              <div className="siteplan-detail-bar-actions">
                {isMobileViewport && isMobileScrolledPastMap && (
                  <button
                    type="button"
                    className="siteplan-mobile-map-btn"
                    onClick={() => setIsMobileMapExpanded(true)}
                  >
                    <MapPin size={13} aria-hidden="true" />
                    <span>看位置</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`siteplan-mini-share ${isShareCopied ? 'is-copied' : ''}`}
                  aria-label={isShareCopied ? '已複製連結' : `分享 ${shareInfo.title}`}
                  title={isShareCopied ? '已複製連結' : '分享連結'}
                  onClick={() => onShareSpot(shareInfo.key, shareInfo.title)}
                >
                  {isShareCopied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
                  {isShareCopied && <span>已複製</span>}
                </button>
              </div>
            </div>

            <div className="siteplan-detail-title-block">
              <span className="siteplan-detail-eyebrow">{detailMeta.eyebrow}</span>
              <h2>{detailMeta.title}</h2>
            </div>

            {/* Unified Photo-First Detail Content */}
            <SpotDetailContent
              selected={selectedSpot}
              copiedSpotKey={copiedSpotKey}
              onShareSpot={onShareSpot}
              onFocusParking={onSelectParking}
              onJumpRoomByCode={(code) => triggerRoomByCode(code)}
              inline
            />

            {/* Main Lodge Architectural Floor Plan (Monochrome Option C — only selected room is colored) */}
            {activeLodgeHighlight && activeFloorRow && selectedRoomId && (() => {
              const frontLeft = activeFloorRow.frontRooms[0] ?? null;
              const frontRight = activeFloorRow.frontRooms[1] ?? null;
              const rearLeft = activeFloorRow.rearRooms[0] ?? null;
              const rearRight = activeFloorRow.rearRooms[1] ?? null;
              const hasLeftConn = Boolean(
                frontLeft &&
                  rearLeft &&
                  activeFloorRow.connectingCodes.some(
                    ([f, r]) => f === frontLeft.code && r === rearLeft.code
                  )
              );
              const hasRightConn = Boolean(
                frontRight &&
                  rearRight &&
                  activeFloorRow.connectingCodes.some(
                    ([f, r]) => f === frontRight.code && r === rearRight.code
                  )
              );
              const leftConnActive = Boolean(
                hasLeftConn &&
                  (selectedRoom?.code === frontLeft?.code ||
                    selectedRoom?.code === rearLeft?.code)
              );
              const rightConnActive = Boolean(
                hasRightConn &&
                  (selectedRoom?.code === frontRight?.code ||
                    selectedRoom?.code === rearRight?.code)
              );
              const hasRightBalcony = frontRight?.code === 'F';

              const renderPlanRoom = (
                rm: { code: string; capLabel: string; sub: string } | null,
                slotClass: string
              ) => {
                if (!rm) {
                  return (
                    <div className={`siteplan-fp-void ${slotClass}`} aria-hidden="true">
                      <span>—</span>
                    </div>
                  );
                }
                const room = roomsByCode.get(rm.code);
                const isSel = selectedRoom?.code === rm.code;
                return (
                  <button
                    key={rm.code}
                    type="button"
                    className={`siteplan-fp-room ${slotClass} ${isSel ? 'is-selected' : ''}`}
                    aria-pressed={isSel}
                    onClick={() => triggerRoomByCode(rm.code)}
                  >
                    <strong className="siteplan-fp-code">{rm.code}</strong>
                    <span className="siteplan-fp-meta">
                      {rm.capLabel}
                      {room ? ` · $${room.standardRate.toLocaleString()}` : ''}
                    </span>
                  </button>
                );
              };

              return (
                <div className="siteplan-floorplan">
                  <div className="siteplan-floorplan-head">
                    <div className="siteplan-floorplan-title-wrap">
                      <h3 className="siteplan-floorplan-title">平面位置</h3>
                      <span className="siteplan-floorplan-sub">{activeFloorRow.accessShort}</span>
                    </div>
                    <div className="siteplan-floorplan-tabs" role="group" aria-label="切換樓層">
                      {LODGE_ALL_FLOORS.map((fl) => {
                        const isCurrentFloor = fl.floor === activeFloorRow.floor;
                        return (
                          <button
                            key={fl.floor}
                            type="button"
                            className={`siteplan-floorplan-tab ${isCurrentFloor ? 'is-active' : ''}`}
                            aria-pressed={isCurrentFloor}
                            onClick={() =>
                              setDetailFloorOverride({ roomId: selectedRoomId, floor: fl.floor })
                            }
                          >
                            {fl.floor}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="siteplan-floorplan-dir is-north" aria-hidden="true">
                    <span className="siteplan-fp-dir-line" />
                    <span>▲ 面樹林</span>
                    <span className="siteplan-fp-dir-line" />
                  </div>

                  {/* Luxury Double-Line Limestone Architectural Shell */}
                  <div className="siteplan-fp-shell">
                    <div className="siteplan-fp-building">
                      {/* Left Wing */}
                      <div className="siteplan-fp-wing is-left">
                        {renderPlanRoom(rearLeft, 'is-rear')}
                        {hasLeftConn && (
                          <span
                            className={`siteplan-fp-conn ${leftConnActive ? 'is-active' : ''}`}
                            aria-hidden="true"
                          >
                            連通
                          </span>
                        )}
                        {renderPlanRoom(frontLeft, 'is-front')}
                      </div>

                      {/* Recessed Travertine Stairwell Core with Architectural Treads & Doorway Openings */}
                      <div
                        className={`siteplan-fp-core ${rearRight ? 'has-rear-right' : ''}`}
                        aria-hidden="true"
                      >
                        <span className="siteplan-fp-door is-tl" />
                        <span className="siteplan-fp-door is-bl" />
                        {rearRight && <span className="siteplan-fp-door is-tr" />}
                        <span className="siteplan-fp-door is-br" />
                        <svg
                          viewBox="0 0 32 54"
                          width="26"
                          height="44"
                          className="siteplan-fp-stair-icon"
                          aria-hidden="true"
                        >
                          <rect
                            x="1"
                            y="1"
                            width="30"
                            height="52"
                            rx="1.5"
                            fill="rgba(255,255,255,0.45)"
                            stroke="currentColor"
                            strokeWidth="0.9"
                            strokeOpacity="0.45"
                          />
                          <line x1="2" y1="9" x2="30" y2="9" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.55" />
                          <line x1="2" y1="16" x2="30" y2="16" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.55" />
                          <line x1="2" y1="23" x2="30" y2="23" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.55" />
                          <line x1="2" y1="30" x2="30" y2="30" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.55" />
                          <line x1="2" y1="37" x2="30" y2="37" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.55" />
                          <line x1="2" y1="44" x2="30" y2="44" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.55" />
                          <path
                            d="M16 46 V9 M12.2 13.5 L16 8.5 L19.8 13.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.25"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>樓梯</span>
                      </div>

                      {/* Right Wing */}
                      <div className="siteplan-fp-wing is-right">
                        {renderPlanRoom(rearRight, 'is-rear')}
                        {hasRightConn && (
                          <span
                            className={`siteplan-fp-conn ${rightConnActive ? 'is-active' : ''}`}
                            aria-hidden="true"
                          >
                            連通
                          </span>
                        )}
                        {renderPlanRoom(frontRight, 'is-front')}
                      </div>
                    </div>
                  </div>

                  {hasRightBalcony && (
                    <div className="siteplan-fp-balcony-row" aria-hidden="true">
                      <div className="siteplan-fp-balcony">獨立陽台</div>
                    </div>
                  )}

                  <div className="siteplan-floorplan-dir is-south" aria-hidden="true">
                    <span className="siteplan-fp-dir-line" />
                    <span>▼ 面山谷</span>
                    <span className="siteplan-fp-dir-line" />
                  </div>
                </div>
              );
            })()}

            {/* Parking Detail: Interactive 3-Lot Switcher + Tappable Applicable Room Chips (Eliminates empty mobile void) */}
            {selectedSpot.kind === 'parking' && (() => {
              const matchedRooms = GUEST_ROOMS.filter(
                (r) => r.nearbyParkingId === selectedSpot.spot.id
              );
              return (
                <div className="siteplan-parking-extras">
                  <div className="siteplan-extra-block">
                    <h3 className="siteplan-extra-heading">切換停車場</h3>
                    <div className="siteplan-parking-switcher" role="group" aria-label="切換其他停車場">
                      {PARKING_SPOTS.map((lot) => {
                        const isCur = lot.id === selectedSpot.spot.id;
                        return (
                          <button
                            key={lot.id}
                            type="button"
                            className={`siteplan-parking-chip ${isCur ? 'is-active' : ''}`}
                            aria-pressed={isCur}
                            onClick={() => onSelectParking(lot)}
                          >
                            <strong>{lot.shortTitle}</strong>
                            <span>約 {lot.capacity} 位</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {matchedRooms.length > 0 && (
                    <div className="siteplan-extra-block">
                      <h3 className="siteplan-extra-heading">
                        建議停此區的房型（點選查看）
                      </h3>
                      <div className="siteplan-room-chip-grid">
                        {matchedRooms.map((rm) => (
                          <button
                            key={rm.id}
                            type="button"
                            className="siteplan-room-jump-chip"
                            onClick={() => onSelectRoom(rm)}
                          >
                            <span>
                              {rm.building === 'xinyue'
                                ? `${rm.code} 房 · ${rm.floorLabel}`
                                : rm.name}
                            </span>
                            <ChevronRight size={13} aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Prev / Next Sibling Navigation for Detached Cabins & Facilities (Zero-dead-end browsing) */}
            {siblingNav &&
              ((selectedSpot.kind === 'room' && selectedSpot.room.building === 'youde') ||
                selectedSpot.kind === 'facility') && (
                <nav className="siteplan-sibling-nav" aria-label="瀏覽相鄰房型或設施">
                  <button
                    type="button"
                    className="siteplan-sibling-btn is-prev"
                    onClick={() => siblingNav.goPrev(false)}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                    <div className="siteplan-sibling-text">
                      <span className="siteplan-sibling-dir">上一個</span>
                      <strong>{siblingNav.prevLabel}</strong>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="siteplan-sibling-btn is-next"
                    onClick={() => siblingNav.goNext(false)}
                  >
                    <div className="siteplan-sibling-text">
                      <span className="siteplan-sibling-dir">下一個</span>
                      <strong>{siblingNav.nextLabel}</strong>
                    </div>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </nav>
              )}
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
              {/* Tab 1: Unified Photo-Thumbnail Main Lodge List with Floor Filter */}
              {explorerTab === 'lodge' && (
                <div className="siteplan-lodge-unified">
                  <div
                    className="siteplan-lodge-filter-row"
                    role="group"
                    aria-label="篩選樓層"
                  >
                    {(['all', '3F', '2F', '1F'] as const).map((fl) => {
                      const active = lodgeFloorFilter === fl;
                      return (
                        <button
                          key={fl}
                          type="button"
                          className={`siteplan-lodge-filter-btn ${active ? 'is-active' : ''}`}
                          aria-pressed={active}
                          onClick={() => setLodgeFloorFilter(fl)}
                        >
                          {fl === 'all' ? '全部' : fl}
                        </button>
                      );
                    })}
                  </div>

                  <div className="siteplan-lodge-groups">
                    {LODGE_ALL_FLOORS.filter(
                      (fl) => lodgeFloorFilter === 'all' || fl.floor === lodgeFloorFilter
                    ).map((floorSpec) => (
                      <div key={floorSpec.floor} className="siteplan-lodge-group">
                        <div className="siteplan-lodge-group-head">
                          <strong>{floorSpec.floor}</strong>
                          <span>{floorSpec.accessShort}</span>
                        </div>
                        <div className="siteplan-list-stack">
                          {floorSpec.frontRooms.map((rm) => {
                            const room = roomsByCode.get(rm.code);
                            const eager = floorSpec.floor === '3F' || lodgeFloorFilter !== 'all';
                            return room ? renderLodgeRow(room, true, rm.capLabel, eager) : null;
                          })}
                          {floorSpec.rearRooms.map((rm) => {
                            const room = roomsByCode.get(rm.code);
                            const eager = floorSpec.floor === '3F' || lodgeFloorFilter !== 'all';
                            return room ? renderLodgeRow(room, false, rm.capLabel, eager) : null;
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 2: Detached Villa & Cabins */}
              {explorerTab === 'cabins' && (
                <div className="siteplan-list-stack">
                  {detachedRooms.map(renderDetachedRow)}
                </div>
              )}

              {/* Tab 3: Public Facilities */}
              {explorerTab === 'facilities' && (
                <div className="siteplan-list-stack">
                  {PUBLIC_FACILITIES.map(renderFacilityRow)}
                </div>
              )}

              {/* Tab 4: 3 Free Parking Lots */}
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
                      <ChevronRight size={16} className="siteplan-list-chevron" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Mobile Floating Jump-to-Map Pill (Appears only after scrolling past map in overview list) */}
      {isMobileViewport && !selectedSpot && !isMobileMapExpanded && isMobileScrolledPastMap && (
        <button
          type="button"
          className="siteplan-mobile-jump-map"
          onClick={handleJumpToMobileMap}
        >
          <MapPin size={14} aria-hidden="true" />
          <span>地圖</span>
        </button>
      )}
    </div>
  );
}
