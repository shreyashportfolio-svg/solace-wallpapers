import {
  DEFAULT_ADJUSTMENTS,
  type DownloadQualityTier,
  type ImageExportFormat,
  type WallpaperItem,
} from "../types/wallpaper";

const imageCache = new Map<string, HTMLImageElement>();
let noisePatternCanvas: HTMLCanvasElement | null = null;

function getNoiseTile(): HTMLCanvasElement {
  if (noisePatternCanvas) return noisePatternCanvas;
  const tile = document.createElement("canvas");
  tile.width = 180;
  tile.height = 180;
  const tCtx = tile.getContext("2d");
  if (tCtx) {
    const imgData = tCtx.createImageData(180, 180);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      // Subtle triangular dither eliminates gradient banding on OLED screens
      const v = Math.floor((Math.random() + Math.random()) * 127.5);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 26;
    }
    tCtx.putImageData(imgData, 0, 0);
  }
  noisePatternCanvas = tile;
  return tile;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = (hex || "#FFFFFF").replace("#", "").trim();
  if (cleaned.length !== 6 && cleaned.length !== 3) {
    return `rgba(255,255,255,${alpha})`;
  }
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function isDarkHex(hex: string): boolean {
  const cleaned = (hex || "#000000").replace("#", "").trim();
  if (cleaned.length !== 6) return false;
  const num = parseInt(cleaned, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.5;
}

function drawProceduralArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  item: WallpaperItem
) {
  const { palette, motif, gradientAngle, glowX, glowY, grainIntensity, seed = 1 } =
    item.artRecipe;
  const minDim = Math.min(width, height);

  // 1. Directional base gradient
  const rad = ((gradientAngle - 90) * Math.PI) / 180;
  const x0 = width * 0.5 - Math.cos(rad) * width * 0.65;
  const y0 = height * 0.5 - Math.sin(rad) * height * 0.65;
  const x1 = width * 0.5 + Math.cos(rad) * width * 0.65;
  const y1 = height * 0.5 + Math.sin(rad) * height * 0.65;

  const baseGrad = ctx.createLinearGradient(x0, y0, x1, y1);
  baseGrad.addColorStop(0, palette.bgTop);
  baseGrad.addColorStop(0.5, palette.bgMid);
  baseGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Volumetric primary & secondary light blooms
  const gx = width * glowX;
  const gy = height * glowY;
  const r1 = Math.max(width, height) * 0.72;
  const bloom1 = ctx.createRadialGradient(gx, gy, 0, gx, gy, r1);
  bloom1.addColorStop(0, hexToRgba(palette.glowPrimary, 0.56));
  bloom1.addColorStop(0.45, hexToRgba(palette.glowPrimary, 0.18));
  bloom1.addColorStop(1, hexToRgba(palette.glowPrimary, 0));
  ctx.fillStyle = bloom1;
  ctx.fillRect(0, 0, width, height);

  const gx2 = width * Math.max(0.1, Math.min(0.9, 1 - glowX * 0.72));
  const gy2 = height * Math.max(0.12, Math.min(0.92, glowY + 0.34));
  const r2 = Math.max(width, height) * 0.62;
  const bloom2 = ctx.createRadialGradient(gx2, gy2, 0, gx2, gy2, r2);
  bloom2.addColorStop(0, hexToRgba(palette.glowSecondary, 0.42));
  bloom2.addColorStop(0.5, hexToRgba(palette.glowSecondary, 0.12));
  bloom2.addColorStop(1, hexToRgba(palette.glowSecondary, 0));
  ctx.fillStyle = bloom2;
  ctx.fillRect(0, 0, width, height);

  // 3. Ten distinct architectural/atmospheric motifs
  ctx.save();
  if (motif === "horizon") {
    const layers = 4;
    for (let l = 0; l < layers; l++) {
      const baseY = height * (0.58 + l * 0.088);
      const amp = height * (0.048 - l * 0.006);
      const alpha = 0.16 + l * 0.12;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, baseY);
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const px = (i / steps) * width;
        const n1 = Math.sin(i * 0.16 + l * 1.9 + seed) * amp;
        const n2 = Math.cos(i * 0.34 - l * 0.9 + seed * 0.5) * (amp * 0.48);
        ctx.lineTo(px, baseY + n1 + n2);
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const ridgeGrad = ctx.createLinearGradient(0, baseY - amp, 0, height);
      ridgeGrad.addColorStop(0, hexToRgba(palette.bgBottom, alpha));
      ridgeGrad.addColorStop(0.6, hexToRgba(palette.bgMid, alpha * 0.65));
      ridgeGrad.addColorStop(1, hexToRgba(palette.bgBottom, Math.min(0.8, alpha + 0.25)));
      ctx.fillStyle = ridgeGrad;
      ctx.fill();
    }
  } else if (motif === "orbit") {
    const cx = width * 0.5;
    const cy = height * 0.52;
    const orbR = minDim * 0.16;
    const orbGrad = ctx.createRadialGradient(cx, cy - minDim * 0.04, 0, cx, cy, orbR * 2.1);
    orbGrad.addColorStop(0, hexToRgba(palette.glowPrimary, 0.72));
    orbGrad.addColorStop(0.55, hexToRgba(palette.glowSecondary, 0.22));
    orbGrad.addColorStop(1, hexToRgba(palette.glowPrimary, 0));
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, orbR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(palette.accentLine, 0.22);
    ctx.lineWidth = Math.max(1, minDim * 0.0018);
    [0.24, 0.36, 0.5, 0.68].forEach((scale, idx) => {
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        minDim * scale,
        minDim * scale * (idx % 2 === 0 ? 0.9 : 0.74),
        idx * 0.28 + seed * 0.2,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    });
  } else if (motif === "arches") {
    const cx = width * 0.5;
    const baseBottom = height * 0.95;
    const maxW = Math.min(width * 0.76, height * 0.52);
    [1, 0.76, 0.52].forEach((r, idx) => {
      const archW = maxW * r;
      const archH = height * (0.48 - idx * 0.07);
      const topY = baseBottom - archH;
      const radArch = archW / 2;

      ctx.beginPath();
      ctx.moveTo(cx - radArch, baseBottom);
      ctx.lineTo(cx - radArch, topY + radArch);
      ctx.arc(cx, topY + radArch, radArch, Math.PI, 0, false);
      ctx.lineTo(cx + radArch, baseBottom);
      ctx.closePath();

      const archGrad = ctx.createLinearGradient(cx - radArch, topY, cx + radArch, baseBottom);
      archGrad.addColorStop(0, hexToRgba(palette.glowPrimary, 0.26 + idx * 0.1));
      archGrad.addColorStop(1, hexToRgba(palette.bgBottom, 0.16 + idx * 0.08));
      ctx.fillStyle = archGrad;
      ctx.fill();

      ctx.strokeStyle = hexToRgba(palette.accentLine, 0.18);
      ctx.lineWidth = Math.max(1, minDim * 0.0016);
      ctx.stroke();
    });
  } else if (motif === "waves") {
    for (let w = 0; w < 5; w++) {
      const yOffset = height * (0.46 + w * 0.105);
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, yOffset);
      ctx.bezierCurveTo(
        width * 0.3,
        yOffset - height * 0.09 * (w % 2 === 0 ? 1 : -1),
        width * 0.7,
        yOffset + height * 0.09 * (w % 2 === 0 ? 1 : -1),
        width,
        yOffset - height * 0.02
      );
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(
        w % 2 === 0 ? palette.glowPrimary : palette.glowSecondary,
        0.16 + w * 0.045
      );
      ctx.fill();
    }
  } else if (motif === "botanical") {
    const stems = [
      { sx: width * 0.8, sy: height, cx: width * 0.65, cy: height * 0.68, ex: width * 0.56, ey: height * 0.42 },
      { sx: width * 0.88, sy: height, cx: width * 0.8, cy: height * 0.72, ex: width * 0.75, ey: height * 0.5 },
    ];
    stems.forEach((s, idx) => {
      ctx.strokeStyle = hexToRgba(palette.accentLine, 0.28 - idx * 0.06);
      ctx.lineWidth = Math.max(1.5, minDim * 0.0028);
      ctx.beginPath();
      ctx.moveTo(s.sx, s.sy);
      ctx.quadraticCurveTo(s.cx, s.cy, s.ex, s.ey);
      ctx.stroke();

      for (let t = 0.22; t <= 0.94; t += 0.13) {
        const x = (1 - t) * (1 - t) * s.sx + 2 * (1 - t) * t * s.cx + t * t * s.ex;
        const y = (1 - t) * (1 - t) * s.sy + 2 * (1 - t) * t * s.cy + t * t * s.ey;
        const side = Math.round(t * 10) % 2 === 0 ? 1 : -1;
        const leafLen = minDim * (0.075 - t * 0.018);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(side * 0.62 - 0.3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafLen * 0.5, -leafLen * 0.28, leafLen, 0);
        ctx.quadraticCurveTo(leafLen * 0.5, leafLen * 0.28, 0, 0);
        ctx.fillStyle = hexToRgba(palette.glowPrimary, 0.2);
        ctx.fill();
        ctx.restore();
      }
    });
  } else if (motif === "eclipse") {
    const cx = width * 0.5;
    const cy = height * glowY;
    const diskR = minDim * 0.22;
    const halo = ctx.createRadialGradient(cx, cy, diskR * 0.85, cx, cy, diskR * 2.5);
    halo.addColorStop(0, hexToRgba(palette.glowPrimary, 0.92));
    halo.addColorStop(0.22, hexToRgba(palette.glowPrimary, 0.34));
    halo.addColorStop(0.55, hexToRgba(palette.glowSecondary, 0.14));
    halo.addColorStop(1, hexToRgba(palette.glowPrimary, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, diskR * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Inner matte dark shadow body
    ctx.fillStyle = palette.bgBottom;
    ctx.beginPath();
    ctx.arc(cx, cy + diskR * 0.03, diskR * 0.96, 0, Math.PI * 2);
    ctx.fill();

    // Razor thin rim highlight
    ctx.strokeStyle = hexToRgba(palette.glowPrimary, 0.82);
    ctx.lineWidth = Math.max(1.2, minDim * 0.0022);
    ctx.beginPath();
    ctx.arc(cx, cy, diskR * 0.96, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (motif === "monolith") {
    const rectW = minDim * 0.42;
    const rectH = height * 0.54;
    const rx = width * 0.5 - rectW / 2;
    const ry = height * 0.44;
    const monolithGrad = ctx.createLinearGradient(rx, ry, rx + rectW, ry + rectH);
    monolithGrad.addColorStop(0, hexToRgba(palette.glowPrimary, 0.24));
    monolithGrad.addColorStop(0.55, hexToRgba(palette.bgMid, 0.45));
    monolithGrad.addColorStop(1, hexToRgba(palette.bgBottom, 0.92));
    ctx.fillStyle = monolithGrad;
    ctx.fillRect(rx, ry, rectW, rectH);

    // Crisp rim highlight edge
    ctx.strokeStyle = hexToRgba(palette.accentLine, 0.35);
    ctx.lineWidth = Math.max(1, minDim * 0.0018);
    ctx.strokeRect(rx, ry, rectW, rectH);

    // Subtle ground horizon shadow line
    ctx.strokeStyle = hexToRgba(palette.accentLine, 0.16);
    ctx.beginPath();
    ctx.moveTo(0, ry + rectH);
    ctx.lineTo(width, ry + rectH);
    ctx.stroke();
  } else if (motif === "zen-ripples") {
    const cx = width * 0.5;
    const cy = height * 0.62;
    ctx.strokeStyle = hexToRgba(palette.accentLine, 0.16);
    ctx.lineWidth = Math.max(1, minDim * 0.0018);
    for (let i = 1; i <= 14; i++) {
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        minDim * (0.08 + i * 0.068),
        minDim * (0.045 + i * 0.038),
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    // Single smooth river stone anchor
    const stoneGrad = ctx.createRadialGradient(
      cx - minDim * 0.02,
      cy - minDim * 0.02,
      minDim * 0.01,
      cx,
      cy,
      minDim * 0.09
    );
    stoneGrad.addColorStop(0, hexToRgba(palette.accentLine, 0.72));
    stoneGrad.addColorStop(1, hexToRgba(palette.bgBottom, 0.85));
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, minDim * 0.085, minDim * 0.052, -0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (motif === "aurora") {
    for (let a = 0; a < 3; a++) {
      const bandGrad = ctx.createLinearGradient(
        width * (0.1 + a * 0.2),
        height * (0.2 + a * 0.15),
        width * (0.9 - a * 0.1),
        height * (0.75 + a * 0.08)
      );
      bandGrad.addColorStop(0, hexToRgba(palette.glowPrimary, 0));
      bandGrad.addColorStop(0.5, hexToRgba(a === 1 ? palette.glowSecondary : palette.glowPrimary, 0.34));
      bandGrad.addColorStop(1, hexToRgba(palette.glowPrimary, 0));
      ctx.fillStyle = bandGrad;
      ctx.beginPath();
      ctx.ellipse(
        width * (0.35 + a * 0.22),
        height * (0.38 + a * 0.16),
        width * 0.65,
        height * 0.18,
        -0.32 + a * 0.18,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  } else {
    // prism: soft architectural sunlit diagonal bands
    for (let b = 0; b < 3; b++) {
      const startX = width * (0.08 + b * 0.28);
      const beamGrad = ctx.createLinearGradient(startX, 0, startX + width * 0.35, height);
      beamGrad.addColorStop(0, hexToRgba(palette.glowPrimary, 0.28 - b * 0.05));
      beamGrad.addColorStop(0.6, hexToRgba(palette.glowSecondary, 0.12));
      beamGrad.addColorStop(1, hexToRgba(palette.glowPrimary, 0));
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(startX + width * 0.22, 0);
      ctx.lineTo(startX + width * 0.56, height);
      ctx.lineTo(startX + width * 0.25, height);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // 4. Anti-banding triangular-dither paper grain
  const tile = getNoiseTile();
  const pattern = ctx.createPattern(tile, "repeat");
  if (pattern) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, Math.max(0.14, grainIntensity * 8.5));
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (!words.length || !words[0]) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export interface RenderOptions {
  targetWidth: number;
  targetHeight: number;
}

export async function renderWallpaperToCanvas(
  canvas: HTMLCanvasElement,
  item: WallpaperItem,
  options: RenderOptions
): Promise<void> {
  const width = Math.max(120, Math.round(options.targetWidth));
  const height = Math.max(120, Math.round(options.targetHeight));

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const adj = { ...DEFAULT_ADJUSTMENTS, ...(item.adjustments ?? {}) };

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Apply optical adjustments (blur, brightness, contrast, saturation)
  const filterParts: string[] = [];
  if (adj.blur > 0) filterParts.push(`blur(${(adj.blur * (Math.min(width, height) / 420)).toFixed(1)}px)`);
  if (adj.brightness !== 1) filterParts.push(`brightness(${adj.brightness.toFixed(2)})`);
  if (adj.contrast !== 1) filterParts.push(`contrast(${adj.contrast.toFixed(2)})`);
  if (adj.saturation !== 1) filterParts.push(`saturate(${adj.saturation.toFixed(2)})`);
  ctx.filter = filterParts.length ? filterParts.join(" ") : "none";

  let drewPhoto = false;
  if (item.backdropUrl) {
    try {
      const img = await loadImage(item.backdropUrl);
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const targetAspect = width / height;

      let baseW = width;
      let baseH = height;
      if (imgAspect > targetAspect) {
        baseH = height;
        baseW = height * imgAspect;
      } else {
        baseW = width;
        baseH = width / imgAspect;
      }

      // Apply user zoom & safe pan (prevents showing empty edges)
      const zoom = Math.max(1, Math.min(2.4, adj.zoom));
      // Add slight bleed when blur is applied so canvas borders never soften to transparent
      const blurBleed = adj.blur > 0 ? 1 + adj.blur * 0.012 : 1;
      const drawW = baseW * zoom * blurBleed;
      const drawH = baseH * zoom * blurBleed;

      const maxPanX = Math.max(0, (drawW - width) / 2);
      const maxPanY = Math.max(0, (drawH - height) / 2);
      const drawX = (width - drawW) / 2 + adj.panX * maxPanX;
      const drawY = (height - drawH) / 2 + adj.panY * maxPanY;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      drewPhoto = true;
    } catch {
      drewPhoto = false;
    }
  }

  if (!drewPhoto) {
    drawProceduralArtwork(ctx, width, height, item);
  }
  ctx.restore();

  if (!item.showText || !item.affirmation.trim()) {
    return;
  }

  const { palette } = item.artRecipe;
  const isPortrait = height >= width;
  const minDim = Math.min(width, height);

  let anchorY = height * 0.49;
  if (item.textPosition === "upper") {
    anchorY = isPortrait ? height * 0.35 : height * 0.3;
  } else if (item.textPosition === "lower") {
    anchorY = isPortrait ? height * 0.72 : height * 0.74;
  }

  // Measured contrast scrim
  const darkText = isDarkHex(palette.textColor);
  const scrimBandH = height * 0.42;
  const scrimGrad = ctx.createLinearGradient(
    0,
    anchorY - scrimBandH * 0.5,
    0,
    anchorY + scrimBandH * 0.5
  );
  const scrimBase = darkText ? "255, 255, 255" : "8, 10, 16";
  const scrimPeak = drewPhoto ? 0.34 : 0.1;
  scrimGrad.addColorStop(0, `rgba(${scrimBase}, 0)`);
  scrimGrad.addColorStop(0.5, `rgba(${scrimBase}, ${scrimPeak})`);
  scrimGrad.addColorStop(1, `rgba(${scrimBase}, 0)`);
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(0, anchorY - scrimBandH * 0.5, width, scrimBandH);

  const fontSize = Math.round(
    isPortrait ? minDim * 0.056 : width === height ? minDim * 0.048 : minDim * 0.045
  );
  const lineHeight = Math.round(fontSize * 1.32);
  const maxTextWidth = width * (isPortrait ? 0.78 : 0.62);

  if (item.fontChoice === "serif") {
    ctx.font = `400 ${fontSize}px "Fraunces", Georgia, serif`;
  } else if (item.fontChoice === "mono") {
    ctx.font = `400 ${Math.round(fontSize * 0.84)}px "JetBrains Mono", monospace`;
  } else {
    ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", -apple-system, sans-serif`;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapText(ctx, item.affirmation, maxTextWidth);
  const totalHeight = lines.length * lineHeight;
  const startY = anchorY - totalHeight / 2 + lineHeight / 2;

  ctx.save();
  if (!darkText) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
    ctx.shadowBlur = Math.round(fontSize * 0.35);
    ctx.shadowOffsetY = Math.round(fontSize * 0.04);
  }
  ctx.fillStyle = palette.textColor;
  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineHeight);
  });
  ctx.restore();

  if (item.subtext.trim()) {
    const ruleY = startY + lines.length * lineHeight + Math.round(fontSize * 0.24);
    const ruleW = Math.round(minDim * 0.048);
    ctx.strokeStyle = hexToRgba(palette.textColor, 0.34);
    ctx.lineWidth = Math.max(1, Math.round(minDim * 0.0018));
    ctx.beginPath();
    ctx.moveTo(width / 2 - ruleW / 2, ruleY);
    ctx.lineTo(width / 2 + ruleW / 2, ruleY);
    ctx.stroke();

    const subSize = Math.max(11, Math.round(fontSize * 0.34));
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.fillStyle = hexToRgba(palette.textColor, 0.78);
    ctx.fillText(item.subtext.trim(), width / 2, ruleY + Math.round(subSize * 1.9));
  }
}

export function getExportDimensions(
  baseWidth: number,
  baseHeight: number,
  qualityTier: DownloadQualityTier
): { width: number; height: number } {
  const scale =
    qualityTier === "standard" ? 0.65 : qualityTier === "high" ? 0.85 : 1.0;
  return {
    width: Math.max(360, Math.round(baseWidth * scale)),
    height: Math.max(360, Math.round(baseHeight * scale)),
  };
}

export async function renderExportBlob(
  item: WallpaperItem,
  baseWidth: number,
  baseHeight: number,
  format: ImageExportFormat,
  qualityTier: DownloadQualityTier
): Promise<{ blob: Blob; width: number; height: number; mimeType: string }> {
  const { width, height } = getExportDimensions(baseWidth, baseHeight, qualityTier);
  const offscreen = document.createElement("canvas");
  await renderWallpaperToCanvas(offscreen, item, {
    targetWidth: width,
    targetHeight: height,
  });

  const mimeType =
    format === "jpeg"
      ? "image/jpeg"
      : format === "webp"
        ? "image/webp"
        : "image/png";

  const quality =
    format === "png"
      ? undefined
      : qualityTier === "standard"
        ? 0.76
        : qualityTier === "high"
          ? 0.9
          : 0.97;

  const blob = await new Promise<Blob | null>((resolve) =>
    offscreen.toBlob((b) => resolve(b), mimeType, quality)
  );
  if (!blob) {
    throw new Error("Could not encode image export.");
  }
  return { blob, width, height, mimeType };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function triggerBlobDownload(
  blob: Blob,
  title: string,
  width: number,
  height: number,
  format: ImageExportFormat
): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  link.href = url;
  link.download = `solace-${slug || "wallpaper"}-${width}x${height}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
