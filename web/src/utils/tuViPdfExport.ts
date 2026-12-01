import { FiveElement } from "./lunarAlmanac";
import { TuViChartResult, TuViPalace, TuViStar } from "./tuViChart";

const mod12 = (n: number) => ((n % 12) + 12) % 12;

// Grid (col, row) 0..3 cho 12 Địa Chi
const GRID_RC_BY_CHI: Record<number, [number, number]> = {
  5: [0, 0],  // Tỵ
  6: [1, 0],  // Ngọ
  7: [2, 0],  // Mùi
  8: [3, 0],  // Thân
  4: [0, 1],  // Thìn
  9: [3, 1],  // Dậu
  3: [0, 2],  // Mão
  10: [3, 2], // Tuất
  2: [0, 3],  // Dần
  1: [1, 3],  // Sửu
  0: [2, 3],  // Tý
  11: [3, 3]  // Hợi
};

// Điểm neo tỷ lệ (0..1, 0..1) trên viền ô Thiên Bàn 2x2
const CENTER_ANCHOR_BY_CHI: Record<number, [number, number]> = {
  5: [0, 0],
  6: [0.25, 0],
  7: [0.75, 0],
  8: [1, 0],
  9: [1, 0.25],
  10: [1, 0.75],
  11: [1, 1],
  0: [0.75, 1],
  1: [0.25, 1],
  2: [0, 1],
  3: [0, 0.75],
  4: [0, 0.25]
};

function elementHex(el: FiveElement): string {
  switch (el) {
    case FiveElement.KIM:
      return "#6b7280";
    case FiveElement.MOC:
      return "#15803d";
    case FiveElement.THUY:
      return "#0f172a";
    case FiveElement.HOA:
      return "#dc2626";
    case FiveElement.THO:
      return "#d97706";
  }
}

function elementShort(el: FiveElement): string {
  switch (el) {
    case FiveElement.KIM:
      return "Kim";
    case FiveElement.MOC:
      return "Mộc";
    case FiveElement.THUY:
      return "Thuỷ";
    case FiveElement.HOA:
      return "Hoả";
    case FiveElement.THO:
      return "Thổ";
  }
}

/**
 * Cắt chữ gọn nếu vượt quá chiều rộng cột để không tràn sang cột bên cạnh
 */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + "…").width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed + "…";
}

/**
 * Đóng gói mảng byte JPEG (200 DPI A4) thành file PDF 1.4 chuẩn quốc tế (tải trực tiếp .pdf)
 */
function buildSinglePageJpegPdf(jpegBytes: Uint8Array, imgWidth: number, imgHeight: number): Blob {
  const encoder = new TextEncoder();
  const pageW = 595.28; // A4 portrait width (pt)
  const pageH = 841.89; // A4 portrait height (pt)

  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let cursor = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    parts.push(b);
    cursor += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    cursor += b.length;
  };

  // PDF Header + binary comment
  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  // 1: Catalog
  offsets.push(cursor);
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2: Pages
  offsets.push(cursor);
  pushStr("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // 3: Page
  offsets.push(cursor);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (DCTDecode JPEG)
  offsets.push(cursor);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr("\nendstream\nendobj\n");

  // 5: Page Content Stream
  const contentStream = `q\n${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);
  offsets.push(cursor);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr("endstream\nendobj\n");

  // Cross-reference table
  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, "0")} 00000 n \n`);
  }

  // Trailer
  pushStr(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const merged = new Uint8Array(cursor);
  let pos = 0;
  for (const chunk of parts) {
    merged.set(chunk, pos);
    pos += chunk.length;
  }
  return new Blob([merged], { type: "application/pdf" });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export type TuViPdfFontScale = "normal" | "large" | "xlarge";

/**
 * Vẽ toàn bộ Lá Số Tử Vi 12 Cung + Thiên Bàn sắc nét 200 DPI trên Canvas A4 và tải file .pdf trực tiếp
 * Đồng bộ kích thước chữ theo tùy chọn Vừa / Lớn / Rất lớn trên web.
 */
export async function exportTuViChartToPdf(
  chart: TuViChartResult,
  focusChi?: number,
  fontScale: TuViPdfFontScale = "large"
): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  // Chờ font web (Google Sans / Plus Jakarta Sans) tải xong để PDF dùng đúng font đẹp như trên web
  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
    // ignore
  }

  // Hệ số cỡ chữ theo nút chọn trên web (mặc định "large" to rõ chuẩn đọc A4)
  const scale = fontScale === "xlarge" ? 1.15 : fontScale === "large" ? 1.06 : 0.96;
  const sz = (base: number) => Math.round(base * scale);

  // Khổ A4 dọc chuẩn 200 DPI (tỷ lệ 1 : 1.414)
  const W = 1654;
  const H = 2339;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const SANS = '"Google Sans", "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const SERIF = 'Georgia, "Times New Roman", serif';

  // Nền trắng trang A4
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Khung lá số chính (lề gọn 26px để mở rộng tối đa không gian cho chữ to rõ)
  const pad = 26;
  const sheetX = pad;
  const sheetY = pad;
  const sheetW = W - pad * 2;
  const sheetH = H - pad * 2;

  const legendH = 66;
  const footerNoteH = 42;
  const gridH = sheetH - legendH - footerNoteH;
  const cellW = sheetW / 4;
  const cellH = gridH / 4;

  // Nền giấy kem cổ điển
  ctx.fillStyle = "#fbfaf5";
  ctx.fillRect(sheetX, sheetY, sheetW, sheetH);

  // Vẽ ô Thiên Bàn (2x2 trung tâm)
  const cx = sheetX + cellW;
  const cy = sheetY + cellH;
  const cw = cellW * 2;
  const ch = cellH * 2;
  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(cx, cy, cw, ch);

  // 1. Đường chiếu Tam Phương Tứ Chính trên Thiên Bàn
  const sel = typeof focusChi === "number" ? focusChi : chart.menhChiIndex;
  const toPt = (chi: number): [number, number] => {
    const [ax, ay] = CENTER_ANCHOR_BY_CHI[chi] || [0.5, 0.5];
    return [cx + ax * cw, cy + ay * ch];
  };
  const [sx, sy] = toPt(sel);
  const [t1x, t1y] = toPt(mod12(sel + 4));
  const [t2x, t2y] = toPt(mod12(sel + 8));
  const [ox, oy] = toPt(mod12(sel + 6));

  ctx.save();
  // Tam hợp (tam giác đỏ mảnh)
  ctx.strokeStyle = "rgba(220, 38, 38, 0.28)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(t1x, t1y);
  ctx.lineTo(t2x, t2y);
  ctx.closePath();
  ctx.stroke();

  // Xung chiếu (đường đứt khúc xanh tím)
  ctx.strokeStyle = "rgba(79, 70, 229, 0.34)";
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ox, oy);
  ctx.stroke();
  ctx.restore();

  // 2. 12 nhãn Địa Chi quanh viền trong Thiên Bàn
  ctx.fillStyle = "#64748b";
  ctx.font = `600 20px ${SANS}`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText("Tỵ", cx + 14, cy + 10);
  ctx.textAlign = "center";
  ctx.fillText("Ngọ", cx + cw * 0.28, cy + 10);
  ctx.fillText("Mùi", cx + cw * 0.72, cy + 10);
  ctx.textAlign = "right";
  ctx.fillText("Thân", cx + cw - 14, cy + 10);

  ctx.textBaseline = "bottom";
  ctx.textAlign = "left";
  ctx.fillText("Dần", cx + 14, cy + ch - 10);
  ctx.textAlign = "center";
  ctx.fillText("Sửu", cx + cw * 0.28, cy + ch - 10);
  ctx.fillText("Tý", cx + cw * 0.72, cy + ch - 10);
  ctx.textAlign = "right";
  ctx.fillText("Hợi", cx + cw - 14, cy + ch - 10);

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("Thìn", cx + 12, cy + ch * 0.28);
  ctx.fillText("Mão", cx + 12, cy + ch * 0.72);
  ctx.textAlign = "right";
  ctx.fillText("Dậu", cx + cw - 12, cy + ch * 0.28);
  ctx.fillText("Tuất", cx + cw - 12, cy + ch * 0.72);

  // 3. Nội dung Thiên Bàn
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#475569";
  ctx.font = `800 ${sz(22)}px ${SANS}`;
  ctx.fillText("TỬ VI ĐẨU SỐ CỔ HỌC VIỆT NAM", cx + cw / 2, cy + 56);

  ctx.fillStyle = "#1d4ed8";
  ctx.font = `700 ${sz(22)}px ${SANS}`;
  ctx.fillText("weather-24h.vercel.app", cx + cw / 2, cy + 88);

  ctx.fillStyle = "#0f172a";
  ctx.font = `italic 900 ${sz(60)}px ${SERIF}`;
  ctx.fillText("Lá Số Tử Vi", cx + cw / 2, cy + 124);

  // Bảng thông tin đương số
  const infoX = cx + 60;
  const valX = cx + 255;
  const col3X = cx + cw - 60;
  let iy = cy + 216;
  const infoFont = sz(26);
  const subFont = sz(22);
  const rowGap = Math.round(infoFont * 1.92);

  const drawInfoRow = (label: string, val: string, rightCol?: string, subLine?: string, boldVal = false) => {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 ${infoFont}px ${SANS}`;
    ctx.fillText(label, infoX, iy);

    ctx.font = `${boldVal ? "900" : "600"} ${infoFont}px ${SANS}`;
    const maxW = rightCol ? col3X - valX - 175 : col3X - valX;
    ctx.fillText(fitText(ctx, val, maxW), valX, iy);

    if (rightCol) {
      ctx.textAlign = "right";
      ctx.font = `600 ${infoFont}px ${SANS}`;
      ctx.fillText(rightCol, col3X, iy);
    }

    if (subLine) {
      iy += Math.round(infoFont * 1.25);
      ctx.textAlign = "left";
      ctx.fillStyle = "#475569";
      ctx.font = `500 ${subFont}px ${SANS}`;
      ctx.fillText(fitText(ctx, subLine, col3X - valX), valX, iy);
      iy += Math.round(subFont * 1.75);
    } else {
      iy += rowGap;
    }
  };

  drawInfoRow("Họ tên:", chart.displayName, undefined, undefined, true);
  drawInfoRow("Năm:", String(chart.solarDate.year), chart.yearCanChi);
  drawInfoRow(
    "Tháng:",
    `${chart.solarDate.month} (${chart.lunarDate.month}${chart.lunarDate.isLeapMonth ? "N" : ""})`,
    chart.monthCanChi
  );
  drawInfoRow("Ngày:", `${chart.solarDate.day} (${chart.lunarDate.day})`, chart.dayCanChi);
  drawInfoRow("Giờ:", chart.hourRange, chart.hourCanChi);
  drawInfoRow("Năm xem:", `${chart.viewYearCanChi} (${chart.viewYear}), ${chart.lunarAge} tuổi`);
  drawInfoRow("Âm dương:", chart.amDuongLabel);
  drawInfoRow("Bản mệnh:", `${chart.napAmMenh} - ${chart.cucName}`, undefined, `(${chart.cucMenhRelation})`);
  drawInfoRow("Cân lượng:", chart.canLuong);
  drawInfoRow("Chủ mệnh:", chart.chuMenh);
  drawInfoRow("Chủ thân:", chart.chuThan);
  drawInfoRow("Lai nhân cung:", chart.laiNhanCung);

  // Ấn triện đỏ Tử Vi góc dưới phải Thiên Bàn
  ctx.save();
  const sealX = cx + cw - 122;
  const sealY = cy + ch - 135;
  ctx.translate(sealX + 42, sealY + 42);
  ctx.rotate(-0.05);
  ctx.fillStyle = "rgba(185, 28, 28, 0.06)";
  ctx.fillRect(-42, -42, 84, 84);
  ctx.strokeStyle = "#b91c1c";
  ctx.lineWidth = 4;
  ctx.strokeRect(-42, -42, 84, 84);
  ctx.fillStyle = "#b91c1c";
  ctx.font = `900 24px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TỬ", 0, -14);
  ctx.fillText("VI", 0, 16);
  ctx.restore();

  // 4. Vẽ 12 cung xung quanh
  const metaFont = sz(24);
  const metaSubFont = sz(21);
  const titleFont = sz(25);
  const chinhFont = sz(26);
  const targetStarFont = sz(23);
  const footFont = sz(21);
  const tsFont = sz(22);

  const drawPalace = (p: TuViPalace) => {
    const [col, row] = GRID_RC_BY_CHI[p.chiIndex];
    const x = sheetX + col * cellW;
    const y = sheetY + row * cellH;
    const padX = 14;
    const padTop = 20;

    // Viền ô cung
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);

    // Header trái: Can Chi & ±Ngũ Hành
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 ${metaFont}px ${SANS}`;
    ctx.fillText(p.palaceCanShort, x + padX, y + padTop);

    ctx.fillStyle = "#475569";
    ctx.font = `600 ${metaSubFont}px ${SANS}`;
    ctx.fillText(`${p.palacePolarity}${elementShort(p.palaceElement)}`, x + padX, y + padTop + metaFont + 3);

    // Header giữa: Tên Cung
    ctx.textAlign = "center";
    ctx.fillStyle = p.isMenh ? "#d97706" : p.isThan ? "#15803d" : "#b91c1c";
    ctx.font = `900 ${titleFont}px ${SANS}`;
    const pTitle = `${p.palaceName.toUpperCase()}${p.isThan ? "<THÂN>" : ""}`;
    ctx.fillText(fitText(ctx, pTitle, cellW - 150), x + cellW / 2, y + padTop);

    // Header phải: Đại vận + Nguyệt hạn
    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 ${metaFont}px ${SANS}`;
    ctx.fillText(String(p.daiVanStart), x + cellW - padX, y + padTop);

    ctx.fillStyle = "#475569";
    ctx.font = `600 ${metaSubFont}px ${SANS}`;
    ctx.fillText(`Th.${p.nguyetHanMonth}`, x + cellW - padX, y + padTop + metaFont + 3);

    // Chính tinh (căn giữa)
    let curY = y + padTop + metaFont + metaSubFont + 10;
    ctx.textAlign = "center";
    if (p.chinhTinh.length > 0) {
      for (const s of p.chinhTinh) {
        ctx.fillStyle = elementHex(s.element);
        ctx.font = `900 ${chinhFont}px ${SANS}`;
        const txt = `${s.polarity || ""}${s.name.toUpperCase()} (${s.brightness || "B"})`;
        ctx.fillText(fitText(ctx, txt, cellW - 22), x + cellW / 2, curY);
        curY += chinhFont + 5;
      }
    } else {
      ctx.fillStyle = "#94a3b8";
      ctx.font = `italic ${metaSubFont}px ${SANS}`;
      ctx.fillText("(Vô Chính Diệu)", x + cellW / 2, curY);
      curY += metaSubFont + 6;
    }

    // 2 Cột Phụ Tinh (Cát tinh trái | Sát tinh phải) — tự động co giãn vừa khít nhưng ưu tiên cỡ chữ lớn theo fontScale
    curY += 6;
    const footerY = y + cellH - tsFont - 24;
    const availH = Math.max(110, footerY - curY - 4);
    const maxLines = Math.max(p.catTinh.length, p.satTinh.length, 1);
    const idealLineH = Math.round(targetStarFont * 1.24);
    const lineH = Math.min(idealLineH, Math.max(20, Math.floor(availH / maxLines)));
    const starFontSize = Math.min(targetStarFont, Math.max(17.5, Math.round(lineH * 0.84)));
    const colW = (cellW - padX * 2 - 10) / 2;

    const drawCol = (stars: TuViStar[], startX: number) => {
      let syLine = curY;
      ctx.textAlign = "left";
      for (const s of stars) {
        if (syLine + lineH > footerY + 2) break;
        ctx.fillStyle = elementHex(s.element);
        ctx.font = `${s.isBold ? "700" : "500"} ${starFontSize}px ${SANS}`;
        const label = `${s.name}${s.brightness ? ` (${s.brightness})` : ""}`;
        ctx.fillText(fitText(ctx, label, colW), startX, syLine);
        syLine += lineH;
      }
    };

    drawCol(p.catTinh, x + padX);
    drawCol(p.satTinh, x + padX + colW + 10);

    // Hàng cuối: ĐV | Tràng Sinh | LN (chừa đủ khoảng trống phía dưới để Tuần/Triệt trên đường kẻ không bao giờ đè chữ)
    ctx.textBaseline = "bottom";
    const footBottom = y + cellH - 18;
    ctx.fillStyle = "#1e293b";
    ctx.font = `600 ${footFont}px ${SANS}`;
    ctx.textAlign = "left";
    ctx.fillText(p.daiVanPalaceShort, x + padX, footBottom);

    ctx.fillStyle = "#0f172a";
    ctx.font = `800 ${tsFont}px ${SANS}`;
    ctx.textAlign = "center";
    ctx.fillText(p.trangSinh, x + cellW / 2, footBottom);

    ctx.fillStyle = "#1e293b";
    ctx.font = `600 ${footFont}px ${SANS}`;
    ctx.textAlign = "right";
    ctx.fillText(p.luuNienPalaceShort, x + cellW - padX, footBottom);
  };

  for (const p of chart.palaces) {
    drawPalace(p);
  }

  // Vẽ ĐÚNG 1 nhãn Tuần và 1 nhãn Triệt nằm chính giữa đường biên chung của cặp cung (chuẩn Tử Vi cổ truyền, không đè chữ)
  const drawPairBadge = (pair: [number, number], label: string, offsetY = 0) => {
    const p1 = GRID_RC_BY_CHI[pair[0]];
    const p2 = GRID_RC_BY_CHI[pair[1]];
    if (!p1 || !p2) return;

    const [c1, r1] = p1;
    const [c2, r2] = p2;
    let centerX = 0;
    let centerY = 0;

    if (c1 === c2) {
      // Hai cung nằm dọc kề nhau (VD: Dần-Mão, Thìn-Tỵ, Thân-Dậu, Tuất-Hợi) -> nằm ngay trên đường kẻ ngang chung
      const sharedRow = Math.max(r1, r2);
      centerX = sheetX + (c1 + 0.5) * cellW;
      centerY = sheetY + sharedRow * cellH + offsetY;
    } else if (r1 === r2) {
      // Hai cung nằm ngang kề nhau (VD: Tý-Sửu, Ngọ-Mùi) -> nằm ngay trên đường kẻ dọc chung
      const sharedCol = Math.max(c1, c2);
      centerX = sheetX + sharedCol * cellW;
      centerY = sheetY + (r1 + 0.5) * cellH + offsetY;
    } else {
      return;
    }

    const bw = label.length > 6 ? 128 : 82;
    const bh = 26;
    const bx = centerX - bw / 2;
    const by = centerY - bh / 2;

    ctx.fillStyle = "#020617";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 17px ${SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, centerX, centerY + 1);
  };

  const samePair =
    (chart.tuanPair[0] === chart.trietPair[0] && chart.tuanPair[1] === chart.trietPair[1]) ||
    (chart.tuanPair[0] === chart.trietPair[1] && chart.tuanPair[1] === chart.trietPair[0]);

  if (samePair) {
    drawPairBadge(chart.tuanPair, "Tuần - Triệt", 0);
  } else {
    drawPairBadge(chart.tuanPair, "Tuần", 0);
    drawPairBadge(chart.trietPair, "Triệt", 0);
  }

  // 5. Thanh chú giải đáy Lá Số
  const legY = sheetY + gridH;
  ctx.fillStyle = "#f4f1e6";
  ctx.fillRect(sheetX, legY, sheetW, legendH);
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sheetX, legY);
  ctx.lineTo(sheetX + sheetW, legY);
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 21px ${SANS}`;
  ctx.fillStyle = "#0f172a";
  ctx.fillText(
    `M: Miếu   V: Vượng   Đ: Đắc   B: Bình hòa   H: Hãm   •   L.: Lưu niên ${chart.viewYear}`,
    sheetX + 20,
    legY + legendH / 2
  );

  // 5 ô màu Ngũ Hành bên phải
  const swatches: Array<{ label: string; color: string }> = [
    { label: "Kim", color: "#6b7280" },
    { label: "Mộc", color: "#15803d" },
    { label: "Thủy", color: "#0f172a" },
    { label: "Hỏa", color: "#dc2626" },
    { label: "Thổ", color: "#d97706" }
  ];
  let swX = sheetX + sheetW - 490;
  for (const sw of swatches) {
    ctx.fillStyle = sw.color;
    ctx.fillRect(swX, legY + legendH / 2 - 9, 18, 18);
    ctx.fillStyle = "#0f172a";
    ctx.font = `700 21px ${SANS}`;
    ctx.fillText(sw.label, swX + 25, legY + legendH / 2);
    swX += 96;
  }

  // Dòng chân trang
  const footY = legY + legendH;
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sheetX, footY);
  ctx.lineTo(sheetX + sheetW, footY);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = `600 18px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "Nội dung chỉ mang tính tham khảo văn hóa • Weather 24h & Lịch Vạn Niên Việt Nam",
    sheetX + sheetW / 2,
    footY + footerNoteH / 2
  );

  // Viền ngoài đậm bao toàn bộ lá số
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(sheetX, sheetY, sheetW, sheetH);

  // Chuyển Canvas -> JPEG -> PDF 1.4 Blob -> Tải file .pdf trực tiếp
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.94);
  const jpegBytes = dataUrlToBytes(jpegDataUrl);
  const pdfBlob = buildSinglePageJpegPdf(jpegBytes, W, H);

  const safeSlug =
    chart.displayName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "Tu-Vi";
  const fileName = `La-So-Tu-Vi-${safeSlug}-${chart.solarDate.year}.pdf`;

  const url = URL.createObjectURL(pdfBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
