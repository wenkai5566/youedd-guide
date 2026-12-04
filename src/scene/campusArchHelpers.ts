import * as THREE from 'three';
import { getWindowGlowTexture } from './lowPolyAssets';

/**
 * Low Poly 3D Architectural Diorama Helpers (步道版 1 質感精修｜融合空拍實景)
 *
 * Uses crisp flat-shaded MeshStandardMaterial with soft directional shadows,
 * subtle architectural edge lines, gradient glowing window glass, wooden cabin doors,
 * 3-tier alpine pine trees, and layer-tagged ghosting (X-Ray) so upper lodge floors
 * or decks become translucent when inspecting rooms underneath.
 */

export type ArchLayerTag =
  | 'lodge-1F'
  | 'lodge-2F'
  | 'lodge-3F'
  | 'lodge-roof'
  | 'villa'
  | 'cabin'
  | 'grand-deck-slab'
  | 'lower-cabins'
  | 'side-deck'
  | 'dining'
  | 'structures';

export interface LayerMaterialRecord {
  layer: ArchLayerTag;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  baseOpacity: number;
  baseTransparent: boolean;
  baseDepthWrite: boolean;
  baseCastShadow: boolean;
  edgeMat?: THREE.LineBasicMaterial;
  baseEdgeColor?: THREE.Color;
  baseEdgeOpacity?: number;
  isRoof?: boolean;
}

export interface ArchMaterialRegistry {
  lodgeWallMats: THREE.MeshStandardMaterial[];
  cabinWallMats: THREE.MeshStandardMaterial[];
  roofMats: THREE.MeshStandardMaterial[];
  buildingEdgeMats: THREE.LineBasicMaterial[];
  treeCanopyMats: THREE.MeshStandardMaterial[];
  windowGlassMats: THREE.MeshStandardMaterial[];
  layerRecords: LayerMaterialRecord[];
}

export function createArchRegistry(): ArchMaterialRegistry {
  return {
    lodgeWallMats: [],
    cabinWallMats: [],
    roofMats: [],
    buildingEdgeMats: [],
    treeCanopyMats: [],
    windowGlassMats: [],
    layerRecords: [],
  };
}

export interface ArchBoxOptions {
  fill?: number;
  roughness?: number;
  opacity?: number;
  edgeColor?: number;
  edgeOpacity?: number;
  noEdges?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  renderOrder?: number;
  registry?: ArchMaterialRegistry;
  layer?: ArchLayerTag;
  role?: 'lodge' | 'cabin' | 'roof' | 'structure';
}

export function addDioramaBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  opts: ArchBoxOptions = {}
): THREE.Mesh {
  const {
    fill = 0xfaf8f4,
    roughness = 0.86,
    opacity = 1,
    edgeColor = 0x5c5347,
    edgeOpacity = 0.24,
    noEdges = false,
    castShadow = opacity >= 0.85,
    receiveShadow = true,
    renderOrder = 1,
    registry,
    layer = 'structures',
    role = 'structure',
  } = opts;

  const isTransparent = opacity < 0.99;
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({
    color: fill,
    roughness,
    metalness: 0.02,
    flatShading: true,
    transparent: isTransparent,
    opacity,
    depthWrite: !isTransparent,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.renderOrder = renderOrder;

  const cleanEdgeOpacity = Math.min(0.36, edgeOpacity);
  let edgeMat: THREE.LineBasicMaterial | undefined;
  if (!noEdges) {
    const edges = new THREE.EdgesGeometry(geo, 20);
    edgeMat = new THREE.LineBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: cleanEdgeOpacity,
    });
    mesh.add(new THREE.LineSegments(edges, edgeMat));
    if (registry && (role === 'lodge' || role === 'cabin' || role === 'roof')) {
      registry.buildingEdgeMats.push(edgeMat);
    }
  }

  if (registry) {
    if (role === 'lodge') registry.lodgeWallMats.push(mat);
    else if (role === 'cabin') registry.cabinWallMats.push(mat);
    else if (role === 'roof') registry.roofMats.push(mat);

    registry.layerRecords.push({
      layer,
      mesh,
      material: mat,
      baseColor: mat.color.clone(),
      baseOpacity: opacity,
      baseTransparent: isTransparent,
      baseDepthWrite: !isTransparent,
      baseCastShadow: castShadow,
      edgeMat,
      baseEdgeColor: edgeMat ? edgeMat.color.clone() : undefined,
      baseEdgeOpacity: cleanEdgeOpacity,
    });
  }

  parent.add(mesh);
  return mesh;
}

export function addPitchedGableRoof(
  parent: THREE.Object3D,
  w: number,
  d: number,
  ridgeH: number,
  x: number,
  baseY: number,
  z: number,
  opts: {
    roofColor?: number;
    edgeColor?: number;
    registry?: ArchMaterialRegistry;
    layer?: ArchLayerTag;
  } = {}
): THREE.Mesh {
  const {
    roofColor = 0x5c5650,
    edgeColor = 0x3b3530,
    registry,
    layer = 'structures',
  } = opts;

  const hw = w / 2;
  const hd = d / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(0, ridgeH);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: false,
  });
  extrudeGeo.rotateY(Math.PI / 2);
  extrudeGeo.translate(-hw, 0, 0);
  extrudeGeo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const mesh = new THREE.Mesh(extrudeGeo, mat);
  mesh.position.set(x, baseY, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;

  const edgeMat = new THREE.LineBasicMaterial({
    color: edgeColor,
    transparent: true,
    opacity: 0.34,
  });
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(extrudeGeo, 18), edgeMat));

  if (registry) {
    registry.roofMats.push(mat);
    registry.buildingEdgeMats.push(edgeMat);
    registry.layerRecords.push({
      layer,
      mesh,
      material: mat,
      baseColor: mat.color.clone(),
      baseOpacity: 1,
      baseTransparent: false,
      baseDepthWrite: true,
      baseCastShadow: true,
      edgeMat,
      baseEdgeColor: edgeMat.color.clone(),
      baseEdgeOpacity: 0.34,
      isRoof: true,
    });
  }

  parent.add(mesh);
  return mesh;
}

/** Architectural window with gradient warm-glow / morning-sky glass & deep 3D frame */
export function addArchitecturalWindow(
  parent: THREE.Object3D,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  panels = 2,
  registry?: ArchMaterialRegistry,
  layer: ArchLayerTag = 'structures'
) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  // Gradient glowing interior window glass (switches map & emissive cleanly with time-of-day mode)
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getWindowGlowTexture('sunset'),
    emissive: 0xe6952e,
    emissiveIntensity: 0.44,
    roughness: 0.24,
    metalness: 0.05,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
  });
  if (registry) registry.windowGlassMats.push(glassMat);

  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  glass.renderOrder = 3;
  group.add(glass);

  // Crisp deeper 3D warm-cream outer frame & vertical mullion bars for sculptural shadow relief
  const frameT = 0.062;
  const frameD = 0.062;
  const mullionT = 0.04;
  const frameColor = 0xf4eee3;
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.82,
    metalness: 0.0,
    flatShading: true,
    transparent: false,
    opacity: 1,
  });
  const addBar = (bw: number, bh: number, bx: number, by: number) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, frameD), frameMat);
    bar.position.set(bx, by, frameD * 0.48);
    bar.renderOrder = 4;
    group.add(bar);
    if (registry) {
      registry.layerRecords.push({
        layer,
        mesh: bar,
        material: frameMat,
        baseColor: new THREE.Color(frameColor),
        baseOpacity: 1,
        baseTransparent: false,
        baseDepthWrite: true,
        baseCastShadow: false,
      });
    }
  };
  const hw = w / 2;
  const hh = h / 2;
  addBar(w + frameT, frameT, 0, hh);
  addBar(w + frameT, frameT, 0, -hh);
  addBar(frameT, h, -hw, 0);
  addBar(frameT, h, hw, 0);
  for (let i = 1; i < panels; i++) {
    const px = -hw + (w * i) / panels;
    addBar(mullionT, h - frameT, px, 0);
  }

  if (registry) {
    registry.layerRecords.push({
      layer,
      mesh: glass,
      material: glassMat,
      baseColor: glassMat.color.clone(),
      baseOpacity: 0.96,
      baseTransparent: true,
      baseDepthWrite: false,
      baseCastShadow: false,
    });
  }

  parent.add(group);
}

/**
 * Crisp Low Poly architectural door supporting front, left (-PI/2), and right (+PI/2) walls
 * in three authentic campus styles: 'cabin', 'villa' (optional red doormat), and 'lodge-glass'.
 */
export function addWoodenCabinDoor(
  parent: THREE.Object3D,
  w: number,
  h: number,
  x: number,
  baseY: number,
  z: number,
  registry?: ArchMaterialRegistry,
  layer: ArchLayerTag = 'lower-cabins',
  rotY = 0,
  style: 'cabin' | 'villa' | 'lodge-glass' = 'cabin',
  hasRedMat = false
) {
  const group = new THREE.Group();
  group.position.set(x, baseY + h * 0.5, z);
  group.rotation.y = rotY;

  const isLodgeGlass = style === 'lodge-glass';
  const isVilla = style === 'villa';
  const frameColor = isLodgeGlass ? 0x3b444f : 0xf4eee3;

  const panelMat = isLodgeGlass
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getWindowGlowTexture('sunset'),
        emissive: 0xe6952e,
        emissiveIntensity: 0.44,
        roughness: 0.24,
        metalness: 0.06,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        color: isVilla ? 0xe9e2d6 : 0x7b5d44,
        roughness: 0.86,
        metalness: 0.0,
        flatShading: true,
      });

  if (isLodgeGlass && registry) {
    registry.windowGlassMats.push(panelMat);
  }

  const panel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, h - 0.08, 0.04), panelMat);
  panel.position.z = 0.012;
  panel.renderOrder = 3;
  group.add(panel);

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.82,
    metalness: 0.0,
    flatShading: true,
  });
  const addBar = (bw: number, bh: number, bx: number, by: number, bd = 0.068) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), frameMat);
    bar.position.set(bx, by, bd * 0.45);
    bar.renderOrder = 4;
    group.add(bar);
    if (registry) {
      registry.layerRecords.push({
        layer,
        mesh: bar,
        material: frameMat,
        baseColor: new THREE.Color(frameColor),
        baseOpacity: 1,
        baseTransparent: false,
        baseDepthWrite: true,
        baseCastShadow: false,
      });
    }
  };
  const hw = w / 2;
  const hh = h / 2;
  const ft = 0.065;
  addBar(w + ft, ft, 0, hh);
  addBar(w + ft, ft, 0, -hh);
  addBar(ft, h, -hw, 0);
  addBar(ft, h, hw, 0);

  if (isLodgeGlass) {
    // Double glass lobby door center mullion + transom rail
    addBar(0.055, h - ft, 0, 0, 0.062);
    addBar(w - ft, 0.045, 0, hh * 0.45, 0.055);
  } else if (isVilla) {
    // Clean villa door brass knob
    const knob = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.14, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xb88c4a, roughness: 0.45, flatShading: true })
    );
    knob.position.set(hw * 0.56, -0.05, 0.055);
    group.add(knob);
  } else {
    // Cabin door subtle lattice crossbars
    addBar(w - ft, 0.032, 0, 0.14, 0.045);
    addBar(w - ft, 0.032, 0, -0.32, 0.045);
    addBar(0.032, h - ft, 0, 0, 0.045);
  }

  if (hasRedMat) {
    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, 0.03, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xb83830, roughness: 0.92, flatShading: true })
    );
    matMesh.position.set(0, -hh + 0.02, 0.34);
    matMesh.receiveShadow = true;
    group.add(matMesh);
  }

  if (registry) {
    registry.layerRecords.push({
      layer,
      mesh: panel,
      material: panelMat,
      baseColor: panelMat.color.clone(),
      baseOpacity: isLodgeGlass ? 0.96 : 1,
      baseTransparent: isLodgeGlass,
      baseDepthWrite: !isLodgeGlass,
      baseCastShadow: false,
    });
  }

  parent.add(group);
}

/**
 * Authentic OPEN-UNDERSIDE (floating stringer) wooden staircase beside the lower view cabins.
 * Completely transparent underneath so the lawn & Tier 2 stone retaining wall behind it stay 100% visible!
 */
export function addOpenWoodenStairs(
  parent: THREE.Object3D,
  xTop: number,
  xBot: number,
  yTop: number,
  yBot: number,
  z: number,
  width = 1.12,
  steps = 10,
  registry?: ArchMaterialRegistry
) {
  const dx = xBot - xTop;
  const dy = yBot - yTop;
  const runLen = Math.hypot(dx, dy);
  const pitch = Math.atan2(dy, dx);
  const midX = (xTop + xBot) * 0.5;
  const midY = (yTop + yBot) * 0.5;

  const woodFill = 0x99653a;
  const treadFill = 0xb57d4a;
  const railFill = 0x7d4e29;

  // Twin sloped open wooden side stringers (zero solid fill underneath!)
  for (const dz of [-width * 0.44, width * 0.44]) {
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(runLen + 0.16, 0.2, 0.1),
      new THREE.MeshStandardMaterial({
        color: woodFill,
        roughness: 0.86,
        flatShading: true,
      })
    );
    stringer.position.set(midX, midY - 0.06, z + dz);
    stringer.rotation.z = pitch;
    stringer.castShadow = true;
    stringer.receiveShadow = true;
    parent.add(stringer);
  }

  // Individual floating wooden stair treads (open gap between every tread!)
  const stepDx = dx / steps;
  const stepDy = dy / steps;
  const treadW = Math.abs(stepDx) * 0.92;
  for (let i = 0; i < steps; i++) {
    const sx = xTop + stepDx * (i + 0.5);
    const sy = yTop + stepDy * (i + 0.5);
    addDioramaBox(parent, treadW, 0.075, width, sx, sy, z, {
      fill: treadFill,
      edgeColor: 0x6b4322,
      edgeOpacity: 0.35,
      registry,
      layer: 'structures',
    });
  }

  // Slim twin vertical support posts ONLY near top landing so middle & lower underside remain completely open
  for (const dz of [-width * 0.42, width * 0.42]) {
    addDioramaBox(parent, 0.1, yTop - yBot, 0.1, xTop - Math.sign(dx) * 0.1, (yTop + yBot) * 0.5, z + dz, {
      fill: railFill,
      noEdges: true,
      registry,
      layer: 'structures',
    });
  }

  // Sloped 3D wooden handrails + balusters on both sides
  const railH = 0.78;
  for (const dz of [-width * 0.46, width * 0.46]) {
    const handrail = new THREE.Mesh(
      new THREE.BoxGeometry(runLen + 0.18, 0.065, 0.065),
      new THREE.MeshStandardMaterial({
        color: railFill,
        roughness: 0.86,
        flatShading: true,
      })
    );
    handrail.position.set(midX, midY + railH, z + dz);
    handrail.rotation.z = pitch;
    handrail.castShadow = true;
    parent.add(handrail);

    const midRail = handrail.clone();
    midRail.position.y = midY + railH * 0.52;
    parent.add(midRail);

    for (let p = 0; p <= 4; p++) {
      const t = p / 4;
      const px = xTop + dx * t;
      const py = yTop + dy * t;
      addDioramaBox(parent, 0.065, railH + 0.06, 0.065, px, py + railH * 0.5, z + dz, {
        fill: railFill,
        noEdges: true,
        registry,
        layer: 'structures',
      });
    }
  }
}

/**
 * Option B: Open-underside Side Deck stairs shifted east with a top connecting landing bridge
 * so the owner's right-side entrance door has a wide, completely unobstructed entry walkway!
 */
export function addOffsetOpenSideStairs(
  parent: THREE.Object3D,
  width: number,
  zTop: number,
  zBot: number,
  yTop: number,
  yBot: number,
  bridgeSpanX: number,
  steps = 10,
  registry?: ArchMaterialRegistry
) {
  const dz = zBot - zTop;
  const dy = yBot - yTop;
  const runLen = Math.hypot(dz, dy);
  const pitch = Math.atan2(dy, dz);
  const midZ = (zTop + zBot) * 0.5;
  const midY = (yTop + yBot) * 0.5;

  // 1. Top connecting bridge landing from Side Deck East edge (-bridgeSpanX) to stair top (0)
  const bridgeLen = bridgeSpanX + width * 0.5;
  addDioramaBox(parent, bridgeLen, 0.16, 1.12, -bridgeSpanX * 0.5, yTop - 0.06, zTop - 0.45, {
    fill: 0xd9d4ca,
    edgeColor: 0x736c62,
    edgeOpacity: 0.4,
    registry,
    layer: 'structures',
  });
  // Support legs on the outer east edge of the landing (zero blockage in front of the owner's door on the west!)
  for (const lz of [zTop - 0.92, zTop + 0.02]) {
    addDioramaBox(parent, 0.11, yTop - yBot, 0.11, width * 0.44, (yTop + yBot) * 0.5, lz, {
      fill: 0x6b7280,
      noEdges: true,
      registry,
      layer: 'structures',
    });
  }
  // Landing guardrail along back & outer edge
  addDioramaBox(parent, bridgeLen, 0.055, 0.055, -bridgeSpanX * 0.5, yTop + 0.72, zTop - 0.96, {
    fill: 0x996d43,
    noEdges: true,
    registry,
    layer: 'structures',
  });

  // 2. Open-underside sloped side stringers descending forward (+Z)
  for (const sx of [-width * 0.44, width * 0.44]) {
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.2, runLen + 0.14),
      new THREE.MeshStandardMaterial({
        color: 0x8f8a80,
        roughness: 0.88,
        flatShading: true,
      })
    );
    stringer.position.set(sx, midY - 0.06, midZ);
    stringer.rotation.x = -pitch;
    stringer.castShadow = true;
    stringer.receiveShadow = true;
    parent.add(stringer);
  }

  // 3. Individual floating stone-gray treads (open underside!)
  const stepDz = dz / steps;
  const stepDy = dy / steps;
  const treadD = Math.abs(stepDz) * 0.92;
  for (let i = 0; i < steps; i++) {
    const sz = zTop + stepDz * (i + 0.5);
    const sy = yTop + stepDy * (i + 0.5);
    addDioramaBox(parent, width, 0.075, treadD, 0, sy, sz, {
      fill: 0xded9cf,
      edgeColor: 0x736c62,
      edgeOpacity: 0.36,
      registry,
      layer: 'structures',
    });
  }

  // 4. Clean handrails along both sides of the descending open stairs
  const railH = 0.76;
  for (const sx of [-width * 0.46, width * 0.46]) {
    const handrail = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, runLen + 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x996d43,
        roughness: 0.86,
        flatShading: true,
      })
    );
    handrail.position.set(sx, midY + railH, midZ);
    handrail.rotation.x = -pitch;
    handrail.castShadow = true;
    parent.add(handrail);

    for (let p = 0; p <= 4; p++) {
      const t = p / 4;
      const pz = zTop + dz * t;
      const py = yTop + dy * t;
      addDioramaBox(parent, 0.055, railH + 0.04, 0.055, sx, py + railH * 0.5, pz, {
        fill: 0x996d43,
        noEdges: true,
        registry,
        layer: 'structures',
      });
    }
  }
}

/** Full-height panoramic sliding glass door */
export function addSlidingGlassDoor(
  parent: THREE.Object3D,
  w: number,
  h: number,
  x: number,
  baseY: number,
  z: number,
  panels = 2,
  registry?: ArchMaterialRegistry,
  layer: ArchLayerTag = 'structures'
) {
  addArchitecturalWindow(
    parent,
    w,
    h,
    x,
    baseY + h / 2,
    z,
    0,
    panels,
    registry,
    layer
  );
}

/** Clean architectural steel-beam skybridge */
export function addSkybridge(
  parent: THREE.Object3D,
  x: number,
  y: number,
  zFrom: number,
  zTo: number,
  width = 1.24,
  registry?: ArchMaterialRegistry
) {
  const len = Math.abs(zTo - zFrom);
  const cz = (zFrom + zTo) / 2;
  addDioramaBox(parent, width, 0.16, len, x, y, cz, {
    fill: 0xded9cf,
    edgeColor: 0x475569,
    edgeOpacity: 0.45,
    registry,
    layer: 'structures',
  });
  const railY = y + 0.76;
  const railMat = new THREE.LineBasicMaterial({
    color: 0x475569,
    transparent: true,
    opacity: 0.65,
  });
  for (const dx of [-width / 2 + 0.04, width / 2 - 0.04]) {
    parent.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(x + dx, y + 0.08, zFrom),
          new THREE.Vector3(x + dx, railY, zFrom),
          new THREE.Vector3(x + dx, railY, zTo),
          new THREE.Vector3(x + dx, y + 0.08, zTo),
        ]),
        railMat
      )
    );
  }
}

/**
 * Outdoor rear-right 3F steel staircase PERPENDICULAR (rotated 90° clockwise) to the N-S 3F skybridge:
 * Starts on a small raised platform built right beside the rear driveway on the East (+X) side,
 * climbs Westward (-X) up to the 3F skybridge landing, which then turns 90° South (+Z) into Main Lodge 3F.
 */
export function addRear3FPerpendicularStairs(
  parent: THREE.Object3D,
  landingX: number,
  landingZ: number,
  startX: number,
  startY: number,
  topY: number,
  drivewayEdgeZ: number,
  width = 1.12,
  steps = 7,
  registry?: ArchMaterialRegistry
) {
  const colMat = new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.85 });
  const railMat = new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.78 });

  // 1. Small platform built right beside the rear driveway (stair starting point)
  const platW = 1.55;
  const platMinZ = Math.min(drivewayEdgeZ, landingZ - width / 2);
  const platMaxZ = landingZ + width / 2;
  const platD = platMaxZ - platMinZ;
  const platCx = startX + platW / 2;
  const platCz = (platMinZ + platMaxZ) / 2;

  addDioramaBox(parent, platW, 0.16, platD, platCx, startY, platCz, {
    fill: 0xcfcfcb,
    edgeColor: 0x475569,
    edgeOpacity: 0.5,
    registry,
    layer: 'structures',
  });
  // Grounded steel support columns under the driveway-side platform
  for (const cx of [startX + 0.1, startX + platW - 0.1]) {
    for (const cz of [platMinZ + 0.12, platMaxZ - 0.12]) {
      parent.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(cx, -2.2, cz),
            new THREE.Vector3(cx, startY, cz),
          ]),
          colMat
        )
      );
    }
  }
  // Safety railing around East & South edges of the starting platform (leaving North side open to rear driveway)
  parent.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(startX + platW - 0.04, startY + 0.08, platMinZ + 0.05),
        new THREE.Vector3(startX + platW - 0.04, startY + 0.76, platMinZ + 0.05),
        new THREE.Vector3(startX + platW - 0.04, startY + 0.76, platMaxZ - 0.04),
        new THREE.Vector3(startX, startY + 0.76, platMaxZ - 0.04),
      ]),
      railMat
    )
  );

  // 2. Top 3F skybridge corner landing (where E->W stairs meet N->S 3F skybridge at 90°)
  const topLandW = 1.32;
  const topLandD = 1.24;
  addDioramaBox(parent, topLandW, 0.16, topLandD, landingX, topY, landingZ, {
    fill: 0xcfcfcb,
    edgeColor: 0x475569,
    edgeOpacity: 0.5,
    registry,
    layer: 'structures',
  });
  for (const cx of [landingX - topLandW / 2 + 0.08, landingX + topLandW / 2 - 0.08]) {
    parent.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(cx, -0.4, landingZ - topLandD / 2 + 0.08),
          new THREE.Vector3(cx, topY, landingZ - topLandD / 2 + 0.08),
        ]),
        colMat
      )
    );
  }
  // North & West corner railing on 3F top landing
  parent.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(landingX + topLandW / 2, topY + 0.76, landingZ - topLandD / 2 + 0.04),
        new THREE.Vector3(landingX - topLandW / 2 + 0.04, topY + 0.76, landingZ - topLandD / 2 + 0.04),
        new THREE.Vector3(landingX - topLandW / 2 + 0.04, topY + 0.76, landingZ + topLandD / 2),
      ]),
      railMat
    )
  );

  // 3. Perpendicular steel stair flight ascending East (+X) -> West (-X)
  const flightTopX = landingX + topLandW / 2;
  const dx = (flightTopX - startX) / steps;
  const dy = (topY - startY) / steps;

  for (const dz of [-width / 2, width / 2]) {
    parent.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(startX, startY, landingZ + dz),
          new THREE.Vector3(flightTopX, topY, landingZ + dz),
        ]),
        colMat
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(startX, startY + 0.76, landingZ + dz),
          new THREE.Vector3(flightTopX, topY + 0.76, landingZ + dz),
        ]),
        railMat
      )
    );
  }

  for (let i = 0; i < steps; i++) {
    const sx = startX + dx * (i + 0.5);
    const sy = startY + dy * (i + 0.5);
    addDioramaBox(parent, Math.abs(dx) * 0.86, 0.07, width - 0.08, sx, sy, landingZ, {
      fill: 0xcbd5e1,
      noEdges: true,
      registry,
      layer: 'structures',
    });
  }
}

/** Solid grounded retaining-wall or dark-timber staircase descending along local X */
export function addDescendingRetainingStairs(
  parent: THREE.Object3D,
  topX: number,
  botX: number,
  topY: number,
  botY: number,
  z: number,
  depth: number,
  steps: number,
  registry?: ArchMaterialRegistry,
  style: 'stone' | 'wood' = 'stone'
) {
  const dx = (botX - topX) / steps;
  const dy = (topY - botY) / steps;
  const stepW = Math.abs(dx);
  const anchorBot = botY - 0.35;
  const fillCol = style === 'wood' ? 0xc6935d : 0xe0dcd2;
  const edgeCol = style === 'wood' ? 0x8c633b : 0x8e8679;
  const railCol = style === 'wood' ? 0x996d43 : 0x566475;

  for (let i = 0; i < steps; i++) {
    const sx = topX + dx * (i + 0.5);
    const stepTop = topY - dy * i;
    const h = Math.max(0.15, stepTop - anchorBot);
    addDioramaBox(parent, stepW + 0.02, h, depth, sx, anchorBot + h / 2, z, {
      fill: fillCol,
      edgeColor: edgeCol,
      edgeOpacity: 0.38,
      registry,
      layer: 'structures',
    });
  }
  const railZ = z + depth / 2;
  parent.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(topX, topY + 0.72, railZ),
        new THREE.Vector3(botX, botY + 0.72, railZ),
      ]),
      new THREE.LineBasicMaterial({ color: railCol, transparent: true, opacity: 0.85 })
    )
  );
  if (style === 'wood') {
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const px = topX + (botX - topX) * t;
      const py = topY + (botY - topY) * t;
      parent.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(px, py, railZ),
            new THREE.Vector3(px, py + 0.72, railZ),
          ]),
          new THREE.LineBasicMaterial({ color: railCol, transparent: true, opacity: 0.8 })
        )
      );
    }
  }
}

/** Solid grounded forward-facing outdoor staircase descending along local +Z */
export function addForwardDescendingStairs(
  parent: THREE.Object3D,
  width: number,
  topZ: number,
  botZ: number,
  topY: number,
  botY: number,
  steps = 10,
  registry?: ArchMaterialRegistry
) {
  const anchorBot = botY - 0.35;
  const landingD = 0.55;
  const fullH = Math.max(0.2, topY - anchorBot);
  addDioramaBox(parent, width, fullH, landingD, 0, anchorBot + fullH / 2, topZ - landingD / 2, {
    fill: 0xd6d2c8,
    edgeColor: 0x7c7468,
    edgeOpacity: 0.32,
    registry,
    layer: 'structures',
  });

  const dz = (botZ - topZ) / steps;
  const dy = (topY - botY) / steps;
  const stepD = Math.abs(dz);
  for (let i = 0; i < steps; i++) {
    const sz = topZ + dz * (i + 0.5);
    const stepTop = topY - dy * i;
    const h = Math.max(0.15, stepTop - anchorBot);
    addDioramaBox(parent, width, h, stepD + 0.02, 0, anchorBot + h / 2, sz, {
      fill: 0xd6d2c8,
      edgeColor: 0x7c7468,
      edgeOpacity: 0.32,
      registry,
      layer: 'structures',
    });
  }

  const railMat = new THREE.LineBasicMaterial({ color: 0x623b20, transparent: true, opacity: 0.78 });
  for (const dx of [-width / 2, width / 2]) {
    parent.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(dx, topY + 0.68, topZ - landingD),
          new THREE.Vector3(dx, topY + 0.68, topZ),
          new THREE.Vector3(dx, botY + 0.68, botZ),
        ]),
        railMat
      )
    );
  }
}

/** Solid natural hillside stepped path rooted seamlessly into the smooth hillside */
export function addHillsideSlopeSteps(
  parent: THREE.Object3D,
  x: number,
  width: number,
  startZ: number,
  endZ: number,
  startY: number,
  endY: number,
  steps: number,
  baseBottomY = -3.4
) {
  const hw = (width + 0.34) / 2;
  const sideShape = new THREE.Shape();
  sideShape.moveTo(startZ, baseBottomY);
  sideShape.lineTo(startZ, startY);
  sideShape.lineTo(endZ, endY);
  sideShape.lineTo(endZ, baseBottomY);
  sideShape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: hw * 2,
    bevelEnabled: false,
  });
  wedgeGeo.rotateY(-Math.PI / 2);
  wedgeGeo.translate(x + hw, 0, 0);
  wedgeGeo.computeVertexNormals();

  const wedgeMat = new THREE.MeshStandardMaterial({
    color: 0xb8b3a8,
    roughness: 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
  wedgeMesh.castShadow = true;
  wedgeMesh.receiveShadow = true;
  parent.add(wedgeMesh);

  const run = Math.abs(endZ - startZ);
  const rise = endY - startY;
  const dz = (endZ - startZ) / steps;
  const dy = rise / steps;
  const treadD = Math.abs(dz) + 0.08;
  const treadH = Math.max(0.24, Math.abs(dy) + 0.08);

  const treadMat = new THREE.MeshStandardMaterial({
    color: 0xd8d3ca,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });
  const treadGeo = new THREE.BoxGeometry(width + 0.14, treadH, treadD);
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0x6b645a,
    transparent: true,
    opacity: 0.55,
  });
  const edgeGeo = new THREE.EdgesGeometry(treadGeo);

  for (let i = 0; i < steps; i++) {
    const sz = startZ + dz * (i + 0.5);
    const sy = startY + dy * (i + 1) - treadH * 0.5 + 0.04;
    const step = new THREE.Mesh(treadGeo, treadMat);
    step.position.set(x, sy, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    step.add(new THREE.LineSegments(edgeGeo, edgeMat));
    parent.add(step);
  }
  parent.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x + width / 2 + 0.1, startY + 0.64, startZ),
        new THREE.Vector3(x + width / 2 + 0.1, endY + 0.64, endZ),
      ]),
      new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.72 })
    )
  );
  // Suppress unused variable warning while keeping clean geometry math
  void run;
}

/** Tactile courtyard patio pad with stone pavers, warm wood picnic table, optional umbrella & dark-wood fence */
export function addTimberPatio(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  w: number,
  d: number,
  withFrontRail = true,
  registry?: ArchMaterialRegistry,
  umbrellaColor?: number
) {
  addDioramaBox(parent, w, 0.12, d, x, baseY + 0.05, z, {
    fill: 0xe5e1d8,
    edgeColor: 0xa8a193,
    edgeOpacity: 0.4,
    registry,
    layer: 'structures',
  });
  addDioramaBox(
    parent,
    Math.min(1.12, w * 0.4),
    0.42,
    Math.min(0.64, d * 0.4),
    x,
    baseY + 0.32,
    z,
    {
      fill: 0xa87449,
      edgeColor: 0x734c2c,
      edgeOpacity: 0.42,
      registry,
      layer: 'structures',
    }
  );
  if (umbrellaColor !== undefined) {
    addDeckUmbrellaTable(parent, x, baseY + 0.12, z, umbrellaColor, false, registry, 'structures');
  }
  if (withFrontRail) {
    const ry = baseY + 0.6;
    const hw = w / 2 - 0.06;
    const hd = d / 2 - 0.06;
    parent.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(x - hw, ry, z - hd),
          new THREE.Vector3(x - hw, ry, z + hd),
          new THREE.Vector3(x + hw, ry, z + hd),
          new THREE.Vector3(x + hw, ry, z - hd),
        ]),
        new THREE.LineBasicMaterial({ color: 0x865a38, transparent: true, opacity: 0.85 })
      )
    );
  }
}

/** Signature outdoor picnic table + teal/white parasol umbrella (seen on Grand Deck & patios in real photos) */
export function addDeckUmbrellaTable(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  canopyColor = 0x3f8f5c,
  includeTable = true,
  registry?: ArchMaterialRegistry,
  layer: ArchLayerTag = 'grand-deck-slab'
) {
  if (includeTable) {
    addDioramaBox(parent, 1.15, 0.44, 0.68, x, baseY + 0.22, z, {
      fill: 0x9e6d45,
      edgeColor: 0x6b4628,
      edgeOpacity: 0.4,
      registry,
      layer,
    });
  }
  // Pole
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b4e38, roughness: 0.85 });
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6),
    poleMat
  );
  pole.position.set(x, baseY + 0.72, z);
  parent.add(pole);

  // Crisp faceted Low Poly parasol canopy
  const canopyMat = new THREE.MeshStandardMaterial({
    color: canopyColor,
    roughness: 0.82,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.34, 8), canopyMat);
  canopy.position.set(x, baseY + 1.42, z);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  parent.add(canopy);

  if (registry) {
    registry.layerRecords.push(
      {
        layer,
        mesh: pole,
        material: poleMat,
        baseColor: poleMat.color.clone(),
        baseOpacity: 1,
        baseTransparent: false,
        baseDepthWrite: true,
        baseCastShadow: false,
      },
      {
        layer,
        mesh: canopy,
        material: canopyMat,
        baseColor: canopyMat.color.clone(),
        baseOpacity: 1,
        baseTransparent: false,
        baseDepthWrite: true,
        baseCastShadow: true,
      }
    );
  }
}

/** Crisp Low Poly cream-and-gray checkered outdoor tile texture for Grand & Side Viewing Decks */
export function createCheckeredTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cells = 8;
    const step = 128 / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f0ebe2' : '#bdb7ac';
        ctx.fillRect(c * step, r * step, step, step);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.3);
  return tex;
}

/** Authentic blue-and-white striped pyramid-canopy outdoor cooking tent (matching album_05.jpg) */
export function buildPyramidTentLocal(
  parent: THREE.Object3D,
  size = 2.1,
  registry?: ArchMaterialRegistry
) {
  const half = size / 2;
  const postMat = new THREE.LineBasicMaterial({ color: 0x4b5563, transparent: true, opacity: 0.85 });
  for (const px of [-half, half]) {
    for (const pz of [-half, half]) {
      parent.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(px, 0, pz),
            new THREE.Vector3(px, 1.55, pz),
          ]),
          postMat
        )
      );
    }
  }

  const tentCanvas = document.createElement('canvas');
  tentCanvas.width = 128;
  tentCanvas.height = 64;
  const ctx = tentCanvas.getContext('2d');
  if (ctx) {
    const stripes = 8;
    const sw = 128 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3872c4' : '#f7f9fc';
      ctx.fillRect(i * sw, 0, sw, 64);
    }
  }
  const tentTex = new THREE.CanvasTexture(tentCanvas);
  tentTex.colorSpace = THREE.SRGBColorSpace;

  const canopyGeo = new THREE.ConeGeometry(size * 0.78, 0.82, 4);
  canopyGeo.rotateY(Math.PI / 4);
  const canopyMesh = new THREE.Mesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({
      map: tentTex,
      roughness: 0.78,
      flatShading: true,
    })
  );
  canopyMesh.position.set(0, 1.94, 0);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  canopyMesh.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(canopyGeo),
      new THREE.LineBasicMaterial({ color: 0x1e3a6e, transparent: true, opacity: 0.45 })
    )
  );
  parent.add(canopyMesh);
  addDioramaBox(parent, 1.12, 0.44, 0.66, 0, 0.22, 0, {
    fill: 0x996438,
    edgeColor: 0x5c3a1f,
    edgeOpacity: 0.34,
    registry,
    layer: 'structures',
  });
}

/** Sculptural 3-tier faceted Low Poly alpine pine tree grounded cleanly into terrain */
export function addAlpineCedarTree(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  height = 5.0,
  radius = 1.25,
  registry?: ArchMaterialRegistry,
  colorHex = 0x3b6e35
) {
  const stemH = height * 0.28;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.16, stemH + 0.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c422e, roughness: 0.92, flatShading: true })
  );
  stem.position.set(x, baseY + stemH * 0.5 - 0.16, z);
  stem.castShadow = true;
  parent.add(stem);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.86,
    metalness: 0.0,
    flatShading: true,
  });
  if (registry) registry.treeCanopyMats.push(canopyMat);

  const rotBase = (x * 0.47 + z * 0.31) % (Math.PI * 2);

  // Bottom full pine tier
  const lowerCone = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.04, height * 0.38, 7), canopyMat);
  lowerCone.position.set(x, baseY + stemH + height * 0.15, z);
  lowerCone.rotation.y = rotBase;
  lowerCone.castShadow = true;
  lowerCone.receiveShadow = true;
  parent.add(lowerCone);

  // Middle fuller staggered pine tier
  const midCone = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.82, height * 0.36, 7), canopyMat);
  midCone.position.set(x, baseY + stemH + height * 0.38, z);
  midCone.rotation.y = rotBase + Math.PI / 7;
  midCone.castShadow = true;
  midCone.receiveShadow = true;
  parent.add(midCone);

  // Crisp pointed upper crown
  const topCone = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.56, height * 0.34, 7), canopyMat);
  topCone.position.set(x, baseY + stemH + height * 0.59, z);
  topCone.rotation.y = rotBase + (Math.PI * 2) / 7;
  topCone.castShadow = true;
  topCone.receiveShadow = true;
  parent.add(topCone);
}

/** Sculptural faceted Low Poly alpine broadleaf tree */
export function addAlpineBroadleafTree(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  height = 4.0,
  radius = 1.2,
  registry?: ArchMaterialRegistry,
  colorHex = 0x678f3e
) {
  const stemH = height * 0.48;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.13, stemH + 0.3, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4f39, roughness: 0.92, flatShading: true })
  );
  stem.position.set(x, baseY + stemH / 2 - 0.12, z);
  stem.castShadow = true;
  parent.add(stem);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
  });
  if (registry) registry.treeCanopyMats.push(canopyMat);

  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 1), canopyMat);
  crown.scale.set(1, 0.88, 1);
  crown.position.set(x, baseY + stemH + radius * 0.62, z);
  crown.castShadow = true;
  crown.receiveShadow = true;
  parent.add(crown);
}

/** U-shaped switchback interior staircase for each story of the Main Lodge */
export function addSwitchbackStaircase(
  parent: THREE.Object3D,
  centerX: number,
  totalW: number,
  baseY: number,
  floorH: number,
  frontZ: number,
  backZ: number,
  registry?: ArchMaterialRegistry,
  layer: ArchLayerTag = 'lodge-1F'
) {
  const flightW = totalW * 0.44;
  const leftX = centerX - totalW * 0.25;
  const rightX = centerX + totalW * 0.25;
  const midY = baseY + floorH * 0.5;
  const landingD = 0.65;
  const runStartZ = frontZ - 0.15;
  const runEndZ = backZ + landingD;
  const halfSteps = 5;
  const stepH = (floorH * 0.5) / halfSteps;
  const stepD = Math.abs(runStartZ - runEndZ) / halfSteps;

  for (let i = 0; i < halfSteps; i++) {
    addDioramaBox(parent, flightW, stepH * 0.48, stepD, rightX, baseY + stepH * (i + 0.5), runStartZ - stepD * (i + 0.5), {
      fill: 0xe2ddd4,
      noEdges: true,
      castShadow: false,
      registry,
      layer,
    });
  }
  addDioramaBox(parent, totalW, 0.09, landingD, centerX, midY, backZ + landingD / 2, {
    fill: 0xd8d2c7,
    noEdges: true,
    castShadow: false,
    registry,
    layer,
  });
  for (let i = 0; i < halfSteps; i++) {
    addDioramaBox(parent, flightW, stepH * 0.48, stepD, leftX, midY + stepH * (i + 0.5), runEndZ + stepD * (i + 0.5), {
      fill: 0xe2ddd4,
      noEdges: true,
      castShadow: false,
      registry,
      layer,
    });
  }
}

/** Creates a serene sunlit alpine sky gradient texture for the 3D scene background */
export function createAlpineSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#cfe2ec');
    grad.addColorStop(0.45, '#e5eff3');
    grad.addColorStop(0.72, '#f2f4f0');
    grad.addColorStop(1.0, '#ebe8e0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
