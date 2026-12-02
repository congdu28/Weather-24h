import {
  DetailedBirthFortune,
  DeepFortuneAnalysis,
  elementLabel
} from "../utils/lunarAlmanac";
import { DeepLoveAiAnalysis, LoveCompatibilityResult, buildDeepLoveChapters } from "../utils/loveCompatibility";
import { TuViChartResult, TuViDeepAnalysis, buildBuiltinTuViDeepAnalysis } from "../utils/tuViChart";
import type { GeminiModelId } from "../types/weather";

const CACHE_KEY_PREFIX = "weather24h_gemini_fortune_v2_";
const LOVE_CACHE_KEY_PREFIX = "weather24h_gemini_love_v2_";
const TUVI_CACHE_KEY_PREFIX = "weather24h_gemini_tuvi_v2_";

const MODEL_DISPLAY_NAMES: Record<string, string> = {
  "gemini-4-neon": "Gemini 4 Neon",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen",
  "gemini-3.8-flash": "Gemini 3.8 Flash",
  "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
  "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
  "gemini-2.5-pro": "Gemini 2.5 Pro",
  "gemini-2.5-flash": "Gemini 2.5 Flash",
  "gemini-2.5-flash-lite": "Gemini 2.5 Flash-Lite",
  "gemini-2.0-flash": "Gemini 2.0 Flash"
};

export function formatGeminiModelName(modelId?: string): string {
  if (!modelId) return "Hệ thống luận giải cổ học";
  return MODEL_DISPLAY_NAMES[modelId] || modelId;
}

function readSavedSettings(): { geminiApiKey?: string; geminiModel?: GeminiModelId } {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("weather24h_settings");
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

function resolveUserCustomApiKey(customApiKey?: string): string {
  const trimmed = (customApiKey || "").trim();
  if (trimmed) return trimmed;
  const saved = readSavedSettings();
  return typeof saved.geminiApiKey === "string" ? saved.geminiApiKey.trim() : "";
}

export function resolvePreferredGeminiModel(preferredModel?: GeminiModelId): GeminiModelId {
  if (preferredModel) return preferredModel;
  const saved = readSavedSettings();
  return saved.geminiModel || "auto";
}

async function requestGeminiProxy<T>(
  kind: "fortune" | "love" | "tuvi",
  payload: unknown,
  customApiKey?: string,
  preferredModel?: GeminiModelId
): Promise<{ data: T; modelUsed?: string } | null> {
  try {
    const userApiKey = resolveUserCustomApiKey(customApiKey);
    const model = resolvePreferredGeminiModel(preferredModel);
    const response = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        payload,
        preferredModel: model,
        ...(userApiKey ? { customApiKey: userApiKey } : {})
      })
    });

    if (!response.ok) return null;
    const json = (await response.json()) as { ok?: boolean; data?: T; modelUsed?: string };
    if (json?.ok && json.data) {
      return { data: json.data, modelUsed: json.modelUsed };
    }
  } catch {
    // ignore network errors and fall back to built-in engine
  }
  return null;
}

export function getFortuneProfileCacheKey(fortune: DetailedBirthFortune, preferredModel?: GeminiModelId): string {
  const { profile, solarDate, birthHourFortune } = fortune;
  const model = resolvePreferredGeminiModel(preferredModel);
  return `${CACHE_KEY_PREFIX}${model}_${profile.gender}_${solarDate.year}_${solarDate.month}_${solarDate.day}_h${birthHourFortune.hourChiIndex}`;
}

export function getCachedGeminiFortune(
  fortune: DetailedBirthFortune,
  preferredModel?: GeminiModelId
): DeepFortuneAnalysis | null {
  if (typeof window === "undefined") return null;
  try {
    const key = getFortuneProfileCacheKey(fortune, preferredModel);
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
 * Phân tích chuyên sâu lá số Tứ Trụ Bát Tự, Nạp Âm, Bát Trạch, Thần Số Học & Hoàng Đạo qua /api/gemini.
 */
export async function analyzeFortuneWithGemini38FlashHigh(
  fortune: DetailedBirthFortune,
  customApiKey?: string,
  forceRefresh = false,
  preferredModel?: GeminiModelId
): Promise<{
  analysis: DeepFortuneAnalysis;
  source: "gemini-3.8-flash-live" | "gemini-3.8-flash-builtin";
  modelUsed?: string;
}> {
  const activeModel = resolvePreferredGeminiModel(preferredModel);
  if (!forceRefresh) {
    const cached = getCachedGeminiFortune(fortune, activeModel);
    if (cached) {
      return { analysis: cached, source: "gemini-3.8-flash-live", modelUsed: cached.modelVersion };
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

  const res = await requestGeminiProxy<DeepFortuneAnalysis>(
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
      nhatChuStrength: fourPillars.nhatChuStrength,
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
    customApiKey,
    activeModel
  );

  const parsed = res?.data;
  if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 6) {
    const modelName = formatGeminiModelName(res.modelUsed);
    const finalResult: DeepFortuneAnalysis = {
      modelVersion: res.modelUsed || "AI",
      thinkingMode: `Luận giải đa phương pháp bằng ${modelName}`,
      overallHeadline: parsed.overallHeadline || fortune.deepAnalysis.overallHeadline,
      overallScore: Number(parsed.overallScore) || fortune.deepAnalysis.overallScore,
      executiveSummary: parsed.executiveSummary || fortune.deepAnalysis.executiveSummary,
      aspects: parsed.aspects
    };

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(getFortuneProfileCacheKey(fortune, activeModel), JSON.stringify(finalResult));
      } catch {
        // ignore quota errors
      }
    }

    return { analysis: finalResult, source: "gemini-3.8-flash-live", modelUsed: res.modelUsed };
  }

  await new Promise((resolve) => setTimeout(resolve, 600));

  return {
    analysis: fortune.deepAnalysis,
    source: "gemini-3.8-flash-builtin"
  };
}

export function getLoveCompatibilityCacheKey(
  result: LoveCompatibilityResult,
  preferredModel?: GeminiModelId
): string {
  const p1 = result.person1;
  const p2 = result.person2;
  const model = resolvePreferredGeminiModel(preferredModel);
  return `${LOVE_CACHE_KEY_PREFIX}${model}_${p1.profile.gender}_${p1.solarDate.year}_${p1.solarDate.month}_${p1.solarDate.day}_h${p1.birthHourFortune.hourChiIndex}__${p2.profile.gender}_${p2.solarDate.year}_${p2.solarDate.month}_${p2.solarDate.day}_h${p2.birthHourFortune.hourChiIndex}`;
}

export function getCachedLoveCompatibilityAi(
  result: LoveCompatibilityResult,
  preferredModel?: GeminiModelId
): (DeepLoveAiAnalysis & { modelUsed?: string }) | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(getLoveCompatibilityCacheKey(result, preferredModel));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeepLoveAiAnalysis & { modelUsed?: string };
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
  forceRefresh = false,
  preferredModel?: GeminiModelId
): Promise<{ analysis: DeepLoveAiAnalysis; source: "gemini-live" | "builtin"; modelUsed?: string }> {
  const activeModel = resolvePreferredGeminiModel(preferredModel);
  if (!forceRefresh) {
    const cached = getCachedLoveCompatibilityAi(result, activeModel);
    if (cached) {
      return { analysis: cached, source: "gemini-live", modelUsed: cached.modelUsed };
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

  const res = await requestGeminiProxy<DeepLoveAiAnalysis>(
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
    customApiKey,
    activeModel
  );

  const parsed = res?.data;
  if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 4) {
    const finalResult: DeepLoveAiAnalysis = {
      headline: parsed.headline || `${result.verdictTitle}`,
      compatibilityScore: Number(parsed.compatibilityScore) || result.totalScore,
      executiveSummary: parsed.executiveSummary || result.summary,
      aspects: parsed.aspects
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          getLoveCompatibilityCacheKey(result, activeModel),
          JSON.stringify({ ...finalResult, modelUsed: res.modelUsed })
        );
      } catch {
        // ignore
      }
    }
    return { analysis: finalResult, source: "gemini-live", modelUsed: res.modelUsed };
  }

  await new Promise((resolve) => setTimeout(resolve, 420));
  return {
    analysis: buildDeepLoveChapters(result),
    source: "builtin"
  };
}

export function getTuViChartCacheKey(chart: TuViChartResult, preferredModel?: GeminiModelId): string {
  const model = resolvePreferredGeminiModel(preferredModel);
  return `${TUVI_CACHE_KEY_PREFIX}${model}_${chart.gender}_${chart.solarDate.year}_${chart.solarDate.month}_${chart.solarDate.day}_h${chart.hourChiIndex}_vy${chart.viewYear}`;
}

export function getCachedTuViChartAi(
  chart: TuViChartResult,
  preferredModel?: GeminiModelId
): (TuViDeepAnalysis & { modelUsed?: string }) | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(getTuViChartCacheKey(chart, preferredModel));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TuViDeepAnalysis & { modelUsed?: string };
    if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 6) {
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
  forceRefresh = false,
  preferredModel?: GeminiModelId
): Promise<{ analysis: TuViDeepAnalysis; source: "gemini-live" | "builtin"; modelUsed?: string }> {
  const activeModel = resolvePreferredGeminiModel(preferredModel);
  if (!forceRefresh) {
    const cached = getCachedTuViChartAi(chart, activeModel);
    if (cached) {
      return { analysis: cached, source: "gemini-live", modelUsed: cached.modelUsed };
    }
  }

  const palacesSummary = chart.palaces
    .map((p) => {
      const chinh =
        p.chinhTinh
          .map((s) => `${s.polarity || ""}${s.name}(${s.brightness || "B"}${s.tuHoaTag ? `,${s.tuHoaTag}` : ""})`)
          .join(", ") || "Vô Chính Diệu";
      const cat = p.catTinh.map((s) => s.name + (s.brightness ? `(${s.brightness})` : "")).join(", ");
      const sat = p.satTinh.map((s) => s.name + (s.brightness ? `(${s.brightness})` : "")).join(", ");
      const tt = [p.tuan ? "Tuần" : "", p.triet ? "Triệt" : ""].filter(Boolean).join("/");
      return `- Cung ${p.palaceName}${p.isThan ? " [AN THÂN]" : ""} (${p.palaceCan} ${p.chiName}, ĐV ${p.daiVanRange}, ${p.daiVanPalaceShort}/${p.luuNienPalaceShort}, ${p.trangSinh}${tt ? `, ${tt}` : ""}, điểm ${p.score}): Chính tinh [${chinh}]${cat ? ` | Cát: ${cat}` : ""}${sat ? ` | Sát: ${sat}` : ""}`;
    })
    .join("\n");

  const tuHoaText = chart.tuHoaSummary.map((t) => `${t.hoa}: ${t.star} tại ${t.palace}`).join(" • ");
  const menhP = chart.palaces[chart.menhChiIndex];
  const quanP = chart.palaces.find((p) => p.palaceName === "Quan Lộc");
  const taiP = chart.palaces.find((p) => p.palaceName === "Tài Bạch");
  const diP = chart.palaces.find((p) => p.palaceName === "Thiên Di");
  const tamHopMenhText = `Mệnh(${menhP?.chiName}) - Tài Bạch(${taiP?.chiName}) - Quan Lộc(${quanP?.chiName}) | Xung chiếu Thiên Di(${diP?.chiName})`;

  const res = await requestGeminiProxy<TuViDeepAnalysis>(
    "tuvi",
    {
      displayName: chart.displayName,
      amDuongLabel: chart.amDuongLabel,
      isThuan: chart.isThuan,
      solarDate: chart.solarDate,
      lunarDate: chart.lunarDate,
      yearCanChi: chart.yearCanChi,
      monthCanChi: chart.monthCanChi,
      dayCanChi: chart.dayCanChi,
      hourCanChi: chart.hourCanChi,
      hourLabel: chart.hourLabel,
      viewYear: chart.viewYear,
      viewYearCanChi: chart.viewYearCanChi,
      lunarAge: chart.lunarAge,
      napAmMenh: chart.napAmMenh,
      menhElementLabel: elementLabel(chart.menhElement),
      cucName: chart.cucName,
      cucMenhRelation: chart.cucMenhRelation,
      canLuong: chart.canLuong,
      laiNhanCung: chart.laiNhanCung,
      chuMenh: chart.chuMenh,
      chuThan: chart.chuThan,
      thanPalaceName: chart.thanPalaceName,
      tuHoaText,
      tamHopMenhText,
      palacesSummary
    },
    customApiKey,
    activeModel
  );

  const parsed = res?.data;
  if (parsed && Array.isArray(parsed.aspects) && parsed.aspects.length >= 6) {
    const finalResult: TuViDeepAnalysis = {
      headline: parsed.headline || chart.overallTitle,
      executiveSummary: parsed.executiveSummary || chart.overallSummary,
      aspects: parsed.aspects
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          getTuViChartCacheKey(chart, activeModel),
          JSON.stringify({ ...finalResult, modelUsed: res.modelUsed })
        );
      } catch {
        // ignore
      }
    }
    return { analysis: finalResult, source: "gemini-live", modelUsed: res.modelUsed };
  }

  await new Promise((resolve) => setTimeout(resolve, 400));
  return {
    analysis: buildBuiltinTuViDeepAnalysis(chart),
    source: "builtin"
  };
}
