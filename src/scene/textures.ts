import * as THREE from 'three';

export interface ProceduralMapBundle {
  map?: THREE.Texture;
  roughnessMap?: THREE.Texture;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function clampAniso(maxAniso: number): number {
  return Math.min(8, Math.max(1, Math.floor(maxAniso || 1)));
}

function makeFallbackTexture(colorSpace: THREE.ColorSpace): THREE.Texture {
  const data = new Uint8Array([240, 240, 240, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createMeadowTexture(maxAniso = 1): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(104729);

  ctx.fillStyle = '#5D8548';
  ctx.fillRect(0, 0, size, size);

  // Soft painterly sunlit & shaded turf washes (no polka-dot speckles)
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 12 + rand() * 36;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(123, 159, 92, 0.16)' : 'rgba(72, 108, 56, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle hand-brushed clover & grass strokes
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 3 + rand() * 5;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(138, 174, 102, 0.24)' : 'rgba(68, 102, 52, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 2.5, y - len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = clampAniso(maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createMeadowMacroTexture(maxAniso = 1): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(8191);

  ctx.fillStyle = '#E6E4DC';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 54;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (rand() > 0.45) {
      grad.addColorStop(0, 'rgba(245, 238, 218, 0.20)');
      grad.addColorStop(1, 'rgba(245, 238, 218, 0)');
    } else {
      grad.addColorStop(0, 'rgba(164, 178, 158, 0.18)');
      grad.addColorStop(1, 'rgba(164, 178, 158, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = clampAniso(maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createCobblestoneTexture(maxAniso = 1): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(424242);

  // Warm stone mortar base (calibrated for ACESFilmicToneMapping)
  ctx.fillStyle = '#736556';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 10;
  const cellH = size / rows;
  const cellW = size / cols;
  const stonePalette = ['#9C8B74', '#8E7D67', '#AE9D85', '#A5947D', '#B9A88F'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + (rand() - 0.5) * 4;
      const y = r * cellH + (rand() - 0.5) * 3;
      const w = cellW - 5 - rand() * 3;
      const h = cellH - 5 - rand() * 3;
      const rad = 6;
      const sx = x + 2.5;
      const sy = y + 2.5;

      ctx.fillStyle = stonePalette[Math.floor(rand() * stonePalette.length)];
      ctx.beginPath();
      ctx.roundRect(sx, sy, w, h, rad);
      ctx.fill();

      // Subtle top highlight & bottom bevel
      ctx.strokeStyle = 'rgba(241, 232, 217, 0.30)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(62, 52, 44, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx + rad, sy + h);
      ctx.lineTo(sx + w - rad, sy + h);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = clampAniso(maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createRoofShingleTexture(
  baseHex: string,
  highlightHex: string,
  maxAniso = 1,
): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(baseHex.length * 997 + 31);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + shift;
      const y = r * rowH;
      ctx.fillStyle = rand() > 0.5 ? highlightHex : baseHex;
      ctx.globalAlpha = 0.25 + rand() * 0.25;
      ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 3);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(45, 36, 30, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y + rowH - 1);
      ctx.lineTo(x + colW, y + rowH - 1);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = clampAniso(maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.NoColorSpace);
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, size * 0.06, c, c, size * 0.48);
  grad.addColorStop(0, 'rgba(45, 36, 30, 0.85)');
  grad.addColorStop(0.55, 'rgba(45, 36, 30, 0.36)');
  grad.addColorStop(1, 'rgba(45, 36, 30, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createFootstepDustTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const size = 64;
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 2, c, c, size * 0.46);
  grad.addColorStop(0, 'rgba(248, 240, 224, 0.92)');
  grad.addColorStop(0.55, 'rgba(235, 222, 198, 0.45)');
  grad.addColorStop(1, 'rgba(235, 222, 198, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createOrchardSignTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const w = 256;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#F1E4CD';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#6B4834';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#2D241E';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('FERN HOLLOW', w / 2, 54);
  ctx.font = '600 17px Georgia, serif';
  ctx.fillStyle = '#C86446';
  ctx.fillText('ORCHARD', w / 2, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createLanternGlowTexture(bands = 4): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.SRGBColorSpace);
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#FFD478');
  grad.addColorStop(0.45, '#FFF3C4');
  grad.addColorStop(1, '#E89B35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const count = Math.max(1, Math.round(bands));
  ctx.strokeStyle = 'rgba(130, 82, 34, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 1; i < count; i++) {
    const x = (i / count) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createNoiseRoughnessTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeFallbackTexture(THREE.NoColorSpace);
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(1337);
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(195 + rand() * 55);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodGrainMaps(tone: 'light' | 'dark'): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 256;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = mulberry32(tone === 'light' ? 201 : 202);

  actx.fillStyle = '#F7F4EE';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#D8D8D8';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const shade = tone === 'light' ? 236 + Math.floor(rand() * 18) : 226 + Math.floor(rand() * 24);
    actx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
    actx.fillRect(0, y, size, 2);

    const rVal = Math.floor(190 + rand() * 55);
    rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rctx.fillRect(0, y, size, 2);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createPlasterToothMaps(): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 256;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = mulberry32(309);

  actx.fillStyle = '#FAF8F4';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#E0E0E0';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 450; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 10;
    const v = Math.floor(242 + rand() * 13);
    actx.fillStyle = `rgba(${v},${v},${v - 2},0.35)`;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();

    const rv = Math.floor(205 + rand() * 45);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.4)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createStoneCourseMaps(style: 'cobble' | 'ashlar' = 'cobble'): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 256;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = mulberry32(style === 'cobble' ? 511 : 512);

  actx.fillStyle = '#E2DFDA';
  actx.fillRect(0, 0, size, size);
  // Rough mortar
  rctx.fillStyle = '#F5F5F5';
  rctx.fillRect(0, 0, size, size);

  const courses = 5;
  const cell = size / courses;
  for (let r = 0; r < courses; r++) {
    const shift = (r % 2) * (cell * 0.5);
    for (let c = -1; c <= courses; c++) {
      const x = c * cell + shift + 2;
      const y = r * cell + 2;
      const av = Math.floor(238 + rand() * 16);
      actx.fillStyle = `rgb(${av},${av - 1},${av - 3})`;
      actx.fillRect(x, y, cell - 4, cell - 4);

      // Smoother stone faces relative to mortar
      const rv = Math.floor(175 + rand() * 35);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, cell - 4, cell - 4);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createFabricAlbedoMaps(): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 128;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);

  actx.fillStyle = '#F7F5F0';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#D6D6D6';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 4) {
    actx.fillStyle = 'rgba(228, 224, 218, 0.35)';
    actx.fillRect(i, 0, 1, size);
    actx.fillRect(0, i, size, 1);
    rctx.fillStyle = 'rgba(242, 242, 242, 0.45)';
    rctx.fillRect(i, 0, 2, size);
    rctx.fillRect(0, i, size, 2);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createWoolKnitMaps(): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 128;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);

  actx.fillStyle = '#F6F3ED';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#E8E8E8';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      actx.strokeStyle = 'rgba(218, 212, 202, 0.42)';
      actx.lineWidth = 1.4;
      actx.beginPath();
      actx.moveTo(x, y);
      actx.lineTo(x + 4, y + 6);
      actx.lineTo(x + 8, y);
      actx.stroke();

      rctx.fillStyle = 'rgba(250, 250, 250, 0.5)';
      rctx.fillRect(x + 1, y + 1, 6, 5);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createLeatherGrainMaps(): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 128;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = mulberry32(709);

  actx.fillStyle = '#F2EFEA';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#C8C8C8';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 3.5;
    const av = Math.floor(230 + rand() * 22);
    actx.fillStyle = `rgba(${av},${av - 2},${av - 4},0.35)`;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();

    const rv = Math.floor(170 + rand() * 55);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.45)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

export function createClaySkinMaps(): ProceduralMapBundle {
  if (typeof document === 'undefined') return {};
  const size = 128;
  const [albedoCanvas, actx] = makeCanvas(size, size);
  const [roughCanvas, rctx] = makeCanvas(size, size);
  const rand = mulberry32(809);

  actx.fillStyle = '#FCFBF8';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#D4D4D4';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 6;
    actx.fillStyle = 'rgba(246, 242, 236, 0.28)';
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();

    const rv = Math.floor(195 + rand() * 35);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}
