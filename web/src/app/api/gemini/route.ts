import { NextRequest, NextResponse } from "next/server";

const GEMINI_MODEL_FALLBACKS: Array<{ id: string; useThinkingHigh: boolean }> = [
  { id: "gemini-3.8-flash", useThinkingHigh: true },
  { id: "gemini-3.5-flash-lite", useThinkingHigh: false },
  { id: "gemini-3.1-flash-lite", useThinkingHigh: false }
];

// Simple in-memory per-IP rate limiter for requests using the server API key
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    // Prevent unbounded growth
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
  if (!origin) return true; // non-browser or same-origin without Origin header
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
  hourLabel: string;
  napAmMenh: string;
  menhElementLabel: string;
  cucName: string;
  chuMenh: string;
  chuThan: string;
  thanPalaceName: string;
  tuHoaText: string;
  palacesSummary: string;
}

function buildFortunePrompt(p: FortunePayload): string {
  return `Bạn là chuyên gia Tử Vi, Tứ Trụ Bát Tự, Phong Thủy Bát Trạch và Thần Số Học hàng đầu Việt Nam.
Hãy phân tích chi tiết tất cả các mặt cuộc đời cho gia chủ với thông tin lá số sau (viết bằng tiếng Việt gần gũi, dễ hiểu, rõ ràng, tránh dùng các thuật ngữ Hán Việt quá học thuật gây khó hiểu):

- Giới tính: ${p.genderText}
- Ngày sinh Dương lịch: ${p.solarDate.day}/${p.solarDate.month}/${p.solarDate.year}
- Ngày sinh Âm lịch: Ngày ${p.lunarDate.day} tháng ${p.lunarDate.month}${p.lunarDate.isLeapMonth ? " (Nhuận)" : ""} năm ${p.lunarDate.yearCanChi} (${p.lunarDate.year})
- Giờ sinh: ${p.hourText}
- 4 Trụ Sinh (Năm - Tháng - Ngày - Giờ):
  + Năm sinh: ${p.yearPillar.canChi} (${p.yearPillar.napAm})
  + Tháng sinh: ${p.monthPillar.canChi} (${p.monthPillar.napAm})
  + Ngày sinh: ${p.dayPillar.canChi} (${p.dayPillar.napAm}) - Hành ngày sinh: ${p.nhatChuElementLabel}
  + Giờ sinh: ${p.hourCanChi} (${p.hourNapAm})
- Ngũ hành khuyết: ${p.lackingText} | Ngũ hành cần bổ sung để may mắn: ${p.dungThanText}
- Mệnh Nạp Âm năm sinh: ${p.personalProfile.napAm} (Mệnh ${p.personalProfile.elementLabel})
- Cung Phi Bát Trạch: Cung ${p.cungPhi} (${p.cungPhiGroup})
- Con số chủ đạo Pythagoras: Số ${p.numerology.lifePathNumber} (${p.numerology.title})
- Cung Hoàng Đạo: ${p.westernZodiac.name} (${p.westernZodiac.element})
- Sao Hạn năm 2026 (Bính Ngọ): ${p.saoHan2026.lunarAge} tuổi mụ, Sao ${p.saoHan2026.sao} (${p.saoHan2026.saoType}), Hạn ${p.saoHan2026.han}.

Hãy trả về kết quả ĐÚNG ĐỊNH DẠNG JSON theo schema sau:
{
  "overallHeadline": "${p.genderText} tuổi ${p.personalProfile.canChi} (${p.personalProfile.birthYear} • ${p.personalProfile.napAm})",
  "overallScore": 90,
  "executiveSummary": "Đoạn tổng kết toàn cục lá số dựa trên Giờ, Ngày, Tháng, Năm sinh và Giới tính (khoảng 3-4 câu dễ hiểu, thiết thực)",
  "aspects": [
    {
      "id": "battu_nguhanh",
      "title": "1. Bản Mệnh 4 Trụ Sinh & Ngũ Hành Cần Bổ Sung",
      "badge": "Nên bổ sung hành ${p.dungThanText}",
      "icon": "☯️",
      "summary": "Luận giải tổng quan 4 cột mốc Năm - Tháng - Ngày - Giờ sinh và cách cân bằng ngũ hành",
      "details": ["Chi tiết 1...", "Chi tiết 2...", "Chi tiết 3...", "Chi tiết 4..."],
      "actionableAdvice": "Lời khuyên ứng dụng cụ thể"
    },
    {
      "id": "tinhcach_tamly",
      "title": "2. Tính Cách, Nội Tâm & Điểm Mạnh Bẩm Sinh",
      "badge": "Mệnh ${p.personalProfile.elementLabel} • Số ${p.numerology.lifePathNumber}",
      "icon": "🧠",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    },
    {
      "id": "sunghiep_congdanh",
      "title": "3. Công Việc, Sự Nghiệp & Ngành Nghề Phù Hợp",
      "badge": "Phát triển 30 - 50 tuổi",
      "icon": "🚀",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    },
    {
      "id": "tailoc_dientrach",
      "title": "4. Tiền Bạc, Nhà Đất & Cách Quản Lý Tài Chính",
      "badge": "Tài lộc & Nhà đất",
      "icon": "💰",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    },
    {
      "id": "tinhduyen_giadao",
      "title": "5. Tình Duyên, Hôn Nhân & Đường Con Cái",
      "badge": "Gia đạo & Con cái",
      "icon": "❤️",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    },
    {
      "id": "suckhoe_tangphu",
      "title": "6. Sức Khỏe & Chế Độ Sinh Hoạt Cần Lưu Ý",
      "badge": "Chăm sóc sức khỏe",
      "icon": "🌿",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    },
    {
      "id": "daivan_luunien2026",
      "title": "7. Dự Báo Vận Trình Năm 2026 (Bính Ngọ)",
      "badge": "Sao ${p.saoHan2026.sao} • Hạn ${p.saoHan2026.han}",
      "icon": "🔮",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    },
    {
      "id": "phongthuy_caivan",
      "title": "8. Cẩm Nang Phong Thủy May Mắn Hàng Ngày",
      "badge": "Cung ${p.cungPhi}",
      "icon": "🧭",
      "summary": "...",
      "details": ["...", "...", "..."],
      "actionableAdvice": "..."
    }
  ]
}`;
}

function buildLovePrompt(p: LovePayload): string {
  return `Bạn là chuyên gia Tử Vi Đẩu Số, Tứ Trụ Bát Tự, Phong Thủy Bát Trạch và Tâm lý Hôn nhân gia đình Việt Nam.
Hãy luận giải thật sâu sắc, chính xác và chi tiết tình duyên của cặp đôi sau dựa trên đúng các thông số Tứ Trụ, Hỷ Dụng Thần, Cung Phi và Bát Tự dưới đây (nêu rõ tên tuổi, Can Chi, Nhật Chủ, Hỷ Dụng Thần, Cung Phi cụ thể trong lời luận giải, tránh nói chung chung):

${p.person1Text}

${p.person2Text}

Kết quả đối chiếu chi tiết:
${p.dimSummary}
Điểm tổng hợp: ${p.totalScore}/100 (${p.verdictTitle}).
Bù trừ Ngũ Hành & Hỷ Dụng Thần: ${p.complementaryText}

Yêu cầu trả về đúng định dạng JSON thuần (không bọc markdown), cấu trúc:
{
  "headline": "Tiêu đề ngắn gọn, sâu sắc cho mối duyên này",
  "compatibilityScore": ${p.totalScore},
  "executiveSummary": "Đoạn tổng quan 3-4 câu phân tích cốt lõi mối quan hệ giữa ${p.person1Name} và ${p.person2Name}",
  "aspects": [
    {
      "id": "duyen_phan",
      "title": "1. Sợi Duyên Phận & Sức Hút Ban Đầu",
      "badge": "Nhãn ngắn 2-4 từ",
      "icon": "💕",
      "summary": "Tóm tắt 1-2 câu",
      "details": ["Ý chi tiết 1", "Ý chi tiết 2"],
      "advice": "Lời khuyên thực tế"
    },
    {
      "id": "tinh_cach_giao_tiep",
      "title": "2. Tính Cách, Giao Tiếp & Xử Lý Bất Đồng",
      "badge": "Nhãn ngắn",
      "icon": "🗣️",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "hon_nhan_giadao",
      "title": "3. Hôn Nhân, Gia Đạo & Cung Phu Thê",
      "badge": "Nhãn ngắn",
      "icon": "🏡",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "tai_loc_su_nghiep",
      "title": "4. Tài Lộc, Sự Nghiệp & Bù Trừ Ngũ Hành",
      "badge": "Nhãn ngắn",
      "icon": "🪙",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "con_cai_hau_van",
      "title": "5. Đường Con Cái & Hậu Vận Về Sau",
      "badge": "Nhãn ngắn",
      "icon": "🌱",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "hoa_giai_phong_thuy",
      "title": "6. Phong Thủy Hóa Giải & Bí Quyết Giữ Lửa",
      "badge": "Nhãn ngắn",
      "icon": "🧭",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    }
  ]
}`;
}

function buildTuViPrompt(p: TuViPayload): string {
  return `Bạn là bậc thầy Tử Vi Đẩu Số Việt Nam (phái Thiên Lương & Nam Tông). Hãy luận giải chuyên sâu, chuẩn xác theo đúng từng sao đã an trên Lá Số Tử Vi sau:

Đương số: ${p.displayName} (${p.amDuongLabel}, đi ${p.isThuan ? "Thuận" : "Nghịch"})
Sinh Dương lịch: ${p.solarDate.day}/${p.solarDate.month}/${p.solarDate.year} | Âm lịch: ${p.lunarDate.day}/${p.lunarDate.month}/${p.lunarDate.year} (${p.yearCanChi}) | Giờ ${p.hourLabel}
Mệnh Nạp Âm: ${p.napAmMenh} (${p.menhElementLabel}) | Cục: ${p.cucName}
Chủ Mệnh: ${p.chuMenh} | Chủ Thân: ${p.chuThan} | Thân cư: ${p.thanPalaceName}
Tứ Hóa: ${p.tuHoaText}

Chi tiết 12 Cung đã an:
${p.palacesSummary}

Yêu cầu trả về đúng JSON thuần (không bọc markdown), nêu rõ tên sao, cung, Miếu/Vượng/Hãm địa và Tứ Hóa cụ thể trong bài luận:
{
  "headline": "Tiêu đề ngắn gọn thể hiện cách cục nổi bật của lá số",
  "executiveSummary": "Đoạn tổng quan 3-4 câu về khí chất Mệnh-Thân, Cục và bức tranh tổng thể cả đời",
  "aspects": [
    {
      "id": "menh_than",
      "title": "1. Cục Diện Mệnh - Thân & Khí Chất Cốt Lõi",
      "badge": "Nhãn ngắn 2-4 từ",
      "icon": "👑",
      "summary": "Tóm tắt 1-2 câu",
      "details": ["Ý chi tiết 1 (nêu tên sao)", "Ý chi tiết 2"],
      "advice": "Lời khuyên thực tế"
    },
    {
      "id": "quan_loc",
      "title": "2. Công Danh, Sự Nghiệp (Cung Quan Lộc)",
      "badge": "Nhãn ngắn",
      "icon": "💼",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "tai_bach",
      "title": "3. Tiền Tài & Tài Lộc (Cung Tài Bạch)",
      "badge": "Nhãn ngắn",
      "icon": "🪙",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "phu_the",
      "title": "4. Tình Duyên & Hôn Nhân (Cung Phu Thê)",
      "badge": "Nhãn ngắn",
      "icon": "💕",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "phuc_duc",
      "title": "5. Phúc Đức, Gia Đạo & Sức Khỏe",
      "badge": "Nhãn ngắn",
      "icon": "🪷",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    },
    {
      "id": "dai_van",
      "title": "6. Đại Vận Hiện Tại & Vận Hạn Năm 2026",
      "badge": "Nhãn ngắn",
      "icon": "⏳",
      "summary": "...",
      "details": ["...", "..."],
      "advice": "..."
    }
  ]
}`;
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "Forbidden origin" }, { status: 403 });
  }

  let body: { kind?: string; payload?: unknown; customApiKey?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const kind = body?.kind;
  if (kind !== "fortune" && kind !== "love" && kind !== "tuvi") {
    return NextResponse.json({ ok: false, error: "Unsupported analysis kind" }, { status: 400 });
  }

  const userKey =
    typeof body.customApiKey === "string" && body.customApiKey.trim().startsWith("AIza")
      ? body.customApiKey.trim()
      : "";
  const serverKey = (process.env.GEMINI_API_KEY || "").trim();
  const apiKey = userKey || serverKey;

  if (!apiKey || !apiKey.startsWith("AIza")) {
    return NextResponse.json({ ok: false, error: "API key not configured" }, { status: 503 });
  }

  // Rate limit only when using the shared server key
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
      minAspects = 4;
    } else {
      prompt = buildTuViPrompt(body.payload as TuViPayload);
      minAspects = 4;
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  for (const candidate of GEMINI_MODEL_FALLBACKS) {
    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.65,
        responseMimeType: "application/json"
      };
      if (candidate.useThinkingHigh) {
        generationConfig.thinkingConfig = {
          thinkingLevel: "HIGH"
        };
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${candidate.id}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig
          })
        }
      );

      if (!response.ok) {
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

      if (!rawText) continue;

      const parsed = parseJsonResponse(rawText);
      if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= minAspects) {
        return NextResponse.json({ ok: true, data: parsed });
      }
    } catch {
      continue;
    }
  }

  return NextResponse.json({ ok: false, error: "AI analysis unavailable" }, { status: 503 });
}
