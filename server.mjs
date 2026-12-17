import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createArchiveApp } from './server/archiveApi.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';

const app = express();
app.use(createArchiveApp(__dirname));

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      acceptRanges: true,
      setHeaders(res, filePath) {
        if (filePath.toLowerCase().endsWith('.pdf')) {
          res.setHeader('Accept-Ranges', 'bytes');
        }
      },
    })
  );

  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = app.listen(PORT, HOST, () => {
  console.log(`[HVU Bookshelf API] Listening on http://${HOST}:${PORT}`);
});

// Allow large PDF uploads over slow connections without timing out
server.requestTimeout = 0;
server.headersTimeout = 0;
