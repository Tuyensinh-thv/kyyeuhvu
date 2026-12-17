import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_ADMIN_USER = process.env.ARCHIVE_ADMIN_USER || 'admin';
const DEFAULT_ADMIN_PASS = process.env.ARCHIVE_ADMIN_PASS || 'Hvu2026@!';

const EMPTY_STATE = {
  universityLogo: null,
  bookOverrides: {},
  customBooks: [],
};

function getExpectedToken() {
  return Buffer.from(`${DEFAULT_ADMIN_USER}:${DEFAULT_ADMIN_PASS}`, 'utf8').toString('base64');
}

function isAuthorizedRequest(req) {
  const headerToken = String(req.headers['x-admin-token'] || '').trim();
  if (!headerToken) return false;
  const expected = getExpectedToken();
  const a = Buffer.from(headerToken, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function sanitizeFileName(rawName, fallbackExt) {
  const base = path.basename(rawName || `file${fallbackExt}`);
  const ext = path.extname(base).toLowerCase() || fallbackExt;
  const stem = path
    .basename(base, path.extname(base))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'file';
  return `${Date.now()}-${stem}${ext}`;
}

function ensureStorageDirs(rootDir) {
  const storageDir = path.join(rootDir, 'storage');
  const uploadsDir = path.join(storageDir, 'uploads');
  const coversDir = path.join(uploadsDir, 'covers');
  const pdfsDir = path.join(uploadsDir, 'pdfs');
  const stateFile = path.join(storageDir, 'archive-state.json');

  fs.mkdirSync(coversDir, { recursive: true });
  fs.mkdirSync(pdfsDir, { recursive: true });

  return { storageDir, uploadsDir, coversDir, pdfsDir, stateFile };
}

function readStateFile(stateFile) {
  try {
    if (!fs.existsSync(stateFile)) {
      return { ...EMPTY_STATE };
    }
    const raw = fs.readFileSync(stateFile, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      universityLogo: parsed.universityLogo ?? null,
      bookOverrides: parsed.bookOverrides && typeof parsed.bookOverrides === 'object' ? parsed.bookOverrides : {},
      customBooks: Array.isArray(parsed.customBooks) ? parsed.customBooks : [],
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

function writeStateFile(stateFile, state) {
  const payload = {
    universityLogo: state?.universityLogo ?? null,
    bookOverrides: state?.bookOverrides && typeof state.bookOverrides === 'object' ? state.bookOverrides : {},
    customBooks: Array.isArray(state?.customBooks) ? state.customBooks : [],
    updatedAt: new Date().toISOString(),
  };
  const tmpFile = `${stateFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpFile, stateFile);
  return payload;
}

/**
 * Creates an Express app/middleware handling `/api/*` and `/uploads/*`
 * for persisting yearbook edits and uploaded cover/PDF files on the server.
 * @param {string} rootDir
 */
export function createArchiveApp(rootDir) {
  const { uploadsDir, coversDir, pdfsDir, stateFile } = ensureStorageDirs(rootDir);
  const app = express();

  // Disable caching on API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'server-storage' });
  });

  // Verify admin login credentials
  app.post('/api/auth/verify', express.json({ limit: '1mb' }), (req, res) => {
    const user = String(req.body?.username || '').trim();
    const pass = String(req.body?.password || '');
    if (user === DEFAULT_ADMIN_USER && pass === DEFAULT_ADMIN_PASS) {
      res.json({ ok: true, token: getExpectedToken() });
      return;
    }
    res.status(401).json({
      ok: false,
      error: 'Tên đăng nhập hoặc mật khẩu không chính xác.',
    });
  });

  // Public: Load persisted archive state from server
  app.get('/api/archive', (_req, res) => {
    const state = readStateFile(stateFile);
    res.json(state);
  });

  // Protected: Save archive state to server disk
  app.put('/api/archive', express.json({ limit: '50mb' }), (req, res) => {
    if (!isAuthorizedRequest(req)) {
      res.status(401).json({
        ok: false,
        error: 'Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng xuất và đăng nhập lại.',
      });
      return;
    }
    try {
      const saved = writeStateFile(stateFile, req.body);
      res.json({ ok: true, state: saved });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: `Lỗi ghi dữ liệu lên máy chủ: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  });

  // Protected: Stream binary upload (covers or large PDFs up to 500MB+) directly to disk
  app.post('/api/upload', (req, res) => {
    if (!isAuthorizedRequest(req)) {
      req.resume();
      res.status(401).json({
        ok: false,
        error: 'Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng xuất và đăng nhập lại.',
      });
      return;
    }

    const kind = req.query.kind === 'pdf' ? 'pdf' : 'cover';
    const rawName = String(req.query.filename || (kind === 'pdf' ? 'document.pdf' : 'cover.jpg'));
    const ext = path.extname(rawName).toLowerCase();

    if (kind === 'pdf') {
      if (ext && ext !== '.pdf') {
        req.resume();
        res.status(400).json({ ok: false, error: 'Chỉ hỗ trợ tệp định dạng .pdf.' });
        return;
      }
    } else {
      const allowedImageExts = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);
      if (ext && !allowedImageExts.has(ext)) {
        req.resume();
        res.status(400).json({ ok: false, error: 'Định dạng ảnh bìa không hợp lệ.' });
        return;
      }
    }

    const targetDir = kind === 'pdf' ? pdfsDir : coversDir;
    const subUrl = kind === 'pdf' ? 'pdfs' : 'covers';
    const safeName = sanitizeFileName(rawName, kind === 'pdf' ? '.pdf' : '.jpg');
    const destPath = path.join(targetDir, safeName);
    const tempPath = `${destPath}.part`;

    let totalBytes = 0;
    const writeStream = fs.createWriteStream(tempPath);
    let aborted = false;

    const cleanupTemp = () => {
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {
        // Ignore cleanup errors
      }
    };

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
    });

    req.on('aborted', () => {
      aborted = true;
      writeStream.destroy();
      cleanupTemp();
    });

    writeStream.on('error', (err) => {
      cleanupTemp();
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          error: `Không thể lưu tệp lên máy chủ: ${err.message}`,
        });
      }
    });

    writeStream.on('finish', () => {
      if (aborted) return;
      try {
        fs.renameSync(tempPath, destPath);
        if (!res.headersSent) {
          res.json({
            ok: true,
            url: `/uploads/${subUrl}/${safeName}`,
            fileName: safeName,
            size: totalBytes,
          });
        }
      } catch (err) {
        cleanupTemp();
        if (!res.headersSent) {
          res.status(500).json({
            ok: false,
            error: `Không thể hoàn tất lưu tệp: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }
    });

    req.pipe(writeStream);
  });

  // Static serving for uploaded covers & PDFs with Range request support
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      acceptRanges: true,
      maxAge: '7d',
      setHeaders(res, filePath) {
        if (filePath.toLowerCase().endsWith('.pdf')) {
          res.setHeader('Accept-Ranges', 'bytes');
        }
      },
    })
  );

  return app;
}
