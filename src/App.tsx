import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import {
  GUEST_ROOMS,
  PARKING_SPOTS,
  PROPERTY_INFO,
  PUBLIC_FACILITIES,
  type GuestRoom,
  type ParkingSpotInfo,
} from './data/campusGuideData';
import { CampusSitePlanGuide } from './components/CampusSitePlanGuide';
import { GuestDirectory } from './components/GuestDirectory';
import { SpotDetailSheet, type SelectedSpot } from './components/SpotDetailSheet';

type GuideTab = 'map' | 'directory';

const DEFAULT_PAGE_TITLE = '拉拉山・侑德心悅 ＆ 侑德園｜園區座落導覽與房型設施圖';

function parseUrlState(): {
  tab: GuideTab;
  spot: SelectedSpot | null;
} {
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const tab: GuideTab = viewParam === 'list' ? 'directory' : 'map';

  const spotParam = params.get('spot')?.trim();

  if (spotParam) {
    const matchedRoom = GUEST_ROOMS.find(
      (r) =>
        r.code.toLowerCase() === spotParam.toLowerCase() ||
        r.id.toLowerCase() === spotParam.toLowerCase()
    );
    if (matchedRoom) {
      return { tab, spot: { kind: 'room', room: matchedRoom } };
    }

    const matchedParking = PARKING_SPOTS.find((p) => p.id === spotParam);
    if (matchedParking) {
      return { tab, spot: { kind: 'parking', spot: matchedParking } };
    }

    const matchedFacility = PUBLIC_FACILITIES.find((f) => f.id === spotParam);
    if (matchedFacility) {
      return { tab, spot: { kind: 'facility', facility: matchedFacility } };
    }
  }

  return { tab, spot: null };
}

function getSpotKey(spot: SelectedSpot | null): string | null {
  if (!spot) return null;
  if (spot.kind === 'room') return spot.room.code;
  if (spot.kind === 'parking') return spot.spot.id;
  return spot.facility.id;
}

function getSpotTitle(spot: SelectedSpot | null): string | null {
  if (!spot) return null;
  if (spot.kind === 'room') return spot.room.name;
  if (spot.kind === 'parking') return spot.spot.title;
  return spot.facility.title;
}

export function App() {
  const init = useMemo(() => parseUrlState(), []);
  const [activeTab, setActiveTab] = useState<GuideTab>(init.tab);
  const [selectedSpot, setSelectedSpot] = useState<SelectedSpot | null>(init.spot);
  const [copiedSpotKey, setCopiedSpotKey] = useState<string | null>(null);
  const [copiedPageLink, setCopiedPageLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    };
  }, []);

  const syncHistory = useCallback(
    (nextTab: GuideTab, nextSpotKey: string | null, push = false) => {
      try {
        const url = new URL(window.location.href);
        if (nextTab === 'directory') {
          url.searchParams.set('view', 'list');
        } else {
          url.searchParams.delete('view');
        }
        if (nextSpotKey) {
          url.searchParams.set('spot', nextSpotKey);
        } else {
          url.searchParams.delete('spot');
        }
        const nextUrl = url.toString();
        if (nextUrl === window.location.href) return;
        if (push) {
          window.history.pushState({}, '', nextUrl);
        } else {
          window.history.replaceState({}, '', nextUrl);
        }
      } catch {
        // Ignore history restrictions in sandboxed webviews
      }
    },
    []
  );

  // Keep browser Back / Forward navigation seamlessly in sync with selected spot & view
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseUrlState();
      setActiveTab(parsed.tab);
      setSelectedSpot(parsed.spot);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Update SPA document title dynamically for accessibility & browser history clarity (WCAG 2.4.2)
  useEffect(() => {
    const spotTitle = getSpotTitle(selectedSpot);
    if (spotTitle) {
      document.title = `${spotTitle}｜${PROPERTY_INFO.brandName}`;
    } else if (activeTab === 'directory') {
      document.title = `房型總覽｜${PROPERTY_INFO.brandName}`;
    } else {
      document.title = DEFAULT_PAGE_TITLE;
    }
  }, [activeTab, selectedSpot]);

  // Escape closes directory sheet when no native <dialog> lightbox is open
  // (Map view Escape is managed by CampusSitePlanGuide so hover pill dismisses first)
  useEffect(() => {
    if (!selectedSpot || activeTab === 'map') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      setSelectedSpot(null);
      syncHistory(activeTab, null, false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedSpot, activeTab, syncHistory]);

  const handleTabChange = (nextTab: GuideTab) => {
    setActiveTab(nextTab);
    // Clear open directory preview sheet when switching tabs if no spot should stay open
    const nextKey = nextTab === 'directory' ? null : getSpotKey(selectedSpot);
    if (nextTab === 'directory' && selectedSpot) {
      setSelectedSpot(null);
    }
    syncHistory(nextTab, nextKey, true);
  };

  const handleBrandReset = () => {
    setActiveTab('map');
    setSelectedSpot(null);
    syncHistory('map', null, true);
  };

  const handleClearSelection = useCallback(() => {
    setSelectedSpot(null);
    syncHistory(activeTab, null, false);
  }, [activeTab, syncHistory]);

  const handleSelectRoom = (room: GuestRoom, targetTab?: GuideTab) => {
    const nextTab = targetTab ?? activeTab;
    const shouldPush = !selectedSpot || nextTab !== activeTab;
    if (targetTab) setActiveTab(targetTab);
    setSelectedSpot({ kind: 'room', room });
    syncHistory(nextTab, room.code, shouldPush);
  };

  const handleSelectParking = (spot: ParkingSpotInfo, targetTab?: GuideTab) => {
    const nextTab = targetTab ?? activeTab;
    const shouldPush = !selectedSpot || nextTab !== activeTab;
    if (targetTab) setActiveTab(targetTab);
    setSelectedSpot({ kind: 'parking', spot });
    syncHistory(nextTab, spot.id, shouldPush);
  };

  const handleSelectFacility = (facilityId: string, targetTab?: GuideTab) => {
    const facility = PUBLIC_FACILITIES.find((f) => f.id === facilityId);
    if (!facility) return;
    const nextTab = targetTab ?? activeTab;
    const shouldPush = !selectedSpot || nextTab !== activeTab;
    if (targetTab) setActiveTab(targetTab);
    setSelectedSpot({ kind: 'facility', facility });
    syncHistory(nextTab, facility.id, shouldPush);
  };

  const handleLocateSelectedOnMap = () => {
    if (!selectedSpot) return;
    setActiveTab('map');
    syncHistory('map', getSpotKey(selectedSpot), true);
  };

  const copyText = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      window.prompt('請複製以下連結分享到 LINE：', text);
      return false;
    }
  };

  const handleShareSpot = async (spotKey: string, title: string) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    url.searchParams.set('spot', spotKey);
    url.searchParams.delete('edit');
    const shareUrl = url.toString();

    if (navigator.share && window.innerWidth < 768) {
      try {
        await navigator.share({
          title: `${PROPERTY_INFO.brandName}｜${title}`,
          text: `查看 ${title} 在園區導覽圖的位置、實景照片與停車資訊`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or Web Share unsupported in LINE WebView — fallback to clipboard
      }
    }

    const copied = await copyText(shareUrl);
    if (copied) {
      setCopiedSpotKey(spotKey);
      showToast(`已複製「${title}」連結，可直接貼到 LINE 分享`);
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = window.setTimeout(() => setCopiedSpotKey(null), 2200);
    }
  };

  const handleSharePage = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('edit');
    const shareUrl = url.toString();

    if (navigator.share && window.innerWidth < 768) {
      try {
        await navigator.share({
          title: document.title,
          text: '拉拉山・侑德心悅 ＆ 侑德園互動園區導覽圖',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    const copied = await copyText(shareUrl);
    if (copied) {
      setCopiedPageLink(true);
      showToast('已複製園區導覽連結，可直接貼到 LINE 分享');
      if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
      shareTimerRef.current = window.setTimeout(() => setCopiedPageLink(false), 2200);
    }
  };

  const selectedRoomId =
    selectedSpot?.kind === 'room' ? selectedSpot.room.id : null;
  const selectedParkingId =
    selectedSpot?.kind === 'parking' ? selectedSpot.spot.id : null;
  const selectedFacilityId =
    selectedSpot?.kind === 'facility' ? selectedSpot.facility.id : null;

  const isMapDetailOpen = activeTab === 'map' && Boolean(selectedSpot);

  return (
    <div className="guide-app">
      <header className={`guide-header ${isMapDetailOpen ? 'has-detail-spot' : ''}`}>
        <button
          type="button"
          className="guide-brand"
          onClick={handleBrandReset}
          aria-label="回到侑德園區導覽圖總覽"
        >
          <svg
            viewBox="0 0 64 64"
            width="28"
            height="28"
            className="guide-brand-logo"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="14" fill="#1e3a34" />
            <path
              d="M34.2 13.8a6.8 6.8 0 1 0 6.1 9.7 5.5 5.5 0 0 1-6.1-9.7Z"
              fill="#d5be8f"
            />
            <path
              d="M11 47L24.5 26.5L36.5 47M27.5 47L39.5 26.5L53 47M11 47H53"
              fill="none"
              stroke="#d5be8f"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M19.5 34L24.8 38.2L32 30.8L39.2 38.2L44.5 34"
              fill="none"
              stroke="#d5be8f"
              strokeWidth="2.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="guide-brand-text">
            <h1>{PROPERTY_INFO.brandName}</h1>
            <p>{PROPERTY_INFO.tagline}</p>
          </div>
        </button>

        <nav className="guide-nav" aria-label="導覽檢視模式">
          <button
            type="button"
            aria-current={activeTab === 'map' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === 'map' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('map')}
          >
            園區地圖
          </button>

          <button
            type="button"
            aria-current={activeTab === 'directory' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === 'directory' ? 'is-active' : ''}`}
            onClick={() => handleTabChange('directory')}
          >
            房型總覽
          </button>
        </nav>

        <button
          type="button"
          className={`guide-header-share ${copiedPageLink ? 'is-copied' : ''}`}
          aria-label={copiedPageLink ? '已複製園區導覽連結' : '分享園區導覽連結'}
          title={copiedPageLink ? '已複製連結' : '分享園區導覽連結'}
          onClick={() => void handleSharePage()}
        >
          {copiedPageLink ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Share2 size={16} aria-hidden="true" />
          )}
          {copiedPageLink && (
            <span className="guide-header-share-label">已複製</span>
          )}
        </button>
      </header>

      <main className="guide-main">
        {activeTab === 'map' && (
          <div className="guide-map-page">
            <CampusSitePlanGuide
              selectedSpot={selectedSpot}
              copiedSpotKey={copiedSpotKey}
              onSelectRoom={(room) => handleSelectRoom(room)}
              onSelectParking={(spot) => handleSelectParking(spot)}
              onSelectFacility={(id) => handleSelectFacility(id)}
              onClearSelection={handleClearSelection}
              onShareSpot={(key, title) => void handleShareSpot(key, title)}
            />
          </div>
        )}

        {activeTab === 'directory' && (
          <div className="guide-scroll-page">
            <GuestDirectory
              selectedRoomId={selectedRoomId}
              selectedFacilityId={selectedFacilityId}
              selectedParkingId={selectedParkingId}
              onPreviewRoom={(room) => handleSelectRoom(room)}
              onPreviewFacility={(fac) => handleSelectFacility(fac.id)}
              onPreviewParking={(spot) => handleSelectParking(spot)}
              onLocateRoom={(room) => handleSelectRoom(room, 'map')}
              onLocateParking={(spot) => handleSelectParking(spot, 'map')}
              onLocateFacility={(fac) => handleSelectFacility(fac.id, 'map')}
            />
          </div>
        )}

        {selectedSpot && activeTab !== 'map' && (
          <>
            <div
              className="guide-sheet-backdrop"
              aria-hidden="true"
              onClick={handleClearSelection}
            />
            <SpotDetailSheet
              selected={selectedSpot}
              copiedSpotKey={copiedSpotKey}
              onClose={handleClearSelection}
              onShareSpot={(key, title) => void handleShareSpot(key, title)}
              onFocusParking={(spot) => handleSelectParking(spot, 'map')}
              onLocateOnMap={handleLocateSelectedOnMap}
              onJumpRoomByCode={(code) => {
                const found = GUEST_ROOMS.find((r) => r.code === code);
                if (found) handleSelectRoom(found);
              }}
            />
          </>
        )}
      </main>

      {/* Global Polite Share Toast */}
      <div className="guide-toast-region" role="status" aria-live="polite" aria-atomic="true">
        {toastMessage && (
          <div className="guide-toast">
            <Check size={14} aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
