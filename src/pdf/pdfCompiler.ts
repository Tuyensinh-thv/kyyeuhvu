import { jsPDF } from 'jspdf';
import { YearbookItem } from '../data/yearbooks';
import { getDefaultHvuLogoDataUrl } from '../components/HvuLogo';
import {
  drawHardcoverCanvas,
  loadImageAsset,
  wrapVietnameseText,
} from '../utils/coverArtRenderer';

const compiledPdfCache = new Map<string, Uint8Array>();

export function invalidateCompiledPdfCache(bookId?: string): void {
  if (bookId) {
    const prefix = `${bookId}::`;
    for (const key of compiledPdfCache.keys()) {
      if (key.startsWith(prefix)) {
        compiledPdfCache.delete(key);
      }
    }
  } else {
    compiledPdfCache.clear();
  }
}

// Landscape (khổ ngang) 1.436:1 yearbook dimensions
const PAGE_W = 1120;
const PAGE_H = 780;

function createPageCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FBF8F1';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  ctx.strokeStyle = 'rgba(140, 29, 36, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, PAGE_W - 72, PAGE_H - 72);
  return [canvas, ctx];
}

function drawRunningHeaderFooter(
  ctx: CanvasRenderingContext2D,
  book: YearbookItem,
  pageNumber: number,
  totalPages: number
): void {
  ctx.fillStyle = '#78716C';
  ctx.font = '500 13px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRƯỜNG ĐẠI HỌC HÙNG VƯƠNG · HUNG VUONG UNIVERSITY', 60, 64);
  ctx.textAlign = 'right';
  ctx.fillText(book.code, PAGE_W - 60, 64);

  ctx.strokeStyle = 'rgba(28, 25, 23, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 78);
  ctx.lineTo(PAGE_W - 60, 78);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(60, PAGE_H - 72);
  ctx.lineTo(PAGE_W - 60, PAGE_H - 72);
  ctx.stroke();

  ctx.fillStyle = '#78716C';
  ctx.font = '500 13px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(book.shortTitle, 60, PAGE_H - 48);

  ctx.font = '500 13px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${String(pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`,
    PAGE_W - 60,
    PAGE_H - 48
  );
}

function drawParagraphs(
  ctx: CanvasRenderingContext2D,
  paragraphs: string[],
  startX: number,
  startY: number,
  maxWidth: number,
  lineHeight = 28
): number {
  let y = startY;
  ctx.fillStyle = '#292524';
  ctx.font = '400 17px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'left';

  for (const para of paragraphs) {
    const lines = wrapVietnameseText(ctx, para, maxWidth);
    for (const line of lines) {
      ctx.fillText(line, startX, y);
      y += lineHeight;
    }
    y += 12;
  }
  return y;
}

async function buildYearbookPages(
  book: YearbookItem,
  logoSrc?: string | null
): Promise<HTMLCanvasElement[]> {
  await document.fonts?.ready;
  const pages: HTMLCanvasElement[] = [];
  const totalPages = 10;

  // PAGE 1: Landscape Front Hardcover
  pages.push(await drawHardcoverCanvas(book, PAGE_W, PAGE_H, logoSrc));

  // PAGE 2: Horizontal Flyleaf & Editorial Foreword (2-column landscape composition)
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderFooter(ctx, book, 2, totalPages);

    const leftX = 64;
    const leftW = 470;
    const rightX = 580;
    const rightW = 480;

    // Left column: Official Logo + Title + Metadata
    const logoImg = await loadImageAsset(logoSrc || getDefaultHvuLogoDataUrl());
    if (logoImg) {
      const lSize = 84;
      const ratio = Math.min(lSize / logoImg.width, lSize / logoImg.height);
      const dw = logoImg.width * ratio;
      const dh = logoImg.height * ratio;
      ctx.drawImage(logoImg, leftX, 118, dw, dh);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C1D24';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText('ẤN BẢN LƯU TRỮ CHÍNH THỨC · HVU PRESS', leftX, 232);

    ctx.fillStyle = '#1C1917';
    ctx.font = '700 40px "Be Vietnam Pro", sans-serif';
    const titleLines = wrapVietnameseText(ctx, book.title, leftW);
    let y = 282;
    for (const line of titleLines) {
      ctx.fillText(line, leftX, y);
      y += 46;
    }

    ctx.fillStyle = '#57534E';
    ctx.font = 'italic 500 20px "Be Vietnam Pro", sans-serif';
    const subLines = wrapVietnameseText(ctx, book.subtitle, leftW);
    y += 10;
    for (const line of subLines) {
      ctx.fillText(line, leftX, y);
      y += 28;
    }

    ctx.strokeStyle = '#B48332';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX, y + 18);
    ctx.lineTo(leftX + 110, y + 18);
    ctx.stroke();

    const metaY = PAGE_H - 178;
    ctx.fillStyle = '#57534E';
    ctx.font = '500 14px "Be Vietnam Pro", sans-serif';
    ctx.fillText(`Đơn vị chủ trì: ${book.faculty}`, leftX, metaY);
    ctx.fillText(`Năm phát hành: ${book.year} · Việt Trì, Phú Thọ`, leftX, metaY + 26);
    ctx.fillText(`Mã lưu chiểu số: ${book.code}`, leftX, metaY + 52);

    // Right column: Editor's Note block
    ctx.fillStyle = '#F3EFE4';
    ctx.fillRect(rightX, 132, rightW, 510);
    ctx.strokeStyle = 'rgba(180, 131, 50, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rightX, 132, rightW, 510);

    ctx.fillStyle = '#8C1D24';
    ctx.font = '600 14px "Be Vietnam Pro", sans-serif';
    ctx.fillText('LỜI NGỎ BAN BIÊN TẬP', rightX + 36, 186);

    ctx.fillStyle = '#1C1917';
    ctx.font = 'italic 500 25px "Be Vietnam Pro", sans-serif';
    const noteLines = wrapVietnameseText(ctx, `“${book.editorNote}”`, rightW - 72);
    let ny = 248;
    for (const line of noteLines) {
      ctx.fillText(line, rightX + 36, ny);
      ny += 36;
    }

    ctx.fillStyle = '#57534E';
    ctx.font = '400 15px "Be Vietnam Pro", sans-serif';
    const sumLines = wrapVietnameseText(ctx, book.summary, rightW - 72);
    let sy = 470;
    for (const sl of sumLines) {
      ctx.fillText(sl, rightX + 36, sy);
      sy += 24;
    }

    pages.push(canvas);
  }

  // PAGE 3: Landscape 2-Column Table of Contents + Wide Archival Photo Plate
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderFooter(ctx, book, 3, totalPages);

    const leftX = 64;
    const leftW = 480;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C1D24';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText('MỤC LỤC KỶ YẾU', leftX, 128);

    ctx.fillStyle = '#1C1917';
    ctx.font = '700 38px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Nội Dung Ấn Phẩm', leftX, 174);

    const tocItems = [
      { idx: '01', title: 'Trang bìa & Lời ngỏ Ban Biên tập', page: '01 – 02' },
      { idx: '02', title: `Chương I: ${book.chapters[0]?.title ?? 'Hành trình tri thức'}`, page: '04 – 05' },
      { idx: '03', title: `Chương II: ${book.chapters[1]?.title ?? 'Dấu ấn hội nhập'}`, page: '06 – 07' },
      { idx: '04', title: 'Bảng vàng Danh dự & Gương mặt tiêu biểu', page: '08' },
      { idx: '05', title: 'Lưu bút & Thông điệp Trường ĐH Hùng Vương', page: '09 – 10' },
    ];

    let ty = 245;
    for (const item of tocItems) {
      ctx.fillStyle = '#B48332';
      ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.idx, leftX, ty);

      ctx.fillStyle = '#1C1917';
      ctx.font = '500 17px "Be Vietnam Pro", sans-serif';
      const itemLines = wrapVietnameseText(ctx, item.title, leftW - 110);
      ctx.fillText(itemLines[0] ?? item.title, leftX + 42, ty);

      ctx.fillStyle = '#78716C';
      ctx.font = '500 15px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(item.page, leftX + leftW, ty);

      ctx.strokeStyle = 'rgba(28, 25, 23, 0.1)';
      ctx.beginPath();
      ctx.moveTo(leftX, ty + 20);
      ctx.lineTo(leftX + leftW, ty + 20);
      ctx.stroke();

      ty += 76;
    }

    // Right: Wide Landscape Photo Plate
    const plateImg = await loadImageAsset(book.secondaryImage);
    const imgX = 584;
    const imgY = 122;
    const imgW = 476;
    const imgH = 510;
    if (plateImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(imgX, imgY, imgW, imgH);
      ctx.clip();
      const ratio = Math.max(imgW / plateImg.width, imgH / plateImg.height);
      const dw = plateImg.width * ratio;
      const dh = plateImg.height * ratio;
      ctx.drawImage(plateImg, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
      ctx.restore();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#57534E';
    ctx.font = 'italic 500 14px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      `Ảnh tư liệu 01 · Trường Đại học Hùng Vương (${book.year})`,
      imgX,
      imgY + imgH + 24
    );

    pages.push(canvas);
  }

  // PAGES 4-7: Two Chapters (each chapter has a 2-column narrative+quote spread AND a photo+metrics spread)
  for (let cIdx = 0; cIdx < 2; cIdx++) {
    const ch = book.chapters[cIdx] ?? book.chapters[0];
    const narrativePageNum = 4 + cIdx * 2;
    const visualPageNum = 5 + cIdx * 2;

    // Chapter narrative spread (2 columns)
    {
      const [canvas, ctx] = createPageCanvas();
      drawRunningHeaderFooter(ctx, book, narrativePageNum, totalPages);

      const leftX = 64;
      const leftW = 540;
      const rightX = 648;
      const rightW = 412;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8C1D24';
      ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
      ctx.fillText(ch.kicker, leftX, 128);

      ctx.fillStyle = '#1C1917';
      ctx.font = '700 36px "Be Vietnam Pro", sans-serif';
      const chLines = wrapVietnameseText(ctx, `${ch.index}. ${ch.title}`, leftW);
      let y = 174;
      for (const line of chLines) {
        ctx.fillText(line, leftX, y);
        y += 42;
      }

      ctx.fillStyle = '#57534E';
      ctx.font = 'italic 500 20px "Be Vietnam Pro", sans-serif';
      const leadLines = wrapVietnameseText(ctx, ch.lead, leftW);
      y += 8;
      for (const line of leadLines) {
        ctx.fillText(line, leftX, y);
        y += 28;
      }

      ctx.strokeStyle = 'rgba(180, 131, 50, 0.5)';
      ctx.beginPath();
      ctx.moveTo(leftX, y + 14);
      ctx.lineTo(leftX + 140, y + 14);
      ctx.stroke();

      drawParagraphs(ctx, ch.body, leftX, y + 54, leftW, 29);

      // Right column: Quote card + institutional note
      if (ch.quote) {
        ctx.fillStyle = '#F3EFE4';
        ctx.fillRect(rightX, 128, rightW, 380);
        ctx.strokeStyle = 'rgba(180, 131, 50, 0.4)';
        ctx.strokeRect(rightX, 128, rightW, 380);

        ctx.fillStyle = '#8C1D24';
        ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
        ctx.fillText('TRÍCH DẪN KỶ YẾU', rightX + 32, 174);

        ctx.fillStyle = '#1C1917';
        ctx.font = 'italic 600 23px "Be Vietnam Pro", sans-serif';
        const qLines = wrapVietnameseText(ctx, `“${ch.quote.text}”`, rightW - 64);
        let qy = 224;
        for (const ql of qLines) {
          ctx.fillText(ql, rightX + 32, qy);
          qy += 32;
        }
        ctx.fillStyle = '#8C1D24';
        ctx.font = '600 14px "Be Vietnam Pro", sans-serif';
        ctx.fillText(`— ${ch.quote.author}`, rightX + 32, 444);
        ctx.fillStyle = '#57534E';
        ctx.font = '400 13px "Be Vietnam Pro", sans-serif';
        ctx.fillText(ch.quote.role, rightX + 32, 468);
      }

      // Small archival stamp at bottom right
      ctx.fillStyle = '#57534E';
      ctx.font = '400 14px "Be Vietnam Pro", sans-serif';
      const noteText = `Tài liệu lưu trữ thuộc ấn bản ${book.year} · ${book.faculty}.`;
      const nLines = wrapVietnameseText(ctx, noteText, rightW);
      nLines.forEach((nl, idx) => {
        ctx.fillText(nl, rightX, 560 + idx * 22);
      });

      pages.push(canvas);
    }

    // Chapter wide photo + metrics spread
    {
      const [canvas, ctx] = createPageCanvas();
      drawRunningHeaderFooter(ctx, book, visualPageNum, totalPages);

      const photoSrc = cIdx === 0 ? book.coverImage : book.secondaryImage;
      const photo = await loadImageAsset(photoSrc);
      const px = 64;
      const py = 122;
      const pw = 600;
      const ph = 490;

      if (photo) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, pw, ph);
        ctx.clip();
        const ratio = Math.max(pw / photo.width, ph / photo.height);
        const dw = photo.width * ratio;
        const dh = photo.height * ratio;
        ctx.drawImage(photo, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
        ctx.restore();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#57534E';
      ctx.font = 'italic 500 14px "Be Vietnam Pro", sans-serif';
      ctx.fillText(
        `Tư liệu minh họa Chương ${ch.index} · ${book.faculty}`,
        px,
        py + ph + 26
      );

      // Right column: 4 stacked highlight metrics
      if (ch.highlights) {
        const mx = 700;
        const mw = 356;
        ctx.fillStyle = '#8C1D24';
        ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
        ctx.fillText('CHỈ SỐ & DẤU ẤN TIÊU BIỂU', mx, 134);

        ch.highlights.forEach((hl, i) => {
          const by = 160 + i * 114;
          ctx.fillStyle = '#F3EFE4';
          ctx.fillRect(mx, by, mw, 96);
          ctx.strokeStyle = 'rgba(28, 25, 23, 0.1)';
          ctx.strokeRect(mx, by, mw, 96);

          ctx.fillStyle = '#1C1917';
          ctx.font = '700 30px "Be Vietnam Pro", sans-serif';
          ctx.fillText(hl.value, mx + 22, by + 44);

          ctx.fillStyle = '#57534E';
          ctx.font = '500 14px "Be Vietnam Pro", sans-serif';
          ctx.fillText(hl.label, mx + 22, by + 74);
        });
      }

      pages.push(canvas);
    }
  }

  // PAGE 8: Wide Landscape Honor Roll Table
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderFooter(ctx, book, 8, totalPages);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C1D24';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText('VINH DANH CÁ NHÂN & TẬP THỂ', 64, 128);

    ctx.fillStyle = '#1C1917';
    ctx.font = '700 38px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Bảng Vàng Danh Dự', 64, 174);

    ctx.fillStyle = '#57534E';
    ctx.font = '400 16px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      'Ghi nhận những cá nhân và tập thể có thành tích học tập, nghiên cứu xuất sắc.',
      64,
      208
    );

    const tableY = 238;
    const tableW = PAGE_W - 128;
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(64, tableY, tableW, 42);
    ctx.fillStyle = '#FAF7F0';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText('STT', 84, tableY + 26);
    ctx.fillText('HỌ VÀ TÊN', 150, tableY + 26);
    ctx.fillText('LỚP / ĐƠN VỊ', 420, tableY + 26);
    ctx.fillText('NGÀNH / LĨNH VỰC', 580, tableY + 26);
    ctx.fillText('THÀNH TÍCH GHI NHẬN', 800, tableY + 26);

    let ry = tableY + 42;
    book.honorees.forEach((row, idx) => {
      const rowH = 74;
      ctx.fillStyle = idx % 2 === 0 ? '#FBF8F1' : '#F3EFE4';
      ctx.fillRect(64, ry, tableW, rowH);
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.08)';
      ctx.strokeRect(64, ry, tableW, rowH);

      ctx.fillStyle = '#8C1D24';
      ctx.font = '600 15px "Be Vietnam Pro", sans-serif';
      ctx.fillText(row.stt, 84, ry + 42);

      ctx.fillStyle = '#1C1917';
      ctx.font = '700 16px "Be Vietnam Pro", sans-serif';
      ctx.fillText(row.name, 150, ry + 42);

      ctx.fillStyle = '#57534E';
      ctx.font = '500 14px "Be Vietnam Pro", sans-serif';
      ctx.fillText(row.classCode, 420, ry + 42);

      ctx.font = '400 14px "Be Vietnam Pro", sans-serif';
      ctx.fillText(row.major, 580, ry + 42);

      ctx.fillStyle = '#292524';
      ctx.font = '500 14px "Be Vietnam Pro", sans-serif';
      const achLines = wrapVietnameseText(ctx, row.achievement, 240);
      achLines.forEach((line, lIdx) => {
        ctx.fillText(line, 800, ry + 32 + lIdx * 20);
      });

      ry += rowH;
    });

    pages.push(canvas);
  }

  // PAGE 9: 3-Column Horizontal Alumni Memory Spread
  {
    const [canvas, ctx] = createPageCanvas();
    drawRunningHeaderFooter(ctx, book, 9, totalPages);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#8C1D24';
    ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText('TRANG LƯU BÚT & KẾT NỐI', 64, 128);

    ctx.fillStyle = '#1C1917';
    ctx.font = '700 38px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Gửi Lại Thanh Xuân Ở Hùng Vương', 64, 174);

    const memories = [
      {
        author: 'Tập thể K20 Sư phạm & Công nghệ',
        text: 'Cảm ơn những buổi chiều nắng vàng bên hồ điều hòa, những trang giáo án thức trắng và tiếng cười giòn tan mỗi mùa hội trại truyền thống.',
      },
      {
        author: 'Cán bộ Đoàn – Hội Sinh viên HVU',
        text: 'Mỗi chiến dịch tình nguyện về với bản làng Phú Thọ đã dạy chúng ta biết yêu thương, sẻ chia và trưởng thành hơn qua từng bước chân.',
      },
      {
        author: 'Đội ngũ Giảng viên & Cố vấn',
        text: 'Chúc các thế hệ sinh viên Trường Đại học Hùng Vương luôn giữ vững tâm sáng, trí bền và khát vọng cống hiến cho quê hương Đất Tổ.',
      },
    ];

    const colW = (PAGE_W - 128 - 40) / 3;
    memories.forEach((m, idx) => {
      const cx = 64 + idx * (colW + 20);
      const cy = 228;
      const ch = 410;

      ctx.fillStyle = '#F3EFE4';
      ctx.fillRect(cx, cy, colW, ch);
      ctx.strokeStyle = 'rgba(180, 131, 50, 0.4)';
      ctx.strokeRect(cx, cy, colW, ch);

      ctx.fillStyle = '#8C1D24';
      ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`0${idx + 1}`, cx + 26, cy + 44);

      ctx.fillStyle = '#1C1917';
      ctx.font = 'italic 500 21px "Be Vietnam Pro", sans-serif';
      const lines = wrapVietnameseText(ctx, `“${m.text}”`, colW - 52);
      let ly = cy + 94;
      for (const line of lines) {
        ctx.fillText(line, cx + 26, ly);
        ly += 30;
      }

      ctx.fillStyle = '#8C1D24';
      ctx.font = '600 13px "Be Vietnam Pro", sans-serif';
      const aLines = wrapVietnameseText(ctx, `— ${m.author}`, colW - 52);
      aLines.forEach((al, aIdx) => {
        ctx.fillText(al, cx + 26, cy + ch - 48 + aIdx * 18);
      });
    });

    pages.push(canvas);
  }

  // PAGE 10: Landscape Back Cover
  {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = book.coverTint;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    const spineShadow = ctx.createLinearGradient(PAGE_W - 44, 0, PAGE_W, 0);
    spineShadow.addColorStop(0, 'rgba(0,0,0,0)');
    spineShadow.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = spineShadow;
    ctx.fillRect(PAGE_W - 44, 0, 44, PAGE_H);

    const pad = 40;
    ctx.strokeStyle = book.accentColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(pad, pad, PAGE_W - pad * 2, PAGE_H - pad * 2);
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 10, pad + 10, PAGE_W - (pad + 10) * 2, PAGE_H - (pad + 10) * 2);

    const logoImg = await loadImageAsset(logoSrc || getDefaultHvuLogoDataUrl());
    if (logoImg) {
      const lSize = 86;
      ctx.save();
      ctx.beginPath();
      ctx.arc(PAGE_W / 2, 165, lSize / 2 + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
      ctx.fill();
      const ratio = Math.min(lSize / logoImg.width, lSize / logoImg.height);
      const dw = logoImg.width * ratio;
      const dh = logoImg.height * ratio;
      ctx.drawImage(logoImg, PAGE_W / 2 - dw / 2, 165 - dh / 2, dw, dh);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = book.accentColor;
    ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
    ctx.fillText('TRƯỜNG ĐẠI HỌC HÙNG VƯƠNG', PAGE_W / 2, 260);

    ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.font = '400 16px "Be Vietnam Pro", sans-serif';
    ctx.fillText('HUNG VUONG UNIVERSITY · PHÚ THỌ, VIỆT NAM', PAGE_W / 2, 292);

    ctx.strokeStyle = 'rgba(212, 168, 83, 0.5)';
    ctx.beginPath();
    ctx.moveTo(PAGE_W / 2 - 90, 326);
    ctx.lineTo(PAGE_W / 2 + 90, 326);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 240, 0.9)';
    ctx.font = 'italic 500 22px "Be Vietnam Pro", sans-serif';
    const sumLines = wrapVietnameseText(ctx, book.summary, 740);
    let sy = 382;
    for (const sl of sumLines) {
      ctx.fillText(sl, PAGE_W / 2, sy);
      sy += 34;
    }

    ctx.fillStyle = book.accentColor;
    ctx.font = '500 14px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      `PHƯỜNG NÔNG TRANG · THÀNH PHỐ VIỆT TRÌ · TỈNH PHÚ THỌ · WWW.HVU.EDU.VN`,
      PAGE_W / 2,
      PAGE_H - 115
    );
    ctx.fillStyle = 'rgba(255, 250, 240, 0.68)';
    ctx.font = '400 13px "Be Vietnam Pro", sans-serif';
    ctx.fillText(
      `THƯ VIỆN KỶ YẾU SỐ · ${book.code} · BẢN LƯU TRỮ ${book.year}`,
      PAGE_W / 2,
      PAGE_H - 85
    );

    pages.push(canvas);
  }

  return pages;
}

/**
 * Generates or retrieves a real landscape multi-page PDF binary (Uint8Array) for any YearbookItem.
 */
export async function getOrCompileYearbookPdf(
  book: YearbookItem,
  logoSrc?: string | null
): Promise<Uint8Array> {
  const trimmedUrl = book.pdfUrl?.trim();
  if (trimmedUrl) {
    const urlCacheKey = `${book.id}::url::${trimmedUrl}`;
    const cachedUrlBytes = compiledPdfCache.get(urlCacheKey);
    if (cachedUrlBytes) {
      return cachedUrlBytes;
    }

    let response: Response;
    try {
      response = await fetch(trimmedUrl, { mode: 'cors' });
    } catch {
      throw new Error(
        'Không thể tải tệp PDF từ đường dẫn đã nhập. Vui lòng kiểm tra lại kết nối mạng hoặc quyền CORS của máy chủ lưu trữ tệp.'
      );
    }

    if (!response.ok) {
      throw new Error(
        `Không thể tải tệp PDF từ đường dẫn (mã lỗi ${response.status}). Vui lòng kiểm tra lại link file PDF.`
      );
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const header = String.fromCharCode(...bytes.slice(0, 4));
    if (header !== '%PDF') {
      throw new Error(
        'Đường dẫn không trả về tệp PDF hợp lệ (lưu ý: không dùng link xem trước Google Drive mà cần dùng link tải trực tiếp .pdf).'
      );
    }

    compiledPdfCache.set(urlCacheKey, bytes);
    return bytes;
  }

  if (book.customPdfBytes) {
    return book.customPdfBytes;
  }
  const cacheKey = `${book.id}::${logoSrc ?? 'default'}`;
  const cached = compiledPdfCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const pageCanvases = await buildYearbookPages(book, logoSrc);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [840, 585],
    compress: true,
  });

  pageCanvases.forEach((canvas, idx) => {
    if (idx > 0) {
      pdf.addPage([840, 585], 'landscape');
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.9);
    pdf.addImage(imgData, 'JPEG', 0, 0, 840, 585, undefined, 'FAST');
  });

  const arrayBuffer = pdf.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  compiledPdfCache.set(cacheKey, bytes);
  return bytes;
}
