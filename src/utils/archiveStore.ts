import { YearbookItem } from '../data/yearbooks';

export interface BookOverride {
  title?: string;
  shortTitle?: string;
  subtitle?: string;
  year?: string;
  faculty?: string;
  summary?: string;
  coverImage?: string;
  secondaryImage?: string;
  hasDesignedCover?: boolean;
  customPdfBytes?: Uint8Array;
  customFileName?: string;
  pdfUrl?: string;
  pageCount?: number;
}

export interface CustomBookEntry {
  id: string;
  title: string;
  coverImage: string;
  pdfUrl?: string;
  createdAt: number;
}

export interface ArchiveCustomState {
  universityLogo: string | null;
  bookOverrides: Record<string, BookOverride>;
  customBooks?: CustomBookEntry[];
}

const DB_NAME = 'hvu_yearbook_archive_v1';
const STORE_NAME = 'settings';
const STATE_KEY = 'archive_state';

const CUSTOM_BOOK_PALETTES = [
  { spineColor: '#6E1416', coverTint: '#5A1012', accentColor: '#FACC15' },
  { spineColor: '#0E4C78', coverTint: '#0B3E63', accentColor: '#E5B965' },
  { spineColor: '#254738', coverTint: '#1B362A', accentColor: '#D6B167' },
  { spineColor: '#5C4028', coverTint: '#47301D', accentColor: '#D5AE69' },
  { spineColor: '#1E3250', coverTint: '#16263D', accentColor: '#E5B965' },
];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadArchiveState(): Promise<ArchiveCustomState> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => {
        const val = req.result as ArchiveCustomState | undefined;
        resolve(
          val
            ? {
                universityLogo: val.universityLogo ?? null,
                bookOverrides: val.bookOverrides ?? {},
                customBooks: val.customBooks ?? [],
              }
            : {
                universityLogo: null,
                bookOverrides: {},
                customBooks: [],
              }
        );
      };
      req.onerror = () =>
        resolve({ universityLogo: null, bookOverrides: {}, customBooks: [] });
    });
  } catch {
    return { universityLogo: null, bookOverrides: {}, customBooks: [] };
  }
}

export async function saveArchiveState(state: ArchiveCustomState): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore persistence failures gracefully
  }
}

function buildCustomYearbookItem(
  entry: CustomBookEntry,
  index: number,
  template: YearbookItem
): YearbookItem {
  const palette = CUSTOM_BOOK_PALETTES[index % CUSTOM_BOOK_PALETTES.length];
  const currentYear = String(new Date(entry.createdAt || Date.now()).getFullYear());
  return {
    ...template,
    id: entry.id,
    code: `HVU-KY-${currentYear}-${String(index + 1).padStart(2, '0')}`,
    title: entry.title,
    shortTitle: entry.title,
    subtitle: 'Ấn phẩm Kỷ yếu Trường Đại học Hùng Vương',
    year: currentYear,
    faculty: 'Trường Đại học Hùng Vương',
    pageCount: 10,
    coverImage: entry.coverImage,
    secondaryImage: entry.coverImage,
    hasDesignedCover: true,
    spineColor: palette.spineColor,
    coverTint: palette.coverTint,
    accentColor: palette.accentColor,
    textColor: '#FFFDF8',
    summary: `Ấn phẩm "${entry.title}" lưu trữ tại Thư viện Kỷ yếu Số Trường Đại học Hùng Vương.`,
    pdfUrl: entry.pdfUrl,
    customPdfBytes: undefined,
    customFileName: undefined,
    isCustom: true,
  };
}

export function applyBookOverrides(
  baseBooks: YearbookItem[],
  overrides: Record<string, BookOverride>,
  customBooks: CustomBookEntry[] = []
): YearbookItem[] {
  const template = baseBooks[0];
  const customItems = customBooks.map((entry, idx) =>
    buildCustomYearbookItem(entry, idx, template)
  );
  const combined = [...baseBooks, ...customItems];

  return combined.map((book) => {
    const ov = overrides[book.id];
    if (!ov) return book;
    return {
      ...book,
      ...ov,
      shortTitle: ov.shortTitle ?? ov.title ?? book.shortTitle,
    };
  });
}
