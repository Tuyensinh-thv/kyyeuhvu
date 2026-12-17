import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Check, X } from 'lucide-react';
import { YEARBOOKS, YearbookItem } from './data/yearbooks';
import { ThreeBookshelf } from './components/ThreeBookshelf';
import { FlipbookModal } from './components/FlipbookModal';
import { ArchiveEditorModal } from './components/ArchiveEditorModal';
import { invalidateCompiledPdfCache } from './pdf/pdfCompiler';
import {
  applyBookOverrides,
  BookOverride,
  CustomBookEntry,
  loadArchiveState,
  saveArchiveState,
} from './utils/archiveStore';

export default function App() {
  const [universityLogo, setUniversityLogo] = useState<string | null>(null);
  const [bookOverrides, setBookOverrides] = useState<Record<string, BookOverride>>({});
  const [customBooks, setCustomBooks] = useState<CustomBookEntry[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorBookId, setEditorBookId] = useState<string | null>(null);

  const [toast, setToast] = useState<{ id: number; message: string; sub?: string } | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string, sub?: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    const id = Date.now();
    setToast({ id, message, sub });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Hydrate persisted university logo, yearbook overrides & custom books from IndexedDB
  useEffect(() => {
    void loadArchiveState().then((state) => {
      setUniversityLogo(state.universityLogo);
      setBookOverrides(state.bookOverrides);
      setCustomBooks(state.customBooks ?? []);
    });
  }, []);

  const books = useMemo(
    () => applyBookOverrides(YEARBOOKS, bookOverrides, customBooks),
    [bookOverrides, customBooks]
  );

  const activeBook = useMemo(() => {
    if (!selectedBookId) return null;
    return books.find((b) => b.id === selectedBookId) ?? null;
  }, [books, selectedBookId]);

  const handleSelectBook = (book: YearbookItem) => {
    setSelectedBookId(book.id);
  };

  const handleSaveBookOverride = async (bookId: string, override: BookOverride) => {
    const nextOverrides = {
      ...bookOverrides,
      [bookId]: override,
    };
    await saveArchiveState({
      universityLogo,
      bookOverrides: nextOverrides,
      customBooks,
    });
    setBookOverrides(nextOverrides);
    invalidateCompiledPdfCache(bookId);
    showToast('Cập nhật thành công!', `Đã lưu thay đổi cho cuốn "${override.title || 'kỷ yếu'}" lên máy chủ.`);
  };

  const handleResetBookOverride = async (bookId: string) => {
    const nextOverrides = { ...bookOverrides };
    delete nextOverrides[bookId];
    await saveArchiveState({
      universityLogo,
      bookOverrides: nextOverrides,
      customBooks,
    });
    setBookOverrides(nextOverrides);
    invalidateCompiledPdfCache(bookId);
    showToast('Khôi phục thành công!', 'Cuốn kỷ yếu đã được khôi phục về dữ liệu gốc.');
  };

  const handleAddCustomBook = async (
    entry: Omit<CustomBookEntry, 'id' | 'createdAt'>
  ): Promise<string> => {
    const newId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newBook: CustomBookEntry = {
      ...entry,
      id: newId,
      createdAt: Date.now(),
    };
    const nextCustomBooks = [...customBooks, newBook];
    await saveArchiveState({
      universityLogo,
      bookOverrides,
      customBooks: nextCustomBooks,
    });
    setCustomBooks(nextCustomBooks);
    showToast('Thêm kỷ yếu thành công!', `Cuốn "${entry.title}" đã được lưu và thêm lên kệ sách 3D.`);
    return newId;
  };

  const handleDeleteCustomBook = async (bookId: string) => {
    const nextCustomBooks = customBooks.filter((b) => b.id !== bookId);
    const nextOverrides = { ...bookOverrides };
    delete nextOverrides[bookId];
    await saveArchiveState({
      universityLogo,
      bookOverrides: nextOverrides,
      customBooks: nextCustomBooks,
    });
    setCustomBooks(nextCustomBooks);
    setBookOverrides(nextOverrides);
    if (selectedBookId === bookId) {
      setSelectedBookId(null);
    }
    invalidateCompiledPdfCache(bookId);
    showToast('Đã xóa cuốn kỷ yếu', 'Cuốn kỷ yếu đã được gỡ khỏi kệ sách.');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#FFF9EE] text-[#5A1012]">
      {/* Full 100vh 3D Rotating Bookshelf Stage */}
      <main className="h-full w-full">
        <ThreeBookshelf
          books={books}
          logoSrc={universityLogo}
          onSelectBook={handleSelectBook}
          onOpenEditor={() => {
            setEditorBookId(books[0]?.id ?? null);
            setEditorOpen(true);
          }}
        />
      </main>

      {/* Realistic PDF Flipbook Reader Modal */}
      {activeBook && (
        <FlipbookModal
          book={activeBook}
          logoSrc={universityLogo}
          onClose={() => {
            setSelectedBookId(null);
          }}
        />
      )}

      {/* Archive Customization Studio Modal */}
      {editorOpen && (
        <ArchiveEditorModal
          books={books}
          initialBookId={editorBookId}
          overrides={bookOverrides}
          onSaveBookOverride={handleSaveBookOverride}
          onResetBookOverride={handleResetBookOverride}
          onAddCustomBook={handleAddCustomBook}
          onDeleteCustomBook={handleDeleteCustomBook}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {/* Global Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-[99999] max-w-sm sm:max-w-md bg-white border border-emerald-300 shadow-[0_16px_40px_rgba(21,128,61,0.22)] rounded-2xl p-4 flex items-start gap-3.5 transition-all duration-300 animate-in fade-in slide-in-from-top-3"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 text-emerald-600 shadow-sm">
            <Check className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="flex-1 min-w-0 pr-1">
            <p className="text-sm font-bold text-[#14532D] leading-tight">
              {toast.message}
            </p>
            {toast.sub && (
              <p className="text-xs text-[#475569] mt-1 leading-normal line-clamp-2">
                {toast.sub}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 p-1 -mr-1 -mt-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
