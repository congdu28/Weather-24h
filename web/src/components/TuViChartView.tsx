"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Compass, Crown, Download, Loader2, RefreshCw, ScrollText, Sparkles, Sun, Moon, Type, UserCheck } from "lucide-react";
import { BIRTH_HOUR_OPTIONS, FiveElement, UserBirthProfile } from "../utils/lunarAlmanac";
import {
  TuViChartResult,
  TuViDeepAnalysis,
  TuViPalace,
  TuViPersonInput,
  TuViStar,
  generateTuViChart
} from "../utils/tuViChart";
import {
  analyzeTuViChartWithGemini,
  formatGeminiModelName,
  getCachedTuViChartAi
} from "../services/geminiFortuneService";
import { GEMINI_MODEL_OPTIONS, GeminiModelId } from "../types/weather";

interface TuViChartViewProps {
  isDarkTheme: boolean;
  userProfile: UserBirthProfile | null;
  geminiApiKey?: string;
  geminiModel?: GeminiModelId;
  onChangeGeminiModel?: (model: GeminiModelId) => void;
}

const DEFAULT_INPUT: TuViPersonInput = {
  name: "",
  gender: "male",
  day: 17,
  month: 11,
  year: 2002,
  birthHour: 4, // Giờ Thìn
  isLunar: false,
  viewYear: 2026
};

const YEARS = Array.from({ length: 91 }, (_, i) => 2030 - i);
const VIEW_YEARS = Array.from({ length: 16 }, (_, i) => 2020 + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

// Vị trí lưới 4x4 truyền thống theo chiIndex (0=Tý .. 11=Hợi)
const GRID_POSITION_BY_CHI: Record<number, string> = {
  5: "lg:col-start-1 lg:row-start-1", // Tỵ
  6: "lg:col-start-2 lg:row-start-1", // Ngọ
  7: "lg:col-start-3 lg:row-start-1", // Mùi
  8: "lg:col-start-4 lg:row-start-1", // Thân
  4: "lg:col-start-1 lg:row-start-2", // Thìn
  9: "lg:col-start-4 lg:row-start-2", // Dậu
  3: "lg:col-start-1 lg:row-start-3", // Mão
  10: "lg:col-start-4 lg:row-start-3", // Tuất
  2: "lg:col-start-1 lg:row-start-4", // Dần
  1: "lg:col-start-2 lg:row-start-4", // Sửu
  0: "lg:col-start-3 lg:row-start-4", // Tý
  11: "lg:col-start-4 lg:row-start-4" // Hợi
};

// Thứ tự render (trên mobile xếp gọn theo 2 cột, trên desktop đặt đúng lưới 4x4)
const DISPLAY_CHI_ORDER = [5, 6, 7, 8, 4, 9, 3, 10, 2, 1, 0, 11];

// Tọa độ điểm neo trên viền Thiên Bàn (viewBox 0 0 100 100) cho từng chiIndex để vẽ đường Tam Phương Tứ Chính
const CENTER_ANCHOR_BY_CHI: Record<number, [number, number]> = {
  5:  [0, 0],     // Tỵ (góc trên trái)
  6:  [25, 0],    // Ngọ (trên trái-giữa)
  7:  [75, 0],    // Mùi (trên phải-giữa)
  8:  [100, 0],   // Thân (góc trên phải)
  9:  [100, 25],  // Dậu (phải trên)
  10: [100, 75],  // Tuất (phải dưới)
  11: [100, 100], // Hợi (góc dưới phải)
  0:  [75, 100],  // Tý (dưới phải-giữa)
  1:  [25, 100],  // Sửu (dưới trái-giữa)
  2:  [0, 100],   // Dần (góc dưới trái)
  3:  [0, 75],    // Mão (trái dưới)
  4:  [0, 25]     // Thìn (trái trên)
};

type Phase = "idle" | "chart" | "stars" | "deep" | "done";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const mod12 = (n: number) => ((n % 12) + 12) % 12;

// Màu chữ Ngũ Hành chuẩn Lá Số Tử Vi (trên giấy cổ điển vs nền tối)
function getElementTextColor(el: FiveElement, classicPaper: boolean): string {
  if (classicPaper) {
    switch (el) {
      case FiveElement.KIM:  return "text-neutral-500";
      case FiveElement.MOC:  return "text-emerald-700";
      case FiveElement.THUY: return "text-slate-950";
      case FiveElement.HOA:  return "text-red-600";
      case FiveElement.THO:  return "text-amber-600";
    }
  }
  switch (el) {
    case FiveElement.KIM:  return "text-slate-300";
    case FiveElement.MOC:  return "text-emerald-400";
    case FiveElement.THUY: return "text-sky-300";
    case FiveElement.HOA:  return "text-rose-400";
    case FiveElement.THO:  return "text-amber-400";
  }
}

export const TuViChartView: React.FC<TuViChartViewProps> = ({
  isDarkTheme,
  userProfile,
  geminiApiKey,
  geminiModel = "auto",
  onChangeGeminiModel
}) => {
  const [input, setInput] = useState<TuViPersonInput>(DEFAULT_INPUT);
  const [chart, setChart] = useState<TuViChartResult | null>(null);
  const [selectedChi, setSelectedChi] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [classicPaper, setClassicPaper] = useState<boolean>(true);
  const [fontScale, setFontScale] = useState<"normal" | "large" | "xlarge">("large");
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  const handleDownloadPdf = async () => {
    if (!chart) return;
    setIsExportingPdf(true);
    try {
      const { exportTuViChartToPdf } = await import("../utils/tuViPdfExport");
      await exportTuViChartToPdf(chart, selectedChi, fontScale);
    } finally {
      setTimeout(() => setIsExportingPdf(false), 500);
    }
  };

  // Bộ kích cỡ chữ theo mức người dùng chọn (mặc định "large" to rõ dễ đọc)
  const fs = useMemo(() => {
    if (fontScale === "normal") {
      return {
        cellMinH: "min-h-[225px] sm:min-h-[245px]",
        meta: "text-[11.5px]",
        metaSub: "text-[10.5px]",
        palaceTitle: "text-[12px] sm:text-[12.5px]",
        chinh: "text-[12.5px] sm:text-[13px]",
        star: "text-[11.5px] leading-[1.4]",
        footer: "text-[10.5px]",
        centerInfo: "text-[12.5px] sm:text-[13px]",
        centerTitle: "text-2xl sm:text-3xl",
        legend: "text-[11.5px]"
      };
    }
    if (fontScale === "xlarge") {
      return {
        cellMinH: "min-h-[280px] sm:min-h-[305px]",
        meta: "text-[13px]",
        metaSub: "text-[12px]",
        palaceTitle: "text-[13.5px] sm:text-[14.5px]",
        chinh: "text-[14.5px] sm:text-[15px]",
        star: "text-[13.5px] leading-[1.45]",
        footer: "text-[12px]",
        centerInfo: "text-[14px] sm:text-[15px]",
        centerTitle: "text-3xl sm:text-4xl",
        legend: "text-[12.5px]"
      };
    }
    // "large" (mặc định)
    return {
      cellMinH: "min-h-[250px] sm:min-h-[275px]",
      meta: "text-[12px]",
      metaSub: "text-[11px]",
      palaceTitle: "text-[12.5px] sm:text-[13.5px]",
      chinh: "text-[13.5px] sm:text-[14px]",
      star: "text-[12.5px] leading-[1.42]",
      footer: "text-[11.5px]",
      centerInfo: "text-[13px] sm:text-[14px]",
      centerTitle: "text-3xl sm:text-[34px]",
      legend: "text-[12px]"
    };
  }, [fontScale]);

  const [phase, setPhase] = useState<Phase>("idle");
  const [statusText, setStatusText] = useState<string>("");
  const [showStars, setShowStars] = useState<boolean>(false);
  const [deepAnalysis, setDeepAnalysis] = useState<{
    analysis: TuViDeepAnalysis;
    source: "gemini-live" | "builtin";
    modelUsed?: string;
  } | null>(null);
  const [visibleAspectCount, setVisibleAspectCount] = useState<number>(0);
  const runIdRef = useRef<number>(0);

  useEffect(() => {
    if (userProfile && userProfile.year >= 1900) {
      setInput((prev) => ({
        ...prev,
        gender: userProfile.gender,
        day: userProfile.day,
        month: userProfile.month,
        year: userProfile.year,
        birthHour: typeof userProfile.birthHour === "number" && userProfile.birthHour >= 0 ? userProfile.birthHour : 6,
        isLunar: Boolean(userProfile.isLunar)
      }));
    }
  }, [userProfile]);

  const applyMyProfile = () => {
    if (!userProfile) return;
    setInput((prev) => ({
      ...prev,
      gender: userProfile.gender,
      day: userProfile.day,
      month: userProfile.month,
      year: userProfile.year,
      birthHour: typeof userProfile.birthHour === "number" && userProfile.birthHour >= 0 ? userProfile.birthHour : 6,
      isLunar: Boolean(userProfile.isLunar)
    }));
  };

  const runCastChart = async (forceRefreshDeep = false) => {
    setErrorMsg("");
    let generated: TuViChartResult;
    try {
      generated = generateTuViChart(input);
    } catch {
      setErrorMsg("Ngày tháng năm sinh không hợp lệ (ví dụ ngày 30/2 hoặc ngày âm lịch không tồn tại). Vui lòng kiểm tra lại.");
      return;
    }

    const currentRun = ++runIdRef.current;
    const isCancelled = () => runIdRef.current !== currentRun;

    setChart(generated);
    setSelectedChi(generated.menhChiIndex);
    setShowStars(false);
    setDeepAnalysis(null);
    setVisibleAspectCount(0);

    const cached = !forceRefreshDeep ? getCachedTuViChartAi(generated, geminiModel) : null;
    const deepPromise = cached
      ? Promise.resolve({ analysis: cached, source: "gemini-live" as const, modelUsed: cached.modelUsed })
      : analyzeTuViChartWithGemini(generated, geminiApiKey, forceRefreshDeep, geminiModel);

    // Nhịp 1: An Thiên Bàn & 12 Cung
    setPhase("chart");
    setStatusText("Nhịp 1/3 • Đang lập Thiên Bàn, an Cung Mệnh - Thân, Cân lượng & định Cục...");
    await wait(300);
    if (isCancelled()) return;

    // Nhịp 2: An 108 sao, Vòng Thái Tuế, Bác Sỹ, Tràng Sinh, Lưu Niên
    setPhase("stars");
    setStatusText("Nhịp 2/3 • Đang an 14 Chính Tinh, 100+ Phụ Tinh, Sao Lưu Niên, Tuần/Triệt & Vòng Đại Vận...");
    setShowStars(true);
    await wait(420);
    if (isCancelled()) return;

    // Nhịp 3: Luận giải chi tiết toàn bộ lá số
    setPhase("deep");
    setStatusText("Nhịp 3/3 • Đang luận giải chi tiết Mệnh-Thân, Quan Lộc, Tài Bạch, Phu Thê & Đại Vận...");
    const deepRes = await deepPromise;
    if (isCancelled()) return;
    setDeepAnalysis(deepRes);

    for (let i = 1; i <= deepRes.analysis.aspects.length; i++) {
      await wait(160);
      if (isCancelled()) return;
      setVisibleAspectCount(i);
    }

    setPhase("done");
    setStatusText("");
  };

  const selectedPalace: TuViPalace | null = useMemo(() => {
    if (!chart) return null;
    return chart.palaces[selectedChi] || chart.palaces[chart.menhChiIndex];
  }, [chart, selectedChi]);

  // Tam Phương Tứ Chính cho cung đang chọn
  const relatedChis = useMemo(() => {
    const tri1 = mod12(selectedChi + 4);
    const tri2 = mod12(selectedChi + 8);
    const opp = mod12(selectedChi + 6);
    return { tri1, tri2, opp };
  }, [selectedChi]);

  const isRunning = phase !== "idle" && phase !== "done";

  const cardBg = isDarkTheme
    ? "bg-slate-900/55 border-white/10 text-white"
    : "bg-white/90 border-slate-200/90 text-slate-900 shadow-md";

  const subCardBg = isDarkTheme
    ? "bg-white/5 border-white/10 text-slate-200"
    : "bg-slate-50/90 border-slate-200 text-slate-800";

  const inputClass = isDarkTheme
    ? "bg-slate-950/70 border-white/15 text-white focus:border-amber-400"
    : "bg-white border-slate-300 text-slate-900 focus:border-amber-500";

  const renderStarItem = (star: TuViStar, idx: number) => {
    const colorClass = getElementTextColor(star.element, classicPaper);
    const weightClass = star.isBold ? "font-bold" : "font-medium";
    const suffix = star.brightness ? ` (${star.brightness})` : "";
    return (
      <div
        key={`${star.name}-${idx}`}
        className={`${fs.star} truncate ${colorClass} ${weightClass}`}
        title={`${star.name}${suffix}${star.tuHoaTag ? ` • ${star.tuHoaTag}` : ""}`}
      >
        {star.name}
        {suffix && <span className="font-semibold">{suffix}</span>}
      </div>
    );
  };

  const renderPalaceCell = (palace: TuViPalace) => {
    const isSelected = selectedChi === palace.chiIndex;
    const isTamHop = palace.chiIndex === relatedChis.tri1 || palace.chiIndex === relatedChis.tri2;
    const isXungChieu = palace.chiIndex === relatedChis.opp;

    const borderStyle = classicPaper
      ? "border-slate-800/80"
      : "border-white/20";

    const cellBg = classicPaper
      ? isSelected
        ? "bg-amber-50/95 ring-2 ring-inset ring-amber-500/80"
        : isTamHop || isXungChieu
        ? "bg-amber-50/45"
        : "bg-[#fbfaf5] hover:bg-amber-50/50"
      : isSelected
      ? "bg-amber-500/15 ring-2 ring-inset ring-amber-400/70"
      : isTamHop || isXungChieu
      ? "bg-indigo-500/10"
      : "bg-slate-900/75 hover:bg-slate-800/70";

    const palaceTitleColor = palace.isMenh
      ? classicPaper ? "text-amber-600" : "text-amber-400"
      : palace.isThan
      ? classicPaper ? "text-emerald-700" : "text-emerald-400"
      : classicPaper
      ? "text-red-700"
      : "text-rose-300";

    const metaMuted = classicPaper ? "text-slate-700" : "text-slate-300";
    const footerColor = classicPaper ? "text-slate-800" : "text-slate-300";

    return (
      <div
        key={palace.chiIndex}
        role="button"
        tabIndex={0}
        onClick={() => setSelectedChi(palace.chiIndex)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelectedChi(palace.chiIndex);
          }
        }}
        className={`relative text-left border ${borderStyle} p-2.5 flex flex-col justify-between ${fs.cellMinH} cursor-pointer transition-colors ${GRID_POSITION_BY_CHI[palace.chiIndex]} ${cellBg}`}
      >
        {/* Hàng trên: Can Chi + Ngũ hành | Tên Cung | Đại Vận + Tháng lưu niên */}
        <div>
          <div className="grid grid-cols-[auto_1fr_auto] items-start gap-1">
            {/* Trái: Can Chi & +/- Ngũ Hành */}
            <div className="leading-tight">
              <div className={`${fs.meta} font-bold ${classicPaper ? "text-slate-900" : "text-slate-100"}`}>
                {palace.palaceCanShort}
              </div>
              <div className={`${fs.metaSub} font-semibold ${metaMuted}`}>
                {palace.palacePolarity}
                {palace.palaceElement === FiveElement.KIM
                  ? "Kim"
                  : palace.palaceElement === FiveElement.MOC
                  ? "Mộc"
                  : palace.palaceElement === FiveElement.THUY
                  ? "Thuỷ"
                  : palace.palaceElement === FiveElement.HOA
                  ? "Hoả"
                  : "Thổ"}
              </div>
            </div>

            {/* Giữa: Tên Cung (có <THÂN> nếu An Thân) */}
            <div className="text-center leading-tight px-0.5">
              <div className={`${fs.palaceTitle} font-black uppercase tracking-tight ${palaceTitleColor}`}>
                {palace.palaceName}
                {palace.isThan ? "<THÂN>" : ""}
              </div>
            </div>

            {/* Phải: Tuổi Đại Vận + Nguyệt Hạn */}
            <div className="text-right leading-tight">
              <div className={`${fs.meta} font-bold ${classicPaper ? "text-slate-900" : "text-slate-100"}`}>
                {palace.daiVanStart}
              </div>
              <div className={`${fs.metaSub} font-semibold ${metaMuted}`}>
                Th.{palace.nguyetHanMonth}
              </div>
            </div>
          </div>

          {/* 14 Chính Tinh — căn giữa, in hoa, dấu +/-, độ sáng (M/V/Đ/B/H), màu Ngũ Hành */}
          <div className={`mt-1.5 mb-2 text-center transition-opacity duration-300 ${showStars ? "opacity-100" : "opacity-0"}`}>
            {palace.chinhTinh.length > 0 ? (
              palace.chinhTinh.map((s) => (
                <div
                  key={s.name}
                  className={`${fs.chinh} font-black uppercase tracking-tight leading-snug ${getElementTextColor(s.element, classicPaper)}`}
                >
                  {s.polarity || ""}
                  {s.name} ({s.brightness || "B"})
                </div>
              ))
            ) : (
              <div className={`${fs.metaSub} italic ${classicPaper ? "text-slate-400" : "text-slate-500"}`}>
                (Vô Chính Diệu)
              </div>
            )}
          </div>

          {/* 2 Cột Phụ Tinh: Trái (Cát Tinh) | Phải (Sát/Bại Tinh) */}
          <div
            className={`grid grid-cols-2 gap-x-2 transition-opacity duration-500 ${
              showStars ? "opacity-100" : "opacity-0"
            }`}
          >
            <div className="space-y-[1.5px] min-w-0">
              {palace.catTinh.map((s, idx) => renderStarItem(s, idx))}
            </div>
            <div className="space-y-[1.5px] min-w-0">
              {palace.satTinh.map((s, idx) => renderStarItem(s, idx))}
            </div>
          </div>
        </div>

        {/* Hàng cuối: ĐV.Cung | Vòng Tràng Sinh | LN.Cung */}
        <div className={`mt-2.5 pt-1 flex items-end justify-between gap-1 ${fs.footer} leading-none`}>
          <span className={`font-semibold truncate ${footerColor}`}>{palace.daiVanPalaceShort}</span>
          <span className={`font-bold text-center truncate ${classicPaper ? "text-slate-900" : "text-white"}`}>
            {palace.trangSinh}
          </span>
          <span className={`font-semibold text-right truncate ${footerColor}`}>{palace.luuNienPalaceShort}</span>
        </div>

        {/* Nhãn Tuần / Triệt gọn gàng ngay trên hàng cuối để không bao giờ đè chữ Tràng Sinh hay Tên Cung dưới */}
        {(palace.tuan || palace.triet) && (
          <div className="mt-1.5 flex items-center justify-center gap-1 pointer-events-none">
            {palace.tuan && (
              <span className="px-2 py-[1px] bg-slate-950 text-white text-[9.5px] font-black tracking-wide rounded-[2px]">
                Tuần
              </span>
            )}
            {palace.triet && (
              <span className="px-2 py-[1px] bg-slate-950 text-white text-[9.5px] font-black tracking-wide rounded-[2px]">
                Triệt
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // Tọa độ đường Tam Phương Tứ Chính trên SVG Thiên Bàn
  const anchorSel = CENTER_ANCHOR_BY_CHI[selectedChi] || [75, 0];
  const anchorTri1 = CENTER_ANCHOR_BY_CHI[relatedChis.tri1] || [0, 75];
  const anchorTri2 = CENTER_ANCHOR_BY_CHI[relatedChis.tri2] || [100, 100];
  const anchorOpp = CENTER_ANCHOR_BY_CHI[relatedChis.opp] || [25, 100];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Form nhập thông tin lập lá số */}
      <div className={`p-5 sm:p-6 rounded-3xl border backdrop-blur-xl print:hidden ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black">Lập Lá Số Tử Vi Đẩu Số Cổ Học (Đầy Đủ 108 Sao)</h2>
              <p className={`text-xs ${isDarkTheme ? "text-slate-300" : "text-slate-600"}`}>
                An đủ 14 Chính Tinh, Vòng Thái Tuế, Vòng Bác Sỹ, Tràng Sinh, Tứ Hóa, Sao Lưu Niên, Tuần/Triệt, Cân Lượng &amp; Tam Phương Tứ Chính
              </p>
            </div>
          </div>

          {userProfile && (
            <button
              type="button"
              onClick={applyMyProfile}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 self-start sm:self-center transition-all ${
                isDarkTheme
                  ? "bg-white/10 border-white/15 text-amber-300 hover:bg-white/15"
                  : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Lấy từ hồ sơ của tôi
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          {/* Họ tên */}
          <div className="md:col-span-3">
            <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
              Họ tên (tùy chọn)
            </label>
            <input
              type="text"
              value={input.name}
              onChange={(e) => setInput((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Ví dụ: Nguyễn Văn An"
              className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold outline-none ${inputClass}`}
            />
          </div>

          {/* Giới tính */}
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
              Giới tính
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(["male", "female"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setInput((prev) => ({ ...prev, gender: g }))}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    input.gender === g
                      ? "bg-amber-500 text-slate-950 border-amber-500 shadow-xs"
                      : isDarkTheme
                      ? "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                      : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {g === "male" ? "Nam" : "Nữ"}
                </button>
              ))}
            </div>
          </div>

          {/* Loại lịch */}
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
              Loại lịch
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: "Dương", isLunar: false },
                { label: "Âm", isLunar: true }
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setInput((prev) => ({ ...prev, isLunar: opt.isLunar }))}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                    input.isLunar === opt.isLunar
                      ? "bg-indigo-500 text-white border-indigo-500 shadow-xs"
                      : isDarkTheme
                      ? "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                      : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ngày / Tháng / Năm sinh */}
          <div className="md:col-span-3 grid grid-cols-3 gap-1.5">
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
                Ngày
              </label>
              <select
                value={input.day}
                onChange={(e) => setInput((prev) => ({ ...prev, day: Number(e.target.value) }))}
                className={`w-full px-2 py-2 rounded-xl border text-xs font-semibold outline-none ${inputClass}`}
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
                Tháng
              </label>
              <select
                value={input.month}
                onChange={(e) => setInput((prev) => ({ ...prev, month: Number(e.target.value) }))}
                className={`w-full px-2 py-2 rounded-xl border text-xs font-semibold outline-none ${inputClass}`}
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    Th {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
                Năm sinh
              </label>
              <select
                value={input.year}
                onChange={(e) => setInput((prev) => ({ ...prev, year: Number(e.target.value) }))}
                className={`w-full px-2 py-2 rounded-xl border text-xs font-semibold outline-none ${inputClass}`}
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Năm xem hạn */}
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
              Năm xem hạn
            </label>
            <select
              value={input.viewYear || 2026}
              onChange={(e) => setInput((prev) => ({ ...prev, viewYear: Number(e.target.value) }))}
              className={`w-full px-2.5 py-2 rounded-xl border text-xs font-semibold outline-none ${inputClass}`}
            >
              {VIEW_YEARS.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          {/* Giờ sinh */}
          <div className="md:col-span-4">
            <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
              Giờ sinh (Canh giờ Âm lịch)
            </label>
            <select
              value={input.birthHour}
              onChange={(e) => setInput((prev) => ({ ...prev, birthHour: Number(e.target.value) }))}
              className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold outline-none ${inputClass}`}
            >
              {BIRTH_HOUR_OPTIONS.filter((h) => h.chiIndex >= 0).map((h) => (
                <option key={h.chiIndex} value={h.chiIndex}>
                  Giờ {h.chi} ({h.range}) — {h.periodLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Chọn mô hình AI luận giải */}
          <div className="md:col-span-3">
            <label className={`block text-[11px] font-bold mb-1 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
              Mô hình AI luận giải
            </label>
            <select
              value={geminiModel}
              onChange={(e) => onChangeGeminiModel?.(e.target.value as GeminiModelId)}
              aria-label="Chọn mô hình AI luận giải lá số"
              className={`w-full px-2.5 py-2 rounded-xl border text-xs font-bold outline-none ${inputClass}`}
            >
              {GEMINI_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  🤖 {m.shortLabel} ({m.badge})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => runCastChart(false)}
              disabled={isRunning}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/25 flex items-center gap-2 transition-all disabled:opacity-60"
            >
              {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isRunning ? "Đang an sao lập lá số..." : "Lập Lá Số Tử Vi Đầy Đủ"}
            </button>

            {chart && (
              <>
                {/* Chọn cỡ chữ trong lá số */}
                <div
                  className={`inline-flex items-center rounded-xl border p-0.5 text-[11px] font-bold ${
                    isDarkTheme
                      ? "bg-white/5 border-white/15 text-slate-200"
                      : "bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                  title="Tùy chỉnh cỡ chữ trong lá số"
                >
                  <Type className="w-3.5 h-3.5 mx-1.5 opacity-70" />
                  {(
                    [
                      { id: "normal", label: "Vừa" },
                      { id: "large", label: "Lớn" },
                      { id: "xlarge", label: "Rất lớn" }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFontScale(opt.id)}
                      className={`px-2 py-1.5 rounded-lg transition-all ${
                        fontScale === opt.id
                          ? "bg-amber-500 text-slate-950 shadow-xs"
                          : isDarkTheme
                          ? "hover:bg-white/10"
                          : "hover:bg-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setClassicPaper((v) => !v)}
                  title="Chuyển nền giấy cổ điển / nền tối"
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                    isDarkTheme
                      ? "bg-white/10 border-white/15 text-slate-200 hover:bg-white/15"
                      : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {classicPaper ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  {classicPaper ? "Nền tối" : "Giấy cổ điển"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  title="Tải trực tiếp file PDF lá số Tử Vi chuẩn A4"
                  className="px-3.5 py-2.5 rounded-xl text-xs font-black border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25 flex items-center gap-1.5 transition-all disabled:opacity-60"
                >
                  {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Tải PDF
                </button>
              </>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {statusText && (
          <div
            className={`mt-3 px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              isDarkTheme
                ? "bg-amber-500/10 border-amber-500/25 text-amber-200"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
            <span>{statusText}</span>
          </div>
        )}
      </div>

      {/* BẢN ĐỒ LÁ SỐ TỬ VI 12 CUNG CHUẨN CỔ ĐIỂN */}
      {chart && (
        <div
          className={`rounded-2xl border-2 overflow-hidden shadow-2xl ${
            classicPaper
              ? "bg-[#fbfaf5] border-slate-800 text-slate-900"
              : "bg-slate-950/90 border-white/25 text-white"
          }`}
        >
          {/* Lưới 4x4: 12 Cung xung quanh + Thiên Bàn 2x2 ở giữa */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-collapse">
            {/* THIÊN BÀN (Ô trung tâm 2x2) */}
            <div
              className={`relative sm:col-span-2 lg:col-start-2 lg:col-span-2 lg:row-start-2 lg:row-span-2 border p-4 sm:p-5 flex flex-col justify-between overflow-hidden min-h-[380px] ${
                classicPaper
                  ? "bg-[#fffdf8] border-slate-800/80 text-slate-900"
                  : "bg-slate-900/95 border-white/20 text-slate-100"
              }`}
            >
              {/* SVG Đường chiếu Tam Phương Tứ Chính (Tam Hợp + Xung Chiếu) */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="hidden lg:block absolute inset-0 w-full h-full pointer-events-none z-0"
              >
                {/* Tam hợp (3 cạnh tam giác nối cung chọn với 2 cung tam hợp) */}
                <polygon
                  points={`${anchorSel[0]},${anchorSel[1]} ${anchorTri1[0]},${anchorTri1[1]} ${anchorTri2[0]},${anchorTri2[1]}`}
                  fill="none"
                  stroke={classicPaper ? "rgba(220, 38, 38, 0.24)" : "rgba(251, 191, 36, 0.28)"}
                  strokeWidth="0.65"
                />
                {/* Đường xung chiếu (nối cung chọn sang cung đối diện) */}
                <line
                  x1={anchorSel[0]}
                  y1={anchorSel[1]}
                  x2={anchorOpp[0]}
                  y2={anchorOpp[1]}
                  stroke={classicPaper ? "rgba(79, 70, 229, 0.28)" : "rgba(129, 140, 248, 0.35)"}
                  strokeWidth="0.7"
                  strokeDasharray="2 1.5"
                />
              </svg>

              {/* 12 Nhãn Địa Chi dọc 4 cạnh trong Thiên Bàn (giống lá số cổ truyền) */}
              <div className={`hidden lg:flex justify-between text-[10px] font-semibold px-1 relative z-10 ${classicPaper ? "text-slate-500" : "text-slate-400"}`}>
                <span>Tỵ</span>
                <span>Ngọ</span>
                <span>Mùi</span>
                <span>Thân</span>
              </div>

              <div className="hidden lg:flex flex-col justify-between absolute left-1.5 top-12 bottom-12 text-[10px] font-semibold pointer-events-none z-10 text-slate-500">
                <span>Thìn</span>
                <span>Mão</span>
              </div>
              <div className={`hidden lg:flex flex-col justify-between absolute right-1.5 top-12 bottom-12 text-[10px] font-semibold pointer-events-none z-10 ${classicPaper ? "text-slate-500" : "text-slate-400"}`}>
                <span>Dậu</span>
                <span>Tuất</span>
              </div>

              {/* Nội dung Thiên Bàn chính giữa */}
              <div className="relative z-10 my-auto px-3 sm:px-6 py-2">
                <div className="text-center mb-3">
                  <div className={`text-[10px] font-extrabold uppercase tracking-[0.18em] ${classicPaper ? "text-slate-600" : "text-amber-300/80"}`}>
                    TỬ VI ĐẨU SỐ CỔ HỌC VIỆT NAM
                  </div>
                  <div className={`text-[10px] font-bold ${classicPaper ? "text-blue-700" : "text-sky-400"}`}>
                    weather-24h.vercel.app
                  </div>
                  <h3
                    className={`mt-1.5 ${fs.centerTitle} font-black tracking-tight italic ${
                      classicPaper ? "text-slate-900" : "text-amber-300"
                    }`}
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    Lá Số Tử Vi
                  </h3>
                </div>

                {/* Bảng thông tin đương số 3 cột gọn gàng */}
                <div className={`grid grid-cols-[102px_1fr_auto] gap-x-2.5 gap-y-1.5 ${fs.centerInfo} max-w-[400px] mx-auto`}>
                  <span className="font-bold">Họ tên:</span>
                  <span className="col-span-2 font-black truncate">{chart.displayName}</span>

                  <span className="font-bold">Năm:</span>
                  <span>{chart.solarDate.year}</span>
                  <span className="font-semibold">{chart.yearCanChi}</span>

                  <span className="font-bold">Tháng:</span>
                  <span>
                    {chart.solarDate.month} ({chart.lunarDate.month}
                    {chart.lunarDate.isLeapMonth ? "N" : ""})
                  </span>
                  <span className="font-semibold">{chart.monthCanChi}</span>

                  <span className="font-bold">Ngày:</span>
                  <span>
                    {chart.solarDate.day} ({chart.lunarDate.day})
                  </span>
                  <span className="font-semibold">{chart.dayCanChi}</span>

                  <span className="font-bold">Giờ:</span>
                  <span className="truncate">{chart.hourRange}</span>
                  <span className="font-semibold">{chart.hourCanChi}</span>

                  <span className="font-bold">Năm xem:</span>
                  <span className="col-span-2 font-semibold">
                    {chart.viewYearCanChi} ({chart.viewYear}), {chart.lunarAge} tuổi
                  </span>

                  <span className="font-bold">Âm dương:</span>
                  <span className="col-span-2">{chart.amDuongLabel}</span>

                  <span className="font-bold">Bản mệnh:</span>
                  <div className="col-span-2 leading-snug">
                    <div className="font-semibold">
                      {chart.napAmMenh} - {chart.cucName}
                    </div>
                    <div className={`text-[11px] ${classicPaper ? "text-slate-600" : "text-slate-300"}`}>
                      ({chart.cucMenhRelation})
                    </div>
                  </div>

                  <span className="font-bold">Cân lượng:</span>
                  <span className="col-span-2 font-semibold">{chart.canLuong}</span>

                  <span className="font-bold">Chủ mệnh:</span>
                  <span className="col-span-2">{chart.chuMenh}</span>

                  <span className="font-bold">Chủ thân:</span>
                  <span className="col-span-2">{chart.chuThan}</span>

                  <span className="font-bold">Lai nhân cung:</span>
                  <span className="col-span-2 font-semibold">{chart.laiNhanCung}</span>
                </div>

                {/* Ấn triện đỏ Tử Vi cổ điển góc dưới phải */}
                <div className="mt-2 flex justify-end pr-2 pointer-events-none select-none">
                  <div className="w-11 h-11 border-2 border-red-700/80 rounded-xs flex flex-col items-center justify-center text-red-700/85 font-black leading-none bg-red-600/5 rotate-[-3deg]">
                    <span className="text-[11px] tracking-widest">TỬ</span>
                    <span className="text-[11px] tracking-widest mt-0.5">VI</span>
                  </div>
                </div>
              </div>

              {/* Nhãn Địa Chi cạnh dưới Thiên Bàn */}
              <div className={`hidden lg:flex justify-between text-[10px] font-semibold px-1 relative z-10 ${classicPaper ? "text-slate-500" : "text-slate-400"}`}>
                <span>Dần</span>
                <span>Sửu</span>
                <span>Tý</span>
                <span>Hợi</span>
              </div>
            </div>

            {/* 12 CUNG XUNG QUANH */}
            {DISPLAY_CHI_ORDER.map((chi) => renderPalaceCell(chart.palaces[chi]))}
          </div>

          {/* Thanh chú giải độ sáng & Ngũ Hành giống ảnh mẫu */}
          <div
            className={`px-3.5 py-2.5 border-t flex flex-wrap items-center justify-between gap-2 ${fs.legend} ${
              classicPaper
                ? "bg-[#f4f1e6] border-slate-800/80 text-slate-800"
                : "bg-slate-900 border-white/20 text-slate-200"
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-semibold">
              <span><b className="text-red-600">M</b>: Miếu</span>
              <span><b className="text-red-600">V</b>: Vượng</span>
              <span><b className="text-red-600">Đ</b>: Đắc</span>
              <span><b className="text-slate-600">B</b>: Bình hòa</span>
              <span><b className="text-slate-500">H</b>: Hãm</span>
              <span className="opacity-70">• L.: Sao Lưu Niên ({chart.viewYear})</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 inline-block bg-neutral-500 rounded-[1px]" /> Kim
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 inline-block bg-emerald-700 rounded-[1px]" /> Mộc
              </span>
              <span className="inline-flex items-center gap-1">
                <span className={`w-2.5 h-2.5 inline-block rounded-[1px] ${classicPaper ? "bg-slate-950" : "bg-sky-400"}`} /> Thủy
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 inline-block bg-red-600 rounded-[1px]" /> Hỏa
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 inline-block bg-amber-600 rounded-[1px]" /> Thổ
              </span>
            </div>
          </div>

          <div
            className={`px-3 py-1.5 text-center text-[10.5px] border-t ${
              classicPaper
                ? "bg-[#fbfaf5] border-slate-300 text-slate-500"
                : "bg-slate-950 border-white/10 text-slate-400"
            }`}
          >
            Bấm vào bất kỳ cung nào để xem đường Tam Phương Tứ Chính và luận giải chi tiết cung đó • Nội dung mang tính tham khảo văn hóa.
          </div>
        </div>
      )}

      {/* CHI TIẾT CUNG ĐANG CHỌN */}
      {chart && selectedPalace && (
        <div className={`p-5 sm:p-6 rounded-3xl border backdrop-blur-xl print:hidden ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-500" />
              <h3 className="text-sm sm:text-base font-black">
                Chi Tiết Cung {selectedPalace.palaceName} ({selectedPalace.palaceCan} {selectedPalace.chiName})
                {selectedPalace.isThan && " • AN THÂN"}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
                Đại vận {selectedPalace.daiVanRange} tuổi
              </span>
              <span className="px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                {selectedPalace.daiVanPalaceShort} • {selectedPalace.luuNienPalaceShort} • Th.{selectedPalace.nguyetHanMonth}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                Độ cát lợi: {selectedPalace.score}/100
              </span>
            </div>
          </div>

          <p className={`text-xs sm:text-sm leading-relaxed mb-3 ${isDarkTheme ? "text-slate-200" : "text-slate-700"}`}>
            {selectedPalace.interpretation}
          </p>

          <div className="space-y-1.5 mb-3">
            {selectedPalace.keyHighlights.map((h, i) => (
              <div key={i} className={`text-xs leading-relaxed flex items-start gap-2 ${isDarkTheme ? "text-slate-300" : "text-slate-700"}`}>
                <span className="text-amber-500 font-bold mt-0.5">•</span>
                <span>{h}</span>
              </div>
            ))}
          </div>

          <div
            className={`p-3 rounded-2xl border text-xs font-semibold ${
              isDarkTheme
                ? "bg-amber-500/10 border-amber-500/20 text-amber-200"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            💡 Lời khuyên cung {selectedPalace.palaceName}: {selectedPalace.advice}
          </div>
        </div>
      )}

      {/* LUẬN GIẢI CHUYÊN SÂU TOÀN BỘ LÁ SỐ (6 CHƯƠNG) */}
      {chart && deepAnalysis && (
        <div className={`p-5 sm:p-6 rounded-3xl border backdrop-blur-xl print:hidden ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <ScrollText className="w-5 h-5 text-amber-500" />
              <div>
                <h3 className="text-sm sm:text-base font-black">{deepAnalysis.analysis.headline}</h3>
                <p className={`text-[11px] ${isDarkTheme ? "text-slate-400" : "text-slate-600"}`}>
                  {deepAnalysis.source === "gemini-live"
                    ? `Luận giải 8 chương chuyên sâu bằng ${formatGeminiModelName(deepAnalysis.modelUsed)} theo đầy đủ 108 sao & Tứ Hóa`
                    : "Luận giải 8 chương toàn diện (Nam Phái • Tam Phương Tứ Chính • Tứ Hóa • Đại Vận & Lưu Niên)"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => runCastChart(true)}
              disabled={isRunning}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                isDarkTheme
                  ? "bg-white/10 border-white/15 text-slate-200 hover:bg-white/15"
                  : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRunning ? "animate-spin" : ""}`} />
              Luận giải lại
            </button>
          </div>

          <p className={`text-sm leading-relaxed mb-4 p-4 rounded-2xl border ${subCardBg}`}>
            {deepAnalysis.analysis.executiveSummary}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {deepAnalysis.analysis.aspects.slice(0, visibleAspectCount).map((aspect) => (
              <div
                key={aspect.id}
                className={`p-5 rounded-2xl border animate-in fade-in slide-in-from-bottom-2 duration-300 ${subCardBg}`}
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="font-black text-sm sm:text-base flex items-center gap-1.5">
                    <span>{aspect.icon}</span>
                    <span>{aspect.title}</span>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25 shrink-0">
                    {aspect.badge}
                  </span>
                </div>
                <p className={`text-sm font-medium leading-relaxed mb-2.5 ${isDarkTheme ? "text-slate-100" : "text-slate-800"}`}>
                  {aspect.summary}
                </p>
                <ul className="space-y-2 mb-3">
                  {aspect.details.map((d, idx) => (
                    <li
                      key={idx}
                      className={`text-sm leading-relaxed flex items-start gap-1.5 ${
                        isDarkTheme ? "text-slate-200" : "text-slate-700"
                      }`}
                    >
                      <span className="text-amber-500 font-bold">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
                <div
                  className={`text-sm font-semibold pt-2.5 border-t ${
                    isDarkTheme ? "border-white/10 text-amber-300" : "border-slate-200 text-amber-800"
                  }`}
                >
                  ✨ {aspect.advice}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
