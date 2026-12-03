import {
  GUEST_ROOMS,
  ROOM_CATEGORY_META,
  type GuestRoom,
} from '../data/campusGuideData';

interface Floorplan2DGuideProps {
  selectedRoomId: string | null;
  onSelectRoom: (room: GuestRoom) => void;
}

const XINYUE_FLOOR_BLUEPRINT = [
  { floor: '3F', backCodes: ['E1'], frontCodes: ['E', 'F'] },
  { floor: '2F', backCodes: ['C1', 'D1'], frontCodes: ['C', 'D'] },
  { floor: '1F', backCodes: ['A1', 'B1'], frontCodes: ['A', 'B'] },
] as const;

const YOUDE_UPPER_CODES = ['獨棟別墅', '獨棟木屋'] as const;
const YOUDE_LOWER_CODES = ['景觀四人兩房木屋', '景觀四人木屋'] as const;

export function Floorplan2DGuide({
  selectedRoomId,
  onSelectRoom,
}: Floorplan2DGuideProps) {
  const byCode = new Map(GUEST_ROOMS.map((r) => [r.code, r]));

  const renderTile = (code: string) => {
    const room = byCode.get(code);
    if (!room) return null;
    const meta = ROOM_CATEGORY_META[room.category];
    const isSelected = selectedRoomId === room.id;

    return (
      <button
        key={room.id}
        type="button"
        className={`guide-2d-tile ${isSelected ? 'is-selected' : ''}`}
        style={{
          borderLeftColor: isSelected ? '#D97706' : meta.cssFill,
        }}
        onClick={() => onSelectRoom(room)}
      >
        <div className="guide-2d-tile-top">
          <span className="guide-2d-code">{room.code}</span>
          <span
            className="guide-2d-cap"
            style={{ backgroundColor: meta.cssSoft, color: meta.cssFill }}
          >
            {room.standardCapacity === room.maxCapacity
              ? `${room.standardCapacity}人`
              : `${room.standardCapacity}~${room.maxCapacity}人`}
          </span>
        </div>
        <div className="guide-2d-type">{room.roomType}</div>
        <div className="guide-2d-meta">
          <span>
            平日 ${room.standardRate.toLocaleString()} / 假日 $
            {room.weekendRate.toLocaleString()}
          </span>
          {room.connectingRoomCode && (
            <span className="guide-2d-conn">
              可連通 {room.connectingRoomCode}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="guide-2d-wrap">
      <div className="guide-2d-intro">
        <p>
          點擊任一房型即可查看樓層景觀、連通房資訊、建議停車位置與參考房價（手機輕量檢視，不耗電）。
        </p>
      </div>

      <div className="guide-2d-buildings">
        {/* Youde Garden (West / Left side of campus) */}
        <section className="guide-2d-card" aria-label="侑德園獨棟木屋區">
          <div className="guide-2d-card-head">
            <div>
              <h2>侑德園（獨棟別墅與景觀木屋）</h2>
              <span>共 4 棟獨立木屋・附專屬景觀庭園與戶外烹煮區</span>
            </div>
          </div>

          <div className="guide-2d-youde-zone">
            <div className="guide-2d-zone-label">上層區（緊鄰上層大停車場）</div>
            <div className="guide-2d-grid">
              {YOUDE_UPPER_CODES.map(renderTile)}
            </div>
          </div>

          <div className="guide-2d-deck-divider">
            <span>─── 大觀景平台（180° 山谷雲海） ───</span>
          </div>

          <div className="guide-2d-youde-zone">
            <div className="guide-2d-zone-label">下層區（緊鄰景觀木屋前停車場）</div>
            <div className="guide-2d-grid">
              {YOUDE_LOWER_CODES.map(renderTile)}
            </div>
          </div>
        </section>

        {/* Xinyue Main Lodge (East / Right side of campus) */}
        <section className="guide-2d-card" aria-label="侑德心悅本館配置">
          <div className="guide-2d-card-head">
            <div>
              <h2>侑德心悅（本館 1F～3F）</h2>
              <span>共 11 間套房・前排面山景、後排面樹林</span>
            </div>
            <span className="guide-2d-tag">後排樹林 ↑ / 前排山景 ↓</span>
          </div>

          <div className="guide-2d-floors">
            {XINYUE_FLOOR_BLUEPRINT.map((row) => (
              <div key={row.floor} className="guide-2d-floor">
                <div className="guide-2d-floor-label">{row.floor}</div>
                <div className="guide-2d-floor-rows">
                  <div className="guide-2d-row-band">
                    <span className="guide-2d-band-tag">後・樹林景</span>
                    <div className="guide-2d-grid">
                      {row.backCodes.map(renderTile)}
                    </div>
                  </div>
                  <div className="guide-2d-row-band">
                    <span className="guide-2d-band-tag is-front">前・山谷景</span>
                    <div className="guide-2d-grid">
                      {row.frontCodes.map(renderTile)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="guide-2d-view-bar">▼ 拉拉山 180° 山谷雲海方向</div>
        </section>
      </div>
    </div>
  );
}
