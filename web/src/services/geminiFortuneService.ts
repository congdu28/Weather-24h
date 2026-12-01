import {
  DetailedBirthFortune,
  DeepFortuneAnalysis,
  elementLabel
} from "../utils/lunarAlmanac";
import { DeepLoveAiAnalysis, LoveCompatibilityResult, buildDeepLoveChapters } from "../utils/loveCompatibility";
import { TuViChartResult, TuViDeepAnalysis, buildBuiltinTuViDeepAnalysis } from "../utils/tuViChart";

const CACHE_KEY_PREFIX = "weather24h_gemini38_fortune_v1_";
const LOVE_CACHE_KEY_PREFIX = "weather24h_gemini_love_v1_";
const TUVI_CACHE_KEY_PREFIX = "weather24h_gemini_tuvi_v1_";

function resolveUserCustomApiKey(customApiKey?: string): string {
  let apiKey = (customApiKey || "").trim();
  if (!apiKey && typeof window !== "undefined") {
    try {
      const savedSettings = localStorage.getItem("weather24h_settings");
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (parsed?.geminiApiKey && typeof parsed.geminiApiKey === "string") {
          apiKey = parsed.geminiApiKey.trim();
        }
      }
    } catch {
      // ignore
    }
  }
  return apiKey;
}

async function requestGeminiProxy<T>(
  kind: "fortune" | "love" | "tuvi",
  payload: unknown,
  customApiKey?: string
): Promise<T | null> {
  try {
    const userApiKey = resolveUserCustomApiKey(customApiKey);
    const response = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        payload,
        ...(userApiKey ? { customApiKey: userApiKey } : {})
      })
    });

    if (!response.ok) return null;
    const json = (await response.json()) as { ok?: boolean; data?: T };
    if (json?.ok && json.data) {
      return json.data;
    }
  } catch {
    // ignore network errors and fall back to built-in engine
  }
  return null;
}

export function getFortuneProfileCacheKey(fortune: DetailedBirthFortune): string {
  const { profile, solarDate, birthHourFortune } = fortune;
  return `${CACHE_KEY_PREFIX}${profile.gender}_${solarDate.year}_${solarDate.month}_${solarDate.day}_h${birthHourFortune.hourChiIndex}`;
}

export function getCachedGeminiFortune(fortune: DetailedBirthFortune): DeepFortuneAnalysis | null {
  if (typeof window === "undefined") return null;
  try {
    const key = getFortuneProfileCacheKey(fortune);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeepFortuneAnalysis;
    if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 6) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

/**
 * Phân tích chuyên sâu lá số Tứ Trụ Bát Tự & Tử Vi qua Server API Route (/api/gemini).
 * Tự động chuyển đổi qua danh sách model dự phòng ở server nếu model chính bị giới hạn (429),
 * đồng thời tích hợp sẵn hệ thống suy luận Bát Tự 8 phương diện để luôn trả về kết quả tức thì.
 */
export async function analyzeFortuneWithGemini38FlashHigh(
  fortune: DetailedBirthFortune,
  customApiKey?: string,
  forceRefresh = false
): Promise<{ analysis: DeepFortuneAnalysis; source: "gemini-3.8-flash-live" | "gemini-3.8-flash-builtin" }> {
  if (!forceRefresh) {
    const cached = getCachedGeminiFortune(fortune);
    if (cached) {
      return { analysis: cached, source: "gemini-3.8-flash-live" };
    }
  }

  const {
    profile,
    solarDate,
    lunarDate,
    personalProfile,
    cungPhi,
    cungPhiGroup,
    westernZodiac,
    numerology,
    saoHan2026,
    fourPillars,
    birthHourFortune
  } = fortune;

  const genderText = profile.gender === "male" ? "Nam mạng" : "Nữ mạng";
  const hourText = birthHourFortune.hasBirthHour
    ? `Giờ ${birthHourFortune.hourChi} (${birthHourFortune.hourRange}) - Trụ Giờ: ${birthHourFortune.hourCanChi} (${birthHourFortune.hourNapAm})`
    : `Chưa rõ giờ sinh (Mặc định tham chiếu Giờ ${birthHourFortune.hourChi} - ${birthHourFortune.hourCanChi})`;

  const dungThanText = fourPillars.hyDungThan.map(elementLabel).join(", ");
  const lackingText =
    fourPillars.lackingElements.length > 0
      ? fourPillars.lackingElements.map(elementLabel).join(", ")
      : "Đủ cả 5 hành Kim - Mộc - Thủy - Hỏa - Thổ";

  const parsed = await requestGeminiProxy<DeepFortuneAnalysis>(
    "fortune",
    {
      genderText,
      solarDate,
      lunarDate: {
        day: lunarDate.day,
        month: lunarDate.month,
        year: lunarDate.year,
        yearCanChi: lunarDate.yearCanChi,
        isLeapMonth: lunarDate.isLeapMonth
      },
      hourText,
      yearPillar: { canChi: fourPillars.yearPillar.canChi, napAm: fourPillars.yearPillar.napAm },
      monthPillar: { canChi: fourPillars.monthPillar.canChi, napAm: fourPillars.monthPillar.napAm },
      dayPillar: { canChi: fourPillars.dayPillar.canChi, napAm: fourPillars.dayPillar.napAm },
      nhatChuElementLabel: elementLabel(fourPillars.nhatChuElement),
      hourCanChi: birthHourFortune.hourCanChi,
      hourNapAm: birthHourFortune.hourNapAm,
      lackingText,
      dungThanText,
      personalProfile: {
        canChi: personalProfile.canChi,
        birthYear: personalProfile.birthYear,
        napAm: personalProfile.napAm,
        elementLabel: elementLabel(personalProfile.element)
      },
      cungPhi,
      cungPhiGroup,
      numerology: { lifePathNumber: numerology.lifePathNumber, title: numerology.title },
      westernZodiac: { name: westernZodiac.name, element: westernZodiac.element },
      saoHan2026: {
        lunarAge: saoHan2026.lunarAge,
        sao: saoHan2026.sao,
        saoType: saoHan2026.saoType,
        han: saoHan2026.han
      }
    },
    customApiKey
  );

  if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 6) {
    const finalResult: DeepFortuneAnalysis = {
      modelVersion: "AI",
      thinkingMode: "Luận giải chi tiết bằng AI",
      overallHeadline: parsed.overallHeadline || fortune.deepAnalysis.overallHeadline,
      overallScore: Number(parsed.overallScore) || fortune.deepAnalysis.overallScore,
      executiveSummary: parsed.executiveSummary || fortune.deepAnalysis.executiveSummary,
      aspects: parsed.aspects
    };

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getFortuneProfileCacheKey(fortune), JSON.stringify(finalResult));
      } catch {
        // ignore quota errors
      }
    }

    return { analysis: finalResult, source: "gemini-3.8-flash-live" };
  }

  await new Promise((resolve) => setTimeout(resolve, 650));

  return {
    analysis: fortune.deepAnalysis,
    source: "gemini-3.8-flash-builtin"
  };
}

export function getLoveCompatibilityCacheKey(result: LoveCompatibilityResult): string {
  const p1 = result.person1;
  const p2 = result.person2;
  return `${LOVE_CACHE_KEY_PREFIX}${p1.profile.gender}_${p1.solarDate.year}_${p1.solarDate.month}_${p1.solarDate.day}_h${p1.birthHourFortune.hourChiIndex}__${p2.profile.gender}_${p2.solarDate.year}_${p2.solarDate.month}_${p2.solarDate.day}_h${p2.birthHourFortune.hourChiIndex}`;
}

export function getCachedLoveCompatibilityAi(result: LoveCompatibilityResult): DeepLoveAiAnalysis | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(getLoveCompatibilityCacheKey(result));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeepLoveAiAnalysis;
    if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 4) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function analyzeLoveCompatibilityWithGemini(
  result: LoveCompatibilityResult,
  customApiKey?: string,
  forceRefresh = false
): Promise<{ analysis: DeepLoveAiAnalysis; source: "gemini-live" | "builtin" }> {
  if (!forceRefresh) {
    const cached = getCachedLoveCompatibilityAi(result);
    if (cached) {
      return { analysis: cached, source: "gemini-live" };
    }
  }

  const { person1: p1, person2: p2 } = result;
  const formatPerson = (p: LoveCompatibilityResult["person1"]) => {
    const hyDung = p.fourPillars.hyDungThan.map((e) => elementLabel(e)).join(", ") || "Cân bằng";
    const lacking = p.fourPillars.lackingElements.map((e) => elementLabel(e)).join(", ") || "Không khuyết";
    const huongTot = (p.profile.gender === "male" ? p.personalProfile.cungMenh.huongTotNam : p.personalProfile.cungMenh.huongTotNu).join(", ");
    return `- ${p.displayName} (${p.profile.gender === "male" ? "Nam" : "Nữ"}):
  + Dương lịch: ${p.solarDate.day}/${p.solarDate.month}/${p.solarDate.year} | Âm lịch: ${p.lunarDate.day}/${p.lunarDate.month}/${p.lunarDate.year} (${p.personalProfile.canChi} - ${p.personalProfile.zodiacAnimal})
  + Mệnh Nạp Âm: ${p.personalProfile.napAm} (${elementLabel(p.personalProfile.element)}) | Cung Phi: ${p.cungPhi} (${p.cungPhiGroup}) | Hướng tốt: ${huongTot}
  + Tứ Trụ: Năm ${p.fourPillars.yearPillar.canChi} • Tháng ${p.fourPillars.monthPillar.canChi} • Ngày ${p.fourPillars.dayPillar.canChi} • Giờ ${p.fourPillars.hourPillar ? p.fourPillars.hourPillar.canChi : p.birthHourFortune.hourCanChi}${!p.birthHourFortune.hasBirthHour ? " (Chưa rõ giờ)" : ""}
  + Nhật Chủ: ${p.fourPillars.nhatChuCan} (${p.fourPillars.nhatChuStrength}) | Hỷ Dụng Thần: ${hyDung} | Hành khuyết: ${lacking}
  + Tam Hợp: ${p.personalProfile.tamHop.join("-")} | Lục Hợp: ${p.personalProfile.lucHop} | Tứ Hành Xung: ${p.personalProfile.tuHanhXung.join("-")}
  + Cung Hoàng Đạo: ${p.westernZodiac.name} (${p.westernZodiac.element}) | Thần Số Học: Số ${p.numerology.lifePathNumber}`;
  };

  const dimSummary = result.dimensions
    .map((d) => `- ${d.title}: ${d.badge} (${d.score}/${d.maxScore}) — ${d.summary}`)
    .join("\n");

  const parsed = await requestGeminiProxy<DeepLoveAiAnalysis>(
    "love",
    {
      person1Name: p1.displayName,
      person2Name: p2.displayName,
      person1Text: formatPerson(p1),
      person2Text: formatPerson(p2),
      dimSummary,
      totalScore: result.totalScore,
      verdictTitle: result.verdictTitle,
      complementaryText: result.complementaryElements.join(" ")
    },
    customApiKey
  );

  if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 4) {
    const finalResult: DeepLoveAiAnalysis = {
      headline: parsed.headline || `${result.verdictTitle}`,
      compatibilityScore: Number(parsed.compatibilityScore) || result.totalScore,
      executiveSummary: parsed.executiveSummary || result.summary,
      aspects: parsed.aspects
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getLoveCompatibilityCacheKey(result), JSON.stringify(finalResult));
      } catch {
        // ignore
      }
    }
    return { analysis: finalResult, source: "gemini-live" };
  }

  await new Promise((resolve) => setTimeout(resolve, 450));
  return {
    analysis: buildDeepLoveChapters(result),
    source: "builtin"
  };
}

export function getTuViChartCacheKey(chart: TuViChartResult): string {
  return `${TUVI_CACHE_KEY_PREFIX}${chart.gender}_${chart.solarDate.year}_${chart.solarDate.month}_${chart.solarDate.day}_h${chart.hourChiIndex}`;
}

export function getCachedTuViChartAi(chart: TuViChartResult): TuViDeepAnalysis | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(getTuViChartCacheKey(chart));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TuViDeepAnalysis;
    if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 4) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function analyzeTuViChartWithGemini(
  chart: TuViChartResult,
  customApiKey?: string,
  forceRefresh = false
): Promise<{ analysis: TuViDeepAnalysis; source: "gemini-live" | "builtin" }> {
  if (!forceRefresh) {
    const cached = getCachedTuViChartAi(chart);
    if (cached) {
      return { analysis: cached, source: "gemini-live" };
    }
  }

  const palacesSummary = chart.palaces
    .map((p) => {
      const chinh =
        p.chinhTinh
          .map((s) => `${s.name}(${s.brightness || "B"}${s.tuHoaTag ? `,${s.tuHoaTag}` : ""})`)
          .join(", ") || "Vô Chính Diệu";
      const cat = p.catTinh.map((s) => s.name + (s.tuHoaTag ? `(${s.tuHoaTag})` : "")).join(", ");
      const sat = p.satTinh.map((s) => s.name).join(", ");
      const tt = [p.tuan ? "Tuần" : "", p.triet ? "Triệt" : ""].filter(Boolean).join("/");
      return `- Cung ${p.palaceName}${p.isThan ? " [AN THÂN]" : ""} (${p.palaceCan} ${p.chiName}, ĐV ${p.daiVanRange}${tt ? `, ${tt}` : ""}, điểm ${p.score}): Chính tinh [${chinh}]${cat ? ` | Cát: ${cat}` : ""}${sat ? ` | Sát: ${sat}` : ""}`;
    })
    .join("\n");

  const tuHoaText = chart.tuHoaSummary.map((t) => `${t.hoa}: ${t.star} tại ${t.palace}`).join(" • ");

  const parsed = await requestGeminiProxy<TuViDeepAnalysis>(
    "tuvi",
    {
      displayName: chart.displayName,
      amDuongLabel: chart.amDuongLabel,
      isThuan: chart.isThuan,
      solarDate: chart.solarDate,
      lunarDate: chart.lunarDate,
      yearCanChi: chart.yearCanChi,
      hourLabel: chart.hourLabel,
      napAmMenh: chart.napAmMenh,
      menhElementLabel: elementLabel(chart.menhElement),
      cucName: chart.cucName,
      chuMenh: chart.chuMenh,
      chuThan: chart.chuThan,
      thanPalaceName: chart.thanPalaceName,
      tuHoaText,
      palacesSummary
    },
    customApiKey
  );

  if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 4) {
    const finalResult: TuViDeepAnalysis = {
      headline: parsed.headline || chart.overallTitle,
      executiveSummary: parsed.executiveSummary || chart.overallSummary,
      aspects: parsed.aspects
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getTuViChartCacheKey(chart), JSON.stringify(finalResult));
      } catch {
        // ignore
      }
    }
    return { analysis: finalResult, source: "gemini-live" };
  }

  await new Promise((resolve) => setTimeout(resolve, 420));
  return {
    analysis: buildBuiltinTuViDeepAnalysis(chart),
    source: "builtin"
  };
}
