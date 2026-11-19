import { YearbookItem } from '../data/yearbooks';
import { getDefaultHvuLogoDataUrl } from '../components/HvuLogo';

const imageCache = new Map<string, HTMLImageElement>();

export function loadImageAsset(src: string): Promise<HTMLImageElement | null> {
  if (imageCache.has(src)) {
    return Promise.resolve(imageCache.get(src)!);
  }
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function wrapVietnameseText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Draws a landscape (khổ ngang) hardcover front artwork onto a canvas.
 * If book.hasDesignedCover is true, preserves the original graphic cover artwork cleanly
 * with only a subtle binding crease shadow so real university designs stay crisp.
 */
export async function drawHardcoverCanvas(
  book: YearbookItem,
  width = 1600,
  height = 1114,
  logoSrc?: string | null
): Promise<HTMLCanvasElement> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = book.coverTint;
  ctx.fillRect(0, 0, width, height);

  const img = await loadImageAsset(book.coverImage);
  if (img) {
    const imgAspect = img.width / img.height;
    const canvasAspect = width / height;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;

    if (imgAspect > canvasAspect) {
      drawW = height * imgAspect;
      offsetX = (width - drawW) / 2;
    } else {
      drawH = width / imgAspect;
      offsetY = (height - drawH) / 2;
    }
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  }

  // Subtle bookbinding spine groove shadow along left edge
  const spineShadow = ctx.createLinearGradient(0, 0, width * 0.045, 0);
  spineShadow.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
  spineShadow.addColorStop(0.42, 'rgba(255, 255, 255, 0.08)');
  spineShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spineShadow;
  ctx.fillRect(0, 0, width * 0.045, height);

  // If cover image is already a complete graphic design (e.g. HVU 20-year / 60-year covers),
  // keep it clean without overlaying extra text!
  if (book.hasDesignedCover) {
    return canvas;
  }

  // Editorial landscape overlay for photo-based covers:
  // Left-to-right scrim keeping right/center photography open
  const leftGrad = ctx.createLinearGradient(0, 0, width * 0.72, 0);
  leftGrad.addColorStop(0, 'rgba(16, 12, 10, 0.90)');
  leftGrad.addColorStop(0.55, 'rgba(16, 12, 10, 0.65)');
  leftGrad.addColorStop(1, 'rgba(16, 12, 10, 0.12)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, width, height);

  // Gold-foil institutional frame
  const pad = Math.round(height * 0.055);
  ctx.strokeStyle = book.accentColor;
  ctx.lineWidth = Math.max(2, height * 0.004);
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  ctx.lineWidth = Math.max(1, height * 0.0018);
  ctx.strokeRect(pad + 9, pad + 9, width - (pad + 9) * 2, height - (pad + 9) * 2);

  // Left-aligned header lockup with HVU Logo
  const leftX = pad + Math.round(width * 0.045);
  const topY = pad + Math.round(height * 0.06);
  const resolvedLogo = logoSrc || getDefaultHvuLogoDataUrl();
  const logoImg = await loadImageAsset(resolvedLogo);
  const logoSize = Math.round(height * 0.12);

  if (logoImg) {
    ctx.save();
    const cx = leftX + logoSize / 2;
    const cy = topY + logoSize / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2 + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = book.accentColor;
    ctx.stroke();

    const ratio = Math.min((logoSize - 6) / logoImg.width, (logoSize - 6) / logoImg.height);
    const dw = logoImg.width * ratio;
    const dh = logoImg.height * ratio;
    ctx.drawImage(logoImg, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.restore();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = book.accentColor;
  ctx.font = `600 ${Math.round(height * 0.028)}px "Be Vietnam Pro", sans-serif`;
  ctx.fillText(
    'TRƯỜNG ĐẠI HỌC HÙNG VƯƠNG',
    leftX + logoSize + 20,
    topY + logoSize * 0.42
  );

  ctx.fillStyle = 'rgba(255, 248, 236, 0.78)';
  ctx.font = `500 ${Math.round(height * 0.021)}px "Be Vietnam Pro", sans-serif`;
  ctx.fillText(
    `HUNG VUONG UNIVERSITY · ${book.code}`,
    leftX + logoSize + 20,
    topY + logoSize * 0.78
  );

  // Title block in lower-left zone
  const titleFontSize = Math.round(height * 0.072);
  ctx.font = `700 ${titleFontSize}px "Be Vietnam Pro", sans-serif`;
  const titleLines = wrapVietnameseText(ctx, book.title, width * 0.56);
  const lineHeight = titleFontSize * 1.12;
  const titleBottom = height - pad - Math.round(height * 0.14);
  const titleStartY = titleBottom - (titleLines.length - 1) * lineHeight;

  ctx.fillStyle = '#FFFDF8';
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, leftX, titleStartY + idx * lineHeight);
  });

  // Subtitle / Faculty footer
  ctx.fillStyle = book.accentColor;
  ctx.font = `600 ${Math.round(height * 0.026)}px "Be Vietnam Pro", sans-serif`;
  ctx.fillText(
    `${book.faculty.toUpperCase()}  ·  ẤN BẢN ${book.year}`,
    leftX,
    height - pad - Math.round(height * 0.06)
  );

  return canvas;
}

/**
 * Draws the 3D book spine canvas texture sized for landscape books
 */
export async function drawSpineCanvas(
  book: YearbookItem,
  width = 192,
  height = 780
): Promise<HTMLCanvasElement> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0.28)');
  grad.addColorStop(0.25, book.spineColor);
  grad.addColorStop(0.75, book.spineColor);
  grad.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = book.spineColor;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = book.accentColor;
  ctx.fillRect(16, 54, width - 32, 4);
  ctx.fillRect(16, 66, width - 32, 2);
  ctx.fillRect(16, height - 68, width - 32, 2);
  ctx.fillRect(16, height - 56, width - 32, 4);

  ctx.textAlign = 'center';
  ctx.font = '600 20px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = book.accentColor;
  ctx.fillText(book.year, width / 2, height - 24);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#FFFDF7';
  ctx.font = '700 27px "Be Vietnam Pro", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(book.shortTitle, 0, 0);
  ctx.restore();

  return canvas;
}

/**
 * Draws realistic stacked paper edges for 3D book block
 */
export function drawPageEdgesCanvas(width = 128, height = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EAE3D2';
  ctx.fillRect(0, 0, width, height);

  for (let x = 0; x < width; x += 2) {
    const shade = 215 + Math.floor(Math.sin(x * 0.7) * 14 + (x % 4 === 0 ? -12 : 6));
    ctx.fillStyle = `rgb(${shade}, ${shade - 7}, ${shade - 22})`;
    ctx.fillRect(x, 0, 1, height);
  }

  const edgeAo = ctx.createLinearGradient(0, 0, 0, height);
  edgeAo.addColorStop(0, 'rgba(60, 45, 30, 0.22)');
  edgeAo.addColorStop(0.08, 'rgba(60, 45, 30, 0)');
  edgeAo.addColorStop(0.92, 'rgba(60, 45, 30, 0)');
  edgeAo.addColorStop(1, 'rgba(60, 45, 30, 0.25)');
  ctx.fillStyle = edgeAo;
  ctx.fillRect(0, 0, width, height);

  return canvas;
}
