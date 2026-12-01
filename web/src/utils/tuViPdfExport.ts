import { FiveElement } from "./lunarAlmanac";
import { TuViChartResult, TuViPalace, TuViStar } from "./tuViChart";

const mod12 = (n: number) => ((n % 12) + 12) % 12;

const CENTER_ANCHOR_BY_CHI: Record<number, [number, number]> = {
  5: [0, 0],
  6: [25, 0],
  7: [75, 0],
  8: [100, 0],
  9: [100, 25],
  10: [100, 75],
  11: [100, 100],
  0: [75, 100],
  1: [25, 100],
  2: [0, 100],
  3: [0, 75],
  4: [0, 25]
};

const GRID_POS_CSS: Record<number, string> = {
  5: "grid-column:1;grid-row:1;",
  6: "grid-column:2;grid-row:1;",
  7: "grid-column:3;grid-row:1;",
  8: "grid-column:4;grid-row:1;",
  4: "grid-column:1;grid-row:2;",
  9: "grid-column:4;grid-row:2;",
  3: "grid-column:1;grid-row:3;",
  10: "grid-column:4;grid-row:3;",
  2: "grid-column:1;grid-row:4;",
  1: "grid-column:2;grid-row:4;",
  0: "grid-column:3;grid-row:4;",
  11: "grid-column:4;grid-row:4;"
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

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

function renderStarHtml(s: TuViStar): string {
  const color = elementHex(s.element);
  const weight = s.isBold ? "700" : "500";
  const suffix = s.brightness ? ` (${s.brightness})` : "";
  return `<div style="color:${color};font-weight:${weight};font-size:10.5px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.name)}${escapeHtml(suffix)}</div>`;
}

function renderPalaceHtml(p: TuViPalace): string {
  const titleColor = p.isMenh ? "#d97706" : p.isThan ? "#15803d" : "#b91c1c";
  const chinhHtml =
    p.chinhTinh.length > 0
      ? p.chinhTinh
          .map(
            (s) =>
              `<div style="color:${elementHex(s.element)};font-weight:900;font-size:11.5px;line-height:1.25;text-transform:uppercase;">${escapeHtml(s.polarity || "")}${escapeHtml(s.name)} (${escapeHtml(s.brightness || "B")})</div>`
          )
          .join("")
      : `<div style="color:#94a3b8;font-style:italic;font-size:10px;">(Vô Chính Diệu)</div>`;

  const catHtml = p.catTinh.map(renderStarHtml).join("");
  const satHtml = p.satTinh.map(renderStarHtml).join("");

  const badges = [
    p.tuan ? `<span class="badge-tt">Tuần</span>` : "",
    p.triet ? `<span class="badge-tt">Triệt</span>` : ""
  ]
    .filter(Boolean)
    .join("");

  return `
    <div class="palace" style="${GRID_POS_CSS[p.chiIndex]}">
      <div>
        <div class="p-head">
          <div>
            <div class="p-can">${escapeHtml(p.palaceCanShort)}</div>
            <div class="p-el">${escapeHtml(p.palacePolarity)}${elementShort(p.palaceElement)}</div>
          </div>
          <div class="p-title" style="color:${titleColor}">
            ${escapeHtml(p.palaceName)}${p.isThan ? "&lt;THÂN&gt;" : ""}
          </div>
          <div class="p-right">
            <div class="p-can">${p.daiVanStart}</div>
            <div class="p-el">Th.${p.nguyetHanMonth}</div>
          </div>
        </div>
        <div class="p-chinh">${chinhHtml}</div>
        <div class="p-stars">
          <div class="p-col">${catHtml}</div>
          <div class="p-col">${satHtml}</div>
        </div>
      </div>
      <div class="p-foot">
        <span>${escapeHtml(p.daiVanPalaceShort)}</span>
        <strong>${escapeHtml(p.trangSinh)}</strong>
        <span style="text-align:right">${escapeHtml(p.luuNienPalaceShort)}</span>
      </div>
      ${badges ? `<div class="tt-wrap">${badges}</div>` : ""}
    </div>
  `;
}

export function exportTuViChartToPdf(chart: TuViChartResult, focusChi?: number): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const sel = typeof focusChi === "number" ? focusChi : chart.menhChiIndex;
  const aSel = CENTER_ANCHOR_BY_CHI[sel] || [75, 0];
  const aTri1 = CENTER_ANCHOR_BY_CHI[mod12(sel + 4)] || [0, 75];
  const aTri2 = CENTER_ANCHOR_BY_CHI[mod12(sel + 8)] || [100, 100];
  const aOpp = CENTER_ANCHOR_BY_CHI[mod12(sel + 6)] || [25, 100];

  const order = [5, 6, 7, 8, 4, 9, 3, 10, 2, 1, 0, 11];
  const palacesHtml = order.map((chi) => renderPalaceHtml(chart.palaces[chi])).join("");

  const safeSlug = chart.displayName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "Tu-Vi";
  const fileTitle = `La-So-Tu-Vi-${safeSlug}-${chart.solarDate.year}`;

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(fileTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 6mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0f172a;
    }
    .sheet {
      width: 100%;
      max-width: 198mm;
      margin: 0 auto;
      background: #fbfaf5;
      border: 1.5px solid #1e293b;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      grid-template-rows: repeat(4, minmax(60mm, 1fr));
      width: 100%;
    }
    .palace {
      position: relative;
      border: 0.75px solid #334155;
      padding: 5px 6px 6px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #fbfaf5;
    }
    .p-head {
      display: grid;
      grid-template-columns: auto 1fr auto;
      gap: 3px;
      align-items: start;
    }
    .p-can { font-size: 10.5px; font-weight: 700; color: #0f172a; line-height: 1.15; }
    .p-el { font-size: 9.5px; font-weight: 600; color: #475569; line-height: 1.15; }
    .p-title { text-align: center; font-size: 11px; font-weight: 900; text-transform: uppercase; line-height: 1.15; }
    .p-right { text-align: right; }
    .p-chinh { text-align: center; margin: 3px 0 4px; }
    .p-stars { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
    .p-col { min-width: 0; }
    .p-foot {
      margin-top: 4px;
      padding-top: 2px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 9.5px;
      color: #1e293b;
      line-height: 1;
    }
    .tt-wrap {
      position: absolute;
      bottom: -8px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 10;
      display: flex;
      gap: 3px;
    }
    .badge-tt {
      background: #020617;
      color: #ffffff;
      font-size: 9px;
      font-weight: 800;
      padding: 1px 6px;
      border: 1px solid #ffffff;
    }
    .center {
      grid-column: 2 / span 2;
      grid-row: 2 / span 2;
      position: relative;
      border: 0.75px solid #334155;
      background: #fffdf8;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }
    .center svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .chi-bar {
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
      font-weight: 600;
      color: #64748b;
      position: relative;
      z-index: 2;
    }
    .chi-side-l, .chi-side-r {
      position: absolute;
      top: 38px;
      bottom: 38px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      font-size: 9.5px;
      font-weight: 600;
      color: #64748b;
      z-index: 2;
    }
    .chi-side-l { left: 5px; }
    .chi-side-r { right: 5px; }
    .c-body {
      position: relative;
      z-index: 2;
      margin: auto 12px;
    }
    .c-kicker {
      text-align: center;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #475569;
    }
    .c-url {
      text-align: center;
      font-size: 9.5px;
      font-weight: 700;
      color: #1d4ed8;
      margin-top: 2px;
    }
    .c-title {
      text-align: center;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 26px;
      font-style: italic;
      font-weight: 900;
      margin: 6px 0 10px;
      color: #0f172a;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 88px 1fr auto;
      gap: 4px 8px;
      font-size: 11.5px;
      line-height: 1.35;
    }
    .lbl { font-weight: 700; }
    .span2 { grid-column: span 2; }
    .seal-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 8px;
    }
    .seal {
      width: 38px;
      height: 38px;
      border: 2px solid #b91c1c;
      color: #b91c1c;
      font-weight: 900;
      font-size: 10px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      line-height: 1.1;
      transform: rotate(-3deg);
    }
    .legend {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 10px;
      background: #f4f1e6;
      border-top: 1px solid #334155;
      font-size: 10px;
      font-weight: 600;
    }
    .swatch {
      display: inline-block;
      width: 9px;
      height: 9px;
      margin-right: 3px;
      vertical-align: middle;
    }
    .disclaimer {
      text-align: center;
      font-size: 9.5px;
      color: #64748b;
      padding: 4px 8px;
      border-top: 1px solid #cbd5e1;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="grid">
      <div class="center">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="${aSel[0]},${aSel[1]} ${aTri1[0]},${aTri1[1]} ${aTri2[0]},${aTri2[1]}" fill="none" stroke="rgba(220,38,38,0.28)" stroke-width="0.65" />
          <line x1="${aSel[0]}" y1="${aSel[1]}" x2="${aOpp[0]}" y2="${aOpp[1]}" stroke="rgba(79,70,229,0.32)" stroke-width="0.7" stroke-dasharray="2 1.5" />
        </svg>
        <div class="chi-bar"><span>Tỵ</span><span>Ngọ</span><span>Mùi</span><span>Thân</span></div>
        <div class="chi-side-l"><span>Thìn</span><span>Mão</span></div>
        <div class="chi-side-r"><span>Dậu</span><span>Tuất</span></div>
        <div class="c-body">
          <div class="c-kicker">TỬ VI ĐẨU SỐ CỔ HỌC VIỆT NAM</div>
          <div class="c-url">weather-24h.vercel.app</div>
          <div class="c-title">Lá Số Tử Vi</div>
          <div class="info-grid">
            <span class="lbl">Họ tên:</span>
            <span class="span2" style="font-weight:900">${escapeHtml(chart.displayName)}</span>

            <span class="lbl">Năm:</span>
            <span>${chart.solarDate.year}</span>
            <span style="font-weight:600">${escapeHtml(chart.yearCanChi)}</span>

            <span class="lbl">Tháng:</span>
            <span>${chart.solarDate.month} (${chart.lunarDate.month}${chart.lunarDate.isLeapMonth ? "N" : ""})</span>
            <span style="font-weight:600">${escapeHtml(chart.monthCanChi)}</span>

            <span class="lbl">Ngày:</span>
            <span>${chart.solarDate.day} (${chart.lunarDate.day})</span>
            <span style="font-weight:600">${escapeHtml(chart.dayCanChi)}</span>

            <span class="lbl">Giờ:</span>
            <span>${escapeHtml(chart.hourRange)}</span>
            <span style="font-weight:600">${escapeHtml(chart.hourCanChi)}</span>

            <span class="lbl">Năm xem:</span>
            <span class="span2" style="font-weight:600">${escapeHtml(chart.viewYearCanChi)} (${chart.viewYear}), ${chart.lunarAge} tuổi</span>

            <span class="lbl">Âm dương:</span>
            <span class="span2">${escapeHtml(chart.amDuongLabel)}</span>

            <span class="lbl">Bản mệnh:</span>
            <span class="span2">
              <div style="font-weight:600">${escapeHtml(chart.napAmMenh)} - ${escapeHtml(chart.cucName)}</div>
              <div style="font-size:10.5px;color:#475569">(${escapeHtml(chart.cucMenhRelation)})</div>
            </span>

            <span class="lbl">Cân lượng:</span>
            <span class="span2" style="font-weight:600">${escapeHtml(chart.canLuong)}</span>

            <span class="lbl">Chủ mệnh:</span>
            <span class="span2">${escapeHtml(chart.chuMenh)}</span>

            <span class="lbl">Chủ thân:</span>
            <span class="span2">${escapeHtml(chart.chuThan)}</span>

            <span class="lbl">Lai nhân cung:</span>
            <span class="span2" style="font-weight:600">${escapeHtml(chart.laiNhanCung)}</span>
          </div>
          <div class="seal-wrap">
            <div class="seal"><span>TỬ</span><span>VI</span></div>
          </div>
        </div>
        <div class="chi-bar"><span>Dần</span><span>Sửu</span><span>Tý</span><span>Hợi</span></div>
      </div>
      ${palacesHtml}
    </div>
    <div class="legend">
      <div>
        <strong style="color:#dc2626">M</strong>:Miếu &nbsp;
        <strong style="color:#dc2626">V</strong>:Vượng &nbsp;
        <strong style="color:#dc2626">Đ</strong>:Đắc &nbsp;
        <strong>B</strong>:Bình hòa &nbsp;
        <strong style="color:#64748b">H</strong>:Hãm &nbsp;•&nbsp; L.: Lưu niên ${chart.viewYear}
      </div>
      <div>
        <span class="swatch" style="background:#6b7280"></span>Kim &nbsp;
        <span class="swatch" style="background:#15803d"></span>Mộc &nbsp;
        <span class="swatch" style="background:#0f172a"></span>Thủy &nbsp;
        <span class="swatch" style="background:#dc2626"></span>Hỏa &nbsp;
        <span class="swatch" style="background:#d97706"></span>Thổ
      </div>
    </div>
    <div class="disclaimer">Nội dung chỉ mang tính tham khảo văn hóa • Weather 24h &amp; Lịch Vạn Niên Việt Nam</div>
  </div>
</body>
</html>`;

  const prevTitle = document.title;
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentWindow?.document;
  if (!iframeDoc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  const cleanup = () => {
    document.title = prevTitle;
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  setTimeout(() => {
    try {
      document.title = fileTitle;
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(cleanup, 1500);
    }
  }, 120);
}
