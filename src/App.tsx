import { useEffect, useMemo, useState } from 'react';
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

function parseInitialParams(): {
  tab: GuideTab;
  initialSpot: SelectedSpot | null;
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
      return { tab, initialSpot: { kind: 'room', room: matchedRoom } };
    }

    const matchedParking = PARKING_SPOTS.find((p) => p.id === spotParam);
    if (matchedParking) {
      return { tab, initialSpot: { kind: 'parking', spot: matchedParking } };
    }

    const matchedFacility = PUBLIC_FACILITIES.find((f) => f.id === spotParam);
    if (matchedFacility) {
      return { tab, initialSpot: { kind: 'facility', facility: matchedFacility } };
    }
  }

  return { tab, initialSpot: null };
}

export function App() {
  const init = useMemo(() => parseInitialParams(), []);
  const [activeTab, setActiveTab] = useState<GuideTab>(init.tab);
  const [selectedSpot, setSelectedSpot] = useState<SelectedSpot | null>(
    init.initialSpot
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

  const handleSelectRoom = (room: GuestRoom, targetTab?: GuideTab) => {
    if (targetTab) setActiveTab(targetTab);
    setSelectedSpot({ kind: 'room', room });
    syncSpotUrl(room.code);
  };

  const handleSelectParking = (spot: ParkingSpotInfo, targetTab?: GuideTab) => {
    if (targetTab) setActiveTab(targetTab);
    setSelectedSpot({ kind: 'parking', spot });
    syncSpotUrl(spot.id);
  };

  const handleSelectFacility = (facilityId: string, targetTab?: GuideTab) => {
    const facility = PUBLIC_FACILITIES.find((f) => f.id === facilityId);
    if (!facility) return;
    if (targetTab) setActiveTab(targetTab);
    setSelectedSpot({ kind: 'facility', facility });
    syncSpotUrl(facility.id);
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
          text: `查看 ${title} 在園區座落圖的位置、停車動線與設施介紹`,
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
            width={26}
            height={26}
            className="guide-brand-logo"
          />
          <div className="guide-brand-text">
            <h1>{PROPERTY_INFO.brandName}</h1>
            <p>{PROPERTY_INFO.tagline}</p>
          </div>
        </div>

        <nav className="guide-nav" aria-label="導覽檢視模式">
          <button
            type="button"
            aria-current={activeTab === 'map' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === 'map' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('map')}
          >
            園區地圖
          </button>

          <button
            type="button"
            aria-current={activeTab === 'directory' ? 'page' : undefined}
            className={`guide-nav-btn ${activeTab === 'directory' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('directory')}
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
          <SpotDetailSheet
            selected={selectedSpot}
            copiedSpotKey={copiedSpotKey}
            onClose={handleClearSelection}
            onShareSpot={(key, title) => void handleShareSpot(key, title)}
            onFocusParking={(spot) => handleSelectParking(spot, 'map')}
            onJumpRoomByCode={(code) => {
              const found = GUEST_ROOMS.find((r) => r.code === code);
              if (found) handleSelectRoom(found);
            }}
          />
        )}
      </main>
    </div>
  );
}

export default App;
