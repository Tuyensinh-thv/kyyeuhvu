import React, { useEffect, useRef, useState, useCallback } from 'react';
import { PageFlip } from 'page-flip';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Loader2,
  Check,
} from 'lucide-react';
import { YearbookItem } from '../data/yearbooks';
import { getOrCompileYearbookPdf } from '../pdf/pdfCompiler';
import {
  RenderedPdfPage,
  loadPdfDocument,
  renderSinglePdfPage,
  createPlaceholderPage,
} from '../pdf/pdfRenderer';
import { soundEngine } from '../utils/soundEngine';

const INITIAL_CHUNK_SIZE = 1;

interface FlipbookModalProps {
  book: YearbookItem;
  logoSrc?: string | null;
  onClose: () => void;
}

export const FlipbookModal: React.FC<FlipbookModalProps> = ({
  book,
  logoSrc = null,
  onClose,
}) => {
  const flipHostRef = useRef<HTMLDivElement | null>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);
  const pagesRef = useRef<RenderedPdfPage[]>([]);
  const currentPageRef = useRef(0);

  const [pages, setPages] = useState<RenderedPdfPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState({ loaded: 0, total: INITIAL_CHUNK_SIZE });
  const [bgLoadedCount, setBgLoadedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(book.pageCount);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(0);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [soundOn, setSoundOn] = useState(() => soundEngine.isEnabled());

  const lastFlipSoundAtRef = useRef(0);

  const triggerFlipSound = useCallback(() => {
    const now = performance.now();
    if (now - lastFlipSoundAtRef.current < 160) return;
    lastFlipSoundAtRef.current = now;
    soundEngine.playPageFlip();
  }, []);

  // Fast chunked load: render initial 8 pages immediately, then load remaining in background
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPages([]);
    pagesRef.current = [];
    setCurrentPage(0);
    currentPageRef.current = 0;
    setBgLoadedCount(0);

    (async () => {
      try {
        let pdfSource: Uint8Array | string;
        if (book.customPdfBytes && book.customPdfBytes.length > 0) {
          pdfSource = book.customPdfBytes;
        } else if (book.pdfUrl && book.pdfUrl.trim()) {
          let url = book.pdfUrl.trim();
          if (
            !url.startsWith('http://') &&
            !url.startsWith('https://') &&
            !url.startsWith('/') &&
            !url.startsWith('blob:') &&
            !url.startsWith('data:')
          ) {
            url = '/' + url;
          }
          pdfSource = url;
        } else {
          pdfSource = await getOrCompileYearbookPdf(book, logoSrc);
        }
        if (cancelled) return;

        const { pdfDoc, destroy } = await loadPdfDocument(pdfSource);
        if (cancelled) {
          await destroy();
          return;
        }

        const total = pdfDoc.numPages;
        setTotalCount(total);

        const initialCount = Math.min(INITIAL_CHUNK_SIZE, total);
        setLoadProgress({ loaded: 0, total: initialCount });

        const initialPages: RenderedPdfPage[] = [];
        for (let i = 1; i <= initialCount; i++) {
          if (cancelled) {
            await destroy();
            return;
          }
          const p = await renderSinglePdfPage(pdfDoc, i);
          initialPages.push(p);
          if (!cancelled) {
            setLoadProgress({ loaded: i, total: initialCount });
          }
        }

        if (cancelled) {
          await destroy();
          return;
        }

        // Build placeholders for the rest of the book
        const baseWidth = initialPages[0]?.width || 960;
        const baseHeight = initialPages[0]?.height || 680;
        const allPages: RenderedPdfPage[] = [...initialPages];

        for (let i = initialCount + 1; i <= total; i++) {
          allPages.push(createPlaceholderPage(i, baseWidth, baseHeight, total));
        }

        pagesRef.current = allPages;
        setPages(allPages);
        setBgLoadedCount(initialCount);
        setLoading(false);
        soundEngine.playCoverOpen();

        // Background loader for remaining pages
        const renderedSet = new Set<number>();
        for (let i = 1; i <= initialCount; i++) {
          renderedSet.add(i);
        }

        while (renderedSet.size < total && !cancelled) {
          const currentNum = currentPageRef.current + 1;
          // Prioritize pages visible or about to be turned to
          const priorityCandidates = [
            currentNum,
            currentNum + 1,
            currentNum - 1,
            currentNum + 2,
            currentNum + 3,
            currentNum - 2,
            currentNum + 4,
            currentNum + 5,
          ];

          let nextTarget: number | null = null;
          for (const cand of priorityCandidates) {
            if (cand >= 1 && cand <= total && !renderedSet.has(cand)) {
              nextTarget = cand;
              break;
            }
          }

          // If no adjacent page needed, pick sequentially
          if (nextTarget === null) {
            for (let i = 1; i <= total; i++) {
              if (!renderedSet.has(i)) {
                nextTarget = i;
                break;
              }
            }
          }

          if (nextTarget === null) break;

          try {
            const rendered = await renderSinglePdfPage(pdfDoc, nextTarget);
            if (cancelled) break;

            renderedSet.add(nextTarget);
            pagesRef.current[nextTarget - 1] = rendered;

            // Update live PageFlip canvas image
            const pf = pageFlipRef.current;
            if (pf) {
              try {
                const pageObj = (pf as any).getPage(nextTarget - 1);
                if (pageObj && pageObj.image) {
                  pageObj.image.onload = () => {
                    pageObj.isLoad = true;
                    pf.update();
                  };
                  pageObj.image.src = rendered.dataUrl;
                }
              } catch {
                // Ignore if PageFlip is not ready
              }
            }

            if (!cancelled) {
              setBgLoadedCount(renderedSet.size);
            }
          } catch (err) {
            console.warn(`Lỗi render trang ${nextTarget}:`, err);
            renderedSet.add(nextTarget);
          }

          // Gentle yield to keep main thread and flip animations at 60fps
          await new Promise((resolve) => setTimeout(resolve, 35));
        }

        if (!cancelled) {
          await destroy();
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Không thể đọc tệp PDF kỷ yếu. Vui lòng thử lại.'
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      soundEngine.pauseBgMusic();
    };
  }, [book, logoSrc]);

  // Mount / rebuild PageFlip instance once initial pages are rendered
  useEffect(() => {
    const host = flipHostRef.current;
    if (!host || pages.length === 0) return;

    host.innerHTML = '';
    const stage = document.createElement('div');
    stage.className = 'w-full h-full flex items-center justify-center';
    host.appendChild(stage);

    const firstPage = pages[0];
    const aspect = firstPage.width / firstPage.height || 1.436;
    const isLandscapePage = aspect >= 1.05;
    const baseHeight = isLandscapePage ? 500 : 680;
    const baseWidth = Math.round(baseHeight * aspect);

    const pf = new PageFlip(stage, {
      width: baseWidth,
      height: baseHeight,
      size: 'stretch',
      minWidth: 260,
      maxWidth: isLandscapePage ? 780 : 640,
      minHeight: 200,
      maxHeight: isLandscapePage ? 580 : 860,
      maxShadowOpacity: 0.42,
      showCover: true,
      mobileScrollSupport: false,
      flippingTime: 800,
      usePortrait: true,
      startZIndex: 20,
      autoSize: true,
      drawShadow: true,
      swipeDistance: 24,
      showPageCorners: true,
      disableFlipByClick: false,
    });

    pf.on('init', (e: { data: { page: number; mode: 'portrait' | 'landscape' } }) => {
      setCurrentPage(e.data.page);
      currentPageRef.current = e.data.page;
      setOrientation(e.data.mode);
    });

    pf.on('flip', (e: { data: number }) => {
      setCurrentPage(e.data);
      currentPageRef.current = e.data;
      triggerFlipSound();
    });

    pf.on('changeOrientation', (e: { data: 'portrait' | 'landscape' }) => {
      setOrientation(e.data);
    });

    pf.on('changeState', (e: { data: string }) => {
      if (e.data === 'user_fold') {
        soundEngine.playCornerRustle();
      } else if (e.data === 'flipping') {
        triggerFlipSound();
      }
    });

    pf.loadFromImages(pages.map((p) => p.dataUrl));
    pageFlipRef.current = pf;

    return () => {
      try {
        pf.destroy();
      } catch {
        // Ignore cleanup if already detached
      }
      pageFlipRef.current = null;
      if (host) host.innerHTML = '';
    };
  }, [pages, triggerFlipSound]);

  const handleClose = useCallback(() => {
    soundEngine.pauseBgMusic();
    onClose();
  }, [onClose]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowRight') {
        pageFlipRef.current?.flipNext();
      } else if (e.key === 'ArrowLeft') {
        pageFlipRef.current?.flipPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose]);

  const toggleSound = () => {
    const next = !soundOn;
    soundEngine.setEnabled(next);
    setSoundOn(next);
    if (next) {
      soundEngine.playCornerRustle();
    }
  };

  const total = pages.length || totalCount || book.pageCount;
  const pageCountLabel = (() => {
    if (orientation === 'portrait' || currentPage === 0 || currentPage >= total - 1) {
      return `${String(currentPage + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }
    const left = currentPage + 1;
    const right = Math.min(total, currentPage + 2);
    return `${String(left).padStart(2, '0')}–${String(right).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Trình đọc kỷ yếu ${book.title}`}
      className="fixed inset-0 z-50 bg-[#FFF9EE] text-[#5A1012] flex flex-col select-none"
    >
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between gap-4 px-5 sm:px-8 py-3.5 shrink-0">
        <div className="min-w-0">
          <h2 className="font-serif text-base sm:text-xl font-bold text-[#6E1416] truncate uppercase tracking-wide">
            {book.title}
          </h2>
          <div className="mt-1 flex items-center gap-1">
            <span className="h-[2px] w-7 bg-[#8B1A1A]" />
            <span className="h-[2px] w-4 bg-[#F58220]" />
            <span className="h-[2px] w-3 bg-[#FACC15]" />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Sound & Music Toggle */}
          <button
            type="button"
            onClick={toggleSound}
            className={`w-9 h-9 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              soundOn
                ? 'bg-white border-[#F58220]/60 text-[#EA580C] shadow-sm hover:bg-[#FFF7E6]'
                : 'bg-white border-[#8B1A1A]/15 text-[#78716C] shadow-sm hover:text-[#6E1416]'
            }`}
            title={soundOn ? 'Tắt âm thanh & nhạc nền (Bài ca Đại học Hùng Vương)' : 'Bật âm thanh & nhạc nền'}
            aria-label={soundOn ? 'Tắt âm thanh & nhạc nền' : 'Bật âm thanh & nhạc nền'}
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-[#EA580C]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#78716C]" />
            )}
          </button>

          {/* Close Button */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng trình đọc sách"
            className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#6E1416] hover:bg-[#EA580C] border border-[#F5B700]/45 text-xs font-semibold text-[#FFF8EB] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4 text-[#FACC15]" />
            <span>Đóng</span>
          </button>
        </div>
      </header>

      {/* Center Minimal Flipbook Stage */}
      <div className="relative flex-1 flex items-center justify-center px-3 sm:px-8 pb-2 overflow-hidden bg-[radial-gradient(ellipse_at_center,rgba(245,183,0,0.08)_0%,rgba(110,20,22,0.035)_52%,transparent_80%)]">
        {loading && (
          <div className="flex flex-col items-center justify-center text-center max-w-sm">
            <div className="w-10 h-10 rounded-full border-2 border-[#8B1A1A]/15 border-t-[#EA580C] animate-spin mb-4" />
            <p className="font-serif text-lg font-semibold text-[#6E1416]">
              Đang mở kỷ yếu
            </p>
            <p className="text-xs text-[#78716C] mt-1 tabular-nums">
              Đang chuẩn bị trang bìa...
            </p>
          </div>
        )}

        {error && (
          <div className="max-w-md text-center bg-white border border-[#8B1A1A]/15 shadow-lg p-6 rounded-2xl">
            <p className="font-serif text-lg text-[#6E1416] font-bold">
              Không thể mở tệp PDF
            </p>
            <p className="text-sm text-[#78716C] mt-2">{error}</p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-4 px-4 py-2 bg-[#6E1416] hover:bg-[#EA580C] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Quay lại kệ sách
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Left Floating Page Flip Button (Desktop) */}
            <button
              type="button"
              onClick={() => pageFlipRef.current?.flipPrev()}
              disabled={currentPage <= 0}
              aria-label="Trang trước"
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white hover:bg-[#6E1416] disabled:opacity-25 disabled:pointer-events-none text-[#6E1416] hover:text-[#FACC15] border border-[#8B1A1A]/15 shadow-md transition-colors z-30 mr-4 shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Realistic PageFlip Book Stage */}
            <div
              className="flex items-center justify-center drop-shadow-[0_20px_34px_rgba(90,16,18,0.16)]"
              style={{
                width:
                  pages[0] && pages[0].width / pages[0].height >= 1.05
                    ? 'min(1220px, 88vw)'
                    : 'min(940px, 86vw)',
                height:
                  pages[0] && pages[0].width / pages[0].height >= 1.05
                    ? 'min(560px, 72vh)'
                    : 'min(700px, 75vh)',
              }}
            >
              <div ref={flipHostRef} className="w-full h-full" />
            </div>

            {/* Right Floating Page Flip Button (Desktop) */}
            <button
              type="button"
              onClick={() => pageFlipRef.current?.flipNext()}
              disabled={currentPage >= total - 1}
              aria-label="Trang sau"
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-white hover:bg-[#6E1416] disabled:opacity-25 disabled:pointer-events-none text-[#6E1416] hover:text-[#FACC15] border border-[#8B1A1A]/15 shadow-md transition-colors z-30 ml-4 shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Minimalist Bottom Bar: Left Copyright | Center Navigation | Right Background Progress */}
      <footer className="px-5 sm:px-8 pb-4 sm:pb-5 pt-1 flex flex-col md:grid md:grid-cols-[1fr_auto_1fr] items-center gap-2 md:gap-4 shrink-0">
        <p className="order-2 md:order-1 md:justify-self-start text-[11px] sm:text-xs font-medium text-[#78716C] whitespace-nowrap">
          © 2026 · Phát triển bởi Tổ Chuyển đổi số
        </p>

        <div className="order-1 md:order-2 md:justify-self-center h-10 px-2 bg-[#6E1416] border border-[#F5B700]/45 rounded-xl shadow-lg inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => pageFlipRef.current?.flipPrev()}
            disabled={currentPage <= 0}
            aria-label="Trang trước"
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none text-[#FFF8EB] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="px-3 text-xs font-medium tabular-nums text-[#FFF8EB] whitespace-nowrap">
            {pageCountLabel}
          </span>

          <button
            type="button"
            onClick={() => pageFlipRef.current?.flipNext()}
            disabled={currentPage >= total - 1}
            aria-label="Trang tiếp theo"
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none text-[#FFF8EB] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Right Status Capsule: Real-time background loading indicator */}
        <div className="hidden md:flex md:order-3 md:justify-self-end items-center gap-2">
          {!loading && !error && bgLoadedCount < totalCount && totalCount > INITIAL_CHUNK_SIZE ? (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-white/70 border border-[#8B1A1A]/10 rounded-full text-[11px] font-medium text-[#78716C] shadow-sm">
              <Loader2 className="w-3 h-3 text-[#D96B08] animate-spin" />
              <span>Đang tải ngầm: <strong className="text-[#6E1416] font-semibold">{bgLoadedCount}</strong>/{totalCount} trang</span>
            </div>
          ) : !loading && !error && totalCount > INITIAL_CHUNK_SIZE ? (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50/80 border border-emerald-200/60 rounded-full text-[11px] font-medium text-emerald-700 shadow-sm transition-opacity duration-500">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Đã tải trọn vẹn {totalCount} trang</span>
            </div>
          ) : null}
        </div>
      </footer>
    </div>
  );
};
