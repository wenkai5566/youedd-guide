import * as THREE from 'three';

/**
 * Continuous Heightfield + SDF Cut-and-Fill Hillside Terrain Engine
 *
 * Replaces disconnected extruded geometry slabs with a single smooth, watertight
 * mountain hillside mesh where every building pad, parking yard, walkway, and
 * sloping mountain road is seamlessly graded into natural Lalashan slopes.
 */

export const TERRAIN_BOUNDS = {
  minX: -34,
  maxX: 40,
  minZ: -13.2,
  maxZ: 17.5,
  baseY: -3.4,
  segX: 168,
  segZ: 96,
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
  grassFlat: '#9BBE7E',
  grassSlope: '#7FA565',
  grassRidge: '#678C50',
  stoneCut: '#B0B4B8',
  roadSurface: '#C7CCD1',
  parkingSurface: '#D3D7DC',
  plinthSide: '#C9CDD1',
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

/**
 * Creates the canonical access road & rear driveway curves plus deterministic height/material queries.
 */
export function createTerrainEvaluator() {
  const accessRoadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8.2, -2.05, 11.95), // Lowest point right at the entrance signboard (road ends here!)
    new THREE.Vector3(4.2, -1.72, 12.25),
    new THREE.Vector3(-1.5, -1.28, 12.05),
    new THREE.Vector3(-8.2, -0.68, 10.95),
    new THREE.Vector3(-14.8, 0.0, 8.35),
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

  const DINING_ROT = THREE.MathUtils.degToRad(38);
  const SIDE_DECK_ROT = THREE.MathUtils.degToRad(21);

  /**
   * Computes smooth elevation and surface classification weights at any world (x, z).
   */
  const evaluate = (x: number, z: number) => {
    // 1. Base continuous mountain slope rising smoothly from South (+Z valley) to North (-Z ridge)
    //    with a natural west-to-east grade on the upper mountainside matching the rear driveway.
    //    Cap the climb right behind the rear driveway (z = -10.2) and gently taper the back rim
    //    so orbiting behind Main Lodge NEVER gets blocked by a tall rear mountain wall!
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
    // Gentle rear roll-off behind the rear driveway (z < -10.5) for clear 360° rear inspection
    const rearSightlineRollOff =
      z < -10.5 ? -smootherstep(-10.5, -13.2, z) * 1.45 : 0;

    let h =
      northSlope +
      eastRearRise +
      valleyDrop +
      westFlankDrop +
      eastFlankGentle +
      rearSightlineRollOff +
      organicHillNoise(x, z);

    // Clamp minimum valley rim cleanly above plinth base
    h = Math.max(TERRAIN_BOUNDS.baseY + 0.65, h);

    // 2. Lower Terrace (Y = 0.0): lower parking yard, lower cabins, front valley lawn, side deck base, lower dining cook yard
    const dLowerCabins = sdRoundedBox(x, z, 0.8, 7.65, 9.2, 2.95, 1.3, 0);
    const dLowerParking = sdRoundedBox(x, z, -11.0, 7.15, 3.6, 2.1, 1.0, 0);
    const dSideDeckBase = sdRoundedBox(x, z, 12.4, 6.75, 3.8, 2.6, 0.9, SIDE_DECK_ROT);
    const dDiningLower = sdRoundedBox(x, z, 25.55, -0.45, 5.8, 2.55, 0.9, DINING_ROT);
    const dLowerLawnEast = sdRoundedBox(x, z, 18.8, 4.4, 5.4, 3.1, 1.6, 0);

    const dLowerAll = Math.min(
      dLowerCabins,
      dLowerParking,
      dSideDeckBase,
      dDiningLower,
      dLowerLawnEast
    );
    const wLower = 1 - smootherstep(0, 3.2, dLowerAll);
    h = lerp(h, 0.0, wLower);

    // 3. Upper Main Terrace (Y = 3.0): 10-car parking lot, Villa, Upper Cabin, Main Lodge, wide front walkway corridor, Tent Cook & Side Deck approach
    const dUpperMainPark = sdRoundedBox(x, z, -15.3, -1.0, 4.3, 3.6, 1.4, 0);
    const dUpperBuildings = sdRoundedBox(x, z, 1.2, 0.25, 10.4, 4.7, 1.2, 0);
    const dUpperTent = sdRoundedBox(x, z, 12.6, 1.25, 2.5, 2.1, 0.8, 0);
    // Seamless upper terrace extension tying directly into the north/west back edge of Side Deck WITHOUT spilling over Side Deck's East stairs!
    const dUpperSideDeckTie = sdRoundedBox(x, z, 10.1, 4.55, 2.35, 1.55, 0.65, SIDE_DECK_ROT);
    const dUpperAll = Math.min(dUpperMainPark, dUpperBuildings, dUpperTent, dUpperSideDeckTie);

    // Tighter front embankment behind lower cabins / grand deck / side deck so upper grass meets deck edges flush
    const upperFeather = z > 3.6 && x > -9.2 && x < 13.0 ? 1.1 : 2.8;
    const wUpper = 1 - smootherstep(0, upperFeather, dUpperAll);
    h = lerp(h, 3.0, wUpper);

    // 4. Dining Hall Upper Terrace (Y = 3.6, rotated 38°) — tucked cleanly behind the retaining wall
    const dDiningUpper = sdRoundedBox(x, z, 21.35, -2.58, 6.0, 1.65, 0.55, DINING_ROT);
    const dxD = x - 23.8;
    const dzD = z - -2.4;
    const localDiningZ = dxD * Math.sin(DINING_ROT) + dzD * Math.cos(DINING_ROT);
    const diningFeather = localDiningZ > 0.15 ? 0.55 : 3.2;
    const wDiningUpper = 1 - smootherstep(0, diningFeather, dDiningUpper);
    h = lerp(h, 3.6, wDiningUpper);

    // 5. Rear 2F Pedestrian Walkway (Y = 5.65) behind Main Lodge
    const dRearWalkway = sdRoundedBox(x, z, 5.5, -7.25, 5.3, 1.05, 0.35, 0);
    const walkwayFeather = z > -6.3 ? 1.15 : 1.75;
    const wWalkway = 1 - smootherstep(0, walkwayFeather, dRearWalkway);
    h = lerp(h, 5.65, wWalkway);

    // 6. Rear 3F Top Parking Pad (Y = 8.25) carved cleanly into upper mountainside
    const dRearPark = sdRoundedBox(x, z, 16.8, -9.8, 2.95, 2.0, 0.7, 0);
    const wRearPark = 1 - smootherstep(0, 3.6, dRearPark);
    h = lerp(h, 8.25, wRearPark);

    // 7. Carve Access Road & Rear Driveway directly into the continuous heightfield
    const accessHit = closestOnRoad(x, z, accessSamples);
    const rearHit = closestOnRoad(x, z, rearSamples);

    const accessHalfW = 1.25;
    const accessShoulder = 1.85;
    const wAccess = 1 - smootherstep(accessHalfW, accessHalfW + accessShoulder, accessHit.dist);
    if (wAccess > 0) {
      h = lerp(h, accessHit.y, wAccess);
    }

    const rearHalfW = 1.15;
    const rearShoulder = 1.95;
    const wRear = 1 - smootherstep(rearHalfW, rearHalfW + rearShoulder, rearHit.dist);
    if (wRear > 0) {
      h = lerp(h, rearHit.y, wRear);
    }

    // 8. Re-lock critical flat building footprints so nearby slopes/roads NEVER tilt a building base
    //    Includes front lawn rim up to z=9.85 so the wooden fence behind the signboard sits level with lower cabins at Y=0.0!
    const dLockLowerCabins = sdRoundedBox(x, z, 0.8, 7.55, 8.8, 2.45, 0.4, 0);
    const dLockLowerPark = sdRoundedBox(x, z, -11.0, 7.15, 2.7, 1.65, 0.6, 0);
    const dLockSideDeckBase = sdRoundedBox(x, z, 12.1, 7.45, 2.6, 1.35, 0.35, SIDE_DECK_ROT);
    const dLockDiningLower = sdRoundedBox(x, z, 25.55, -0.42, 4.7, 1.95, 0.3, DINING_ROT);
    const wLockLower =
      1 -
      smootherstep(
        0,
        0.65,
        Math.min(dLockLowerCabins, dLockLowerPark, dLockSideDeckBase, dLockDiningLower)
      );
    if (wLockLower > 0) h = lerp(h, 0.0, wLockLower);

    const dLockLodge = sdRoundedBox(x, z, 5.0, -0.8, 4.7, 3.9, 0.3, 0);
    const dLockVillaCabin = sdRoundedBox(x, z, -5.6, -0.5, 5.2, 3.6, 0.5, 0);
    // Lock spacious front walkway corridor between Upper Cabins / Main Lodge & Grand Deck / Side Deck flat at Y = 3.0
    const dLockUpperCorridor = sdRoundedBox(x, z, 2.2, 3.85, 9.6, 1.1, 0.4, 0);
    const dLockSideDeckApproach = sdRoundedBox(x, z, 10.0, 4.35, 2.15, 1.25, 0.35, SIDE_DECK_ROT);
    const dLockMainPark = sdRoundedBox(x, z, -15.3, -0.8, 3.8, 3.1, 0.8, 0);
    const dLockTent = sdRoundedBox(x, z, 13.15, 0.85, 1.4, 1.4, 0.3, 0);
    const wLockUpper =
      1 -
      smootherstep(
        0,
        0.7,
        Math.min(
          dLockLodge,
          dLockVillaCabin,
          dLockUpperCorridor,
          dLockSideDeckApproach,
          dLockMainPark,
          dLockTent
        )
      );
    if (wLockUpper > 0) h = lerp(h, 3.0, wLockUpper);

    // 8B. Clean sloped stair-bed clearance under Grand Deck stairs & Side Deck stairs so zero treads get buried!
    const dGrandStairPad = sdRoundedBox(x, z, -7.15, 5.35, 2.05, 0.85, 0.35, 0);
    const wGrandStair = 1 - smootherstep(0, 1.1, dGrandStairPad);
    if (wGrandStair > 0) {
      const stairT = clamp01((x - -8.9) / (-5.4 - -8.9)); // 0 at bottom (-8.9) -> 1 at top (-5.4)
      const targetStairY = stairT * 2.55;
      h = Math.min(h, lerp(h, targetStairY, wGrandStair));
    }

    const dSideStairPad = sdRoundedBox(x, z, 14.3, 5.55, 0.9, 2.1, 0.35, SIDE_DECK_ROT);
    const wSideStair = 1 - smootherstep(0, 1.15, dSideStairPad);
    if (wSideStair > 0) {
      const dxS = x - 14.3;
      const dzS = z - 5.55;
      const localStairZ = dxS * Math.sin(SIDE_DECK_ROT) + dzS * Math.cos(SIDE_DECK_ROT);
      const stairT = clamp01((1.75 - localStairZ) / 3.0); // 1 at top (-1.25) -> 0 at bottom (+1.75)
      const targetStairY = stairT * 2.55;
      h = Math.min(h, lerp(h, targetStairY, wSideStair));
    }

    const dLockDiningUpper = sdRoundedBox(x, z, 21.45, -2.58, 5.4, 1.45, 0.3, DINING_ROT);
    const wLockDining = 1 - smootherstep(0, 0.45, dLockDiningUpper);
    if (wLockDining > 0) h = lerp(h, 3.6, wLockDining);

    const dLockWalkway = sdRoundedBox(x, z, 5.5, -7.25, 5.0, 0.85, 0.2, 0);
    const wLockWalkway = 1 - smootherstep(0, 0.5, dLockWalkway);
    if (wLockWalkway > 0) h = lerp(h, 5.65, wLockWalkway);

    const dLockRearPark = sdRoundedBox(x, z, 16.8, -9.8, 2.75, 1.85, 0.5, 0);
    const wLockRearPark = 1 - smootherstep(0, 0.65, dLockRearPark);
    if (wLockRearPark > 0) h = lerp(h, 8.25, wLockRearPark);

    // Paved surface mask (parking lots, rear 2F walkway, dining cook courtyard) for crisp vertex-color material zones
    const dPaved = Math.min(
      sdRoundedBox(x, z, -15.2, -0.8, 3.95, 3.25, 0.9, 0), // 10-car upper main lot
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
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(roadColorHex),
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;

  const curbMat = new THREE.LineBasicMaterial({
    color: 0x9b9284,
    transparent: true,
    opacity: 0.62,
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
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const res = evaluator.evaluate(x, z);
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

      // Start with calm natural sage grass, deepening subtly on slopes & higher mountain ridges
      tmp.copy(cFlat);
      tmp.lerp(cSlope, smootherstep(0.05, 0.55, slopeFactor) * 0.78);
      tmp.lerp(cRidge, ridgeFactor * 0.42);

      // Steep architectural cut embankments (e.g., behind Main Lodge / Dining Hall) softly reveal warm stone-earth
      const cutStoneWeight = smootherstep(0.58, 0.88, 1 - ny);
      if (cutStoneWeight > 0) {
        tmp.lerp(cStone, cutStoneWeight * 0.72);
      }

      // Subtle organic meadow variation (prevents synthetic flat look)
      const tint = (Math.sin(x * 0.24 + z * 0.19) * 0.5 + 0.5) * 0.032 - 0.016;
      tmp.offsetHSL(0, 0, tint);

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
    roughness: 0.94,
    metalness: 0.0,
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
    new THREE.MeshBasicMaterial({ color: 0xc5bfb4, side: THREE.DoubleSide })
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

  // 4. Subtle architectural markings on main 10-car upper lot & walkway railings
  const stallLineMat = new THREE.LineBasicMaterial({
    color: 0x8f8779,
    transparent: true,
    opacity: 0.52,
  });
  for (let i = 0; i < 5; i++) {
    const px = -18.4 + i * 1.6;
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(px, 3.04, 0.35),
          new THREE.Vector3(px + 0.16, 3.04, 2.15),
        ]),
        stallLineMat
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(px, 3.04, -3.15),
          new THREE.Vector3(px + 0.16, 3.04, -1.35),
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

  // Authentic warm-teak valley-rim fence sitting level on the Y=0.0 lower cabin lawn behind the signboard
  const woodFenceMat = new THREE.LineBasicMaterial({
    color: 0x996d43,
    transparent: true,
    opacity: 0.88,
  });
  const valleyRailPts: THREE.Vector3[] = [];
  const valleyMidPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const vx = lerp(-7.2, 9.5, t);
    const vz = 9.72 + Math.sin(t * Math.PI) * 0.08;
    const gy = Math.max(0.0, evaluator.getHeight(vx, vz));
    valleyRailPts.push(new THREE.Vector3(vx, gy + 0.68, vz));
    valleyMidPts.push(new THREE.Vector3(vx, gy + 0.36, vz));
  }
  group.add(
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(valleyRailPts), woodFenceMat),
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(valleyMidPts), woodFenceMat)
  );
  for (let i = 0; i <= 24; i += 3) {
    const pt = valleyRailPts[i];
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(pt.x, pt.y - 0.68, pt.z),
          pt,
        ]),
        woodFenceMat
      )
    );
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
    getHeight: evaluator.getHeight,
    recolor,
  };
}
