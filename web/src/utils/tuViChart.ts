import { CAN, CHI } from "./lunarCalendar";
import {
  FiveElement,
  UserBirthProfile,
  elementLabel,
  elementOfCan,
  elementOfChi,
  elementOfNapAm,
  elementGenerates,
  elementOvercomes,
  getDetailedBirthFortune,
  napAm
} from "./lunarAlmanac";

export interface TuViPersonInput {
  name: string;
  gender: "male" | "female";
  day: number;
  month: number;
  year: number;
  birthHour: number; // 0..11
  isLunar: boolean;
  viewYear?: number; // Năm xem hạn (mặc định 2026)
}

export type StarBrightness = "M" | "V" | "Đ" | "B" | "H";

export interface TuViStar {
  name: string;
  category: "chinh" | "cat" | "sat" | "tu_hoa";
  element: FiveElement;
  polarity?: "+" | "-";
  brightness?: StarBrightness;
  tuHoaTag?: "Hóa Lộc" | "Hóa Quyền" | "Hóa Khoa" | "Hóa Kỵ";
  isLuu?: boolean;
  isBold?: boolean;
}

export interface TuViPalace {
  chiIndex: number; // 0..11 (Tý..Hợi)
  chiName: string;
  palaceCan: string;
  palaceCanShort: string; // VD: Đ.Mùi, Ấ.Tỵ
  palaceElement: FiveElement;
  palacePolarity: "+" | "-";
  palaceName: string; // Mệnh, Phụ Mẫu, ...
  isMenh: boolean;
  isThan: boolean;
  daiVanRange: string; // VD: "22 - 31"
  daiVanStart: number;
  daiVanPalaceShort: string; // VD: "ĐV.MỆNH"
  luuNienPalaceShort: string; // VD: "LN.MỆNH"
  nguyetHanMonth: number; // Th.1 .. Th.12
  tuan: boolean;
  triet: boolean;
  trangSinh: string;
  chinhTinh: TuViStar[];
  catTinh: TuViStar[];
  satTinh: TuViStar[];
  score: number; // 0..100 đánh giá độ cát lợi của cung
  interpretation: string;
  keyHighlights: string[];
  advice: string;
}

export interface TuViChartResult {
  displayName: string;
  gender: "male" | "female";
  amDuongLabel: string; // Dương Nam / Âm Nam / Dương Nữ / Âm Nữ
  isThuan: boolean;
  solarDate: { day: number; month: number; year: number };
  lunarDate: { day: number; month: number; year: number; isLeapMonth: boolean };
  hourChiIndex: number;
  hourLabel: string;
  hourRange: string;
  yearCanChi: string;
  monthCanChi: string;
  dayCanChi: string;
  hourCanChi: string;
  viewYear: number;
  viewYearCanChi: string;
  lunarAge: number;
  napAmMenh: string;
  menhElement: FiveElement;
  cucNumber: 2 | 3 | 4 | 5 | 6;
  cucElement: FiveElement;
  cucName: string;
  cucMenhRelation: string; // VD: "Cục Thủy sinh Mệnh Mộc"
  canLuong: string; // VD: "4 lượng 3 chỉ"
  laiNhanCung: string;
  menhChiIndex: number;
  thanChiIndex: number;
  thanPalaceName: string;
  chuMenh: string;
  chuThan: string;
  tuanPair: [number, number];
  trietPair: [number, number];
  tuHoaSummary: Array<{ hoa: "Hóa Lộc" | "Hóa Quyền" | "Hóa Khoa" | "Hóa Kỵ"; star: string; palace: string }>;
  palaces: TuViPalace[]; // 12 cung theo thứ tự chiIndex 0..11
  overallTitle: string;
  overallSummary: string;
  strengths: string[];
  cautions: string[];
}

export interface TuViDeepAspect {
  id: string;
  title: string;
  badge: string;
  icon: string;
  summary: string;
  details: string[];
  advice: string;
}

export interface TuViDeepAnalysis {
  headline: string;
  executiveSummary: string;
  aspects: TuViDeepAspect[];
}

const PALACE_NAMES = [
  "Mệnh",
  "Phụ Mẫu",
  "Phúc Đức",
  "Điền Trạch",
  "Quan Lộc",
  "Nô Bộc",
  "Thiên Di",
  "Tật Ách",
  "Tài Bạch",
  "Tử Tức",
  "Phu Thê",
  "Huynh Đệ"
] as const;

const PALACE_SHORT_NAMES = [
  "MỆNH",
  "PHỤ",
  "PHÚC",
  "ĐIỀN",
  "QUAN",
  "NÔ",
  "DI",
  "TẬT",
  "TÀI",
  "TỬ",
  "PHỐI",
  "HUYNH"
] as const;

const CAN_SHORT = ["G", "Ấ", "B", "Đ", "M", "K", "C", "T", "N", "Q"] as const;

const TRANG_SINH_12 = [
  "Tràng Sinh",
  "Mộc Dục",
  "Quan Đới",
  "Lâm Quan",
  "Đế Vượng",
  "Suy",
  "Bệnh",
  "Tử",
  "Mộ",
  "Tuyệt",
  "Thai",
  "Dưỡng"
] as const;

const mod12 = (n: number): number => ((n % 12) + 12) % 12;

// Ngũ hành & Âm Dương của 14 Chính Tinh
const CHINH_TINH_META: Record<string, { element: FiveElement; polarity: "+" | "-" }> = {
  "Tử Vi":      { element: FiveElement.THO,  polarity: "+" },
  "Thiên Cơ":   { element: FiveElement.MOC,  polarity: "-" },
  "Thái Dương": { element: FiveElement.HOA,  polarity: "+" },
  "Vũ Khúc":    { element: FiveElement.KIM,  polarity: "-" },
  "Thiên Đồng": { element: FiveElement.THUY, polarity: "+" },
  "Liêm Trinh": { element: FiveElement.HOA,  polarity: "-" },
  "Thiên Phủ":  { element: FiveElement.THO,  polarity: "-" },
  "Thái Âm":    { element: FiveElement.THUY, polarity: "-" },
  "Tham Lang":  { element: FiveElement.THUY, polarity: "-" },
  "Cự Môn":     { element: FiveElement.THUY, polarity: "-" },
  "Thiên Tướng":{ element: FiveElement.THUY, polarity: "+" },
  "Thiên Lương":{ element: FiveElement.MOC,  polarity: "+" },
  "Thất Sát":   { element: FiveElement.KIM,  polarity: "+" },
  "Phá Quân":   { element: FiveElement.THUY, polarity: "-" }
};

// Bảng Miếu/Vượng/Đắc/Bình/Hãm chuẩn cho 14 Chính Tinh + các phụ tinh chính tại 12 địa chi (0=Tý .. 11=Hợi)
const BRIGHTNESS_TABLE: Record<string, StarBrightness[]> = {
  "Tử Vi":      ["B", "Đ", "M", "B", "V", "M", "M", "Đ", "M", "B", "V", "B"],
  "Thiên Cơ":   ["M", "H", "Đ", "M", "V", "B", "M", "H", "Đ", "M", "V", "B"],
  "Thái Dương": ["H", "H", "V", "M", "V", "V", "M", "Đ", "B", "H", "H", "H"],
  "Vũ Khúc":    ["V", "M", "Đ", "H", "M", "B", "V", "M", "Đ", "H", "M", "B"],
  "Thiên Đồng": ["V", "H", "Đ", "M", "B", "M", "H", "H", "V", "B", "B", "M"],
  "Liêm Trinh": ["V", "Đ", "M", "H", "V", "H", "V", "Đ", "M", "H", "V", "H"],
  "Thiên Phủ":  ["M", "M", "M", "B", "M", "Đ", "V", "M", "M", "B", "M", "Đ"],
  "Thái Âm":    ["M", "M", "H", "H", "H", "H", "H", "B", "Đ", "V", "M", "M"],
  "Tham Lang":  ["V", "M", "Đ", "H", "M", "H", "V", "M", "Đ", "H", "M", "H"],
  "Cự Môn":     ["V", "H", "M", "M", "H", "H", "V", "H", "M", "M", "H", "H"],
  "Thiên Tướng":["V", "Đ", "M", "H", "V", "Đ", "V", "Đ", "M", "H", "Đ", "Đ"],
  "Thiên Lương":["V", "Đ", "M", "M", "V", "H", "M", "Đ", "B", "H", "V", "H"],
  "Thất Sát":   ["M", "Đ", "M", "H", "B", "V", "M", "Đ", "M", "H", "B", "V"],
  "Phá Quân":   ["M", "V", "H", "H", "Đ", "H", "M", "V", "H", "H", "Đ", "H"],
  // Phụ tinh có Miếu/Vượng/Đắc/Hãm
  "Kình Dương": ["H", "M", "H", "H", "M", "H", "H", "M", "H", "H", "M", "H"],
  "Đà La":      ["H", "M", "H", "H", "M", "H", "H", "M", "H", "H", "M", "H"],
  "Hỏa Tinh":   ["H", "H", "M", "Đ", "H", "Đ", "M", "H", "H", "H", "Đ", "H"],
  "Linh Tinh":  ["H", "H", "M", "Đ", "H", "Đ", "M", "H", "H", "H", "Đ", "H"],
  "Địa Không":  ["H", "H", "Đ", "H", "H", "Đ", "H", "H", "Đ", "H", "H", "Đ"],
  "Địa Kiếp":   ["H", "H", "Đ", "H", "H", "Đ", "H", "H", "Đ", "H", "H", "Đ"],
  "Văn Xương":  ["H", "Đ", "H", "Đ", "M", "M", "H", "Đ", "H", "Đ", "M", "H"],
  "Văn Khúc":   ["H", "Đ", "H", "Đ", "M", "M", "H", "Đ", "H", "Đ", "M", "H"],
  "Thiên Hình": ["H", "H", "Đ", "Đ", "H", "H", "H", "H", "Đ", "Đ", "H", "H"],
  "Thiên Diêu": ["H", "H", "Đ", "Đ", "H", "H", "H", "H", "Đ", "Đ", "H", "H"],
  "Thiên Khốc": ["Đ", "Đ", "H", "Đ", "H", "H", "Đ", "Đ", "H", "Đ", "H", "H"],
  "Thiên Hư":   ["H", "Đ", "H", "Đ", "H", "H", "H", "Đ", "H", "Đ", "H", "H"],
  "Thiên Mã":   ["H", "H", "M", "H", "H", "M", "H", "H", "M", "H", "H", "M"]
};

// Chủ Mệnh theo Địa Chi năm sinh (0..11)
const CHU_MENH_BY_CHI = [
  "Tham Lang", "Cự Môn", "Lộc Tồn", "Văn Khúc", "Liêm Trinh", "Vũ Khúc",
  "Phá Quân", "Vũ Khúc", "Liêm Trinh", "Văn Khúc", "Lộc Tồn", "Cự Môn"
];

// Chủ Thân theo Địa Chi năm sinh (0..11)
const CHU_THAN_BY_CHI = [
  "Linh Tinh", "Thiên Tướng", "Thiên Lương", "Thiên Đồng", "Văn Xương", "Thiên Cơ",
  "Hỏa Tinh", "Thiên Tướng", "Thiên Lương", "Thiên Đồng", "Văn Xương", "Thiên Cơ"
];

// Tứ Hóa theo Thiên Can năm sinh (0..9 -> Lộc, Quyền, Khoa, Kỵ)
const TU_HOA_BY_CAN: Array<[string, string, string, string]> = [
  ["Liêm Trinh", "Phá Quân", "Vũ Khúc", "Thái Dương"],   // Giáp
  ["Thiên Cơ", "Thiên Lương", "Tử Vi", "Thái Âm"],       // Ất
  ["Thiên Đồng", "Thiên Cơ", "Văn Xương", "Liêm Trinh"], // Bính
  ["Thái Âm", "Thiên Đồng", "Thiên Cơ", "Cự Môn"],       // Đinh
  ["Tham Lang", "Thái Âm", "Hữu Bật", "Thiên Cơ"],       // Mậu
  ["Vũ Khúc", "Tham Lang", "Thiên Lương", "Văn Khúc"],   // Kỷ
  ["Thái Dương", "Vũ Khúc", "Thái Âm", "Thiên Đồng"],    // Canh
  ["Cự Môn", "Thái Dương", "Văn Khúc", "Văn Xương"],     // Tân
  ["Thiên Lương", "Tử Vi", "Tả Phụ", "Vũ Khúc"],         // Nhâm
  ["Phá Quân", "Cự Môn", "Thái Âm", "Tham Lang"]         // Quý
];

// Lộc Tồn theo Thiên Can (0..9)
const LOC_TON_BY_CAN = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];

// Thiên Khôi & Thiên Việt theo Thiên Can (0..9)
const KHOI_VIET_BY_CAN: Array<[number, number]> = [
  [1, 7],   // Giáp
  [0, 8],   // Ất
  [11, 9],  // Bính
  [11, 9],  // Đinh
  [1, 7],   // Mậu
  [0, 8],   // Kỷ
  [1, 7],   // Canh
  [6, 2],   // Tân
  [3, 5],   // Nhâm
  [3, 5]    // Quý
];

// Lưu Hà theo Thiên Can (0..9)
const LUU_HA_BY_CAN = [9, 10, 7, 8, 5, 6, 4, 3, 11, 2];

// Thiên Trù theo Thiên Can (0..9)
const THIEN_TRU_BY_CAN = [5, 6, 0, 5, 6, 8, 2, 6, 9, 10];

// Thiên Quan theo Thiên Can (0..9)
const THIEN_QUAN_BY_CAN = [7, 4, 5, 2, 3, 9, 11, 9, 10, 6];

// Thiên Phúc theo Thiên Can (0..9)
const THIEN_PHUC_BY_CAN = [9, 8, 0, 11, 3, 2, 6, 5, 6, 5];

// Lưu Niên Văn Tinh (Văn Tinh) theo Thiên Can (0..9)
const VAN_TINH_BY_CAN = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];

// Lưu Văn Xương theo Thiên Can năm xem (0..9)
const LUU_VAN_XUONG_BY_CAN = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];

// Triệt theo Thiên Can năm sinh
const TRIET_BY_CAN: Array<[number, number]> = [
  [8, 9], [6, 7], [4, 5], [2, 3], [0, 1],
  [8, 9], [6, 7], [4, 5], [2, 3], [0, 1]
];

// Vòng Thái Tuế 12 sao (tên, loại cát/sát, ngũ hành)
const THAI_TUE_RING: Array<{ name: string; cat: boolean; element: FiveElement }> = [
  { name: "Thái Tuế",   cat: false, element: FiveElement.HOA },
  { name: "Thiếu Dương",cat: true,  element: FiveElement.HOA },
  { name: "Tang Môn",   cat: false, element: FiveElement.MOC },
  { name: "Thiếu Âm",   cat: true,  element: FiveElement.THUY },
  { name: "Quan Phù",   cat: false, element: FiveElement.HOA },
  { name: "Tử Phù",     cat: false, element: FiveElement.KIM },
  { name: "Tuế Phá",    cat: false, element: FiveElement.HOA },
  { name: "Long Đức",   cat: true,  element: FiveElement.THUY },
  { name: "Bạch Hổ",    cat: false, element: FiveElement.KIM },
  { name: "Phúc Đức",   cat: true,  element: FiveElement.THO },
  { name: "Điếu Khách", cat: false, element: FiveElement.HOA },
  { name: "Trực Phù",   cat: false, element: FiveElement.KIM }
];

// Vòng Bác Sỹ 12 sao (khởi từ Lộc Tồn, đi thuận Dương Nam / Âm Nữ)
const BAC_SY_RING: Array<{ name: string; cat: boolean; element: FiveElement }> = [
  { name: "Bác Sỹ",     cat: true,  element: FiveElement.THUY },
  { name: "Lực Sỹ",     cat: true,  element: FiveElement.HOA },
  { name: "Thanh Long", cat: true,  element: FiveElement.THUY },
  { name: "Tiểu Hao",   cat: false, element: FiveElement.HOA },
  { name: "Tướng Quân", cat: false, element: FiveElement.MOC },
  { name: "Tấu Thư",    cat: true,  element: FiveElement.KIM },
  { name: "Phi Liêm",   cat: false, element: FiveElement.HOA },
  { name: "Hỷ Thần",    cat: true,  element: FiveElement.HOA },
  { name: "Bệnh Phù",   cat: false, element: FiveElement.THO },
  { name: "Đại Hao",    cat: false, element: FiveElement.HOA },
  { name: "Phục Binh",  cat: false, element: FiveElement.HOA },
  { name: "Quan Phủ",   cat: false, element: FiveElement.HOA }
];

// Bảng Cân Lượng Xương (Quỷ Cốc Toán Mệnh — đơn vị: chỉ, 10 chỉ = 1 lượng)
const YEAR_CAN_CHI_WEIGHT: number[] = [
  12, 9, 6, 7, 12, 5, 9, 8, 7, 8,   // Giáp Tý .. Quý Dậu
  15, 9, 16, 8, 8, 19, 12, 6, 8, 7, // Giáp Tuất .. Quý Mùi
  5, 10, 16, 15, 8, 8, 16, 10, 9, 12, // Giáp Thân .. Quý Tỵ
  15, 7, 8, 15, 9, 16, 8, 8, 19, 12, // Giáp Ngọ .. Quý Mão
  6, 8, 7, 5, 7, 5, 7, 9, 8, 7,     // Giáp Thìn .. Quý Sửu
  8, 15, 9, 16, 8, 8, 19, 12, 6, 8  // Giáp Dần .. Quý Hợi
];
const MONTH_WEIGHT = [6, 7, 18, 9, 5, 16, 9, 15, 18, 8, 9, 5]; // Tháng 1..12 âm
const DAY_WEIGHT = [
  5, 10, 8, 15, 16, 15, 8, 16, 8, 16,
  9, 17, 8, 17, 10, 8, 9, 18, 5, 15,
  10, 9, 8, 9, 15, 18, 7, 8, 16, 6
];
const HOUR_WEIGHT = [16, 6, 7, 10, 9, 16, 10, 8, 8, 9, 6, 6]; // Tý..Hợi

function calculateCanLuong(yearCanIdx: number, yearChiIdx: number, lunarMonth: number, lunarDay: number, hourChiIdx: number): string {
  // Tìm chỉ số Lục Thập Hoa Giáp (0..59)
  let sexagenary = 0;
  for (let i = 0; i < 60; i++) {
    if (i % 10 === yearCanIdx && i % 12 === yearChiIdx) {
      sexagenary = i;
      break;
    }
  }
  const totalChi =
    (YEAR_CAN_CHI_WEIGHT[sexagenary] || 10) +
    (MONTH_WEIGHT[Math.max(0, Math.min(11, lunarMonth - 1))] || 8) +
    (DAY_WEIGHT[Math.max(0, Math.min(29, lunarDay - 1))] || 8) +
    (HOUR_WEIGHT[mod12(hourChiIdx)] || 8);
  const luong = Math.floor(totalChi / 10);
  const chi = totalChi % 10;
  return chi > 0 ? `${luong} lượng ${chi} chỉ` : `${luong} lượng`;
}

function getCucInfo(cucElement: FiveElement): { num: 2 | 3 | 4 | 5 | 6; name: string; trangSinhStart: number } {
  switch (cucElement) {
    case FiveElement.THUY:
      return { num: 2, name: "Thủy Nhị Cục", trangSinhStart: 8 }; // Thân
    case FiveElement.MOC:
      return { num: 3, name: "Mộc Tam Cục", trangSinhStart: 11 }; // Hợi
    case FiveElement.KIM:
      return { num: 4, name: "Kim Tứ Cục", trangSinhStart: 5 }; // Tỵ
    case FiveElement.THO:
      return { num: 5, name: "Thổ Ngũ Cục", trangSinhStart: 8 }; // Thân
    case FiveElement.HOA:
      return { num: 6, name: "Hỏa Lục Cục", trangSinhStart: 2 }; // Dần
  }
}

function getCucMenhRelation(cucEl: FiveElement, menhEl: FiveElement): string {
  const cName = elementLabel(cucEl);
  const mName = elementLabel(menhEl);
  if (cucEl === menhEl) return `Cục ${cName} hòa Mệnh ${mName} (Bình hòa)`;
  if (elementGenerates(cucEl, menhEl)) return `Cục ${cName} sinh Mệnh ${mName}`;
  if (elementGenerates(menhEl, cucEl)) return `Mệnh ${mName} sinh Cục ${cName}`;
  if (elementOvercomes(menhEl, cucEl)) return `Mệnh ${mName} khắc Cục ${cName}`;
  return `Cục ${cName} khắc Mệnh ${mName}`;
}

function getTuViPosition(lunarDay: number, cuc: number): number {
  let x = 0;
  while ((lunarDay + x) % cuc !== 0) {
    x++;
  }
  const q = (lunarDay + x) / cuc;
  const base = mod12(2 + (q - 1)); // Khởi Dần (2)
  return x % 2 === 0 ? mod12(base + x) : mod12(base - x);
}

// Khởi Tiểu Hạn theo Tam Hợp năm sinh
function getTieuHanBase(yearChiIdx: number): number {
  if ([2, 6, 10].includes(yearChiIdx)) return 4; // Dần Ngọ Tuất -> Thìn
  if ([8, 0, 4].includes(yearChiIdx)) return 10; // Thân Tý Thìn -> Tuất
  if ([5, 9, 1].includes(yearChiIdx)) return 7; // Tỵ Dậu Sửu -> Mùi
  return 1; // Hợi Mão Mùi -> Sửu
}

function getDaoHoaPos(chiIdx: number): number {
  if ([2, 6, 10].includes(chiIdx)) return 3; // Mão
  if ([8, 0, 4].includes(chiIdx)) return 9; // Dậu
  if ([5, 9, 1].includes(chiIdx)) return 6; // Ngọ
  return 0; // Tý
}

function getThienMaPos(chiIdx: number): number {
  if ([2, 6, 10].includes(chiIdx)) return 8; // Thân
  if ([8, 0, 4].includes(chiIdx)) return 2; // Dần
  if ([5, 9, 1].includes(chiIdx)) return 11; // Hợi
  return 5; // Tỵ
}

function getKiepSatPos(chiIdx: number): number {
  if ([2, 6, 10].includes(chiIdx)) return 11; // Hợi
  if ([8, 0, 4].includes(chiIdx)) return 5; // Tỵ
  if ([5, 9, 1].includes(chiIdx)) return 2; // Dần
  return 8; // Thân
}

function getHoaCaiPos(chiIdx: number): number {
  if ([2, 6, 10].includes(chiIdx)) return 10; // Tuất
  if ([8, 0, 4].includes(chiIdx)) return 4; // Thìn
  if ([5, 9, 1].includes(chiIdx)) return 1; // Sửu
  return 7; // Mùi
}

function getCoThanQuaTu(chiIdx: number): [number, number] {
  if ([11, 0, 1].includes(chiIdx)) return [2, 10]; // Hợi Tý Sửu -> Dần, Tuất
  if ([2, 3, 4].includes(chiIdx)) return [5, 1];   // Dần Mão Thìn -> Tỵ, Sửu
  if ([5, 6, 7].includes(chiIdx)) return [8, 4];   // Tỵ Ngọ Mùi -> Thân, Thìn
  return [11, 7];                                   // Thân Dậu Tuất -> Hợi, Mùi
}

function getPhaToaiPos(chiIdx: number): number {
  if ([2, 8, 5, 11].includes(chiIdx)) return 9; // Dần Thân Tỵ Hợi -> Dậu
  if ([0, 6, 3, 9].includes(chiIdx)) return 5;  // Tý Ngọ Mão Dậu -> Tỵ
  return 1; // Thìn Tuất Sửu Mùi -> Sửu
}

const PALACE_MEANINGS: Record<string, string> = {
  "Mệnh": "Thể hiện tính cách cốt lõi, khí chất, tài năng bẩm sinh và xu hướng vận mệnh cả đời.",
  "Phụ Mẫu": "Phản ánh nhân duyên, sự nâng đỡ từ cha mẹ và người lớn tuổi trong gia đình.",
  "Phúc Đức": "Phản ánh phúc phần tổ tiên, đời sống tinh thần, sự an yên nội tâm và hậu vận.",
  "Điền Trạch": "Thể hiện duyên với đất đai, nhà cửa, nơi an cư lạc nghiệp và tích lũy bất động sản.",
  "Quan Lộc": "Đại diện cho công danh, sự nghiệp, năng lực chuyên môn và con đường thăng tiến.",
  "Nô Bộc": "Phản ánh mối quan hệ bạn bè, đồng nghiệp, cộng sự và quý nhân xung quanh.",
  "Thiên Di": "Thể hiện vận xuất hành, cơ hội khi đi xa, khả năng thích nghi với môi trường xã hội.",
  "Tật Ách": "Lưu ý về thể chất, điểm cần giữ gìn sức khỏe và cách phòng tránh tai ương.",
  "Tài Bạch": "Đại diện cho năng lực kiếm tiền, quản lý tài chính và dòng chảy tài lộc.",
  "Tử Tức": "Phản ánh đường con cái, nhân duyên nuôi dạy con và niềm vui từ thế hệ sau.",
  "Phu Thê": "Đại diện cho tình duyên, hôn nhân, mẫu người bạn đời và sự hòa hợp gia đạo.",
  "Huynh Đệ": "Thể hiện tình cảm anh chị em ruột thịt và người thân thiết ngang hàng."
};

const CHINH_TINH_SUMMARY: Record<string, string> = {
  "Tử Vi": "Đế tinh chủ quyền uy, bản lĩnh lãnh đạo và quý nhân phù trợ",
  "Thiên Cơ": "Mưu lược, thông minh, nhạy bén và giỏi xoay chuyển tình thế",
  "Thái Dương": "Quang minh lỗi lạc, nhiệt huyết, hợp danh tiếng và công danh",
  "Vũ Khúc": "Tài tinh thực tế, quyết đoán, mạnh về quản lý tài chính và hành động",
  "Thiên Đồng": "Phúc tinh ôn hòa, giàu cảm xúc, thích sự bình yên và sáng tạo",
  "Liêm Trinh": "Chính trực, cá tính mạnh, sắc sảo và có sức hút riêng",
  "Thiên Phủ": "Kho tàng vững chãi, điềm đạm, giỏi giữ gìn tài sản và ổn định",
  "Thái Âm": "Phú tinh tinh tế, sâu sắc, vượng về điền sản và tài lộc bền bỉ",
  "Tham Lang": "Đa tài, giao tiếp khéo léo, giàu tham vọng và sức sống",
  "Cự Môn": "Tư duy phản biện sắc bén, hợp nghề nói, giảng dạy và phân tích",
  "Thiên Tướng": "Ấn tinh nghĩa khí, ngay thẳng, giỏi điều phối và trợ lực",
  "Thiên Lương": "Ấm tinh hiền hậu, có tâm hướng thiện, hay gặp may mắn hóa giải",
  "Thất Sát": "Tướng tinh quả cảm, độc lập, bứt phá mạnh trong thử thách",
  "Phá Quân": "Tiên phong đổi mới, dám nghĩ dám làm, thích mở lối đi riêng"
};

function evaluatePalace(
  palaceName: string,
  chinhTinh: TuViStar[],
  catTinh: TuViStar[],
  satTinh: TuViStar[],
  tuan: boolean,
  triet: boolean
): { score: number; interpretation: string; keyHighlights: string[]; advice: string } {
  let score = 68;
  const highlights: string[] = [];

  if (chinhTinh.length === 0) {
    highlights.push("Vô Chính Diệu: chịu ảnh hưởng từ cung đối chiếu (Tam Phương Tứ Chính), tính linh hoạt cao.");
    if (tuan || triet) {
      score += 6;
      highlights.push("Có Tuần/Triệt đóng: giúp Vô Chính Diệu ổn định và bớt dao động hơn.");
    } else {
      score -= 4;
    }
  } else {
    chinhTinh.forEach((s) => {
      if (s.brightness === "M") score += 9;
      else if (s.brightness === "V") score += 7;
      else if (s.brightness === "Đ") score += 4;
      else if (s.brightness === "H") score -= 6;
      if (s.tuHoaTag === "Hóa Lộc" || s.tuHoaTag === "Hóa Quyền" || s.tuHoaTag === "Hóa Khoa") {
        score += 7;
      } else if (s.tuHoaTag === "Hóa Kỵ") {
        score -= 7;
      }
      const desc = CHINH_TINH_SUMMARY[s.name] || "";
      highlights.push(`${s.name} (${s.brightness || "B"}${s.tuHoaTag ? ` • ${s.tuHoaTag}` : ""}): ${desc}.`);
    });
  }

  const coreCats = catTinh.filter((c) => !c.isLuu);
  const coreSats = satTinh.filter((s) => !s.isLuu);

  coreCats.forEach((c) => {
    score += c.isBold ? 3 : 1.2;
  });
  coreSats.forEach((st) => {
    score -= st.isBold ? 3.5 : 1.3;
  });

  if (coreCats.length > 0) {
    highlights.push(`Cát tinh hội tụ (${coreCats.length} sao): ${coreCats.map((c) => c.name + (c.brightness ? ` (${c.brightness})` : "")).join(", ")}.`);
  }
  if (coreSats.length > 0) {
    highlights.push(`Sát/Bại tinh cần lưu ý (${coreSats.length} sao): ${coreSats.map((s) => s.name + (s.brightness ? ` (${s.brightness})` : "")).join(", ")}.`);
  }
  const luuStars = [...catTinh, ...satTinh].filter((s) => s.isLuu);
  if (luuStars.length > 0) {
    highlights.push(`Sao Lưu Niên năm xem: ${luuStars.map((s) => s.name).join(", ")}.`);
  }
  if (tuan || triet) {
    highlights.push(
      `Gặp ${[tuan ? "Tuần Không" : "", triet ? "Triệt Lộ" : ""].filter(Boolean).join(" & ")}: giai đoạn đầu thường phải tự lực hoặc chậm mà chắc, về sau càng vững.`
    );
  }

  score = Math.round(Math.max(38, Math.min(98, score)));
  const baseMeaning = PALACE_MEANINGS[palaceName] || "";
  const chinhNames = chinhTinh.map((s) => s.name).join(" - ");
  const interpretation = chinhTinh.length
    ? `${baseMeaning} Cung ${palaceName} có ${chinhNames} tọa thủ (${score >= 78 ? "cách cục sáng sủa, nhiều trợ lực" : score >= 62 ? "cách cục cân bằng, ổn định" : "có thử thách rèn giũa bản lĩnh"}).`
    : `${baseMeaning} Cung ${palaceName} ở thế Vô Chính Diệu nên cần nhìn thêm cung xung chiếu và tam hợp để luận đủ độ sáng.`;

  const majorSatCount = coreSats.filter((s) => s.isBold).length;
  const advice =
    majorSatCount >= 2
      ? `Cung ${palaceName} có sát tinh mạnh chiếu, nên giữ tâm thế điềm tĩnh, tránh nóng vội và chú trọng chữ Tín.`
      : score >= 78
      ? `Cung ${palaceName} vượng cát khí — hãy chủ động nắm bắt cơ hội và phát huy thế mạnh sẵn có.`
      : `Cung ${palaceName} ở mức trung hòa — tích lũy đều đặn và giữ kỷ luật sẽ tạo kết quả bền vững.`;

  return { score, interpretation, keyHighlights: highlights, advice };
}

export function generateTuViChart(input: TuViPersonInput): TuViChartResult {
  const safeHour = input.birthHour >= 0 && input.birthHour <= 11 ? input.birthHour : 6;
  const viewYear = input.viewYear && input.viewYear >= 1950 && input.viewYear <= 2060 ? input.viewYear : 2026;

  const profile: UserBirthProfile = {
    day: input.day,
    month: input.month,
    year: input.year,
    gender: input.gender,
    birthHour: safeHour,
    isLunar: input.isLunar
  };
  const fortune = getDetailedBirthFortune(profile);
  const { solarDate, lunarDate, personalProfile, fourPillars, birthHourFortune } = fortune;

  const yearCanIndex = personalProfile.canIndex;
  const yearChiIndex = personalProfile.chiIndex;
  const isYangYear = yearCanIndex % 2 === 0;
  const isMale = input.gender === "male";
  const amDuongLabel = `${isYangYear ? "Dương" : "Âm"} ${isMale ? "Nam" : "Nữ"}`;
  const isThuan = (isYangYear && isMale) || (!isYangYear && !isMale);

  // Năm xem hạn
  const viewYearCanIdx = ((viewYear - 4) % 10 + 10) % 10;
  const viewYearChiIdx = ((viewYear - 4) % 12 + 12) % 12;
  const viewYearCanChi = `${CAN[viewYearCanIdx]} ${CHI[viewYearChiIdx]}`;
  const lunarAge = Math.max(1, viewYear - lunarDate.year + 1);

  // 1. Cung Mệnh & Cung Thân
  const monthPos = mod12(2 + (lunarDate.month - 1));
  const menhChiIndex = mod12(monthPos - safeHour);
  const thanChiIndex = mod12(monthPos + safeHour);

  // 2. Can của 12 cung theo Ngũ Hổ Độn
  const danCan = ((yearCanIndex % 5) * 2 + 2) % 10;
  const palaceCans = Array.from({ length: 12 }, (_, chi) => (danCan + mod12(chi - 2)) % 10);

  // 3. Cục theo Nạp Âm Cung Mệnh
  const menhPalaceNapAm = napAm(palaceCans[menhChiIndex], menhChiIndex);
  const cucElement = elementOfNapAm(menhPalaceNapAm);
  const cucInfo = getCucInfo(cucElement);
  const cucMenhRelation = getCucMenhRelation(cucElement, personalProfile.element);

  // 4. An 14 Chính Tinh
  const tuViPos = getTuViPosition(lunarDate.day, cucInfo.num);
  const thienPhuPos = mod12(4 - tuViPos);

  const chinhMap: Record<number, TuViStar[]> = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, []]));
  const catMap: Record<number, TuViStar[]> = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, []]));
  const satMap: Record<number, TuViStar[]> = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, []]));
  const starPosMap: Record<string, number> = {};

  const tuHoaStars = TU_HOA_BY_CAN[yearCanIndex];
  const tuHoaLabels: Array<"Hóa Lộc" | "Hóa Quyền" | "Hóa Khoa" | "Hóa Kỵ"> = [
    "Hóa Lộc",
    "Hóa Quyền",
    "Hóa Khoa",
    "Hóa Kỵ"
  ];
  const findTuHoa = (starName: string) => {
    const idx = tuHoaStars.indexOf(starName);
    return idx >= 0 ? tuHoaLabels[idx] : undefined;
  };

  const placeChinh = (name: string, pos: number) => {
    starPosMap[name] = pos;
    const meta = CHINH_TINH_META[name] || { element: FiveElement.THO, polarity: "+" as const };
    chinhMap[pos].push({
      name,
      category: "chinh",
      element: meta.element,
      polarity: meta.polarity,
      brightness: BRIGHTNESS_TABLE[name]?.[pos] || "B",
      tuHoaTag: findTuHoa(name),
      isBold: true
    });
  };

  placeChinh("Tử Vi", tuViPos);
  placeChinh("Thiên Cơ", mod12(tuViPos - 1));
  placeChinh("Thái Dương", mod12(tuViPos - 3));
  placeChinh("Vũ Khúc", mod12(tuViPos - 4));
  placeChinh("Thiên Đồng", mod12(tuViPos - 5));
  placeChinh("Liêm Trinh", mod12(tuViPos - 8));

  placeChinh("Thiên Phủ", thienPhuPos);
  placeChinh("Thái Âm", mod12(thienPhuPos + 1));
  placeChinh("Tham Lang", mod12(thienPhuPos + 2));
  placeChinh("Cự Môn", mod12(thienPhuPos + 3));
  placeChinh("Thiên Tướng", mod12(thienPhuPos + 4));
  placeChinh("Thiên Lương", mod12(thienPhuPos + 5));
  placeChinh("Thất Sát", mod12(thienPhuPos + 6));
  placeChinh("Phá Quân", mod12(thienPhuPos + 10));

  const placeCat = (name: string, pos: number, element: FiveElement, opts?: { isBold?: boolean; isLuu?: boolean; brightnessKey?: string }) => {
    if (!opts?.isLuu) starPosMap[name] = pos;
    const bKey = opts?.brightnessKey || name;
    catMap[pos].push({
      name,
      category: "cat",
      element,
      brightness: BRIGHTNESS_TABLE[bKey]?.[pos],
      tuHoaTag: !opts?.isLuu ? findTuHoa(name) : undefined,
      isBold: opts?.isBold,
      isLuu: opts?.isLuu
    });
  };

  const placeSat = (name: string, pos: number, element: FiveElement, opts?: { isBold?: boolean; isLuu?: boolean; brightnessKey?: string }) => {
    if (!opts?.isLuu) starPosMap[name] = pos;
    const bKey = opts?.brightnessKey || name;
    satMap[pos].push({
      name,
      category: "sat",
      element,
      brightness: BRIGHTNESS_TABLE[bKey]?.[pos],
      tuHoaTag: !opts?.isLuu ? findTuHoa(name) : undefined,
      isBold: opts?.isBold,
      isLuu: opts?.isLuu
    });
  };

  // =========================================================
  // 5. AN ĐẦY ĐỦ ~108 PHỤ TINH CHUẨN TỬ VI ĐẨU SỐ VIỆT NAM
  // =========================================================

  // 5.1. Lộc Tồn, Kình Dương, Đà La, Quốc Ấn, Đường Phù
  const locTonPos = LOC_TON_BY_CAN[yearCanIndex];
  placeCat("Lộc Tồn", locTonPos, FiveElement.THO, { isBold: true });
  placeSat("Kình Dương", mod12(locTonPos + 1), FiveElement.KIM, { isBold: true });
  placeSat("Đà La", mod12(locTonPos - 1), FiveElement.KIM, { isBold: true });
  placeCat("Quốc Ấn", mod12(locTonPos + 8), FiveElement.THO);
  placeCat("Đường Phù", mod12(locTonPos + 5), FiveElement.MOC);

  // 5.2. Tả Phụ, Hữu Bật (theo Tháng âm)
  const taPhuPos = mod12(4 + lunarDate.month - 1);
  const huuBatPos = mod12(10 - (lunarDate.month - 1));
  placeCat("Tả Phụ", taPhuPos, FiveElement.THO, { isBold: true });
  placeCat("Hữu Bật", huuBatPos, FiveElement.THUY, { isBold: true });

  // 5.3. Văn Xương, Văn Khúc (theo Giờ sinh)
  const vanXuongPos = mod12(10 - safeHour);
  const vanKhucPos = mod12(4 + safeHour);
  placeCat("Văn Xương", vanXuongPos, FiveElement.KIM, { isBold: true });
  placeCat("Văn Khúc", vanKhucPos, FiveElement.THUY, { isBold: true });

  // 5.4. Thiên Khôi, Thiên Việt (theo Thiên Can)
  const [khoiPos, vietPos] = KHOI_VIET_BY_CAN[yearCanIndex];
  placeCat("Thiên Khôi", khoiPos, FiveElement.HOA, { isBold: true });
  placeCat("Thiên Việt", vietPos, FiveElement.HOA, { isBold: true });

  // 5.5. Địa Không, Địa Kiếp (theo Giờ sinh)
  placeSat("Địa Kiếp", mod12(11 + safeHour), FiveElement.HOA, { isBold: true });
  placeSat("Địa Không", mod12(11 - safeHour), FiveElement.HOA, { isBold: true });

  // 5.6. Hỏa Tinh, Linh Tinh (theo Chi năm + Giờ sinh)
  let hoaBase = 1;
  let linhBase = 3;
  if ([8, 0, 4].includes(yearChiIndex)) {
    hoaBase = 2; linhBase = 10;
  } else if ([5, 9, 1].includes(yearChiIndex)) {
    hoaBase = 3; linhBase = 10;
  } else if ([11, 3, 7].includes(yearChiIndex)) {
    hoaBase = 9; linhBase = 10;
  }
  placeSat("Hỏa Tinh", mod12(hoaBase + safeHour), FiveElement.HOA, { isBold: true });
  placeSat("Linh Tinh", mod12(linhBase + safeHour), FiveElement.HOA, { isBold: true });

  // 5.7. Các sao theo Thiên Can năm sinh khác
  placeSat("Lưu Hà", LUU_HA_BY_CAN[yearCanIndex], FiveElement.THUY);
  placeCat("Thiên Trù", THIEN_TRU_BY_CAN[yearCanIndex], FiveElement.THO);
  placeCat("Thiên Quan", THIEN_QUAN_BY_CAN[yearCanIndex], FiveElement.HOA);
  placeCat("Thiên Phúc", THIEN_PHUC_BY_CAN[yearCanIndex], FiveElement.THO);
  placeCat("Văn Tinh", VAN_TINH_BY_CAN[yearCanIndex], FiveElement.HOA);

  // 5.8. Các sao theo Địa Chi năm sinh
  placeCat("Thiên Mã", getThienMaPos(yearChiIndex), FiveElement.HOA, { isBold: true });
  placeCat("Đào Hoa", getDaoHoaPos(yearChiIndex), FiveElement.MOC);
  const hongLoanPos = mod12(3 - yearChiIndex);
  placeCat("Hồng Loan", hongLoanPos, FiveElement.THUY);
  placeCat("Thiên Hỷ", mod12(hongLoanPos + 6), FiveElement.THUY);
  placeCat("Hoa Cái", getHoaCaiPos(yearChiIndex), FiveElement.KIM);
  placeSat("Kiếp Sát", getKiepSatPos(yearChiIndex), FiveElement.HOA);
  const [coThanPos, quaTuPos] = getCoThanQuaTu(yearChiIndex);
  placeSat("Cô Thần", coThanPos, FiveElement.THO);
  placeSat("Quả Tú", quaTuPos, FiveElement.THO);
  placeSat("Phá Toái", getPhaToaiPos(yearChiIndex), FiveElement.HOA);
  placeSat("Thiên Không", mod12(yearChiIndex + 1), FiveElement.HOA);

  // Long Trì, Phượng Các, Giải Thần, Thiên Khốc, Thiên Hư, Thiên Đức, Nguyệt Đức
  placeCat("Long Trì", mod12(4 + yearChiIndex), FiveElement.THUY);
  const phuongCacPos = mod12(10 - yearChiIndex);
  placeCat("Phượng Các", phuongCacPos, FiveElement.THO);
  placeCat("Giải Thần", phuongCacPos, FiveElement.MOC);
  placeSat("Thiên Khốc", mod12(6 - yearChiIndex), FiveElement.THUY);
  placeSat("Thiên Hư", mod12(6 + yearChiIndex), FiveElement.THUY);
  placeCat("Thiên Đức", mod12(9 + yearChiIndex), FiveElement.HOA);
  placeCat("Nguyệt Đức", mod12(5 + yearChiIndex), FiveElement.HOA);
  placeSat("Đầu Quân", mod12(yearChiIndex - (lunarDate.month - 1) + safeHour), FiveElement.HOA);

  // 5.9. Các sao theo Tháng sinh âm lịch
  placeSat("Thiên Hình", mod12(9 + lunarDate.month - 1), FiveElement.HOA, { isBold: true });
  const thienDieuPos = mod12(1 + lunarDate.month - 1);
  placeSat("Thiên Diêu", thienDieuPos, FiveElement.THUY);
  placeCat("Thiên Y", thienDieuPos, FiveElement.THUY);
  placeCat("Thiên Giải", mod12(8 + lunarDate.month - 1), FiveElement.HOA);
  placeCat("Địa Giải", mod12(7 + lunarDate.month - 1), FiveElement.THO);

  // 5.10. Các sao theo Giờ sinh (Thai Phụ, Phong Cáo)
  placeCat("Thai Phụ", mod12(6 + safeHour), FiveElement.KIM);
  placeCat("Phong Cáo", mod12(2 + safeHour), FiveElement.THO);

  // 5.11. Các sao theo Ngày sinh (Tam Thai, Bát Tọa, Ân Quang, Thiên Quý)
  placeCat("Tam Thai", mod12(taPhuPos + lunarDate.day - 1), FiveElement.THUY);
  placeCat("Bát Tọa", mod12(huuBatPos - (lunarDate.day - 1)), FiveElement.MOC);
  placeCat("Ân Quang", mod12(vanXuongPos + lunarDate.day - 2), FiveElement.MOC);
  placeCat("Thiên Quý", mod12(vanKhucPos - (lunarDate.day - 2)), FiveElement.THO);

  // 5.12. Thiên Tài, Thiên Thọ, Thiên Thương, Thiên Sứ, Thiên La, Địa Võng
  placeCat("Thiên Tài", mod12(menhChiIndex + yearChiIndex), FiveElement.THO);
  placeCat("Thiên Thọ", mod12(thanChiIndex + yearChiIndex), FiveElement.THO);
  placeSat("Thiên Thương", mod12(menhChiIndex + 5), FiveElement.THO); // Cung Nô Bộc
  placeSat("Thiên Sứ", mod12(menhChiIndex + 7), FiveElement.THUY); // Cung Tật Ách
  placeSat("Thiên La", 4, FiveElement.KIM); // Cung Thìn
  placeSat("Địa Võng", 10, FiveElement.KIM); // Cung Tuất

  // 5.13. Vòng Thái Tuế (12 sao — khởi từ Chi năm sinh, luôn đi thuận)
  THAI_TUE_RING.forEach((star, offset) => {
    const pos = mod12(yearChiIndex + offset);
    if (star.cat) placeCat(star.name, pos, star.element);
    else placeSat(star.name, pos, star.element);
  });

  // 5.14. Vòng Bác Sỹ (12 sao — khởi từ Lộc Tồn, đi thuận Dương Nam/Âm Nữ)
  BAC_SY_RING.forEach((star, offset) => {
    const pos = isThuan ? mod12(locTonPos + offset) : mod12(locTonPos - offset);
    if (star.cat) placeCat(star.name, pos, star.element);
    else placeSat(star.name, pos, star.element);
  });

  // 5.15. An Tứ Hóa bản mệnh như 4 sao riêng biệt tại đúng cung của sao hóa
  const tuHoaMeta: Array<{ name: "Hóa Lộc" | "Hóa Quyền" | "Hóa Khoa" | "Hóa Kỵ"; cat: boolean; element: FiveElement }> = [
    { name: "Hóa Lộc",   cat: true,  element: FiveElement.MOC },
    { name: "Hóa Quyền", cat: true,  element: FiveElement.MOC },
    { name: "Hóa Khoa",  cat: true,  element: FiveElement.THUY },
    { name: "Hóa Kỵ",    cat: false, element: FiveElement.THUY }
  ];
  tuHoaStars.forEach((targetStar, idx) => {
    const pos = starPosMap[targetStar];
    if (typeof pos === "number") {
      const m = tuHoaMeta[idx];
      if (m.cat) placeCat(m.name, pos, m.element, { isBold: true });
      else placeSat(m.name, pos, m.element, { isBold: true });
    }
  });

  // 5.16. Sao Lưu Niên theo năm xem (viewYear)
  placeSat("L.Thái Tuế", viewYearChiIdx, FiveElement.HOA, { isLuu: true });
  placeSat("L.Tang Môn", mod12(viewYearChiIdx + 2), FiveElement.MOC, { isLuu: true });
  placeSat("L.Bạch Hổ", mod12(viewYearChiIdx + 8), FiveElement.KIM, { isLuu: true });
  placeSat("L.Thiên Khốc", mod12(6 - viewYearChiIdx), FiveElement.THUY, { isLuu: true });
  placeSat("L.Thiên Hư", mod12(6 + viewYearChiIdx), FiveElement.THUY, { isLuu: true });

  const luuLocPos = LOC_TON_BY_CAN[viewYearCanIdx];
  placeCat("L.Lộc Tồn", luuLocPos, FiveElement.THO, { isLuu: true, isBold: true });
  placeSat("L.Kình Dương", mod12(luuLocPos + 1), FiveElement.KIM, { isLuu: true });
  placeSat("L.Đà La", mod12(luuLocPos - 1), FiveElement.KIM, { isLuu: true });

  placeCat("L.Thiên Mã", getThienMaPos(viewYearChiIdx), FiveElement.HOA, { isLuu: true });
  const [luuKhoiPos, luuVietPos] = KHOI_VIET_BY_CAN[viewYearCanIdx];
  placeCat("L.Thiên Khôi", luuKhoiPos, FiveElement.HOA, { isLuu: true });
  placeCat("L.Thiên Việt", luuVietPos, FiveElement.HOA, { isLuu: true });
  placeCat("L.Văn Xương", LUU_VAN_XUONG_BY_CAN[viewYearCanIdx], FiveElement.KIM, { isLuu: true });
  placeCat("L.Hồng Loan", mod12(3 - viewYearChiIdx), FiveElement.THUY, { isLuu: true });
  placeCat("L.Đào Hoa", getDaoHoaPos(viewYearChiIdx), FiveElement.MOC, { isLuu: true });
  placeSat("L.Kiếp Sát", getKiepSatPos(viewYearChiIdx), FiveElement.HOA, { isLuu: true });

  // Lưu Tứ Hóa theo Can năm xem
  const luuTuHoaStars = TU_HOA_BY_CAN[viewYearCanIdx];
  luuTuHoaStars.forEach((targetStar, idx) => {
    const pos = starPosMap[targetStar];
    if (typeof pos === "number") {
      const m = tuHoaMeta[idx];
      if (m.cat) placeCat(`L.${m.name}`, pos, m.element, { isLuu: true });
      else placeSat(`L.${m.name}`, pos, m.element, { isLuu: true });
    }
  });

  // 6. Tuần & Triệt
  const trietPair = TRIET_BY_CAN[yearCanIndex];
  const tuanStart = mod12(yearChiIndex - yearCanIndex - 2);
  const tuanPair: [number, number] = [tuanStart, mod12(tuanStart + 1)];

  // 7. Vòng Tràng Sinh & Tên 12 Cung & Đại Vận & Tiểu Hạn (LN) & Nguyệt Hạn
  const palaceNamesByChi: string[] = Array(12).fill("");
  const daiVanByChi: number[] = Array(12).fill(0);
  const trangSinhByChi: string[] = Array(12).fill("");

  for (let offset = 0; offset < 12; offset++) {
    const chi = mod12(menhChiIndex + offset);
    palaceNamesByChi[chi] = PALACE_NAMES[offset];

    const dvChi = isThuan ? mod12(menhChiIndex + offset) : mod12(menhChiIndex - offset);
    daiVanByChi[dvChi] = cucInfo.num + offset * 10;

    const tsChi = isThuan ? mod12(cucInfo.trangSinhStart + offset) : mod12(cucInfo.trangSinhStart - offset);
    trangSinhByChi[tsChi] = TRANG_SINH_12[offset];
  }

  // Tìm cung Đại Vận hiện tại theo lunarAge
  let activeDaiVanChi = menhChiIndex;
  for (let c = 0; c < 12; c++) {
    if (lunarAge >= daiVanByChi[c] && lunarAge <= daiVanByChi[c] + 9) {
      activeDaiVanChi = c;
      break;
    }
  }
  const daiVanShortByChi: string[] = Array(12).fill("");
  for (let offset = 0; offset < 12; offset++) {
    // Cung Đại Vận an theo chiều ngược chiều kim đồng hồ (giống 12 cung bản mệnh)
    const c = mod12(activeDaiVanChi + offset);
    daiVanShortByChi[c] = `ĐV.${PALACE_SHORT_NAMES[offset]}`;
  }

  // Tiểu Hạn (Lưu Niên Mệnh) cho năm xem
  const tieuHanBase = getTieuHanBase(yearChiIndex);
  const yearsSinceBirthChi = mod12(viewYearChiIdx - yearChiIndex);
  const luuNienMenhChi = isMale
    ? mod12(tieuHanBase + yearsSinceBirthChi)
    : mod12(tieuHanBase - yearsSinceBirthChi);

  const luuNienShortByChi: string[] = Array(12).fill("");
  for (let offset = 0; offset < 12; offset++) {
    const c = mod12(luuNienMenhChi + offset);
    luuNienShortByChi[c] = `LN.${PALACE_SHORT_NAMES[offset]}`;
  }

  // Nguyệt Hạn (Th.1 .. Th.12): từ Tiểu Hạn năm xem, nghịch đến tháng sinh, thuận đến giờ sinh => Th.1
  const thang1Chi = mod12(luuNienMenhChi - (lunarDate.month - 1) + safeHour);
  const nguyetHanByChi: number[] = Array(12).fill(1);
  for (let m = 0; m < 12; m++) {
    nguyetHanByChi[mod12(thang1Chi + m)] = m + 1;
  }

  // Lai Nhân Cung: cung đầu tiên (khởi từ Dần thuận) có Thiên Can trùng với Thiên Can năm sinh
  let laiNhanChi = 2;
  for (let offset = 0; offset < 12; offset++) {
    const c = mod12(2 + offset);
    if (palaceCans[c] === yearCanIndex) {
      laiNhanChi = c;
      break;
    }
  }
  const laiNhanCung = palaceNamesByChi[laiNhanChi];

  // 8. Tổng hợp danh sách 12 cung
  const palaces: TuViPalace[] = Array.from({ length: 12 }, (_, chiIndex) => {
    const palaceName = palaceNamesByChi[chiIndex];
    const isTuan = tuanPair[0] === chiIndex || tuanPair[1] === chiIndex;
    const isTriet = trietPair[0] === chiIndex || trietPair[1] === chiIndex;
    const chinhTinh = chinhMap[chiIndex];
    const catTinh = catMap[chiIndex];
    const satTinh = satMap[chiIndex];
    const evalInfo = evaluatePalace(palaceName, chinhTinh, catTinh, satTinh, isTuan, isTriet);
    const dvStart = daiVanByChi[chiIndex];
    const pCanIdx = palaceCans[chiIndex];

    return {
      chiIndex,
      chiName: CHI[chiIndex],
      palaceCan: CAN[pCanIdx],
      palaceCanShort: `${CAN_SHORT[pCanIdx]}.${CHI[chiIndex]}`,
      palaceElement: elementOfChi(chiIndex),
      palacePolarity: chiIndex % 2 === 0 ? "+" : "-",
      palaceName,
      isMenh: chiIndex === menhChiIndex,
      isThan: chiIndex === thanChiIndex,
      daiVanStart: dvStart,
      daiVanRange: `${dvStart} - ${dvStart + 9}`,
      daiVanPalaceShort: daiVanShortByChi[chiIndex],
      luuNienPalaceShort: luuNienShortByChi[chiIndex],
      nguyetHanMonth: nguyetHanByChi[chiIndex],
      tuan: isTuan,
      triet: isTriet,
      trangSinh: trangSinhByChi[chiIndex],
      chinhTinh,
      catTinh,
      satTinh,
      score: evalInfo.score,
      interpretation: evalInfo.interpretation,
      keyHighlights: evalInfo.keyHighlights,
      advice: evalInfo.advice
    };
  });

  // Map Tứ Hóa về đúng tên cung
  const tuHoaSummary = tuHoaStars.map((star, idx) => {
    const pos = starPosMap[star];
    const foundPalace = typeof pos === "number" ? palaces[pos] : undefined;
    return {
      hoa: tuHoaLabels[idx],
      star,
      palace: foundPalace ? `${foundPalace.palaceName} (${foundPalace.chiName})` : "—"
    };
  });

  const menhPalace = palaces[menhChiIndex];
  const quanPalace = palaces.find((p) => p.palaceName === "Quan Lộc")!;
  const taiPalace = palaces.find((p) => p.palaceName === "Tài Bạch")!;
  const phuThePalace = palaces.find((p) => p.palaceName === "Phu Thê")!;

  const menhChinhNames = menhPalace.chinhTinh.map((s) => s.name).join(" - ") || "Vô Chính Diệu";
  const displayName = input.name.trim() || (isMale ? "Đương số Nam" : "Đương số Nữ");
  const canLuong = calculateCanLuong(yearCanIndex, yearChiIndex, lunarDate.month, lunarDate.day, safeHour);

  const strengths: string[] = [
    `Bản mệnh ${personalProfile.napAm} (${elementLabel(personalProfile.element)}), ${cucInfo.name} (${cucMenhRelation}) — ${amDuongLabel} đi ${isThuan ? "thuận lý" : "nghịch lý"}.`,
    `Cung Mệnh an tại ${menhPalace.chiName} (${menhChinhNames}), Lai nhân cung tại ${laiNhanCung}, Cân lượng xương: ${canLuong}.`,
    `Tam hợp Mệnh (${menhPalace.chiName}) - Tài Bạch (${taiPalace.chiName}) - Quan Lộc (${quanPalace.chiName}) tạo trục phát triển công danh & tài chính.`
  ];

  const cautions: string[] = [
    `Lưu ý hai cung gặp Tuần (${CHI[tuanPair[0]]}-${CHI[tuanPair[1]]}) và Triệt (${CHI[trietPair[0]]}-${CHI[trietPair[1]]}): cần kiên trì ở giai đoạn khởi đầu.`,
    `Hóa Kỵ đóng tại cung ${tuHoaSummary[3]?.palace || "—"} (${tuHoaSummary[3]?.star}): đây là nơi dễ phát sinh trăn trở hoặc thử thách cần khéo léo tiết chế.`
  ];

  return {
    displayName,
    gender: input.gender,
    amDuongLabel,
    isThuan,
    solarDate: { day: solarDate.day, month: solarDate.month, year: solarDate.year },
    lunarDate: { day: lunarDate.day, month: lunarDate.month, year: lunarDate.year, isLeapMonth: lunarDate.isLeapMonth },
    hourChiIndex: safeHour,
    hourLabel: birthHourFortune.hourChi,
    hourRange: birthHourFortune.hourRange,
    yearCanChi: personalProfile.canChi,
    monthCanChi: fourPillars.monthPillar.canChi,
    dayCanChi: fourPillars.dayPillar.canChi,
    hourCanChi: birthHourFortune.hourCanChi,
    viewYear,
    viewYearCanChi,
    lunarAge,
    napAmMenh: personalProfile.napAm,
    menhElement: personalProfile.element,
    cucNumber: cucInfo.num,
    cucElement,
    cucName: cucInfo.name,
    cucMenhRelation,
    canLuong,
    laiNhanCung,
    menhChiIndex,
    thanChiIndex,
    thanPalaceName: palaces[thanChiIndex].palaceName,
    chuMenh: CHU_MENH_BY_CHI[yearChiIndex],
    chuThan: CHU_THAN_BY_CHI[yearChiIndex],
    tuanPair,
    trietPair,
    tuHoaSummary,
    palaces,
    overallTitle: `Lá Số Tử Vi: ${displayName} (${personalProfile.canChi}) • Mệnh ${menhChinhNames}`,
    overallSummary: `${displayName} sinh ngày ${solarDate.day}/${solarDate.month}/${solarDate.year} Dương lịch (tức ${lunarDate.day}/${lunarDate.month}/${lunarDate.year} Âm lịch, giờ ${birthHourFortune.hourChi}). Mệnh ${personalProfile.napAm}, ${cucInfo.name} (${cucMenhRelation}), Thân cư ${palaces[thanChiIndex].palaceName}, Cân lượng ${canLuong}. Cung Phu Thê tại ${phuThePalace.chiName} (${phuThePalace.chinhTinh.map((s) => s.name).join(", ") || "Vô Chính Diệu"}).`,
    strengths,
    cautions
  };
}

export function buildBuiltinTuViDeepAnalysis(chart: TuViChartResult): TuViDeepAnalysis {
  const menh = chart.palaces[chart.menhChiIndex];
  const than = chart.palaces[chart.thanChiIndex];
  const quan = chart.palaces.find((p) => p.palaceName === "Quan Lộc")!;
  const tai = chart.palaces.find((p) => p.palaceName === "Tài Bạch")!;
  const dien = chart.palaces.find((p) => p.palaceName === "Điền Trạch")!;
  const phuThe = chart.palaces.find((p) => p.palaceName === "Phu Thê")!;
  const tuTuc = chart.palaces.find((p) => p.palaceName === "Tử Tức")!;
  const phucDuc = chart.palaces.find((p) => p.palaceName === "Phúc Đức")!;
  const phuMau = chart.palaces.find((p) => p.palaceName === "Phụ Mẫu")!;
  const tatAch = chart.palaces.find((p) => p.palaceName === "Tật Ách")!;
  const thienDi = chart.palaces.find((p) => p.palaceName === "Thiên Di")!;

  const activeDaiVan =
    chart.palaces.find((p) => chart.lunarAge >= p.daiVanStart && chart.lunarAge <= p.daiVanStart + 9) || menh;
  const luuNienMenh =
    chart.palaces.find((p) => p.luuNienPalaceShort === "LN.MỆNH") || menh;

  const formatStars = (p: TuViPalace) =>
    p.chinhTinh.map((s) => `${s.name} (${s.brightness || "B"}${s.tuHoaTag ? `, ${s.tuHoaTag}` : ""})`).join(", ") ||
    "Vô Chính Diệu";

  const tamHopCats = [menh, tai, quan, thienDi]
    .flatMap((p) => p.catTinh.filter((s) => s.isBold && !s.isLuu).map((s) => `${s.name} (${p.palaceName})`))
    .slice(0, 6);
  const tamHopSats = [menh, tai, quan, thienDi]
    .flatMap((p) => p.satTinh.filter((s) => s.isBold && !s.isLuu).map((s) => `${s.name} (${p.palaceName})`))
    .slice(0, 6);
  const luuNienStars = [...luuNienMenh.catTinh, ...luuNienMenh.satTinh]
    .filter((s) => s.isLuu)
    .map((s) => s.name);

  return {
    headline: `Luận Giải Toàn Diện 8 Chương Lá Số ${chart.displayName} (${chart.yearCanChi})`,
    executiveSummary: chart.overallSummary,
    aspects: [
      {
        id: "menh_than",
        title: "1. Cục Diện Mệnh – Thân, Lai Nhân Cung & Khí Chất Cốt Lõi",
        badge: `${chart.cucName} • ${menh.score}/100`,
        icon: "👑",
        summary: `Cung Mệnh tại ${menh.chiName} có ${formatStars(menh)}; Thân cư ${than.palaceName} (${than.chiName}), Lai nhân cung tại ${chart.laiNhanCung}. ${chart.cucMenhRelation}.`,
        details: [
          ...menh.keyHighlights.slice(0, 3),
          `Chủ Mệnh: ${chart.chuMenh} • Chủ Thân: ${chart.chuThan} • Vòng Tràng Sinh tại Mệnh: ${menh.trangSinh}.`
        ],
        advice: menh.advice
      },
      {
        id: "tam_phuong_cach_cuc",
        title: "2. Tam Phương Tứ Chính (Mệnh – Tài – Quan – Di) & Cách Cục",
        badge: `Trục ${menh.chiName}-${tai.chiName}-${quan.chiName}`,
        icon: "🧭",
        summary: `Trục Tam hợp Mệnh (${menh.chiName}) – Tài Bạch (${tai.chiName}) – Quan Lộc (${quan.chiName}) cùng cung xung chiếu Thiên Di (${thienDi.chiName}: ${formatStars(thienDi)}) định hình năng lực phát triển ngoài xã hội.`,
        details: [
          `Cát tinh trợ lực trên trục Tam Phương Tứ Chính: ${tamHopCats.length ? tamHopCats.join(", ") : "Phụ tinh trung hòa"}.`,
          `Sát tinh cần lưu ý rèn bản lĩnh: ${tamHopSats.length ? tamHopSats.join(", ") : "Ít sát tinh lớn chiếu trục chính"}.`,
          `Cung Thiên Di (${thienDi.chiName}) đạt ${thienDi.score}/100: ${thienDi.interpretation}`
        ],
        advice: thienDi.advice
      },
      {
        id: "quan_loc",
        title: "3. Công Danh, Sự Nghiệp & Hướng Phát Triển (Cung Quan Lộc)",
        badge: `Quan Lộc (${quan.chiName}) • ${quan.score}/100`,
        icon: "💼",
        summary: `Cung Quan Lộc tại ${quan.chiName} có ${formatStars(quan)}. ${quan.interpretation}`,
        details: quan.keyHighlights.slice(0, 4),
        advice: quan.advice
      },
      {
        id: "tai_bach_dien_trach",
        title: "4. Tiền Tài, Tích Lũy & Điền Sản (Tài Bạch & Điền Trạch)",
        badge: `Tài ${tai.score} • Điền ${dien.score}`,
        icon: "🪙",
        summary: `Tài Bạch tại ${tai.chiName} có ${formatStars(tai)}; Điền Trạch tại ${dien.chiName} có ${formatStars(dien)} (Tràng Sinh: ${dien.trangSinh}).`,
        details: [
          ...tai.keyHighlights.slice(0, 2),
          `Cung Điền Trạch (${dien.chiName} • ${dien.score}/100): ${dien.interpretation}`,
          ...dien.keyHighlights.slice(0, 1)
        ],
        advice: tai.advice
      },
      {
        id: "phu_the_tu_tuc",
        title: "5. Tình Duyên, Hôn Nhân & Con Cái (Phu Thê & Tử Tức)",
        badge: `Phu Thê (${phuThe.chiName}) • ${phuThe.score}/100`,
        icon: "💕",
        summary: `Cung Phu Thê tại ${phuThe.chiName} có ${formatStars(phuThe)}; Cung Tử Tức tại ${tuTuc.chiName} có ${formatStars(tuTuc)}.`,
        details: [
          ...phuThe.keyHighlights.slice(0, 2),
          `Cung Tử Tức (${tuTuc.chiName} • ${tuTuc.score}/100): ${tuTuc.interpretation}`,
          ...tuTuc.keyHighlights.slice(0, 1)
        ],
        advice: phuThe.advice
      },
      {
        id: "phuc_phu_tat",
        title: "6. Phúc Đức, Gia Đạo & Sức Khỏe (Phúc • Phụ Mẫu • Tật Ách)",
        badge: `Phúc ${phucDuc.score} • Tật ${tatAch.score}`,
        icon: "🪷",
        summary: `Phúc Đức (${phucDuc.chiName}: ${formatStars(phucDuc)}) là nền tảng tinh thần; Phụ Mẫu (${phuMau.chiName}: ${formatStars(phuMau)}) và Tật Ách (${tatAch.chiName}: ${formatStars(tatAch)}).`,
        details: [
          ...phucDuc.keyHighlights.slice(0, 2),
          `Cung Phụ Mẫu (${phuMau.chiName}): ${phuMau.interpretation}`,
          `Cung Tật Ách (${tatAch.chiName}): ${tatAch.advice}`
        ],
        advice: phucDuc.advice
      },
      {
        id: "tu_hoa_tuan_triet",
        title: "7. Tứ Hóa Phi Tinh, Tuần/Triệt & Cân Lượng Xương",
        badge: `Cân lượng ${chart.canLuong}`,
        icon: "⚡",
        summary: `Tứ Hóa bản mệnh phân bổ năng lượng cát hung, kết hợp Tuần (${CHI[chart.tuanPair[0]]}–${CHI[chart.tuanPair[1]]}), Triệt (${CHI[chart.trietPair[0]]}–${CHI[chart.trietPair[1]]}) và Cân lượng ${chart.canLuong}.`,
        details: [
          ...chart.tuHoaSummary.map((th) => `${th.hoa} nhập cung ${th.palace} (sao ${th.star}).`),
          `Cân lượng xương ${chart.canLuong} (Quỷ Cốc Toán Mệnh) • Lai nhân cung tại ${chart.laiNhanCung}.`
        ],
        advice: "Phát huy cung có Hóa Lộc/Quyền/Khoa làm đòn bẩy và giữ sự tỉnh táo, thận trọng tại cung có Hóa Kỵ."
      },
      {
        id: "dai_van_luu_nien",
        title: `8. Đại Vận (${activeDaiVan.daiVanRange} tuổi) & Lưu Niên ${chart.viewYear} (${chart.viewYearCanChi})`,
        badge: `Đại vận ${activeDaiVan.palaceName}`,
        icon: "⏳",
        summary: `Ở tuổi ${chart.lunarAge} âm lịch (năm ${chart.viewYear} ${chart.viewYearCanChi}), đương số đi qua Đại vận ${activeDaiVan.daiVanRange} tuổi tại cung ${activeDaiVan.palaceName} (${activeDaiVan.chiName}) và Tiểu hạn năm tại cung ${luuNienMenh.palaceName} (${luuNienMenh.chiName}).`,
        details: [
          `Đại vận ${activeDaiVan.daiVanRange} tuổi tại ${activeDaiVan.palaceName}: ${formatStars(activeDaiVan)} (điểm ${activeDaiVan.score}/100).`,
          `Lưu Niên Tiểu Hạn năm ${chart.viewYear} (LN.Mệnh) rơi vào cung ${luuNienMenh.palaceName} (${luuNienMenh.chiName}): ${formatStars(luuNienMenh)}.`,
          `Sao Lưu Niên hội tại cung Tiểu Hạn: ${luuNienStars.length ? luuNienStars.join(", ") : "Nhẹ nhàng, ít biến động mạnh"}.`,
          ...activeDaiVan.keyHighlights.slice(0, 1)
        ],
        advice: activeDaiVan.advice
      }
    ]
  };
}
