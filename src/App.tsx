import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Check,
  Layers,
  List,
  Share2,
} from 'lucide-react';
import {
  getRoomFocusCamera,
  GUEST_ROOMS,
  PARKING_SPOTS,
  PROPERTY_INFO,
  PUBLIC_FACILITIES,
  type GuestRoom,
  type HighlightZoneId,
  type ParkingSpotInfo,
} from './data/campusGuideData';
import type { CameraFocusRequest } from './components/Campus3DGuide';
import { Floorplan2DGuide } from './components/Floorplan2DGuide';
import { GuestDirectory } from './components/GuestDirectory';
import { SpotDetailSheet, type SelectedSpot } from './components/SpotDetailSheet';

const Campus3DGuide = lazy(() =>
  import('./components/Campus3DGuide').then((m) => ({ default: m.Campus3DGuide }))
);

type GuideTab = '3d' | '2d' | 'directory';

function parseInitialParams(): {
  tab: GuideTab;
  allowEditor: boolean;
  initialSpot: SelectedSpot | null;
  initialZone: HighlightZoneId;
  initialFocus: CameraFocusRequest | null;
} {
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const tab: GuideTab =
    viewParam === '2d' ? '2d' : viewParam === 'list' ? 'directory' : '3d';
  const allowEditor = params.get('edit') === '1';
  const spotParam = params.get('spot')?.trim();

  if (spotParam) {
    const matchedRoom = GUEST_ROOMS.find(
      (r) =>
        r.code.toLowerCase() === spotParam.toLowerCase() ||
        r.id.toLowerCase() === spotParam.toLowerCase()
    );
    if (matchedRoom) {
      const cam = getRoomFocusCamera(matchedRoom);
      return {
        tab,
        allowEditor,
        initialSpot: { kind: 'room', room: matchedRoom },
        initialZone: matchedRoom.zoneId,
        initialFocus: { pos: cam.pos, target: cam.target, nonce: 1 },
      };
    }

    const matchedParking = PARKING_SPOTS.find((p) => p.id === spotParam);
    if (matchedParking) {
      return {
        tab,
        allowEditor,
        initialSpot: { kind: 'parking', spot: matchedParking },
        initialZone: 'all',
        initialFocus: {
          pos: matchedParking.cameraPos,
          target: matchedParking.cameraTarget,
          nonce: 1,
        },
      };
    }

    const matchedFacility = PUBLIC_FACILITIES.find((f) => f.id === spotParam);
    if (matchedFacility) {
      return {
        tab,
        allowEditor,
        initialSpot: { kind: 'facility', facility: matchedFacility },
        initialZone: matchedFacility.zoneId,
        initialFocus: {
          pos: matchedFacility.cameraPos,
          target: matchedFacility.cameraTarget,
          nonce: 1,
        },
      };
    }
  }

  return {
    tab,
    allowEditor,
    initialSpot: null,
    initialZone: 'all',
    initialFocus: null,
  };
}

export function App() {
  const init = useMemo(() => parseInitialParams(), []);
  const [activeTab, setActiveTab] = useState<GuideTab>(init.tab);
  const [activeZone, setActiveZone] = useState<HighlightZoneId>(init.initialZone);
  const [selectedSpot, setSelectedSpot] = useState<SelectedSpot | null>(
    init.initialSpot
  );
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest | null>(
    init.initialFocus
  );
  const [copiedSpotKey, setCopiedSpotKey] = useState<string | null>(null);
  const [copiedPageLink, setCopiedPageLink] = useState(false);

  const syncSpotUrl = (spotKey: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (spotKey) {
        url.searchParams.set('spot', spotKey);
      } else {
        url.searchParams.delete('spot');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restrictions in sandboxed webviews
    }
  };

  useEffect(() => {
    if (!selectedSpot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedSpot(null);
        syncSpotUrl(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedSpot]);

  const handleClearSelection = () => {
    setSelectedSpot(null);
    syncSpotUrl(null);
  };

  const handleSelectRoom = (room: GuestRoom, switchTo3D = false) => {
    if (switchTo3D) setActiveTab('3d');
    setActiveZone(room.zoneId);
    setSelectedSpot({ kind: 'room', room });
    syncSpotUrl(room.code);
    const cam = getRoomFocusCamera(room);
    setFocusRequest({
      pos: cam.pos,
      target: cam.target,
      nonce: Date.now(),
    });
  };

  const handleSelectParking = (spot: ParkingSpotInfo, switchTo3D = false) => {
    if (switchTo3D) setActiveTab('3d');
    setActiveZone('all');
    setSelectedSpot({ kind: 'parking', spot });
    syncSpotUrl(spot.id);
    setFocusRequest({
      pos: spot.cameraPos,
      target: spot.cameraTarget,
      nonce: Date.now(),
    });
  };

  const handleSelectFacility = (facilityId: string, switchTo3D = false) => {
    const facility = PUBLIC_FACILITIES.find((f) => f.id === facilityId);
    if (!facility) return;
    if (switchTo3D) setActiveTab('3d');
    setActiveZone(facility.zoneId);
    setSelectedSpot({ kind: 'facility', facility });
    syncSpotUrl(facility.id);
    setFocusRequest({
      pos: facility.cameraPos,
      target: facility.cameraTarget,
      nonce: Date.now(),
    });
  };

  const handleSelectZone = (zone: HighlightZoneId) => {
    setActiveZone(zone);
    if (zone === 'all') {
      setSelectedSpot(null);
      syncSpotUrl(null);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('請複製以下連結分享到 LINE：', text);
    }
  };

  const handleShareSpot = async (spotKey: string, title: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('spot', spotKey);
    url.searchParams.delete('edit');
    const shareUrl = url.toString();

    if (navigator.share && window.innerWidth < 768) {
      try {
        await navigator.share({
          title: `${PROPERTY_INFO.brandName}｜${title}`,
          text: `查看 ${title} 在園區 3D 地圖的位置與設施介紹`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported in LINE WebView — fallback to clipboard
      }
    }

    await copyText(shareUrl);
    setCopiedSpotKey(spotKey);
    window.setTimeout(() => setCopiedSpotKey(null), 2200);
  };

  const handleSharePage = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('edit');
    await copyText(url.toString());
    setCopiedPageLink(true);
    window.setTimeout(() => setCopiedPageLink(false), 2200);
  };

  const selectedRoomId =
    selectedSpot?.kind === 'room' ? selectedSpot.room.id : null;
  const selectedParkingId =
    selectedSpot?.kind === 'parking' ? selectedSpot.spot.id : null;
  const selectedFacilityId =
    selectedSpot?.kind === 'facility' ? selectedSpot.facility.id : null;

  return (
    <div className="guide-app">
      <header className="guide-header">
        <div className="guide-brand">
          <img
            src="./icons/icon-192.png"
            alt=""
            width={30}
            height={30}
            className="guide-brand-logo"
          />
          <div className="guide-brand-text">
            <h1>{PROPERTY_INFO.brandName}</h1>
            <p>{PROPERTY_INFO.tagline}</p>
          </div>
        </div>

        <nav className="guide-nav" role="tablist" aria-label="導覽檢視模式">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '3d'}
            aria-current={activeTab === '3d' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === '3d' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('3d')}
          >
            <Box size={15} aria-hidden="true" />
            <span>3D 園區</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '2d'}
            aria-current={activeTab === '2d' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === '2d' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('2d')}
          >
            <Layers size={15} aria-hidden="true" />
            <span>2.5D 導覽</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'directory'}
            aria-current={activeTab === 'directory' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === 'directory' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('directory')}
          >
            <List size={15} aria-hidden="true" />
            <span>房型設施</span>
          </button>
        </nav>

        <button
          type="button"
          className={`guide-header-share ${copiedPageLink ? 'is-copied' : ''}`}
          aria-label="分享園區導覽連結"
          onClick={() => void handleSharePage()}
        >
          {copiedPageLink ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <Share2 size={14} aria-hidden="true" />
          )}
          <span className="guide-header-share-label">
            {copiedPageLink ? '已複製' : '分享'}
          </span>
        </button>
      </header>

      <main className="guide-main">
        {activeTab === '3d' && (
          <div className="guide-3d-page">
            <Suspense
              fallback={
                <div className="guide-loading">
                  <span>正在載入 3D 山坡園區模型…</span>
                </div>
              }
            >
              <Campus3DGuide
                rooms={GUEST_ROOMS}
                selectedRoomId={selectedRoomId}
                selectedParkingId={selectedParkingId}
                selectedFacilityId={selectedFacilityId}
                hasSelectedSpot={Boolean(selectedSpot)}
                activeZone={activeZone}
                focusRequest={focusRequest}
                allowEditor={init.allowEditor}
                onSelectZone={handleSelectZone}
                onSelectRoom={(room) => handleSelectRoom(room, false)}
                onSelectParking={(spot) => handleSelectParking(spot, false)}
                onSelectFacility={(id) => handleSelectFacility(id, false)}
                onClearSelection={handleClearSelection}
              />
            </Suspense>
          </div>
        )}

        {activeTab === '2d' && (
          <div className="guide-scroll-page">
            <Floorplan2DGuide
              selectedRoomId={selectedRoomId}
              selectedParkingId={selectedParkingId}
              selectedFacilityId={selectedFacilityId}
              onSelectRoom={(room) => handleSelectRoom(room, false)}
              onSelectParking={(spot) => handleSelectParking(spot, false)}
              onSelectFacility={(id) => handleSelectFacility(id, false)}
            />
          </div>
        )}

        {activeTab === 'directory' && (
          <div className="guide-scroll-page">
            <GuestDirectory
              selectedRoomId={selectedRoomId}
              selectedFacilityId={selectedFacilityId}
              selectedParkingId={selectedParkingId}
              onPreviewRoom={(room) => handleSelectRoom(room, false)}
              onPreviewFacility={(fac) => handleSelectFacility(fac.id, false)}
              onPreviewParking={(spot) => handleSelectParking(spot, false)}
              onLocateRoomIn3D={(room) => handleSelectRoom(room, true)}
              onLocateParkingIn3D={(spot) => handleSelectParking(spot, true)}
              onLocateFacilityIn3D={(fac) => handleSelectFacility(fac.id, true)}
            />
          </div>
        )}

        {selectedSpot && (
          <SpotDetailSheet
            selected={selectedSpot}
            copiedSpotKey={copiedSpotKey}
            onClose={handleClearSelection}
            onShareSpot={(key, title) => void handleShareSpot(key, title)}
            onFocusParking={(spot) => handleSelectParking(spot, true)}
            onJumpRoomByCode={(code) => {
              const found = GUEST_ROOMS.find((r) => r.code === code);
              if (found) handleSelectRoom(found, activeTab === '3d');
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
