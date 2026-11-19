import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  isPlaceholder?: boolean;
}

export type PDFDocumentProxy = Awaited<ReturnType<typeof pdfjsLib.getDocument>['promise']>;

export async function loadPdfDocument(source: Uint8Array | string): Promise<{
  pdfDoc: PDFDocumentProxy;
  destroy: () => Promise<void>;
}> {
  let loadingTask;

  if (typeof source === 'string') {
    if (source.startsWith('blob:') || source.startsWith('data:')) {
      // PDF.js worker fails range requests on blob: URLs with Unexpected server response (0).
      // Fetch buffer on main thread and pass direct typed array to worker.
      const resp = await fetch(source);
      const arrayBuffer = await resp.arrayBuffer();
      loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
      });
    } else {
      loadingTask = pdfjsLib.getDocument({
        url: source,
        disableAutoFetch: true,
      });
    }
  } else {
    loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(source) });
  }

  const pdfDoc = await loadingTask.promise;
  return {
    pdfDoc,
    destroy: async () => {
      try {
        await loadingTask.destroy();
      } catch {
        // Ignore destruction errors
      }
    },
  };
}

export async function renderSinglePdfPage(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number
): Promise<RenderedPdfPage> {
  const page = await pdfDoc.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  // Target ~780px max width for sharp display & blazing fast rendering
  const targetWidth = 780;
  const scale = Math.min(1.6, Math.max(0.5, targetWidth / baseViewport.width));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d', { alpha: false });
  if (ctx) {
    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;
  }

  return {
    pageNumber,
    dataUrl: canvas.toDataURL('image/jpeg', 0.82),
    width: canvas.width,
    height: canvas.height,
    isPlaceholder: false,
  };
}

let sharedPlaceholderCache: { key: string; dataUrl: string } | null = null;

export function getSharedPlaceholderDataUrl(width: number, height: number): string {
  const key = `${width}x${height}`;
  if (sharedPlaceholderCache && sharedPlaceholderCache.key === key) {
    return sharedPlaceholderCache.dataUrl;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (ctx) {
    // Warm ivory background matching HVU theme
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(0, 0, width, height);

    // Subtle page border
    ctx.strokeStyle = 'rgba(139, 26, 26, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, width - 32, height - 32);

    // Corner decorative accents
    ctx.fillStyle = 'rgba(217, 107, 8, 0.35)';
    const cSize = 14;
    ctx.fillRect(20, 20, cSize, 2);
    ctx.fillRect(20, 20, 2, cSize);
    ctx.fillRect(width - 20 - cSize, 20, cSize, 2);
    ctx.fillRect(width - 22, 20, 2, cSize);
    ctx.fillRect(20, height - 22, cSize, 2);
    ctx.fillRect(20, height - 20 - cSize, 2, cSize);
    ctx.fillRect(width - 20 - cSize, height - 22, cSize, 2);
    ctx.fillRect(width - 22, height - 20 - cSize, 2, cSize);

    const centerX = width / 2;
    const centerY = height / 2;

    // School title
    ctx.fillStyle = '#6E1416';
    ctx.font = 'bold 16px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('TRƯỜNG ĐẠI HỌC HÙNG VƯƠNG', centerX, centerY - 24);

    // Page indicator
    ctx.fillStyle = '#8B1A1A';
    ctx.font = '600 13px sans-serif';
    ctx.fillText('KỶ YẾU TRUYỀN THỐNG', centerX, centerY + 4);

    // Loading status
    ctx.fillStyle = '#D96B08';
    ctx.font = 'italic 12px sans-serif';
    ctx.fillText('Đang tải nội dung trang...', centerX, centerY + 30);
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
  sharedPlaceholderCache = { key, dataUrl };
  return dataUrl;
}

export function createPlaceholderPage(
  pageNumber: number,
  width: number,
  height: number,
  _total?: number
): RenderedPdfPage {
  return {
    pageNumber,
    dataUrl: getSharedPlaceholderDataUrl(width, height),
    width,
    height,
    isPlaceholder: true,
  };
}

export async function renderPdfBytesToPages(
  pdfBytes: Uint8Array,
  onProgress?: (loaded: number, total: number) => void
): Promise<RenderedPdfPage[]> {
  const { pdfDoc, destroy } = await loadPdfDocument(pdfBytes);
  const total = pdfDoc.numPages;
  const renderedPages: RenderedPdfPage[] = [];

  for (let i = 1; i <= total; i++) {
    const page = await renderSinglePdfPage(pdfDoc, i);
    renderedPages.push(page);
    onProgress?.(i, total);
  }

  await destroy();
  return renderedPages;
}

export async function getPdfPageCount(pdfBytes: Uint8Array): Promise<number> {
  const copy = new Uint8Array(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdfDoc = await loadingTask.promise;
  const total = pdfDoc.numPages;
  await loadingTask.destroy();
  return total;
}
