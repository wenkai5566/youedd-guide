import * as THREE from 'three';
import { addStoneRetainingWall } from './lowPolyAssets';

/**
 * Continuous Heightfield + SDF Cut-and-Fill Low Poly 3D Hillside Terrain Engine
 *
 * Sculpts a watertight faceted Low Poly mountain hillside mesh (flatShading)
 * with razor-sharp zero-clipping terraced drops hidden cleanly inside all FOUR
 * continuous curved stone-masonry retaining walls (Tier 1..4 from signboard to north ridge).
 */

export const TERRAIN_BOUNDS = {
  minX: -34,
  maxX: 40,
  minZ: -13.2,
  maxZ: 17.5,
  baseY: -3.4,
  segX: 96,
  segZ: 64,
} as const;

export interface TerrainPalette {
  grassFlat: string;
  grassSlope: string;
  grassRidge: string;
  stoneCut: string;
  roadSurface: string;
  parkingSurface: string;
  plinthSide: string;
}

export const DEFAULT_TERRAIN_PALETTE: TerrainPalette = {
  grassFlat: '#87A84E',
  grassSlope: '#66843A',
  grassRidge: '#46612F',
  stoneCut: '#A59884',
  roadSurface: '#D6D0C4',
  parkingSurface: '#DDD7CB',
  plinthSide: '#B59B78',
};

export interface RoadSample {
  x: number;
  y: number;
  z: number;
}

export interface TerrainSystem {
  group: THREE.Group;
  accessRoadCurve: THREE.CatmullRomCurve3;
  rearDrivewayCurve: THREE.CatmullRomCurve3;
  tier1FencePoints: Array<[number, number, number]>;
  getHeight: (x: number, z: number) => number;
  recolor: (palette: Partial<TerrainPalette>) => void;
}

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Quintic C2-continuous smoothstep for butter-smooth zero-crease embankments */
function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 2D Signed Distance Function to an axis-aligned or rotated rounded box */
function sdRoundedBox(
  px: number,
  pz: number,
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  radius: number,
  rotYRad = 0
): number {
  let dx = px - cx;
  let dz = pz - cz;
  if (rotYRad !== 0) {
    const c = Math.cos(rotYRad);
    const s = Math.sin(rotYRad);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    dx = lx;
    dz = lz;
  }
  const qx = Math.abs(dx) - (hx - radius);
  const qz = Math.abs(dz) - (hz - radius);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inside = Math.min(Math.max(qx, qz), 0);
  return outside + inside - radius;
}

/** Closest distance and interpolated elevation to a sampled 3D road polyline */
function closestOnRoad(
  px: number,
  pz: number,
  samples: RoadSample[]
): { dist: number; y: number } {
  let bestDistSq = Infinity;
  let bestY = 0;

  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const lenSq = vx * vx + vz * vz;
    let t = 0;
    if (lenSq > 1e-6) {
      t = clamp01(((px - a.x) * vx + (pz - a.z) * vz) / lenSq);
    }
    const cx = a.x + vx * t;
    const cz = a.z + vz * t;
    const dSq = (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestY = a.y + (b.y - a.y) * t;
    }
  }

  return { dist: Math.sqrt(bestDistSq), y: bestY };
}

/** Gentle multi-frequency organic hillside relief (Lalashan mountain contour) */
function organicHillNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.085 + 0.4) * Math.cos(z * 0.11 - 0.3) * 0.48 +
    Math.sin(x * 0.17 - z * 0.14 + 1.1) * 0.22 +
    Math.cos(x * 0.055 + z * 0.075) * 0.32
  );
}

/** Samples a 2D XZ CatmullRom spline into monotonic West->East points */
function sampleWallSplineXZ(
  ctrl: Array<[number, number]>,
  divisions: number
): Array<[number, number]> {
  const curve = new THREE.CatmullRomCurve3(
    ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z))
  );
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= divisions; i++) {
    const p = curve.getPoint(i / divisions);
    out.push([p.x, p.z]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out;
}

/** Linearly interpolates Z along a sorted West->East wall polyline; returns null outside X span */
function evalWallZAtX(x: number, pts: Array<[number, number]>): number | null {
  if (x < pts[0][0] || x > pts[pts.length - 1][0]) return null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    if (x >= x0 && x <= x1) {
      const span = x1 - x0;
      const t = span > 1e-6 ? (x - x0) / span : 0;
      return z0 + (z1 - z0) * t;
    }
  }
  return pts[pts.length - 1][1];
}

/**
 * Creates the canonical access road, rear driveway, 4 curved retaining wall curves,
 * and deterministic zero-clipping height/material queries.
 */
export function createTerrainEvaluator() {
  const accessRoadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8.2, -2.05, 12.25), // Lowest point right at the entrance signboard (road ends here!)
    new THREE.Vector3(3.8, -1.68, 12.55),
    new THREE.Vector3(-1.8, -1.18, 12.45),
    new THREE.Vector3(-8.4, -0.58, 11.55),
    new THREE.Vector3(-14.8, 0.0, 8.55),
    new THREE.Vector3(-20.8, 1.45, 2.8),
    new THREE.Vector3(-21.0, 2.98, -3.5),
    new THREE.Vector3(-16.2, 3.02, -5.8),
    new THREE.Vector3(-11.4, 3.45, -7.2),
  ]);

  const rearDrivewayCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-11.8, 3.42, -7.12),
    new THREE.Vector3(-7.4, 4.25, -8.35),
    new THREE.Vector3(-2.2, 5.15, -9.25),
    new THREE.Vector3(3.4, 6.08, -9.75),
    new THREE.Vector3(8.8, 7.05, -9.85),
    new THREE.Vector3(14.4, 8.25, -9.8),
  ]);

  // === ALL 4 CONTINUOUS CURVED STONE RETAINING WALLS (Bottom -> Top, matching pre-lodge aerial photo) ===
  // Tier 1: Signboard rear / lower terrace curved rim hugging north edge of entrance road (Far West -> Far East)
  const tier1Pts = sampleWallSplineXZ(
    [
      [-17.2, 5.8],
      [-14.2, 7.85],
      [-10.4, 9.25],
      [-5.2, 9.96],
      [1.2, 10.14],
      [7.5, 10.04],
      [12.6, 9.42],
      [16.6, 7.9],
    ],
    26
  );

  // Tier 2: Upper terrace (Y=3.0) tall curved rim from far-left parking hairpin -> behind open wooden stairs -> lower cabins -> Side Deck
  const tier2Pts = sampleWallSplineXZ(
    [
      [-19.8, 0.25],
      [-18.6, 2.52],
      [-15.4, 3.22],
      [-11.8, 3.85],
      [-8.4, 4.46],
      [-4.2, 4.66],
      [2.5, 4.72],
      [7.6, 4.65],
      [10.8, 4.35],
    ],
    26
  );

  // Tier 3: Behind Upper Villa, Upper Cabin & Main Lodge 1F/2F supporting rear driveway & 2F rear walkway
  const tier3Pts = sampleWallSplineXZ(
    [
      [-12.6, -5.55],
      [-9.0, -5.98],
      [-4.8, -6.28],
      [0.0, -6.36],
      [5.6, -6.36],
      [11.2, -6.32],
      [12.6, -6.22],
    ],
    20
  );

  // Tier 4: North uphill mountain retaining wall along the entire rear ascending driveway & rear 3F parking lot
  const tier4Pts = sampleWallSplineXZ(
    [
      [-17.2, -7.75],
      [-12.0, -9.0],
      [-6.0, -10.15],
      [0.8, -10.95],
      [7.8, -11.25],
      [14.2, -11.45],
      [19.6, -11.7],
    ],
    22
  );

  const sampleCurve = (curve: THREE.CatmullRomCurve3, count: number): RoadSample[] => {
    const out: RoadSample[] = [];
    for (let i = 0; i <= count; i++) {
      const p = curve.getPoint(i / count);
      out.push({ x: p.x, y: p.y, z: p.z });
    }
    return out;
  };

  const accessSamples = sampleCurve(accessRoadCurve, 90);
  const rearSamples = sampleCurve(rearDrivewayCurve, 64);

  const getRearRoadYAtX = (x: number): number => {
    if (x <= -11.8) return lerp(3.05, 3.42, clamp01((x + 17.5) / 5.7));
    if (x >= 14.4) return 8.25;
    return closestOnRoad(x, -9.2, rearSamples).y;
  };

  const getTier3TopY = (x: number): number => {
    if (x <= -12.6) return 3.35;
    if (x >= 0.0) return 5.65;
    return lerp(3.38, 5.65, smootherstep(-12.6, -0.2, x));
  };

  const getTier4TopY = (x: number): number => getRearRoadYAtX(x) + 1.55;

  const DINING_ROT = THREE.MathUtils.degToRad(38);
  const SIDE_DECK_ROT = THREE.MathUtils.degToRad(21);

  /**
   * Computes smooth elevation and surface classification weights at any world (x, z),
   * with sharp zero-clipping terraced drops hidden cleanly inside all 4 stone retaining walls.
   */
  const evaluate = (x: number, z: number) => {
    // 1. Base continuous mountain slope rising smoothly from South (+Z valley) to North (-Z ridge)
    const effectiveNorthZ = Math.max(z, -10.2);
    const northSlope = (-effectiveNorthZ + 5.6) * 0.46;
    const eastRearRise =
      clamp01((-effectiveNorthZ - 2.0) / 14.0) * clamp01((x + 14.0) / 30.0) * 2.15;
    const valleyDrop =
      z > 13.4 ? -Math.pow(z - 13.4, 1.3) * 0.36 : 0;
    const westFlankDrop =
      x < -24.5 ? -Math.pow(-24.5 - x, 1.22) * 0.14 : 0;
    const eastFlankGentle =
      x > 30.5 ? -Math.pow(x - 30.5, 1.2) * 0.12 : 0;
    const rearSightlineRollOff =
      z < -11.4 ? -smootherstep(-11.4, -13.2, z) * 1.15 : 0;

    let h =
      northSlope +
      eastRearRise +
      valleyDrop +
      westFlankDrop +
      eastFlankGentle +
      rearSightlineRollOff +
      organicHillNoise(x, z);

    h = Math.max(TERRAIN_BOUNDS.baseY + 0.65, h);

    // 2. Lower Terrace (Y = 0.0): lower parking yard, lower cabins, front valley lawn, side deck base, lower dining cook yard
    const dLowerCabins = sdRoundedBox(x, z, 0.8, 7.65, 9.2, 2.95, 1.3, 0);
    const dLowerParking = sdRoundedBox(x, z, -12.6, 6.8, 5.6, 2.65, 1.0, 0);
    const dSideDeckBase = sdRoundedBox(x, z, 12.6, 6.75, 4.2, 2.75, 0.9, SIDE_DECK_ROT);
    const dDiningLower = sdRoundedBox(x, z, 25.55, -0.45, 5.8, 2.55, 0.9, DINING_ROT);
    const dLowerLawnEast = sdRoundedBox(x, z, 18.8, 4.4, 5.4, 3.1, 1.6, 0);

    const dLowerAll = Math.min(
      dLowerCabins,
      dLowerParking,
      dSideDeckBase,
      dDiningLower,
      dLowerLawnEast
    );
    const wLower = 1 - smootherstep(0, 2.8, dLowerAll);
    h = lerp(h, 0.0, wLower);

    // 3. Upper Main Terrace (Y = 3.0): 10-car parking lot, wide Villa walkway corridor, Villa, Cabin, Main Lodge, Tent & Side Deck tie
    const dUpperMainPark = sdRoundedBox(x, z, -15.8, -0.7, 4.4, 3.7, 1.2, 0);
    const dUpperBuildings = sdRoundedBox(x, z, 0.4, -0.35, 11.4, 4.75, 1.1, 0);
    const dUpperTent = sdRoundedBox(x, z, 12.6, 1.25, 2.5, 2.1, 0.8, 0);
    const dUpperSideDeckTie = sdRoundedBox(x, z, 10.1, 4.35, 2.35, 1.45, 0.6, SIDE_DECK_ROT);
    const dUpperAll = Math.min(dUpperMainPark, dUpperBuildings, dUpperTent, dUpperSideDeckTie);

    const upperFeather = z > 3.0 && x > -19.5 && x < 12.5 ? 0.65 : 2.4;
    const wUpper = 1 - smootherstep(0, upperFeather, dUpperAll);
    h = lerp(h, 3.0, wUpper);

    // 4. Dining Hall Upper Terrace (Y = 3.6, rotated 38°)
    const dDiningUpper = sdRoundedBox(x, z, 21.35, -2.58, 6.0, 1.65, 0.55, DINING_ROT);
    const dxD = x - 23.8;
    const dzD = z - -2.4;
    const localDiningZ = dxD * Math.sin(DINING_ROT) + dzD * Math.cos(DINING_ROT);
    const diningFeather = localDiningZ > 0.15 ? 0.55 : 3.2;
    const wDiningUpper = 1 - smootherstep(0, diningFeather, dDiningUpper);
    h = lerp(h, 3.6, wDiningUpper);

    // 5. Rear 2F Pedestrian Walkway (Y = 5.65) behind Main Lodge
    const dRearWalkway = sdRoundedBox(x, z, 5.5, -7.25, 5.6, 1.05, 0.35, 0);
    const walkwayFeather = z > -6.3 ? 0.55 : 1.5;
    const wWalkway = 1 - smootherstep(0, walkwayFeather, dRearWalkway);
    h = lerp(h, 5.65, wWalkway);

    // 6. Rear 3F Top Parking Pad (Y = 8.25)
    const dRearPark = sdRoundedBox(x, z, 16.8, -9.8, 2.95, 2.0, 0.7, 0);
    const wRearPark = 1 - smootherstep(0, 3.2, dRearPark);
    h = lerp(h, 8.25, wRearPark);

    // 7. Carve Access Road & Rear Driveway directly into the continuous heightfield
    const accessHit = closestOnRoad(x, z, accessSamples);
    const rearHit = closestOnRoad(x, z, rearSamples);

    const accessHalfW = 1.25;
    const accessShoulder = 1.65;
    const wAccess = 1 - smootherstep(accessHalfW, accessHalfW + accessShoulder, accessHit.dist);
    if (wAccess > 0) {
      h = lerp(h, accessHit.y, wAccess);
    }

    const rearHalfW = 1.15;
    const rearShoulder = 1.75;
    const wRear = 1 - smootherstep(rearHalfW, rearHalfW + rearShoulder, rearHit.dist);
    if (wRear > 0) {
      h = lerp(h, rearHit.y, wRear);
    }

    // 8. Re-lock critical flat building footprints so nearby slopes/roads NEVER tilt a building base
    const dLockLowerCabins = sdRoundedBox(x, z, 0.8, 7.55, 8.8, 2.32, 0.4, 0);
    const dLockLowerPark = sdRoundedBox(x, z, -11.0, 7.15, 3.0, 1.75, 0.6, 0);
    const dLockSideDeckBase = sdRoundedBox(x, z, 12.6, 7.35, 3.3, 1.5, 0.35, SIDE_DECK_ROT);
    const dLockDiningLower = sdRoundedBox(x, z, 25.55, -0.42, 4.7, 1.95, 0.3, DINING_ROT);
    const wLockLower =
      1 -
      smootherstep(
        0,
        0.48,
        Math.min(dLockLowerCabins, dLockLowerPark, dLockSideDeckBase, dLockDiningLower)
      );
    if (wLockLower > 0) h = lerp(h, 0.0, wLockLower);

    const dLockLodge = sdRoundedBox(x, z, 5.0, -0.8, 4.7, 3.9, 0.3, 0);
    const dLockVillaCabin = sdRoundedBox(x, z, -5.6, -0.5, 5.2, 3.6, 0.5, 0);
    // Lock spacious front walkway corridor & wide walking gap between upper parking lot and Villa at Y = 3.0
    const dLockUpperCorridor = sdRoundedBox(x, z, 1.0, 3.65, 11.4, 0.95, 0.35, 0);
    const dLockParkToVillaWalk = sdRoundedBox(x, z, -11.4, 0.8, 1.8, 2.6, 0.4, 0);
    const dLockSideDeckApproach = sdRoundedBox(x, z, 10.0, 4.15, 2.15, 1.1, 0.35, SIDE_DECK_ROT);
    const dLockMainPark = sdRoundedBox(x, z, -16.0, -0.8, 3.7, 3.2, 0.65, 0);
    const dLockTent = sdRoundedBox(x, z, 13.15, 0.85, 1.4, 1.4, 0.3, 0);
    const wLockUpper =
      1 -
      smootherstep(
        0,
        0.52,
        Math.min(
          dLockLodge,
          dLockVillaCabin,
          dLockUpperCorridor,
          dLockParkToVillaWalk,
          dLockSideDeckApproach,
          dLockMainPark,
          dLockTent
        )
      );
    if (wLockUpper > 0) h = lerp(h, 3.0, wLockUpper);

    const dLockDiningUpper = sdRoundedBox(x, z, 21.45, -2.58, 5.4, 1.45, 0.3, DINING_ROT);
    const wLockDining = 1 - smootherstep(0, 0.45, dLockDiningUpper);
    if (wLockDining > 0) h = lerp(h, 3.6, wLockDining);

    const dLockWalkway = sdRoundedBox(x, z, 5.5, -7.25, 5.0, 0.85, 0.2, 0);
    const wLockWalkway = 1 - smootherstep(0, 0.45, dLockWalkway);
    if (wLockWalkway > 0) h = lerp(h, 5.65, wLockWalkway);

    const dLockRearPark = sdRoundedBox(x, z, 16.8, -9.8, 2.75, 1.85, 0.5, 0);
    const wLockRearPark = 1 - smootherstep(0, 0.55, dLockRearPark);
    if (wLockRearPark > 0) h = lerp(h, 8.25, wLockRearPark);

    // === 8B. ZERO-CLIPPING CROSS-WALL TERRACE STEP LOCKS (All 4 Retaining Walls!) ===
    // Every vertical cliff transition occurs strictly INSIDE the 0.48m stone wall thickness so
    // terrain triangles NEVER poke out through or bury any retaining wall!

    // Tier 2 Lock (Upper Terrace Y=3.0 -> Lower Terrace Y=0.0):
    // Also keeps ground under the open-underside wooden stairs & below upper parking completely flat at Y=0.0!
    const zW2 = evalWallZAtX(x, tier2Pts);
    if (zW2 !== null && z > zW2 - 0.9 && z < zW2 + 5.2) {
      const zW1Here = evalWallZAtX(x, tier1Pts);
      // Only lock down to 0.0 while north of Tier 1 wall
      if (zW1Here === null || z < zW1Here - 0.18) {
        const edgeFade =
          smootherstep(tier2Pts[0][0] - 0.15, tier2Pts[0][0] + 0.55, x) *
          (1 - smootherstep(tier2Pts[tier2Pts.length - 1][0] - 0.9, tier2Pts[tier2Pts.length - 1][0], x));
        const stepT2 = smootherstep(zW2 - 0.24, zW2 + 0.16, z);
        const zoneW2 =
          smootherstep(zW2 - 0.9, zW2 - 0.3, z) *
          (1 - smootherstep(zW2 + 4.2, zW2 + 5.2, z)) *
          edgeFade;
        h = lerp(h, lerp(3.0, 0.0, stepT2), zoneW2);
      }
    }

    // Tier 1 Lock (Lower Terrace Y=0.0 -> Access Road / Lower South Valley):
    const zW1 = evalWallZAtX(x, tier1Pts);
    if (zW1 !== null && z > zW1 - 0.85 && z < zW1 + 1.65) {
      const edgeFade =
        smootherstep(tier1Pts[0][0], tier1Pts[0][0] + 0.9, x) *
        (1 - smootherstep(tier1Pts[tier1Pts.length - 1][0] - 1.0, tier1Pts[tier1Pts.length - 1][0], x));
      const southTarget =
        x <= 9.2
          ? accessHit.y
          : Math.min(0.0, lerp(accessHit.y, -1.65, smootherstep(8.2, 16.0, x)));
      const stepT1 = smootherstep(zW1 - 0.22, zW1 + 0.18, z);
      const zoneW1 =
        smootherstep(zW1 - 0.85, zW1 - 0.28, z) *
        (1 - smootherstep(zW1 + 0.95, zW1 + 1.65, z)) *
        edgeFade;
      h = lerp(h, lerp(0.0, southTarget, stepT1), zoneW1);
    }

    // Tier 3 Lock (Upper Terrace Y=3.0 -> Rear Driveway / 2F Rear Walkway):
    const zW3 = evalWallZAtX(x, tier3Pts);
    if (zW3 !== null && z > zW3 - 0.85 && z < zW3 + 1.55) {
      const edgeFade =
        smootherstep(tier3Pts[0][0], tier3Pts[0][0] + 0.9, x) *
        (1 - smootherstep(tier3Pts[tier3Pts.length - 1][0] - 0.9, tier3Pts[tier3Pts.length - 1][0], x));
      const northTarget = getTier3TopY(x);
      const stepT3 = smootherstep(zW3 - 0.22, zW3 + 0.18, z); // 0 north (high) -> 1 south (Y=3.0)
      const zoneW3 =
        smootherstep(zW3 - 0.85, zW3 - 0.28, z) *
        (1 - smootherstep(zW3 + 0.95, zW3 + 1.55, z)) *
        edgeFade;
      h = lerp(h, lerp(northTarget, 3.0, stepT3), zoneW3);
    }

    // Tier 4 Lock (North Pine Hillside -> Rear Ascending Driveway):
    const zW4 = evalWallZAtX(x, tier4Pts);
    if (zW4 !== null && z > zW4 - 1.4 && z < zW4 + 0.85) {
      const edgeFade =
        smootherstep(tier4Pts[0][0], tier4Pts[0][0] + 0.8, x) *
        (1 - smootherstep(tier4Pts[tier4Pts.length - 1][0] - 1.0, tier4Pts[tier4Pts.length - 1][0], x));
      const northTarget = getTier4TopY(x) - 0.08;
      const southTarget = getRearRoadYAtX(x);
      const stepT4 = smootherstep(zW4 - 0.26, zW4 + 0.12, z); // 0 north (high) -> 1 south (rear road)
      const zoneW4 =
        smootherstep(zW4 - 1.4, zW4 - 0.45, z) *
        (1 - smootherstep(zW4 + 0.45, zW4 + 0.85, z)) *
        edgeFade;
      h = lerp(h, lerp(northTarget, southTarget, stepT4), zoneW4);
    }

    // 8C. Re-assert smooth access roadbed & rear driveway grade inside road widths so zero bumps appear
    const wAccessReLock = 1 - smootherstep(accessHalfW, accessHalfW + 0.5, accessHit.dist);
    if (wAccessReLock > 0) {
      h = lerp(h, accessHit.y, wAccessReLock);
    }
    const wRearReLock = 1 - smootherstep(rearHalfW, rearHalfW + 0.45, rearHit.dist);
    if (wRearReLock > 0) {
      h = lerp(h, rearHit.y, wRearReLock);
    }

    // Paved surface mask (upper lot trimmed cleanly west of Villa walking corridor so grass/stone walkway breathes!)
    const dPaved = Math.min(
      sdRoundedBox(x, z, -16.1, -0.7, 3.55, 3.35, 0.85, 0), // 10-car upper main lot (ends at x = -12.55)
      sdRoundedBox(x, z, -11.0, 7.2, 2.95, 1.75, 0.7, 0), // lower 2-car lot
      sdRoundedBox(x, z, 16.8, -9.8, 2.75, 1.85, 0.55, 0), // rear 3F 2-car lot
      sdRoundedBox(x, z, 5.5, -7.25, 5.1, 0.95, 0.2, 0), // rear 2F walkway
      sdRoundedBox(x, z, 25.53, -0.51, 3.95, 1.6, 0.25, DINING_ROT) // lower dining cook pad
    );
    const parkingWeight = 1 - smootherstep(-0.15, 0.45, dPaved);

    // Road proximity for subtle shoulder color blending
    const roadDist = Math.min(accessHit.dist, rearHit.dist);
    const roadWeight = 1 - smootherstep(1.1, 1.55, roadDist);

    return {
      height: h,
      parkingWeight,
      roadWeight,
    };
  };

  const getHeight = (x: number, z: number): number => evaluate(x, z).height;

  return {
    accessRoadCurve,
    rearDrivewayCurve,
    tier1Pts,
    tier2Pts,
    tier3Pts,
    tier4Pts,
    getTier3TopY,
    getTier4TopY,
    getRearRoadYAtX,
    evaluate,
    getHeight,
  };
}

/**
 * Builds a draped road ribbon whose every vertex conforms tightly to the continuous terrain heightfield
 * so there is ZERO detachment, ZERO vertical wall slit, and clean stone-curb edge definition.
 */
function buildDrapedRoadMesh(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segs: number,
  getHeight: (x: number, z: number) => number,
  roadColorHex: string
): {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  curbLines: THREE.Line[];
} {
  const up = new THREE.Vector3(0, 1, 0);
  const crossSubdivs = 4; // cross-section vertices for tight terrain conformance
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const leftEdgePts: THREE.Vector3[] = [];
  const rightEdgePts: THREE.Vector3[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const horizTan = new THREE.Vector3(tan.x, 0, tan.z).normalize();
    const side = new THREE.Vector3().crossVectors(horizTan, up).normalize();

    for (let j = 0; j <= crossSubdivs; j++) {
      const u = j / crossSubdivs - 0.5; // -0.5 .. +0.5
      const wx = p.x + side.x * (u * width);
      const wz = p.z + side.z * (u * width);
      // Center hugs exact curve elevation slightly above terrain, edges hug actual terrain cleanly
      const edgeT = Math.abs(u) * 2; // 0 at center, 1 at rim
      const terrainY = getHeight(wx, wz);
      const lift = lerp(0.055, 0.025, edgeT);
      const wy = Math.max(terrainY + lift, lerp(p.y + 0.045, terrainY + 0.025, edgeT * 0.65));
      positions.push(wx, wy, wz);
      uvs.push(j / crossSubdivs, t * 8);

      if (j === 0) leftEdgePts.push(new THREE.Vector3(wx, wy + 0.015, wz));
      if (j === crossSubdivs) rightEdgePts.push(new THREE.Vector3(wx, wy + 0.015, wz));
    }

    if (i < segs) {
      const stride = crossSubdivs + 1;
      for (let j = 0; j < crossSubdivs; j++) {
        const a = i * stride + j;
        const b = a + 1;
        const c = (i + 1) * stride + j;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(roadColorHex),
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;

  const curbMat = new THREE.LineBasicMaterial({
    color: 0x857c6f,
    transparent: true,
    opacity: 0.52,
  });
  const curbLines = [
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftEdgePts), curbMat),
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightEdgePts), curbMat),
  ];

  return { mesh, material, curbLines };
}

/**
 * Builds the 4-sided closed architectural diorama plinth skirt around the heightfield perimeter
 * so the terrain reads like a refined handcrafted landscape model with zero hollow underside.
 */
function buildDioramaPlinthSkirt(
  getHeight: (x: number, z: number) => number,
  sideColorHex: string
): { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial } {
  const { minX, maxX, minZ, maxZ, baseY, segX, segZ } = TERRAIN_BOUNDS;
  const positions: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const addEdgeStrip = (pts: Array<[number, number]>, flipWinding: boolean) => {
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      const topY = getHeight(x, z);
      positions.push(x, topY, z);
      positions.push(x, baseY, z);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = vertOffset + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (flipWinding) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
    vertOffset += pts.length * 2;
  };

  // South edge (z = maxZ, x: minX -> maxX)
  const south: Array<[number, number]> = [];
  for (let i = 0; i <= segX; i++) south.push([lerp(minX, maxX, i / segX), maxZ]);
  addEdgeStrip(south, false);

  // North edge (z = minZ, x: maxX -> minX)
  const north: Array<[number, number]> = [];
  for (let i = 0; i <= segX; i++) north.push([lerp(maxX, minX, i / segX), minZ]);
  addEdgeStrip(north, false);

  // West edge (x = minX, z: minZ -> maxZ)
  const west: Array<[number, number]> = [];
  for (let i = 0; i <= segZ; i++) west.push([minX, lerp(minZ, maxZ, i / segZ)]);
  addEdgeStrip(west, false);

  // East edge (x = maxX, z: maxZ -> minZ)
  const east: Array<[number, number]> = [];
  for (let i = 0; i <= segZ; i++) east.push([maxX, lerp(maxZ, minZ, i / segZ)]);
  addEdgeStrip(east, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(sideColorHex),
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return { mesh, material };
}

/**
 * Builds the complete smooth hillside terrain system with vertex-colored natural slopes,
 * draped zero-gap roads, subtle architectural parking markings, and closed diorama plinth.
 */
export function buildCampusTerrain(
  initialPalette: Partial<TerrainPalette> = {}
): TerrainSystem {
  const palette: TerrainPalette = { ...DEFAULT_TERRAIN_PALETTE, ...initialPalette };
  const evaluator = createTerrainEvaluator();
  const { minX, maxX, minZ, maxZ, segX, segZ } = TERRAIN_BOUNDS;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;

  const group = new THREE.Group();
  group.name = 'campus-smooth-terrain';

  // 1. Subdivided continuous heightfield geometry
  const terrainGeo = new THREE.PlaneGeometry(spanX, spanZ, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);

  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  const vertCount = posAttr.count;
  const evalCache: Array<{
    x: number;
    z: number;
    h: number;
    parkingWeight: number;
    roadWeight: number;
  }> = [];

  for (let i = 0; i < vertCount; i++) {
    let x = posAttr.getX(i);
    let z = posAttr.getZ(i);
    let res = evaluator.evaluate(x, z);

    // Apply subtle deterministic organic XZ jitter ONLY on pure outer hillside vertices
    // (strictly zero jitter near perimeter edges, roads, parking lots, or any of the 4 retaining walls!)
    const isBoundary =
      Math.abs(x - minX) < 0.05 ||
      Math.abs(x - maxX) < 0.05 ||
      Math.abs(z - minZ) < 0.05 ||
      Math.abs(z - maxZ) < 0.05;
    const isOuterSlope = x < -21.8 || x > 26.5 || z > 13.8;
    if (!isBoundary && isOuterSlope && res.roadWeight < 0.02 && res.parkingWeight < 0.02) {
      const jx = Math.sin(x * 1.17 + z * 0.83) * 0.28;
      const jz = Math.cos(x * 0.79 - z * 1.13) * 0.24;
      x = Math.max(minX + 0.25, Math.min(maxX - 0.25, x + jx));
      z = Math.max(minZ + 0.25, Math.min(maxZ - 0.25, z + jz));
      posAttr.setX(i, x);
      posAttr.setZ(i, z);
      res = evaluator.evaluate(x, z);
    }

    posAttr.setY(i, res.height);
    evalCache.push({
      x,
      z,
      h: res.height,
      parkingWeight: res.parkingWeight,
      roadWeight: res.roadWeight,
    });
  }

  terrainGeo.computeVertexNormals();
  const normAttr = terrainGeo.getAttribute('normal') as THREE.BufferAttribute;

  const colors = new Float32Array(vertCount * 3);
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  terrainGeo.setAttribute('color', colorAttr);

  const paintVertexColors = (pal: TerrainPalette) => {
    const cFlat = new THREE.Color(pal.grassFlat);
    const cSlope = new THREE.Color(pal.grassSlope);
    const cRidge = new THREE.Color(pal.grassRidge);
    const cStone = new THREE.Color(pal.stoneCut);
    const cPark = new THREE.Color(pal.parkingSurface);
    const cRoad = new THREE.Color(pal.roadSurface);
    const tmp = new THREE.Color();

    for (let i = 0; i < vertCount; i++) {
      const { x, z, h, parkingWeight, roadWeight } = evalCache[i];
      const ny = clamp01(normAttr.getY(i)); // 1.0 = flat, smaller = steeper slope
      const slopeFactor = clamp01((1 - ny) * 3.4);
      const ridgeFactor = clamp01((h - 3.5) / 8.5);

      // Entire hillside (including south valley slope below entrance road) stays lush Low Poly meadow green!
      tmp.copy(cFlat);
      tmp.lerp(cSlope, smootherstep(0.05, 0.55, slopeFactor) * 0.78);
      tmp.lerp(cRidge, ridgeFactor * 0.44);

      // Only reveal subtle stone-earth on very steep non-valley mountain cuts
      const cutStoneWeight = z < 11.5 ? smootherstep(0.62, 0.9, 1 - ny) : 0;
      if (cutStoneWeight > 0) {
        tmp.lerp(cStone, cutStoneWeight * 0.65);
      }

      // Organic multi-scale tonal variation for lively Low Poly hillside facets
      const washA = Math.sin(x * 0.22 + z * 0.17) * Math.cos(x * 0.11 - z * 0.21);
      const washB = Math.sin(x * 0.43 - z * 0.31 + 1.2) * 0.5;
      const hueShift = washA * 0.018;
      const lightShift = washA * 0.032 + washB * 0.02;
      tmp.offsetHSL(hueShift, 0.015, lightShift);

      // Blend paved parking pads & pedestrian walkways seamlessly
      if (parkingWeight > 0.01) {
        tmp.lerp(cPark, parkingWeight);
      }
      if (roadWeight > 0.01) {
        tmp.lerp(cRoad, roadWeight * 0.92);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    colorAttr.needsUpdate = true;
  };

  paintVertexColors(palette);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  terrainMesh.renderOrder = 0;
  group.add(terrainMesh);

  // 2. Closed diorama plinth base
  const plinth = buildDioramaPlinthSkirt(evaluator.getHeight, palette.plinthSide);
  group.add(plinth.mesh);

  // Clean bottom cap under plinth so orbiting underneath never shows emptiness
  const bottomCap = new THREE.Mesh(
    new THREE.PlaneGeometry(spanX, spanZ),
    new THREE.MeshBasicMaterial({ color: 0x9b866a, side: THREE.DoubleSide })
  );
  bottomCap.rotation.x = Math.PI / 2;
  bottomCap.position.set((minX + maxX) / 2, TERRAIN_BOUNDS.baseY, (minZ + maxZ) / 2);
  group.add(bottomCap);

  // 3. Draped zero-gap mountain roads
  const accessRoad = buildDrapedRoadMesh(
    evaluator.accessRoadCurve,
    2.35,
    84,
    evaluator.getHeight,
    palette.roadSurface
  );
  const rearRoad = buildDrapedRoadMesh(
    evaluator.rearDrivewayCurve,
    2.15,
    60,
    evaluator.getHeight,
    palette.roadSurface
  );
  group.add(accessRoad.mesh, ...accessRoad.curbLines, rearRoad.mesh, ...rearRoad.curbLines);

  // === 3B. ALL FOUR CONTINUOUS CURVED STONE-MASONRY RETAINING WALLS (Bottom -> Top, ZERO Terrain Clipping!) ===
  // (1) Tier 1: Signboard rear / lower terrace curved retaining wall (hugging entire north edge of entrance road)
  addStoneRetainingWall(
    group,
    evaluator.tier1Pts,
    () => 0.02,
    2.45,
    0.48
  );

  // (2) Tier 2: Upper terrace (Y=3.0) tall curved retaining wall from west parking hairpin -> behind open wooden stairs -> lower cabins -> Side Deck
  addStoneRetainingWall(
    group,
    evaluator.tier2Pts,
    () => 3.02,
    3.42,
    0.52
  );

  //     Low green Low Poly hedge running cleanly atop Tier 2 wall along the front rim of the upper parking lot
  {
    const hedgeMat = new THREE.MeshStandardMaterial({
      color: 0x457433,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true,
    });
    const hedgePts = evaluator.tier2Pts.filter(([hx]) => hx >= -19.6 && hx <= -12.6);
    for (let i = 0; i < hedgePts.length - 1; i++) {
      const [x0, z0] = hedgePts[i];
      const [x1, z1] = hedgePts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.05) continue;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5 - 0.12;
      const ang = Math.atan2(-(z1 - z0), x1 - x0);
      const bushBlock = new THREE.Mesh(
        new THREE.BoxGeometry(len + 0.14, 0.52, 0.42),
        hedgeMat
      );
      bushBlock.position.set(mx, 3.28, mz);
      bushBlock.rotation.y = ang;
      bushBlock.castShadow = true;
      bushBlock.receiveShadow = true;
      group.add(bushBlock);
    }
  }

  // (3) Tier 3: Behind Upper Villa, Upper Cabin & Main Lodge 1F/2F supporting rear driveway & 2F rear walkway
  addStoneRetainingWall(
    group,
    evaluator.tier3Pts,
    (wx) => evaluator.getTier3TopY(wx),
    (wx) => Math.max(0.9, evaluator.getTier3TopY(wx) - 2.65),
    0.48
  );

  // (4) Tier 4: Uphill north retaining wall along the entire rear ascending mountain driveway & 3F rear parking lot
  addStoneRetainingWall(
    group,
    evaluator.tier4Pts,
    (wx) => evaluator.getTier4TopY(wx),
    2.2,
    0.46
  );

  // 4. Front-side-ONLY parking stall lines on the upper 10-car lot (back driving lane stays 100% open!)
  const stallLineMat = new THREE.LineBasicMaterial({
    color: 0x8f8779,
    transparent: true,
    opacity: 0.58,
  });
  for (let i = 0; i < 5; i++) {
    const px = -18.8 + i * 1.48;
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(px, 3.04, 0.72),
          new THREE.Vector3(px + 0.14, 3.04, 2.48),
        ]),
        stallLineMat
      )
    );
  }

  // 2F pedestrian walkway front rail
  const steelRailMat = new THREE.LineBasicMaterial({
    color: 0x4b5563,
    transparent: true,
    opacity: 0.68,
  });
  group.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0.5, 6.38, -6.28),
        new THREE.Vector3(10.5, 6.38, -6.28),
      ]),
      steelRailMat
    )
  );
  for (let px = 0.5; px <= 10.5; px += 2.0) {
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(px, 5.65, -6.28),
          new THREE.Vector3(px, 6.38, -6.28),
        ]),
        steelRailMat
      )
    );
  }

  // Authentic 3D Low Poly warm-teak valley-rim wooden fence curving seamlessly atop Tier 1 retaining wall
  const fenceWoodMat = new THREE.MeshStandardMaterial({
    color: 0x91633b,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
  });
  const tier1FencePoints: Array<[number, number, number]> = [];
  const fenceSegs = 14;
  for (let i = 0; i <= fenceSegs; i++) {
    const t = i / fenceSegs;
    const vx = lerp(-7.4, 14.6, t);
    const wz = evalWallZAtX(vx, evaluator.tier1Pts);
    const vz = (wz ?? 9.85) - 0.22;
    const gy = 0.02;
    tier1FencePoints.push([vx, gy, vz]);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.76, 0.095), fenceWoodMat);
    post.position.set(vx, gy + 0.38, vz);
    post.castShadow = true;
    group.add(post);
  }
  for (let i = 0; i < tier1FencePoints.length - 1; i++) {
    const [x0, y0, z0] = tier1FencePoints[i];
    const [x1, y1, z1] = tier1FencePoints[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(-(z1 - z0), x1 - x0);
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    for (const ry of [0.68, 0.35]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.075, 0.075), fenceWoodMat);
      rail.position.set(mx, my + ry, mz);
      rail.rotation.y = ang;
      rail.castShadow = true;
      group.add(rail);
    }
  }

  const recolor = (next: Partial<TerrainPalette>) => {
    Object.assign(palette, next);
    paintVertexColors(palette);
    accessRoad.material.color.set(palette.roadSurface);
    rearRoad.material.color.set(palette.roadSurface);
    plinth.material.color.set(palette.plinthSide);
  };

  return {
    group,
    accessRoadCurve: evaluator.accessRoadCurve,
    rearDrivewayCurve: evaluator.rearDrivewayCurve,
    tier1FencePoints,
    getHeight: evaluator.getHeight,
    recolor,
  };
}
