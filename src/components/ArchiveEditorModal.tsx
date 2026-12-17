import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  RotateCcw,
  Image as ImageIcon,
  Link2,
  Check,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  Trash2,
  FileText,
} from 'lucide-react';
import { YearbookItem } from '../data/yearbooks';
import {
  BookOverride,
  CustomBookEntry,
  clearStoredAdminToken,
  getStoredAdminToken,
  uploadAssetToServer,
  verifyAdminCredentials,
} from '../utils/archiveStore';

interface ArchiveEditorModalProps {
  books: YearbookItem[];
  initialBookId?: string | null;
  overrides: Record<string, BookOverride>;
  onSaveBookOverride: (bookId: string, override: BookOverride) => Promise<void>;
  onResetBookOverride: (bookId: string) => Promise<void>;
  onAddCustomBook: (
    entry: Omit<CustomBookEntry, 'id' | 'createdAt'>
  ) => Promise<string>;
  onDeleteCustomBook: (bookId: string) => Promise<void>;
  onClose: () => void;
}

export const ArchiveEditorModal: React.FC<ArchiveEditorModalProps> = ({
  books,
  initialBookId,
  overrides,
  onSaveBookOverride,
  onResetBookOverride,
  onAddCustomBook,
  onDeleteCustomBook,
  onClose,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(getStoredAdminToken())
  );
  const [loginBusy, setLoginBusy] = useState(false);

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Editor mode: edit existing book OR create a new book
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState<string>(
    initialBookId || books[0]?.id || ''
  );

  const selectedBook =
    books.find((b) => b.id === selectedBookId) ?? books[0];

  const [title, setTitle] = useState(selectedBook.title);
  const [coverImage, setCoverImage] = useState(selectedBook.coverImage);
  const [pdfUrl, setPdfUrl] = useState(selectedBook.pdfUrl ?? '');
  const [coverChanged, setCoverChanged] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showSuccessToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    setToastVisible(true);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
      toastTimerRef.current = setTimeout(() => setToastMsg(null), 400);
    }, 3500);
  };

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedPdfName, setUploadedPdfName] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [pdfUploadProgress, setPdfUploadProgress] = useState<number | null>(null);

  const SERVER_PDFS = [
    { label: 'Cẩm nang HVU (54 MB)', path: '/pdf/Camnang.pdf', size: '54 MB' },
    { label: 'Kỷ yếu 20 năm (241 MB)', path: '/pdf/Kyyeu20nam.pdf', size: '241 MB' },
    { label: 'Kỷ yếu 60 năm (184 MB)', path: '/pdf/Kyyeu60nam.pdf', size: '184 MB' },
  ];

  const SERVER_COVERS = [
    { label: 'Bìa 20 năm', path: '/assets/images/Kyyeu20nam.jpg' },
    { label: 'Bìa 60 năm', path: '/assets/images/Kyyeu60nam.jpg' },
    { label: 'Bìa Cẩm nang', path: '/assets/images/Camnang.jpg' },
    { label: 'Bìa Tạp chí KH&CN', path: '/assets/images/tapchi.jpg' },
    { label: 'Bìa Huân chương', path: '/assets/images/Huanchuong.jpg' },
    { label: 'Bìa Quy mô', path: '/assets/images/Quymo.jpg' },
  ];

  useEffect(() => {
    if (isAddingNew) return;
    const b = books.find((item) => item.id === selectedBookId) ?? books[0];
    if (!b) return;
    if (b.id !== selectedBookId) {
      setSelectedBookId(b.id);
    }
    setTitle(b.title);
    setCoverImage(b.coverImage);
    setPdfUrl(b.pdfUrl ?? '');
    setUploadedPdfName(null);
    setCoverChanged(false);
    setErrorMsg(null);
  }, [selectedBookId, books, isAddingNew]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      await verifyAdminCredentials(username.trim(), password);
      setIsAuthenticated(true);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Tên đăng nhập hoặc mật khẩu không chính xác.'
      );
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUsername('');
    setPassword('');
    setLoginError(null);
    clearStoredAdminToken();
  };

  const startAddNewMode = () => {
    setIsAddingNew(true);
    setTitle('');
    setCoverImage('');
    setPdfUrl('');
    setCoverChanged(false);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const cancelAddNewMode = () => {
    setIsAddingNew(false);
    const b = books.find((item) => item.id === selectedBookId) ?? books[0];
    if (b) {
      setTitle(b.title);
      setCoverImage(b.coverImage);
      setPdfUrl(b.pdfUrl ?? '');
    }
    setCoverChanged(false);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg('Đang tải ảnh bìa lên máy chủ...');
    setCoverUploading(true);
    try {
      const uploadedUrl = await uploadAssetToServer(file, 'cover');
      setCoverImage(uploadedUrl);
      setCoverChanged(true);
      setStatusMsg(
        isAddingNew
          ? 'Đã tải ảnh bìa lên máy chủ. Nhấn "Thêm lên kệ sách" để hoàn tất.'
          : 'Đã tải ảnh bìa lên máy chủ. Nhấn "Lưu thay đổi" để cập nhật cho mọi người.'
      );
    } catch (err) {
      setStatusMsg(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải ảnh bìa lên máy chủ.'
      );
      if (!getStoredAdminToken()) setIsAuthenticated(false);
    } finally {
      setCoverUploading(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('Vui lòng chọn tệp tài liệu định dạng PDF (.pdf).');
      return;
    }
    setErrorMsg(null);
    setPdfUploadProgress(0);
    setStatusMsg(`Đang tải tệp PDF "${file.name}" lên máy chủ...`);
    try {
      const uploadedUrl = await uploadAssetToServer(file, 'pdf', (pct) => {
        setPdfUploadProgress(pct);
      });
      setPdfUrl(uploadedUrl);
      setUploadedPdfName(file.name);
      setStatusMsg(
        `Đã tải tệp PDF "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) lên máy chủ. Nhấn "Lưu thay đổi" để áp dụng.`
      );
    } catch (err) {
      setStatusMsg(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tải tệp PDF lên máy chủ.'
      );
      if (!getStoredAdminToken()) setIsAuthenticated(false);
    } finally {
      setPdfUploadProgress(null);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const cleanTitle = title.trim();
    let cleanCover = coverImage.trim();
    let cleanPdfUrl = pdfUrl.trim();

    // Auto-normalize relative paths without leading slash
    if (
      cleanCover &&
      !cleanCover.startsWith('http://') &&
      !cleanCover.startsWith('https://') &&
      !cleanCover.startsWith('/') &&
      !cleanCover.startsWith('blob:') &&
      !cleanCover.startsWith('data:')
    ) {
      cleanCover = '/' + cleanCover;
    }

    if (
      cleanPdfUrl &&
      !cleanPdfUrl.startsWith('http://') &&
      !cleanPdfUrl.startsWith('https://') &&
      !cleanPdfUrl.startsWith('/') &&
      !cleanPdfUrl.startsWith('blob:') &&
      !cleanPdfUrl.startsWith('data:')
    ) {
      cleanPdfUrl = '/' + cleanPdfUrl;
    }

    if (!cleanTitle) {
      setErrorMsg('Vui lòng nhập tên kỷ yếu.');
      return;
    }

    if (isAddingNew) {
      if (!cleanCover) {
        setErrorMsg('Vui lòng chọn ảnh từ máy hoặc dán link ảnh bìa.');
        return;
      }
      setBusy(true);
      try {
        const newId = await onAddCustomBook({
          title: cleanTitle,
          coverImage: cleanCover,
          pdfUrl: cleanPdfUrl || undefined,
        });
        setIsAddingNew(false);
        setSelectedBookId(newId);
        setStatusMsg(`Đã thêm cuốn "${cleanTitle}" lên kệ sách 3D.`);
        showSuccessToast(`✅ Thêm thành công! Cuốn "${cleanTitle}" đã được lưu lên máy chủ.`);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Không thể thêm cuốn kỷ yếu lên máy chủ.'
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      await onSaveBookOverride(selectedBook.id, {
        title: cleanTitle,
        shortTitle: cleanTitle,
        coverImage: cleanCover || selectedBook.coverImage,
        hasDesignedCover: coverChanged ? true : selectedBook.hasDesignedCover,
        pdfUrl: cleanPdfUrl || undefined,
      });
      setStatusMsg('Đã lưu thay đổi lên máy chủ và cập nhật trực tiếp lên kệ sách 3D.');
      showSuccessToast('✅ Lưu thành công! Thay đổi đã được lưu lên máy chủ cho mọi người.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể lưu thay đổi lên máy chủ.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetBook = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onResetBookOverride(selectedBook.id);
      setStatusMsg('Đã khôi phục cuốn kỷ yếu về dữ liệu gốc.');
      showSuccessToast('✅ Đã khôi phục cuốn kỷ yếu về dữ liệu gốc.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể khôi phục dữ liệu trên máy chủ.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCustom = async () => {
    if (!selectedBook.isCustom) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const deletedTitle = selectedBook.title;
      await onDeleteCustomBook(selectedBook.id);
      const fallback = books.find((b) => b.id !== selectedBook.id) ?? books[0];
      if (fallback) {
        setSelectedBookId(fallback.id);
      }
      setStatusMsg(`Đã xóa cuốn "${deletedTitle}" khỏi kệ sách.`);
      showSuccessToast(`✅ Đã xóa cuốn "${deletedTitle}" khỏi kệ sách.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xóa cuốn kỷ yếu trên máy chủ.'
      );
    } finally {
      setBusy(false);
    }
  };

  // Unauthenticated Login Gate
  if (!isAuthenticated) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Đăng nhập quản trị thư viện số HVU"
        className="fixed inset-0 z-50 bg-[#23090A]/60 flex items-center justify-center p-4"
      >
        <div className="bg-white text-[#5A1012] border border-[#8B1A1A]/15 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
          <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#8B1A1A]/10 bg-[#FFF7E6]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#6E1416] text-[#FACC15] flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D96B08]">
                  Tùy chỉnh thư viện số HVU
                </p>
                <h2 className="font-serif text-lg font-bold text-[#6E1416]">
                  Đăng nhập quản trị
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[#8B1A1A]/10 text-[#57534E] hover:text-[#6E1416] cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
            {loginError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-[#9E1B1E]/10 border border-[#9E1B1E]/25 text-xs font-medium text-[#9E1B1E]">
                {loginError}
              </div>
            )}

            <div>
              <label
                htmlFor="hvu-admin-user"
                className="block text-xs font-semibold text-[#5A1012] mb-1.5"
              >
                Tên đăng nhập
              </label>
              <input
                id="hvu-admin-user"
                type="text"
                autoFocus
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setLoginError(null);
                }}
                placeholder="Nhập tên đăng nhập"
                className="w-full px-3.5 py-2.5 bg-[#FFFBF2] border border-[#8B1A1A]/20 focus:border-[#EA580C] focus:outline-none rounded-lg text-sm text-[#5A1012]"
                required
              />
            </div>

            <div>
              <label
                htmlFor="hvu-admin-pass"
                className="block text-xs font-semibold text-[#5A1012] mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="hvu-admin-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="Nhập mật khẩu"
                  className="w-full pl-3.5 pr-10 py-2.5 bg-[#FFFBF2] border border-[#8B1A1A]/20 focus:border-[#EA580C] focus:outline-none rounded-lg text-sm text-[#5A1012]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#6E1416] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#5A1012] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={loginBusy}
                className="px-5 py-2.5 bg-[#6E1416] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {loginBusy ? 'Đang xác thực...' : 'Đăng nhập'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Authenticated Minimalist Multi-Book Editor (Add / Edit / Delete)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tùy chỉnh thư viện số HVU"
      className="fixed inset-0 z-50 bg-[#23090A]/60 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div className="bg-white text-[#5A1012] border border-[#8B1A1A]/15 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#8B1A1A]/10 bg-[#FFF7E6] shrink-0">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D96B08]">
              Tùy chỉnh thư viện số HVU · {books.length} cuốn
            </p>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#6E1416]">
              {isAddingNew ? 'Thêm Kỷ Yếu Mới' : 'Quản Lý & Cập Nhật Kỷ Yếu'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              title="Đăng xuất quản trị"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#8B1A1A]/15 bg-white hover:border-[#EA580C] text-xs font-medium text-[#6E1416] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-[#8B1A1A]/10 text-[#57534E] hover:text-[#6E1416] cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmitForm} className="flex-1 overflow-y-auto p-6 space-y-5 archive-scroll">
          {statusMsg && (
            <div className="px-4 py-3 bg-[#FFF7E6] border border-[#F58220]/40 rounded-lg text-sm text-[#5A1012] flex items-center gap-2.5">
              <Check className="w-4 h-4 text-[#D96B08] shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="px-4 py-3 bg-[#9E1B1E]/10 border border-[#9E1B1E]/25 rounded-lg text-sm text-[#9E1B1E] font-medium">
              {errorMsg}
            </div>
          )}

          {/* 0. Chọn cuốn kỷ yếu hoặc bấm Thêm cuốn mới */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="select-yearbook"
                className="block text-xs font-semibold text-[#6E1416]"
              >
                {isAddingNew ? 'Đang tạo cuốn kỷ yếu mới' : 'Chọn cuốn kỷ yếu'}
              </label>

              {isAddingNew ? (
                <button
                  type="button"
                  onClick={cancelAddNewMode}
                  className="text-xs font-semibold text-[#9E1B1E] hover:underline cursor-pointer"
                >
                  Quay lại danh sách
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startAddNewMode}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#6E1416] hover:bg-[#EA580C] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>Thêm cuốn mới</span>
                </button>
              )}
            </div>

            {!isAddingNew && (
              <select
                id="select-yearbook"
                value={selectedBook.id}
                onChange={(e) => {
                  setSelectedBookId(e.target.value);
                  setStatusMsg(null);
                }}
                className="w-full px-3.5 py-2.5 bg-[#FFFBF2] border border-[#8B1A1A]/20 focus:border-[#EA580C] focus:outline-none rounded-lg text-sm font-medium text-[#5A1012]"
              >
                {books.map((b, i) => (
                  <option key={b.id} value={b.id}>
                    {String(i + 1).padStart(2, '0')}. {b.title}
                    {b.isCustom
                      ? ' · Thêm mới'
                      : overrides[b.id]
                      ? ' · Đã tùy chỉnh'
                      : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 1. Tên kỷ yếu */}
          <div>
            <label
              htmlFor="yearbook-title-input"
              className="block text-xs font-semibold text-[#6E1416] mb-1.5"
            >
              Tên kỷ yếu
            </label>
            <input
              id="yearbook-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Kỷ Yếu Lễ Tốt Nghiệp Khóa K21"
              className="w-full px-3.5 py-2.5 bg-[#FFFBF2] border border-[#8B1A1A]/20 focus:border-[#EA580C] focus:outline-none rounded-lg text-sm text-[#5A1012]"
              required
            />
          </div>

          {/* 2. Ảnh kỷ yếu */}
          <div>
            <span className="block text-xs font-semibold text-[#6E1416] mb-1.5">
              Ảnh bìa kỷ yếu
            </span>
            <div className="p-4 bg-[#FFFBF2] border border-[#8B1A1A]/15 rounded-xl flex flex-col sm:flex-row gap-4 items-center">
              <div className="w-full sm:w-44 aspect-[16/11] bg-[#3B0D10] rounded-lg overflow-hidden shrink-0 border border-[#8B1A1A]/10 flex items-center justify-center">
                {coverImage ? (
                  <img
                    src={coverImage}
                    alt="Xem trước ảnh bìa"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-[#FDE68A]/70 px-3">
                    <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-70" />
                    <span className="text-[11px]">Chưa chọn ảnh</span>
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={coverUploading}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#8B1A1A]/20 bg-white hover:border-[#EA580C] disabled:opacity-60 text-xs font-semibold text-[#6E1416] rounded-lg transition-colors cursor-pointer shadow-sm"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#D96B08]" />
                    <span>{coverUploading ? 'Đang tải ảnh lên...' : 'Chọn ảnh từ máy'}</span>
                  </button>
                </div>

                {/* Quick Pick Server Covers */}
                <div>
                  <p className="text-[11px] font-medium text-[#78716C] mb-1">
                    Hoặc chọn nhanh ảnh có sẵn trên máy chủ:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SERVER_COVERS.map((sc) => {
                      const isSelected = coverImage === sc.path;
                      return (
                        <button
                          key={sc.path}
                          type="button"
                          onClick={() => {
                            setCoverImage(sc.path);
                            setCoverChanged(true);
                            setErrorMsg(null);
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#6E1416] text-[#FFF8EB] border-[#6E1416] shadow-sm'
                              : 'bg-white hover:bg-[#FFF7E6] text-[#6E1416] border-[#8B1A1A]/20'
                          }`}
                        >
                          {sc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="yearbook-image-url"
                    className="flex items-center gap-1 text-[11px] font-medium text-[#78716C] mb-1"
                  >
                    <ImageIcon className="w-3 h-3 text-[#D96B08]" />
                    <span>Hoặc dán link ảnh bìa</span>
                  </label>
                  <input
                    id="yearbook-image-url"
                    type="text"
                    value={coverImage.startsWith('data:') ? '' : coverImage}
                    onChange={(e) => {
                      setCoverImage(e.target.value);
                      setCoverChanged(true);
                      setErrorMsg(null);
                    }}
                    placeholder={
                      coverImage.startsWith('data:')
                        ? 'Đang sử dụng ảnh đã tải lên từ máy'
                        : 'Ví dụ: /assets/images/Kyyeu60nam.jpg'
                    }
                    className="w-full px-3 py-2 bg-white border border-[#8B1A1A]/15 focus:border-[#EA580C] focus:outline-none rounded-lg text-xs text-[#5A1012]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Tệp tài liệu PDF */}
          <div className="p-4 bg-[#FFFBF2] border border-[#8B1A1A]/15 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="yearbook-pdf-url"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E1416]"
              >
                <FileText className="w-4 h-4 text-[#D96B08]" />
                <span>Tệp PDF kỷ yếu (Xem dạng lật trang)</span>
              </label>
              {pdfUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPdfUrl('');
                    setUploadedPdfName(null);
                  }}
                  className="text-[11px] text-[#9E1B1E] hover:underline cursor-pointer"
                >
                  Xóa PDF
                </button>
              )}
            </div>

            {/* Upload PDF from PC */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePdfUpload}
                className="sr-only"
              />
              <button
                type="button"
                disabled={pdfUploadProgress !== null}
                onClick={() => pdfInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#8B1A1A]/20 bg-white hover:border-[#EA580C] disabled:opacity-60 text-xs font-semibold text-[#6E1416] rounded-lg transition-colors cursor-pointer shadow-sm"
              >
                <Upload className="w-3.5 h-3.5 text-[#D96B08]" />
                <span>
                  {pdfUploadProgress !== null
                    ? `Đang tải lên máy chủ (${pdfUploadProgress}%)...`
                    : 'Chọn file PDF từ máy tính'}
                </span>
              </button>

              {uploadedPdfName && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-xs font-medium">
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>Đã nạp: {uploadedPdfName}</span>
                </span>
              )}
            </div>

            {/* Quick Pick Server PDFs */}
            <div>
              <p className="text-[11px] font-medium text-[#78716C] mb-1.5 flex items-center gap-1">
                <span>Hoặc chọn nhanh file PDF có sẵn trên máy chủ:</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {SERVER_PDFS.map((sp) => {
                  const isSelected = pdfUrl === sp.path;
                  return (
                    <button
                      key={sp.path}
                      type="button"
                      onClick={() => {
                        setPdfUrl(sp.path);
                        setUploadedPdfName(null);
                        setErrorMsg(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#6E1416] text-[#FFF8EB] border-[#6E1416] shadow-sm'
                          : 'bg-white hover:bg-[#FFF7E6] text-[#5A1012] border-[#8B1A1A]/20'
                      }`}
                    >
                      <FileText className={`w-3.5 h-3.5 ${isSelected ? 'text-[#FACC15]' : 'text-[#D96B08]'}`} />
                      <span>{sp.label}</span>
                      <span className={`text-[10px] ${isSelected ? 'text-amber-200' : 'text-[#78716C]'}`}>({sp.size})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Or custom URL */}
            <div>
              <label
                htmlFor="yearbook-pdf-url"
                className="flex items-center gap-1 text-[11px] font-medium text-[#78716C] mb-1"
              >
                <Link2 className="w-3 h-3 text-[#D96B08]" />
                <span>Hoặc dán link đường dẫn file PDF:</span>
              </label>
              <input
                id="yearbook-pdf-url"
                type="text"
                value={pdfUrl.startsWith('blob:') ? '' : pdfUrl}
                onChange={(e) => {
                  setPdfUrl(e.target.value);
                  setUploadedPdfName(null);
                }}
                placeholder={
                  pdfUrl.startsWith('blob:')
                    ? 'Đang sử dụng file PDF vừa tải lên từ máy tính'
                    : 'Ví dụ: /pdf/Kyyeu60nam.pdf hoặc https://.../file.pdf'
                }
                className="w-full px-3.5 py-2 bg-white border border-[#8B1A1A]/20 focus:border-[#EA580C] focus:outline-none rounded-lg text-xs text-[#5A1012]"
              />
              <p className="mt-1 text-[10px] text-[#78716C]">
                Hệ thống tự động hỗ trợ cả đường dẫn thiếu dấu gạch chéo (ví dụ <code className="font-mono text-[#6E1416]">pdf/Kyyeu60nam.pdf</code> sẽ tự chuẩn hóa thành <code className="font-mono text-[#6E1416]">/pdf/Kyyeu60nam.pdf</code>).
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#8B1A1A]/10">
            <div>
              {!isAddingNew && selectedBook.isCustom ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteCustom}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#9E1B1E]/25 hover:bg-[#9E1B1E]/10 text-xs font-semibold text-[#9E1B1E] rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa cuốn này</span>
                </button>
              ) : !isAddingNew && overrides[selectedBook.id] ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetBook}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#8B1A1A]/20 hover:border-[#EA580C] text-xs font-medium text-[#57534E] hover:text-[#9E1B1E] rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi phục mặc định</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={isAddingNew ? cancelAddNewMode : onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#5A1012] cursor-pointer"
              >
                {isAddingNew ? 'Hủy thêm mới' : 'Đóng'}
              </button>
              <button
                type="submit"
                disabled={busy || coverUploading || pdfUploadProgress !== null}
                className="px-5 py-2.5 bg-[#9E1B1E] hover:bg-[#EA580C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {busy
                  ? 'Đang lưu...'
                  : isAddingNew
                  ? 'Thêm lên kệ sách'
                  : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed top-5 right-5 z-[9999] max-w-md px-5 py-3.5 bg-white border border-emerald-300/70 shadow-2xl rounded-xl flex items-start gap-3 transition-all duration-400 ${
            toastVisible
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-3 pointer-events-none'
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5">
            <Check className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1a1a1a]">Cập nhật thành công</p>
            <p className="text-xs text-[#78716C] mt-0.5">{toastMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => { setToastVisible(false); setTimeout(() => setToastMsg(null), 300); }}
            className="ml-2 mt-0.5 text-[#78716C] hover:text-[#1a1a1a] cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
