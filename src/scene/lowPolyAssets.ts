import * as THREE from 'three';

/**
 * Low Poly 3D Diorama Assets & Environment Builders (步道版 1 質感精修｜融合空拍實景)
 *
 * Pure procedural Three.js flat-shaded geometric assets & crisp CanvasTextures:
 * - Golden-sunset & crisp-morning alpine sky textures
 * - 2-layer continuous sculpted Low Poly Lalashan mountain ridges (flat-shaded)
 * - Procedural wood-plank cabin siding, warm-glow / morning window glass, roof tiles & striped deck
 * - Faceted stone-masonry retaining walls & terrain-hugging 3D stepping-stone walkways
 * - Glowing yellow globe garden lamp posts with soft AdditiveBlending radial glow halos
 * - Miniature Low Poly parked cars, ornamental garden bushes & accent rocks
 */

export type TimeOfDayMode = 'sunset' | 'morning';

/** Procedural alpine sky gradient texture matching Golden Sunset (image.png) or Crisp Morning */
export function createLowPolySkyTexture(mode: TimeOfDayMode): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (mode === 'sunset') {
      grad.addColorStop(0.0, '#7AAFD4');
      grad.addColorStop(0.24, '#B5D3E4');
      grad.addColorStop(0.46, '#EFE0C6');
      grad.addColorStop(0.68, '#FBDAA8');
      grad.addColorStop(1.0, '#F4C48B');
    } else {
      grad.addColorStop(0.0, '#6AB0E4');
      grad.addColorStop(0.34, '#A6D3F4');
      grad.addColorStop(0.66, '#DAEBF8');
      grad.addColorStop(1.0, '#EEF5FA');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural crisp Low Poly stone-masonry retaining wall texture */
let cachedRetainingStoneTex: THREE.CanvasTexture | null = null;
export function getStoneRetainingWallTexture(): THREE.CanvasTexture {
  if (cachedRetainingStoneTex) return cachedRetainingStoneTex;
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5e584f';
    ctx.fillRect(0, 0, w, h);

    const rows = 5;
    const rowH = h / rows;
    const palette = ['#b8b0a3', '#a39b8d', '#c5beb2', '#958d80', '#aea698'];
    for (let r = 0; r < rows; r++) {
      let x = r % 2 === 0 ? 0 : -18;
      let idx = r * 7;
      while (x < w) {
        const bw = 28 + ((idx * 17) % 24);
        ctx.fillStyle = palette[(idx + r) % palette.length];
        ctx.fillRect(x + 2, r * rowH + 2, bw - 3, rowH - 3);
        ctx.fillStyle = 'rgba(255,248,236,0.24)';
        ctx.fillRect(x + 2, r * rowH + 2, bw - 3, 2);
        x += bw;
        idx++;
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  cachedRetainingStoneTex = tex;
  return tex;
}

/** Procedural warm honey-cedar horizontal wood plank cladding texture for wooden cabins */
let cachedWoodPlankTex: THREE.CanvasTexture | null = null;
export function getWoodPlankWallTexture(): THREE.CanvasTexture {
  if (cachedWoodPlankTex) return cachedWoodPlankTex;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const planks = 10;
    const ph = h / planks;
    const shades = ['#f6f2eb', '#eee7dc', '#faf6ef', '#e7dfd2', '#f2ece2'];
    for (let i = 0; i < planks; i++) {
      // Neutral light-gray variation so meshStandardMaterial.color tints it cleanly to any honey-cedar tone
      ctx.fillStyle = shades[i % shades.length];
      ctx.fillRect(0, i * ph, w, ph);
      // Subtle top bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, i * ph + 1, w, 2);
      // Crisp horizontal groove seam between wood planks
      ctx.fillStyle = 'rgba(72,44,18,0.32)';
      ctx.fillRect(0, (i + 1) * ph - 2.2, w, 2.2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.35);
  cachedWoodPlankTex = tex;
  return tex;
}

/** Procedural window glass gradient texture: glowing warm interior (sunset) or crisp sky reflection (morning) */
let cachedSunsetWinTex: THREE.CanvasTexture | null = null;
let cachedMorningWinTex: THREE.CanvasTexture | null = null;
export function getWindowGlowTexture(mode: TimeOfDayMode): THREE.CanvasTexture {
  if (mode === 'sunset' && cachedSunsetWinTex) return cachedSunsetWinTex;
  if (mode === 'morning' && cachedMorningWinTex) return cachedMorningWinTex;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    if (mode === 'sunset') {
      // Rich interior golden-amber warmth: deeper warm amber near ceiling, glowing honey-gold below
      grad.addColorStop(0.0, '#c97828');
      grad.addColorStop(0.38, '#eeab46');
      grad.addColorStop(0.76, '#ffd878');
      grad.addColorStop(1.0, '#fff0b2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      // Subtle warm interior light sheen
      ctx.fillStyle = 'rgba(255, 250, 224, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, 128);
      ctx.lineTo(128, 56);
      ctx.lineTo(128, 128);
      ctx.closePath();
      ctx.fill();
    } else {
      // Crisp alpine morning sky glass reflection
      grad.addColorStop(0.0, '#5a88ad');
      grad.addColorStop(0.45, '#89b7d6');
      grad.addColorStop(1.0, '#c8e3f2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      // Clean architectural diagonal sky glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(48, 0);
      ctx.lineTo(10, 128);
      ctx.lineTo(0, 128);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(64, 0);
      ctx.lineTo(84, 0);
      ctx.lineTo(44, 128);
      ctx.lineTo(24, 128);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (mode === 'sunset') cachedSunsetWinTex = tex;
  else cachedMorningWinTex = tex;
  return tex;
}

/** Procedural crisp roof-tile ribbing texture for the Villa's slate-blue pitched roof (matching image_2.png) */
let cachedRoofTileTex: THREE.CanvasTexture | null = null;
export function getRoofTileTexture(): THREE.CanvasTexture {
  if (cachedRoofTileTex) return cachedRoofTileTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e5eaef';
    ctx.fillRect(0, 0, 256, 128);
    const ribs = 16;
    const rw = 256 / ribs;
    for (let i = 0; i < ribs; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(25,35,50,0.14)';
      ctx.fillRect(i * rw, 0, rw, 128);
      ctx.fillStyle = 'rgba(20,30,45,0.22)';
      ctx.fillRect(i * rw, 0, 1.5, 128);
    }
    for (let r = 1; r < 6; r++) {
      ctx.fillStyle = 'rgba(20,30,45,0.15)';
      ctx.fillRect(0, (r * 128) / 6, 256, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.5);
  cachedRoofTileTex = tex;
  return tex;
}

/** Procedural horizontal white-and-slate striped floor texture for Grand Viewing Deck (matching image_2.png) */
export function createStripedDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bands = 10;
    const bh = 256 / bands;
    for (let r = 0; r < bands; r++) {
      ctx.fillStyle = r % 2 === 0 ? '#f1ede5' : '#69717a';
      ctx.fillRect(0, r * bh, 256, bh);
      // Subtle tile joint highlight
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(0, r * bh, 256, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

/** Procedural warm tiled rooftop deck texture for Main Lodge roof (matching image_2.png) */
let cachedRooftopTileTex: THREE.CanvasTexture | null = null;
export function getRooftopTileTexture(): THREE.CanvasTexture {
  if (cachedRooftopTileTex) return cachedRooftopTileTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ddd3c3';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(130, 114, 96, 0.28)';
    ctx.lineWidth = 2;
    const step = 32;
    for (let i = 0; i <= 128; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  cachedRooftopTileTex = tex;
  return tex;
}

/** Soft radial golden glow sprite texture for signature yellow globe garden lamps */
let cachedLampHaloTex: THREE.CanvasTexture | null = null;
export function getLampHaloTexture(): THREE.CanvasTexture {
  if (cachedLampHaloTex) return cachedLampHaloTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0.0, 'rgba(255, 245, 190, 0.95)');
    grad.addColorStop(0.28, 'rgba(255, 210, 96, 0.58)');
    grad.addColorStop(0.65, 'rgba(255, 174, 52, 0.16)');
    grad.addColorStop(1.0, 'rgba(255, 160, 30, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedLampHaloTex = tex;
  return tex;
}

/**
 * Authentic dark walnut-brown wooden entrance signboard texture matching real aerial photos
 * (deep walnut plank backing, left white-framed mountain logo emblem, crisp white lettering & warm gold subtitle).
 */
export function createEntranceSignTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 224;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich dark walnut-mahogany wood plank base
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#623a21');
    grad.addColorStop(0.5, '#53301b');
    grad.addColorStop(1.0, '#442514');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal wood grain planks
    for (let i = 1; i < 6; i++) {
      ctx.fillStyle = 'rgba(28, 14, 6, 0.28)';
      ctx.fillRect(0, (h * i) / 6, w, 2);
      ctx.fillStyle = 'rgba(255, 224, 185, 0.06)';
      ctx.fillRect(0, (h * i) / 6 + 2, w, 2);
    }

    // Crisp outer carved border inset
    ctx.strokeStyle = 'rgba(235, 206, 165, 0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Left white-framed emblem badge (matching aerial photo)
    const bx = 34;
    const by = 44;
    const bw = 92;
    const bh = 112;
    ctx.fillStyle = '#f8f4ec';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#d4aa6a';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx, by, bw, bh);

    // Stylized Lalashan mountain & pine emblem inside badge
    ctx.fillStyle = '#2d5c46';
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + bh - 24);
    ctx.lineTo(bx + 40, by + 32);
    ctx.lineTo(bx + 64, by + bh - 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4f855e';
    ctx.beginPath();
    ctx.moveTo(bx + 40, by + bh - 24);
    ctx.lineTo(bx + 62, by + 48);
    ctx.lineTo(bx + bw - 10, by + bh - 24);
    ctx.closePath();
    ctx.fill();
    // Golden sunset disc inside badge
    ctx.fillStyle = '#e8a23c';
    ctx.beginPath();
    ctx.arc(bx + 66, by + 30, 10, 0, Math.PI * 2);
    ctx.fill();

    // Crisp white main title lettering (sized to fit all 8 chars cleanly inside carved border)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 39px "Noto Sans TC", "PingFang TC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('侑德園・侑德心悅', 142, 86);

    // Warm golden subtitle & location accent
    ctx.fillStyle = '#f3c677';
    ctx.font = 'bold 22px "Noto Sans TC", "PingFang TC", sans-serif';
    ctx.fillText('拉拉山景觀民宿  LALASHAN', 144, 144);

    // Bottom subtle gold divider line
    ctx.fillStyle = 'rgba(243, 198, 119, 0.55)';
    ctx.fillRect(144, 172, 330, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a seamless, continuous curved & slope-following Low Poly stone-masonry retaining wall
 * with an overhanging stone cap (zero segment seams, zero Z-fighting on curves or slopes).
 */
export function addStoneRetainingWall(
  parent: THREE.Object3D,
  points: Array<[number, number]>,
  topYFn: (x: number, z: number) => number,
  height: number | ((x: number, z: number) => number) = 1.65,
  thickness = 0.44
): THREE.Group {
  const group = new THREE.Group();
  if (points.length < 2) {
    parent.add(group);
    return group;
  }

  const getH = typeof height === 'function' ? height : () => height;
  const halfT = thickness * 0.5;
  const capHalfT = halfT + 0.055;
  const capH = 0.12;

  const samples = points.map(([x, z]) => {
    const topY = topYFn(x, z);
    const h = Math.max(0.6, getH(x, z));
    return { x, z, topY, botY: topY - h, h };
  });

  // Compute smooth mitered horizontal normals at each vertex
  const normals: Array<[number, number]> = [];
  const cumLen: number[] = [0];
  for (let i = 0; i < samples.length; i++) {
    if (i > 0) {
      cumLen.push(
        cumLen[i - 1] +
          Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z)
      );
    }
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    // Perpendicular in XZ plane
    normals.push([-tz / len, tx / len]);
  }

  const buildRibbonMesh = (
    ht: number,
    yTopOffset: number,
    yBotFn: (s: (typeof samples)[number]) => number,
    mat: THREE.Material,
    uvScaleX: number,
    uvScaleY: number
  ) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];

    const addQuadFace = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
      d: [number, number, number],
      u0: number,
      u1: number,
      v0: number,
      v1: number
    ) => {
      const base = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    };

    for (let i = 0; i < samples.length - 1; i++) {
      const s0 = samples[i];
      const s1 = samples[i + 1];
      const [nx0, nz0] = normals[i];
      const [nx1, nz1] = normals[i + 1];

      const u0 = cumLen[i] * uvScaleX;
      const u1 = cumLen[i + 1] * uvScaleX;
      const t0 = s0.topY + yTopOffset;
      const t1 = s1.topY + yTopOffset;
      const b0 = yBotFn(s0);
      const b1 = yBotFn(s1);
      const vSpan = Math.max(0.4, ((t0 - b0 + (t1 - b1)) * 0.5) * uvScaleY);

      const ft0: [number, number, number] = [s0.x + nx0 * ht, t0, s0.z + nz0 * ht];
      const ft1: [number, number, number] = [s1.x + nx1 * ht, t1, s1.z + nz1 * ht];
      const fb0: [number, number, number] = [s0.x + nx0 * ht, b0, s0.z + nz0 * ht];
      const fb1: [number, number, number] = [s1.x + nx1 * ht, b1, s1.z + nz1 * ht];

      const bt0: [number, number, number] = [s0.x - nx0 * ht, t0, s0.z - nz0 * ht];
      const bt1: [number, number, number] = [s1.x - nx1 * ht, t1, s1.z - nz1 * ht];
      const bb0: [number, number, number] = [s0.x - nx0 * ht, b0, s0.z - nz0 * ht];
      const bb1: [number, number, number] = [s1.x - nx1 * ht, b1, s1.z - nz1 * ht];

      // Front face (+normal)
      addQuadFace(ft0, ft1, fb1, fb0, u0, u1, 0, vSpan);
      // Back face (-normal)
      addQuadFace(bt1, bt0, bb0, bb1, u0, u1, 0, vSpan);
      // Top face
      addQuadFace(bt0, bt1, ft1, ft0, u0, u1, 0, 0.35);

      if (i === 0) {
        addQuadFace(bt0, ft0, fb0, bb0, 0, 0.35, 0, vSpan);
      }
      if (i === samples.length - 2) {
        addQuadFace(ft1, bt1, bb1, fb1, 0, 0.35, 0, vSpan);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const wallTex = getStoneRetainingWallTexture().clone();
  wallTex.needsUpdate = true;
  wallTex.repeat.set(1, 1);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xc9c2b5,
    roughness: 0.88,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  group.add(buildRibbonMesh(halfT, 0, (s) => s.botY, wallMat, 0.32, 0.48));
  group.add(buildRibbonMesh(capHalfT, capH * 0.72, (s) => s.topY - capH * 0.28, capMat, 0.2, 0.2));

  parent.add(group);
  return group;
}

/**
 * Places terrain-hugging 3D stepping-stone pavers cleanly along any curved campus walkway.
 */
export function addSteppingStonePath(
  parent: THREE.Object3D,
  waypoints: Array<[number, number]>,
  getHeight: (x: number, z: number) => number,
  opts: {
    stepSpacing?: number;
    stoneW?: number;
    stoneD?: number;
    color?: number;
    yLift?: number;
  } = {}
): THREE.Group {
  const {
    stepSpacing = 0.88,
    stoneW = 0.62,
    stoneD = 0.44,
    color = 0xe3ded2,
    yLift = 0.045,
  } = opts;

  const group = new THREE.Group();
  const curvePts = waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const totalLen = curve.getLength();
  const count = Math.max(2, Math.floor(totalLen / stepSpacing));

  const stoneGeo = new THREE.BoxGeometry(stoneW, 0.09, stoneD);
  const stoneMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const wy = getHeight(p.x, p.z);
    const paver = new THREE.Mesh(stoneGeo, stoneMat);
    paver.position.set(p.x, wy + yLift, p.z);
    paver.rotation.y = Math.atan2(tan.x, tan.z);
    paver.receiveShadow = true;
    paver.castShadow = false;
    paver.renderOrder = 2;
    group.add(paver);
  }

  parent.add(group);
  return group;
}

/**
 * Signature Lalashan glowing yellow globe garden lamp post (黃球庭園燈柱)
 * with soft AdditiveBlending glow halo sprite (glows warmly in sunset, dims softly in morning).
 */
export function addYellowGlobeLamp(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  postH = 0.85,
  lampGlowMats?: THREE.MeshStandardMaterial[],
  lampHaloMats?: THREE.SpriteMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.042, postH, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a3b2e, roughness: 0.85, flatShading: true })
  );
  post.position.y = postH * 0.5;
  post.castShadow = true;
  g.add(post);

  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xffe47a,
    emissive: 0xffb824,
    emissiveIntensity: 1.6,
    roughness: 0.22,
    metalness: 0.0,
    flatShading: true,
  });
  if (lampGlowMats) lampGlowMats.push(globeMat);

  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.145, 1), globeMat);
  globe.position.y = postH + 0.1;
  g.add(globe);

  // Soft warm radial glow halo sprite (zero-overhead cinema glow)
  const haloMat = new THREE.SpriteMaterial({
    map: getLampHaloTexture(),
    color: 0xffd260,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  if (lampHaloMats) lampHaloMats.push(haloMat);

  const halo = new THREE.Sprite(haloMat);
  halo.position.y = postH + 0.1;
  halo.scale.set(1.05, 1.05, 1);
  halo.renderOrder = 6;
  g.add(halo);

  parent.add(g);
  return g;
}

/** Cute miniature faceted Low Poly parked car for the 3 campus parking lots */
export function addLowPolyCar(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
  bodyColor: number
): THREE.Group {
  const car = new THREE.Group();
  car.position.set(x, baseY, z);
  car.rotation.y = rotY;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.56,
    metalness: 0.08,
    flatShading: true,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf3,
    roughness: 0.32,
    metalness: 0.1,
    flatShading: true,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x2e333b,
    roughness: 0.9,
    flatShading: true,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 1.62), bodyMat);
  chassis.position.y = 0.29;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  car.add(chassis);

  const top = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.28, 0.86), cabinMat);
  top.position.set(0, 0.58, -0.06);
  top.castShadow = true;
  car.add(top);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.84), bodyMat);
  roofCap.position.set(0, 0.72, -0.06);
  car.add(roofCap);

  const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.41, 0.41]) {
    for (const wz of [-0.48, 0.48]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.14, wz);
      car.add(w);
    }
  }

  parent.add(car);
  return car;
}

/** Cute faceted Low Poly ornamental garden bush along walkways & cabin lawns */
export function addLowPolyBush(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  radius = 0.42,
  colorHex = 0x5c8a44
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(radius, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
    })
  );
  mesh.scale.set(1.15, 0.78, 1.05);
  mesh.position.set(x, baseY + radius * 0.55, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Small faceted Low Poly accent rock for sandy foreground & garden slope */
export function addLowPolyRock(
  parent: THREE.Object3D,
  x: number,
  baseY: number,
  z: number,
  radius = 0.32,
  colorHex = 0xa99e8e
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(radius, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    })
  );
  mesh.scale.set(1.3, 0.55, 1.0);
  mesh.rotation.set(0.15, x * 0.7 + z * 0.4, 0.08);
  mesh.position.set(x, baseY + radius * 0.24, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Helper: Builds a continuous faceted Low Poly mountain ridge strip
 * with deterministic multi-peak alpine ridgeline profile so directional sunset light
 * sculpts sharp golden-lit & warm-shaded triangular facets (matching image.png).
 */
function buildFacetedMountainRidge(
  width: number,
  depth: number,
  segX: number,
  segZ: number,
  zCenter: number,
  baseY: number,
  heightFn: (x: number) => number,
  material: THREE.MeshStandardMaterial
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    // Ridge spine peaks along the middle of the strip (lz = 0), sloping sharply down front & back
    const normZ = Math.abs(lz) / (depth * 0.5); // 0 at spine, 1 at skirt
    const ridgeMask = Math.max(0, 1 - normZ * normZ * 0.92);

    // Deterministic organic Low Poly facet variation so triangles look sculpted, not robotic
    const jitterX = Math.sin(lx * 0.37 + lz * 0.51) * 1.4;
    const jitterZ = Math.cos(lx * 0.29 - lz * 0.43) * 1.1;
    const wx = lx + jitterX;
    const wz = lz + jitterZ;

    const spineH = heightFn(wx);
    const facetRipple =
      (Math.sin(wx * 0.14 + wz * 0.23) * 1.6 + Math.cos(wx * 0.26 - wz * 0.18) * 1.1) *
      ridgeMask;

    const y = baseY + spineH * ridgeMask + facetRipple;
    pos.setXYZ(i, wx, y, zCenter + wz);
  }

  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  return mesh;
}

/**
 * 2-layer continuous sculpted Low Poly Lalashan mountain range sitting far north
 * behind the campus (prominent golden sunlit west-center summit + atmospheric rear ridge,
 * matching image.png's iconic skyline).
 */
export function createDistantMountainRange(): {
  group: THREE.Group;
  frontPeakMat: THREE.MeshStandardMaterial;
  farPeakMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const frontPeakMat = new THREE.MeshStandardMaterial({
    color: 0xe2b67c,
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true,
  });
  const farPeakMat = new THREE.MeshStandardMaterial({
    color: 0xbba996,
    roughness: 0.98,
    metalness: 0.0,
    flatShading: true,
  });

  // Front Lalashan main ridge: iconic sunlit peak left-of-center (x ≈ -28), dipping behind Main Lodge,
  // opening a crisp 20% sunset sky band above the summits (matching image.png skyline proportions)
  const frontRidge = buildFacetedMountainRidge(
    230,
    28,
    32,
    5,
    -66,
    -7.0,
    (x) => {
      const peakWestMain = 22.8 * Math.exp(-Math.pow((x + 28) / 21, 2));
      const peakFarWest = 15.5 * Math.exp(-Math.pow((x + 68) / 22, 2));
      const peakCenterLow = 11.2 * Math.exp(-Math.pow((x - 10) / 24, 2));
      const peakEast = 14.8 * Math.exp(-Math.pow((x - 46) / 25, 2));
      const peakFarEast = 13.0 * Math.exp(-Math.pow((x - 84) / 24, 2));
      return Math.max(5.5, peakWestMain + peakFarWest * 0.7 + peakCenterLow * 0.72 + peakEast * 0.8 + peakFarEast * 0.65);
    },
    frontPeakMat
  );
  group.add(frontRidge);

  // Far atmospheric ridge peeking cleanly through the saddles behind Main Lodge & right flank
  const farRidge = buildFacetedMountainRidge(
    275,
    32,
    28,
    4,
    -92,
    -6.5,
    (x) => {
      const p1 = 19.5 * Math.exp(-Math.pow((x + 56) / 26, 2));
      const p2 = 16.5 * Math.exp(-Math.pow((x + 2) / 25, 2));
      const p3 = 18.0 * Math.exp(-Math.pow((x - 36) / 25, 2));
      const p4 = 16.5 * Math.exp(-Math.pow((x - 78) / 28, 2));
      return Math.max(7.5, p1 + p2 * 0.88 + p3 * 0.88 + p4 * 0.82);
    },
    farPeakMat
  );
  group.add(farRidge);

  return { group, frontPeakMat, farPeakMat };
}
