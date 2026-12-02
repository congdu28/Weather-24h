import { NextRequest, NextResponse } from "next/server";

interface ModelCandidate {
  id: string;
  useThinkingHigh: boolean;
}

const MODEL_CATALOG: Record<string, ModelCandidate> = {
  "gemini-4-neon": { id: "gemini-4-neon", useThinkingHigh: true },
  "gemini-4-hydrogen": { id: "gemini-4-hydrogen", useThinkingHigh: true },
  "gemini-3.8-flash": { id: "gemini-3.8-flash", useThinkingHigh: true },
  "gemini-3.5-flash-lite": { id: "gemini-3.5-flash-lite", useThinkingHigh: false },
  "gemini-3.1-flash-lite": { id: "gemini-3.1-flash-lite", useThinkingHigh: false },
  "gemini-2.5-pro": { id: "gemini-2.5-pro", useThinkingHigh: false },
  "gemini-2.5-flash": { id: "gemini-2.5-flash", useThinkingHigh: false },
  "gemini-2.5-flash-lite": { id: "gemini-2.5-flash-lite", useThinkingHigh: false },
  "gemini-2.0-flash": { id: "gemini-2.0-flash", useThinkingHigh: false }
};

const DEFAULT_FALLBACK_ORDER: string[] = [
  "gemini-4-neon",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite"
];

function buildModelChain(preferredModel?: string): ModelCandidate[] {
  const chosen = typeof preferredModel === "string" ? preferredModel.trim() : "auto";
  const orderedIds: string[] = [];

  if (chosen && chosen !== "auto" && MODEL_CATALOG[chosen]) {
    orderedIds.push(chosen);
  }
  for (const id of DEFAULT_FALLBACK_ORDER) {
    if (!orderedIds.includes(id)) {
      orderedIds.push(id);
    }
  }
  return orderedIds.map((id) => MODEL_CATALOG[id]);
}

// Simple in-memory per-IP rate limiter for requests using the server API key
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateLimitMap.size > 500) {
      for (const [k, v] of rateLimitMap.entries()) {
        if (now > v.resetAt) rateLimitMap.delete(k);
      }
    }
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

function parseJsonResponse(rawText: string) {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

interface FortunePayload {
  genderText: string;
  solarDate: { day: number; month: number; year: number };
  lunarDate: { day: number; month: number; year: number; yearCanChi: string; isLeapMonth: boolean };
  hourText: string;
  yearPillar: { canChi: string; napAm: string };
  monthPillar: { canChi: string; napAm: string };
  dayPillar: { canChi: string; napAm: string };
  nhatChuElementLabel: string;
  nhatChuStrength?: string;
  hourCanChi: string;
  hourNapAm: string;
  lackingText: string;
  dungThanText: string;
  personalProfile: { canChi: string; birthYear: number; napAm: string; elementLabel: string };
  cungPhi: string;
  cungPhiGroup: string;
  numerology: { lifePathNumber: number; title: string };
  westernZodiac: { name: string; element: string };
  saoHan2026: { lunarAge: number; sao: string; saoType: string; han: string };
}

interface LovePayload {
  person1Name: string;
  person2Name: string;
  person1Text: string;
  person2Text: string;
  dimSummary: string;
  totalScore: number;
  verdictTitle: string;
  complementaryText: string;
}

interface TuViPayload {
  displayName: string;
  amDuongLabel: string;
  isThuan: boolean;
  solarDate: { day: number; month: number; year: number };
  lunarDate: { day: number; month: number; year: number };
  yearCanChi: string;
  monthCanChi?: string;
  dayCanChi?: string;
  hourCanChi?: string;
  hourLabel: string;
  viewYear?: number;
  viewYearCanChi?: string;
  lunarAge?: number;
  napAmMenh: string;
  menhElementLabel: string;
  cucName: string;
  cucMenhRelation?: string;
  canLuong?: string;
  laiNhanCung?: string;
  chuMenh: string;
  chuThan: string;
  thanPalaceName: string;
  tuHoaText: string;
  tamHopMenhText?: string;
  palacesSummary: string;
}

function buildFortunePrompt(p: FortunePayload): string {
  return `Bạn là đại sư kết hợp đa phương pháp: Tứ Trụ Bát Tự (Tử Bình), Tử Vi Nạp Âm, Phong Thủy Bát Trạch, Thần Số Học Pythagoras và Chiêm Tinh Hoàng Đạo.
Hãy luận giải THẬT CHUYÊN SÂU, CHI TIẾT, ĐA CHIỀU và GẦN GŨI (tiếng Việt dễ hiểu, dẫn chứng rõ từng trụ sinh, Hỷ Dụng Thần, Cung Phi, Con số chủ đạo, Cung Hoàng Đạo và Sao Hạn — tránh nói chung chung):

- Giới tính: ${p.genderText}
- Dương lịch: ${p.solarDate.day}/${p.solarDate.month}/${p.solarDate.year}
- Âm lịch: Ngày ${p.lunarDate.day} tháng ${p.lunarDate.month}${p.lunarDate.isLeapMonth ? " (Nhuận)" : ""} năm ${p.lunarDate.yearCanChi} (${p.lunarDate.year})
- Giờ sinh: ${p.hourText}
- Tứ Trụ Bát Tự (Năm - Tháng - Ngày - Giờ):
  + Trụ Năm: ${p.yearPillar.canChi} (${p.yearPillar.napAm})
  + Trụ Tháng: ${p.monthPillar.canChi} (${p.monthPillar.napAm})
  + Trụ Ngày (Nhật Chủ): ${p.dayPillar.canChi} (${p.dayPillar.napAm}) — Hành ${p.nhatChuElementLabel}${p.nhatChuStrength ? ` (${p.nhatChuStrength})` : ""}
  + Trụ Giờ: ${p.hourCanChi} (${p.hourNapAm})
- Ngũ hành khuyết: ${p.lackingText} | Hỷ Dụng Thần cần bổ trợ: ${p.dungThanText}
- Mệnh Nạp Âm: ${p.personalProfile.napAm} (Hành ${p.personalProfile.elementLabel})
- Cung Phi Bát Trạch: Cung ${p.cungPhi} (${p.cungPhiGroup})
- Thần Số Học Pythagoras: Số chủ đạo ${p.numerology.lifePathNumber} (${p.numerology.title})
- Chiêm Tinh Phương Tây: ${p.westernZodiac.name} (Nguyên tố ${p.westernZodiac.element})
- Sao Hạn năm 2026 (Bính Ngọ): ${p.saoHan2026.lunarAge} tuổi mụ • Sao ${p.saoHan2026.sao} (${p.saoHan2026.saoType}) • Hạn ${p.saoHan2026.han}.

Yêu cầu: Trả về ĐÚNG JSON thuần (không bọc markdown). Mỗi phương diện phải có ít nhất 4 ý chi tiết sâu sắc, đối chiếu chéo giữa các bộ môn (Bát Tự + Nạp Âm + Bát Trạch + Thần Số Học + Hoàng Đạo):
{
  "overallHeadline": "${p.genderText} tuổi ${p.personalProfile.canChi} (${p.personalProfile.birthYear} • ${p.personalProfile.napAm})",
  "overallScore": 90,
  "executiveSummary": "Đoạn tổng kết toàn cục 4-5 câu kết nối 5 phương pháp (Bát Tự, Nạp Âm, Bát Trạch, Thần Số Học, Hoàng Đạo)",
  "aspects": [
    {
      "id": "battu_nguhanh",
      "title": "1. Tứ Trụ Bát Tự, Nhật Chủ & Hỷ Dụng Thần",
      "badge": "Hỷ Dụng Thần: ${p.dungThanText}",
      "icon": "☯️",
      "summary": "Phân tích thế đứng Nhật Chủ ${p.dayPillar.canChi} trong 4 trụ Năm-Tháng-Ngày-Giờ và cơ chế cân bằng ngũ hành",
      "details": ["Ý 1 (Trụ Năm & Tháng)...", "Ý 2 (Nhật Chủ & Trụ Giờ)...", "Ý 3 (Ngũ hành khuyết & cách bổ trợ)...", "Ý 4 (Ứng dụng màu sắc, môi trường)..."],
      "actionableAdvice": "Lời khuyên hành động cụ thể"
    },
    {
      "id": "tinhcach_tamly",
      "title": "2. Tính Cách Đa Chiều (Mệnh Nạp Âm • Thần Số Học • Hoàng Đạo)",
      "badge": "Số ${p.numerology.lifePathNumber} • ${p.westernZodiac.name}",
      "icon": "🧠",
      "summary": "Giao điểm tâm lý giữa Mệnh ${p.personalProfile.napAm}, Số ${p.numerology.lifePathNumber} và cung ${p.westernZodiac.name}",
      "details": ["Điểm mạnh nội lực...", "Cách giao tiếp & ra quyết định...", "Điểm mù tâm lý cần tiết chế...", "Sứ mệnh đường đời theo Pythagoras..."],
      "actionableAdvice": "..."
    },
    {
      "id": "sunghiep_congdanh",
      "title": "3. Sự Nghiệp, Ngành Nghề & Thời Điểm Bứt Phá",
      "badge": "Định hướng nghề nghiệp",
      "icon": "🚀",
      "summary": "...",
      "details": ["Nhóm ngành hợp Hỷ Dụng Thần...", "Phong cách làm việc / lãnh đạo...", "Giai đoạn sự nghiệp 25-35 & 35-50 tuổi...", "Lưu ý khi hợp tác làm ăn..."],
      "actionableAdvice": "..."
    },
    {
      "id": "tailoc_dientrach",
      "title": "4. Tài Lộc, Đầu Tư & Điền Sản",
      "badge": "Tài chính & Bất động sản",
      "icon": "💰",
      "summary": "...",
      "details": ["Nguồn tài chính chính (Chính Tài / Thiên Tài)...", "Khả năng tích lũy & nhà đất...", "Rủi ro hao tài cần tránh...", "Chiến lược quản lý tiền bạc..."],
      "actionableAdvice": "..."
    },
    {
      "id": "tinhduyen_giadao",
      "title": "5. Tình Duyên, Hôn Nhân & Gia Đạo",
      "badge": "Cung Phu Thê & Gia đạo",
      "icon": "❤️",
      "summary": "...",
      "details": ["Mẫu người bạn đời hợp mệnh/bù ngũ hành...", "Tâm lý khi yêu & hôn nhân...", "Đường con cái & gia đạo...", "Bí quyết giữ hòa khí..."],
      "actionableAdvice": "..."
    },
    {
      "id": "suckhoe_tangphu",
      "title": "6. Sức Khỏe Tạng Phủ & Dưỡng Sinh Theo Ngũ Hành",
      "badge": "Dưỡng sinh ngũ hành",
      "icon": "🌿",
      "summary": "...",
      "details": ["Hệ cơ quan cần chú ý theo hành khuyết/vượng...", "Giấc ngủ & nhịp sinh học...", "Chế độ dinh dưỡng/vận động...", "Phòng tránh căng thẳng tinh thần..."],
      "actionableAdvice": "..."
    },
    {
      "id": "daivan_luunien2026",
      "title": "7. Vận Trình Năm 2026 (Bính Ngọ) & Hóa Giải Sao Hạn",
      "badge": "Sao ${p.saoHan2026.sao} • Hạn ${p.saoHan2026.han}",
      "icon": "🔮",
      "summary": "...",
      "details": ["Tác động của năm Bính Ngọ lên Tứ Trụ...", "Ảnh hưởng Sao ${p.saoHan2026.sao} & Hạn ${p.saoHan2026.han}...", "Các tháng cát lợi & tháng cần thận trọng...", "Cách hóa giải chủ động & tích phúc..."],
      "actionableAdvice": "..."
    },
    {
      "id": "phongthuy_caivan",
      "title": "8. Cẩm Nang Phong Thủy Bát Trạch & Cải Vận Toàn Diện",
      "badge": "Cung ${p.cungPhi} (${p.cungPhiGroup})",
      "icon": "🧭",
      "summary": "...",
      "details": ["4 hướng cát (Sinh Khí, Thiên Y, Diên Niên, Phục Vị)...", "Bố trí bàn làm việc, phòng ngủ, nhà ở...", "Màu sắc, vật phẩm, con số may mắn...", "Thói quen cải vận dài hạn..."],
      "actionableAdvice": "..."
    }
  ]
}`;
}

function buildLovePrompt(p: LovePayload): string {
  return `Bạn là chuyên gia hàng đầu kết hợp 7 phương pháp luận giải Tình Duyên & Hôn Nhân:
(1) Ngũ Hành Nạp Âm, (2) Tứ Trụ Bát Tự & Bù Trừ Hỷ Dụng Thần, (3) Cung Phi Bát Trạch (Du Niên), (4) Thiên Can & Địa Chi (Tam Hợp/Lục Hợp/Tứ Hành Xung), (5) Thần Số Học Pythagoras, (6) Chiêm Tinh Cung Hoàng Đạo, (7) Phong Thủy Hôn Nhân.

Hãy luận giải THẬT SÂU SẮC, CHI TIẾT, dẫn chứng trực tiếp tên tuổi, Can Chi, Nhật Chủ, Hỷ Dụng Thần, Cung Phi, Số chủ đạo và Cung Hoàng Đạo của từng người:

${p.person1Text}

${p.person2Text}

Kết quả đối chiếu chi tiết:
${p.dimSummary}
Điểm tổng hợp: ${p.totalScore}/100 (${p.verdictTitle}).
Bù trừ Ngũ Hành & Hỷ Dụng Thần: ${p.complementaryText}

Yêu cầu trả về đúng JSON thuần (không bọc markdown), gồm 7 chương sâu sắc (mỗi chương 3-4 luận điểm chi tiết):
{
  "headline": "Tiêu đề ngắn gọn, sâu sắc cho mối duyên này",
  "compatibilityScore": ${p.totalScore},
  "executiveSummary": "Đoạn tổng quan 4-5 câu tổng hợp cả 7 phương pháp đối chiếu giữa ${p.person1Name} và ${p.person2Name}",
  "aspects": [
    {
      "id": "duyen_phan",
      "title": "1. Sợi Duyên Phận, Nạp Âm & Sức Hút Ban Đầu",
      "badge": "Nạp Âm & Can Chi",
      "icon": "💕",
      "summary": "Phân tích tương quan Mệnh Nạp Âm, Thiên Can và Địa Chi giữa hai người",
      "details": ["Ý chi tiết 1...", "Ý chi tiết 2...", "Ý chi tiết 3..."],
      "advice": "Lời khuyên thực tế"
    },
    {
      "id": "bu_tru_battu",
      "title": "2. Bù Trừ Tứ Trụ Bát Tự & Hỷ Dụng Thần",
      "badge": "Tứ Trụ & Ngũ Hành",
      "icon": "☯️",
      "summary": "Phân tích mức độ bổ khuyết ngũ hành và Hỷ Dụng Thần cho nhau",
      "details": ["Ý chi tiết 1...", "Ý chi tiết 2...", "Ý chi tiết 3..."],
      "advice": "..."
    },
    {
      "id": "cung_phi_bat_trach",
      "title": "3. Cung Phi Bát Trạch & Du Niên Hôn Nhân",
      "badge": "Bát Trạch Du Niên",
      "icon": "🧭",
      "summary": "Phân tích tổ hợp Cung Phi (Sinh Khí / Thiên Y / Diên Niên / Phục Vị hay Tuyệt Mệnh / Ngũ Quỷ / Lục Sát / Họa Hại)",
      "details": ["Ý chi tiết 1...", "Ý chi tiết 2...", "Ý chi tiết 3..."],
      "advice": "..."
    },
    {
      "id": "tinh_cach_tam_ly",
      "title": "4. Tâm Lý, Giao Tiếp (Thần Số Học & Hoàng Đạo)",
      "badge": "Tâm lý & Giao tiếp",
      "icon": "🗣️",
      "summary": "Đối chiếu Số chủ đạo Pythagoras và Cung Hoàng Đạo trong cách yêu và xử lý mâu thuẫn",
      "details": ["Ý chi tiết 1...", "Ý chi tiết 2...", "Ý chi tiết 3..."],
      "advice": "..."
    },
    {
      "id": "tai_loc_su_nghiep",
      "title": "5. Tài Lộc, Làm Ăn & Cộng Hưởng Sự Nghiệp",
      "badge": "Tài lộc & Đồng hành",
      "icon": "🪙",
      "summary": "...",
      "details": ["Ý chi tiết 1...", "Ý chi tiết 2...", "Ý chi tiết 3..."],
      "advice": "..."
    },
    {
      "id": "hon_nhan_con_cai",
      "title": "6. Gia Đạo, Đường Con Cái & Hậu Vận Về Sau",
      "badge": "Gia đạo & Hậu vận",
      "icon": "🏡",
      "summary": "...",
      "details": ["Ý chi tiết 1...", "Ý chi tiết 2...", "Ý chi tiết 3..."],
      "advice": "..."
    },
    {
      "id": "hoa_giai_phong_thuy",
      "title": "7. Phong Thủy Hóa Giải, Chọn Thời Điểm & Giữ Lửa",
      "badge": "Hóa giải & Cải vận",
      "icon": "✨",
      "summary": "...",
      "details": ["Hướng nhà / hướng phòng ngủ hóa giải xung khắc...", "Năm/tháng cát lợi cưới hỏi hoặc bước ngoặt...", "Nguyên tắc ứng xử giữ lửa bền lâu..."],
      "advice": "..."
    }
  ]
}`;
}

function buildTuViPrompt(p: TuViPayload): string {
  const viewYear = p.viewYear || 2026;
  return `Bạn là bậc thầy Tử Vi Đẩu Số Việt Nam tinh thông cả Nam Phái (Thiên Lương, Vận Hạn, Tam Phương Tứ Chính) lẫn Bắc Phái (Tứ Hóa Phi Tinh, Lai Nhân Cung) kết hợp Cân Lượng Xương (Quỷ Cốc Toán Mệnh).
Hãy luận giải THẬT CHUYÊN SÂU, CHI TIẾT và CHUẨN XÁC theo đúng từng chính tinh, phụ tinh, vòng Thái Tuế, Bác Sỹ, Tràng Sinh, Tứ Hóa, Tuần/Triệt và Sao Lưu Niên đã an trên Lá Số sau:

- Đương số: ${p.displayName} (${p.amDuongLabel}, đi ${p.isThuan ? "Thuận" : "Nghịch"})
- Sinh Dương lịch: ${p.solarDate.day}/${p.solarDate.month}/${p.solarDate.year} | Âm lịch: ${p.lunarDate.day}/${p.lunarDate.month}/${p.lunarDate.year}
- Tứ Trụ: Năm ${p.yearCanChi}${p.monthCanChi ? ` • Tháng ${p.monthCanChi}` : ""}${p.dayCanChi ? ` • Ngày ${p.dayCanChi}` : ""} • Giờ ${p.hourLabel}${p.hourCanChi ? ` (${p.hourCanChi})` : ""}
- Mệnh Nạp Âm: ${p.napAmMenh} (${p.menhElementLabel}) | Cục: ${p.cucName}${p.cucMenhRelation ? ` (${p.cucMenhRelation})` : ""}
- Cân lượng xương: ${p.canLuong || "—"} | Lai nhân cung: ${p.laiNhanCung || "—"}
- Chủ Mệnh: ${p.chuMenh} | Chủ Thân: ${p.chuThan} | Thân cư: ${p.thanPalaceName}
- Năm xem hạn: ${viewYear}${p.viewYearCanChi ? ` (${p.viewYearCanChi})` : ""}${p.lunarAge ? `, ${p.lunarAge} tuổi âm` : ""}
- Tứ Hóa bản mệnh: ${p.tuHoaText}
${p.tamHopMenhText ? `- Tam Phương Tứ Chính Cung Mệnh: ${p.tamHopMenhText}` : ""}

Chi tiết 12 Cung đã an (bao gồm Chính tinh, Cát tinh, Sát tinh, Vòng Tràng Sinh, Tuần/Triệt, ĐV/LN và Sao Lưu):
${p.palacesSummary}

Yêu cầu: Trả về ĐÚNG JSON thuần (không bọc markdown), gồm ĐẦY ĐỦ 8 CHƯƠNG chuyên sâu, nêu rõ tên sao, Miếu/Vượng/Đắc/Hãm địa, Tứ Hóa, Tuần/Triệt và Sao Lưu Niên cụ thể (mỗi chương 4 luận điểm rõ ràng, dễ hiểu):
{
  "headline": "Tiêu đề ngắn gọn thể hiện cách cục nổi bật nhất của lá số",
  "executiveSummary": "Đoạn tổng quan 4-5 câu về cục diện Mệnh-Thân, quan hệ Cục-Mệnh, Lai Nhân Cung, Cân lượng và bức tranh cả đời",
  "aspects": [
    {
      "id": "menh_than",
      "title": "1. Cục Diện Mệnh – Thân, Lai Nhân Cung & Khí Chất Cốt Lõi",
      "badge": "Mệnh – Thân • Cục",
      "icon": "👑",
      "summary": "Luận giải sâu cung Mệnh, cung Thân (${p.thanPalaceName}), quan hệ Cục-Mệnh và Lai Nhân Cung (${p.laiNhanCung || "—"})",
      "details": ["Phân tích chính tinh thủ Mệnh...", "Ảnh hưởng phụ tinh & vòng Thái Tuế/Tràng Sinh...", "Ý nghĩa Thân cư ${p.thanPalaceName} ở hậu vận...", "Ý nghĩa Lai Nhân Cung & Chủ Mệnh/Chủ Thân..."],
      "advice": "Lời khuyên cốt lõi định vị bản thân"
    },
    {
      "id": "tam_phuong_cach_cuc",
      "title": "2. Tam Phương Tứ Chính (Mệnh – Tài – Quan – Di) & Cách Cục",
      "badge": "Tam Hợp & Xung Chiếu",
      "icon": "🧭",
      "summary": "Đánh giá trục Mệnh – Tài Bạch – Quan Lộc – Thiên Di và các bộ sao cách cục hội chiếu",
      "details": ["Cách cục nổi bật tạo thành từ tam hợp...", "Ảnh hưởng cung Thiên Di xung chiếu khi ra xã hội...", "Sức nâng đỡ từ lục cát tinh (Tả Hữu, Xương Khúc, Khôi Việt)...", "Điểm cần hóa giải từ lục sát tinh (Kình Đà, Không Kiếp, Hỏa Linh)..."],
      "advice": "..."
    },
    {
      "id": "quan_loc",
      "title": "3. Công Danh, Sự Nghiệp & Hướng Phát Triển (Cung Quan Lộc)",
      "badge": "Cung Quan Lộc",
      "icon": "💼",
      "summary": "...",
      "details": ["Chính tinh & phụ tinh tại Quan Lộc...", "Ngành nghề & vị trí phù hợp nhất...", "Khả năng thăng tiến / tự kinh doanh...", "Thử thách sự nghiệp cần vượt qua..."],
      "advice": "..."
    },
    {
      "id": "tai_bach_dien_trach",
      "title": "4. Tiền Tài, Tích Lũy & Điền Sản (Tài Bạch & Điền Trạch)",
      "badge": "Tài Bạch • Điền Trạch",
      "icon": "🪙",
      "summary": "...",
      "details": ["Cơ chế kiếm tiền từ cung Tài Bạch...", "Độ bền tài lộc (Lộc Tồn, Hóa Lộc hay Song Hao, Không Kiếp)...", "Duyên nhà cửa, đất đai tại cung Điền Trạch...", "Nguyên tắc quản lý tài sản & đầu tư..."],
      "advice": "..."
    },
    {
      "id": "phu_the_tu_tuc",
      "title": "5. Tình Duyên, Hôn Nhân & Con Cái (Phu Thê & Tử Tức)",
      "badge": "Phu Thê • Tử Tức",
      "icon": "💕",
      "summary": "...",
      "details": ["Hình mẫu & tính cách bạn đời tại cung Phu Thê...", "Sóng gió hoặc thuận lợi trong hôn nhân...", "Nhân duyên & đường con cái tại cung Tử Tức...", "Cách vun đắp hôn nhân bền vững..."],
      "advice": "..."
    },
    {
      "id": "phuc_phu_tat",
      "title": "6. Phúc Đức, Gia Đạo & Sức Khỏe (Phúc Đức • Phụ Mẫu • Tật Ách)",
      "badge": "Phúc • Phụ • Tật",
      "icon": "🪷",
      "summary": "...",
      "details": ["Nền tảng phúc phần dòng họ tại cung Phúc Đức...", "Duyên cha mẹ & quý nhân bề trên (Phụ Mẫu)...", "Điểm sức khỏe & tai ách cần phòng (Tật Ách)...", "Cách bồi phúc và dưỡng sinh..."],
      "advice": "..."
    },
    {
      "id": "tu_hoa_tuan_triet",
      "title": "7. Tứ Hóa Phi Tinh, Tuần/Triệt & Cân Lượng Xương",
      "badge": "Tứ Hóa • ${p.canLuong || "Cân lượng"}",
      "icon": "⚡",
      "summary": "Giải mã điểm sáng (Hóa Lộc, Quyền, Khoa), điểm nghẽn (Hóa Kỵ), Tuần/Triệt và trọng lượng mệnh ${p.canLuong || ""}",
      "details": ["Hóa Lộc & Hóa Quyền mang lại cơ hội ở cung nào...", "Hóa Khoa cứu giải & Hóa Kỵ cảnh báo điều gì...", "Tác động của Tuần Không & Triệt Lộ lên lá số...", "Ý nghĩa Cân lượng xương (${p.canLuong || "—"})..."],
      "advice": "..."
    },
    {
      "id": "dai_van_luu_nien",
      "title": "8. Đại Vận Hiện Tại & Lưu Niên Năm ${viewYear} (${p.viewYearCanChi || ""})",
      "badge": "Đại Vận & Tiểu Hạn ${viewYear}",
      "icon": "⏳",
      "summary": "Luận giải bước ngoặt Đại Vận 10 năm hiện tại kết hợp Tiểu Hạn và các Sao Lưu Niên năm ${viewYear}",
      "details": ["Đặc trưng Đại Vận 10 năm đang đi qua...", "Vận trình Tiểu Hạn (LN.Mệnh) năm ${viewYear}...", "Tác động các sao Lưu (L.Thái Tuế, L.Lộc Tồn, L.Tứ Hóa, L.Mã)...", "Chiến lược hành động tối ưu trong năm ${viewYear}..."],
      "advice": "..."
    }
  ]
}`;
}

function isSupportedApiKey(key: string): boolean {
  const k = key.trim();
  return k.length >= 20 && (k.startsWith("AIza") || k.startsWith("AQ."));
}

function buildGenerateContentUrl(modelId: string, apiKey: string): string {
  const encodedKey = encodeURIComponent(apiKey);
  if (apiKey.startsWith("AQ.")) {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${modelId}:generateContent?key=${encodedKey}`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodedKey}`;
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin" }, { status: 403 });
  }

  let body: { kind?: string; payload?: unknown; customApiKey?: string; preferredModel?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const kind = body?.kind;
  if (kind !== "fortune" && kind !== "love" && kind !== "tuvi") {
    return NextResponse.json({ ok: false, error: "Unsupported analysis kind" }, { status: 400 });
  }

  const rawUserKey = typeof body.customApiKey === "string" ? body.customApiKey.trim() : "";
  const userKey = isSupportedApiKey(rawUserKey) ? rawUserKey : "";
  const serverKey = (process.env.GEMINI_API_KEY || "").trim();
  const apiKey = userKey || serverKey;

  if (!isSupportedApiKey(apiKey)) {
    return NextResponse.json({ ok: false, error: "API key not configured" }, { status: 503 });
  }

  if (!userKey) {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
    }
  }

  let prompt = "";
  let minAspects = 4;
  try {
    if (kind === "fortune") {
      prompt = buildFortunePrompt(body.payload as FortunePayload);
      minAspects = 6;
    } else if (kind === "love") {
      prompt = buildLovePrompt(body.payload as LovePayload);
      minAspects = 5;
    } else {
      prompt = buildTuViPrompt(body.payload as TuViPayload);
      minAspects = 6;
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  const candidates = buildModelChain(body.preferredModel);

  const callModel = async (modelId: string, withThinking: boolean) => {
    const generationConfig: Record<string, unknown> = {
      temperature: 0.65,
      responseMimeType: "application/json"
    };
    if (withThinking) {
      generationConfig.thinkingConfig = {
        thinkingLevel: "HIGH"
      };
    }

    return fetch(buildGenerateContentUrl(modelId, apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig
      })
    });
  };

  let lastFailure = "";

  for (const candidate of candidates) {
    try {
      let response = await callModel(candidate.id, candidate.useThinkingHigh);

      // Nếu endpoint (như Vertex AI v1) không hỗ trợ thinkingConfig ở model này (400), thử lại không dùng thinkingConfig
      if (!response.ok && response.status === 400 && candidate.useThinkingHigh) {
        response = await callModel(candidate.id, false);
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        const shortMsg = errText.replace(/\s+/g, " ").slice(0, 140);
        lastFailure = `${candidate.id}: HTTP ${response.status} ${shortMsg}`;
        if (response.status === 401 || response.status === 403) {
          break;
        }
        continue;
      }

      const data = await response.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text || "")
          .join("")
          .trim() || "";

      if (!rawText) {
        lastFailure = `${candidate.id}: empty response`;
        continue;
      }

      const parsed = parseJsonResponse(rawText);
      if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= minAspects) {
        return NextResponse.json({ ok: true, data: parsed, modelUsed: candidate.id });
      }
      lastFailure = `${candidate.id}: invalid aspect count`;
    } catch (e) {
      lastFailure = `${candidate.id}: ${e instanceof Error ? e.message : "network error"}`;
      continue;
    }
  }

  return NextResponse.json(
    { ok: false, error: "AI analysis unavailable", detail: lastFailure },
    { status: 503 }
  );
}
