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

export const AUTH_SESSION_KEY = 'hvu_archive_admin_auth';
export const ADMIN_TOKEN_KEY = 'hvu_archive_admin_token';

const CUSTOM_BOOK_PALETTES = [
  { spineColor: '#6E1416', coverTint: '#5A1012', accentColor: '#FACC15' },
  { spineColor: '#0E4C78', coverTint: '#0B3E63', accentColor: '#E5B965' },
  { spineColor: '#254738', coverTint: '#1B362A', accentColor: '#D6B167' },
  { spineColor: '#5C4028', coverTint: '#47301D', accentColor: '#D5AE69' },
  { spineColor: '#1E3250', coverTint: '#16263D', accentColor: '#E5B965' },
];

export function getStoredAdminToken(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string): void {
  try {
    sessionStorage.setItem(AUTH_SESSION_KEY, '1');
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredAdminToken(): void {
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<string> {
  const res = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  let data: { ok?: boolean; token?: string; error?: string } | null = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok || !data?.ok || !data?.token) {
    if (res.status === 404 || res.status === 502 || res.status === 503) {
      throw new Error(
        'Không kết nối được API quản trị (/api/auth/verify). Vui lòng kiểm tra dịch vụ Node API trên máy chủ.'
      );
    }
    throw new Error(data?.error || 'Tên đăng nhập hoặc mật khẩu không chính xác.');
  }

  setStoredAdminToken(data.token);
  return data.token;
}

export function uploadAssetToServer(
  file: File,
  kind: 'cover' | 'pdf',
  onProgress?: (percent: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const token = getStoredAdminToken();
    if (!token) {
      reject(new Error('Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng xuất và đăng nhập lại.'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open(
      'POST',
      `/api/upload?kind=${kind}&filename=${encodeURIComponent(file.name)}`,
      true
    );
    xhr.setRequestHeader('X-Admin-Token', token);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let data: { ok?: boolean; url?: string; error?: string } | null = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && data?.ok && data?.url) {
        resolve(data.url);
        return;
      }

      if (xhr.status === 401) {
        clearStoredAdminToken();
      }
      if (xhr.status === 413) {
        reject(new Error('Tệp vượt quá giới hạn dung lượng cho phép của máy chủ web (413).'));
        return;
      }
      reject(
        new Error(
          data?.error ||
            `Tải tệp lên máy chủ thất bại (HTTP ${xhr.status}).`
        )
      );
    };

    xhr.onerror = () => {
      reject(new Error('Lỗi kết nối mạng khi tải tệp lên máy chủ.'));
    };

    xhr.send(file);
  });
}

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

async function readLocalFallbackState(): Promise<ArchiveCustomState> {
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

async function writeLocalCacheState(state: ArchiveCustomState): Promise<void> {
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
    // Ignore local cache write errors
  }
}

export async function loadArchiveState(): Promise<ArchiveCustomState> {
  try {
    const res = await fetch('/api/archive', { cache: 'no-store' });
    if (res.ok) {
      const val = (await res.json()) as Partial<ArchiveCustomState>;
      const normalized: ArchiveCustomState = {
        universityLogo: val.universityLogo ?? null,
        bookOverrides: val.bookOverrides ?? {},
        customBooks: val.customBooks ?? [],
      };
      void writeLocalCacheState(normalized);
      return normalized;
    }
  } catch {
    // Fall back to local IndexedDB cache if server API is unreachable
  }
  return readLocalFallbackState();
}

export async function saveArchiveState(state: ArchiveCustomState): Promise<void> {
  const token = getStoredAdminToken();
  if (!token) {
    throw new Error(
      'Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng xuất và đăng nhập lại trước khi lưu.'
    );
  }

  const res = await fetch('/api/archive', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Token': token,
    },
    body: JSON.stringify({
      universityLogo: state.universityLogo ?? null,
      bookOverrides: state.bookOverrides ?? {},
      customBooks: state.customBooks ?? [],
    }),
  });

  if (!res.ok) {
    let errMsg = `Không thể lưu thay đổi lên máy chủ (HTTP ${res.status}).`;
    try {
      const errJson = (await res.json()) as { error?: string };
      if (errJson?.error) errMsg = errJson.error;
    } catch {
      // Ignore parse error
    }
    if (res.status === 401) {
      clearStoredAdminToken();
    } else if (res.status === 404 || res.status === 502 || res.status === 503) {
      errMsg =
        'Máy chủ chưa kết nối được API lưu trữ (/api/archive). Vui lòng kiểm tra dịch vụ Node API và Proxy trên VPS.';
    }
    throw new Error(errMsg);
  }

  await writeLocalCacheState(state);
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
