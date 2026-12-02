import { FiveElement, FIVE_ELEMENT_META, DetailedBirthFortune, UserBirthProfile, elementGenerates, elementLabel, elementOvercomes, getDetailedBirthFortune, isBreak, isCanClash, isCanHarmony, isClash, isHarm, isPunish, isSixHarmony, isTripleHarmony } from "./lunarAlmanac";

export interface LovePersonInput {
  name: string;
  gender: "male" | "female";
  day: number;
  month: number;
  year: number;
  birthHour: number; // 0..11, -1 nếu chưa rõ giờ
  isLunar: boolean;
}

export type CompatibilityStatus = "excellent" | "good" | "neutral" | "caution";

export interface LoveDimensionResult {
  id: string;
  title: string;
  icon: string;
  score: number;
  maxScore: number;
  status: CompatibilityStatus;
  badge: string;
  summary: string;
  details: string[];
  advice: string;
}

export interface LovePersonSummary extends DetailedBirthFortune {
  displayName: string;
}

export interface LoveCompatibilityResult {
  person1: LovePersonSummary;
  person2: LovePersonSummary;
  totalScore: number;
  verdictTitle: string;
  verdictBadge: string;
  summary: string;
  dimensions: LoveDimensionResult[];
  complementaryElements: string[];
  fengShuiAdvice: string[];
}

export interface DeepLoveAspect {
  id: string;
  title: string;
  badge: string;
  icon: string;
  summary: string;
  details: string[];
  advice: string;
}

export interface DeepLoveAiAnalysis {
  headline: string;
  compatibilityScore: number;
  executiveSummary: string;
  aspects: DeepLoveAspect[];
}

// Bảng Bát Trạch Cung Phi (Càn, Khảm, Cấn, Chấn, Tốn, Ly, Khôn, Đoài)
const CUNG_KEYS = ["Càn", "Khảm", "Cấn", "Chấn", "Tốn", "Ly", "Khôn", "Đoài"] as const;
type CungKey = (typeof CUNG_KEYS)[number];

interface BatTrachMatch {
  name: "Sinh Khí" | "Thiên Y" | "Diên Niên" | "Phục Vị" | "Tuyệt Mệnh" | "Ngũ Quỷ" | "Lục Sát" | "Họa Hại";
  type: "good" | "bad";
  score: number;
  meaning: string;
}

const BAT_TRACH_INFO: Record<BatTrachMatch["name"], Omit<BatTrachMatch, "name">> = {
  "Sinh Khí": {
    type: "good",
    score: 20,
    meaning: "Đại cát trong hôn nhân: vượng tài lộc, thăng tiến sự nghiệp, gia đạo hưng thịnh."
  },
  "Diên Niên": {
    type: "good",
    score: 19,
    meaning: "Rất tốt cho vợ chồng (Phúc Đức): tình cảm gắn bó bền chặt, hòa thuận, con cái hiếu thảo."
  },
  "Thiên Y": {
    type: "good",
    score: 18,
    meaning: "Cát lợi về sức khỏe, bình an, vợ chồng nâng đỡ nhau vượt qua sóng gió."
  },
  "Phục Vị": {
    type: "good",
    score: 15,
    meaning: "Bình ổn, nhẹ nhàng, hợp sự đồng hành bền bỉ và hỗ trợ tinh thần."
  },
  "Họa Hại": {
    type: "bad",
    score: 9,
    meaning: "Dễ phát sinh bất đồng nhỏ trong lời nói, cần nhường nhịn và chọn hướng nhà cát lợi để hóa giải."
  },
  "Lục Sát": {
    type: "bad",
    score: 8,
    meaning: "Tình cảm dễ chịu tác động từ bên ngoài hoặc hiểu lầm, cần minh bạch và giữ vững niềm tin."
  },
  "Ngũ Quỷ": {
    type: "bad",
    score: 6,
    meaning: "Dễ nóng nảy, khắc khẩu nếu không tiết chế cái tôi; nên dung hòa bằng Ngũ Hành và không gian sống."
  },
  "Tuyệt Mệnh": {
    type: "bad",
    score: 5,
    meaning: "Xung khắc mạnh theo Cung Phi Bát Trạch, cần chú ý hóa giải phong thủy (hướng bếp, hướng phòng ngủ, màu sắc) và lấy chữ Nhẫn làm đầu."
  }
};

// Ma trận Bát Du Niên chuẩn (hàng = Cung 1, cột = Cung 2)
const BAT_DU_NIEN_MATRIX: Record<CungKey, Record<CungKey, BatTrachMatch["name"]>> = {
  "Càn": {
    "Càn": "Phục Vị", "Khảm": "Lục Sát", "Cấn": "Thiên Y", "Chấn": "Ngũ Quỷ",
    "Tốn": "Họa Hại", "Ly": "Tuyệt Mệnh", "Khôn": "Diên Niên", "Đoài": "Sinh Khí"
  },
  "Khảm": {
    "Càn": "Lục Sát", "Khảm": "Phục Vị", "Cấn": "Ngũ Quỷ", "Chấn": "Thiên Y",
    "Tốn": "Sinh Khí", "Ly": "Diên Niên", "Khôn": "Tuyệt Mệnh", "Đoài": "Họa Hại"
  },
  "Cấn": {
    "Càn": "Thiên Y", "Khảm": "Ngũ Quỷ", "Cấn": "Phục Vị", "Chấn": "Lục Sát",
    "Tốn": "Tuyệt Mệnh", "Ly": "Họa Hại", "Khôn": "Sinh Khí", "Đoài": "Diên Niên"
  },
  "Chấn": {
    "Càn": "Ngũ Quỷ", "Khảm": "Thiên Y", "Cấn": "Lục Sát", "Chấn": "Phục Vị",
    "Tốn": "Diên Niên", "Ly": "Sinh Khí", "Khôn": "Họa Hại", "Đoài": "Tuyệt Mệnh"
  },
  "Tốn": {
    "Càn": "Họa Hại", "Khảm": "Sinh Khí", "Cấn": "Tuyệt Mệnh", "Chấn": "Diên Niên",
    "Tốn": "Phục Vị", "Ly": "Thiên Y", "Khôn": "Ngũ Quỷ", "Đoài": "Lục Sát"
  },
  "Ly": {
    "Càn": "Tuyệt Mệnh", "Khảm": "Diên Niên", "Cấn": "Họa Hại", "Chấn": "Sinh Khí",
    "Tốn": "Thiên Y", "Ly": "Phục Vị", "Khôn": "Lục Sát", "Đoài": "Ngũ Quỷ"
  },
  "Khôn": {
    "Càn": "Diên Niên", "Khảm": "Tuyệt Mệnh", "Cấn": "Sinh Khí", "Chấn": "Họa Hại",
    "Tốn": "Ngũ Quỷ", "Ly": "Lục Sát", "Khôn": "Phục Vị", "Đoài": "Thiên Y"
  },
  "Đoài": {
    "Càn": "Sinh Khí", "Khảm": "Họa Hại", "Cấn": "Diên Niên", "Chấn": "Tuyệt Mệnh",
    "Tốn": "Lục Sát", "Ly": "Ngũ Quỷ", "Khôn": "Thiên Y", "Đoài": "Phục Vị"
  }
};

function extractCungKey(cungFull: string): CungKey {
  for (const key of CUNG_KEYS) {
    if (cungFull.includes(key)) return key;
  }
  return "Càn";
}

function evaluateMenhNapAm(p1: LovePersonSummary, p2: LovePersonSummary): LoveDimensionResult {
  const el1 = p1.personalProfile.element;
  const el2 = p2.personalProfile.element;
  const label1 = `${FIVE_ELEMENT_META[el1].emoji} ${elementLabel(el1)} (${p1.personalProfile.napAm})`;
  const label2 = `${FIVE_ELEMENT_META[el2].emoji} ${elementLabel(el2)} (${p2.personalProfile.napAm})`;

  let score = 14;
  let status: CompatibilityStatus = "good";
  let badge = "Bình Hòa";
  let summary = "";
  let advice = "";

  if (elementGenerates(el1, el2) || elementGenerates(el2, el1)) {
    score = 20;
    status = "excellent";
    badge = "Tương Sinh";
    const giver = elementGenerates(el1, el2) ? p1.displayName : p2.displayName;
    const receiver = elementGenerates(el1, el2) ? p2.displayName : p1.displayName;
    summary = `Bản mệnh ${giver} tương sinh cho ${receiver}, tạo nền tảng nâng đỡ tự nhiên và bền vững.`;
    advice = "Hai bạn có sự bồi đắp tự nhiên về năng lượng. Hãy trân trọng sự hy sinh thầm lặng của đối phương.";
  } else if (el1 === el2) {
    score = 16;
    status = "good";
    badge = "Đồng Hành (Lưỡng Mệnh)";
    summary = `Cả hai cùng thuộc hành ${elementLabel(el1)}, dễ đồng cảm về tư duy, nhịp sống và giá trị cốt lõi.`;
    advice = "Khi có chung tần số, hãy tạo thêm không gian mới mẻ để tránh lặp lại hoặc cùng nóng nảy một lúc.";
  } else if (elementOvercomes(el1, el2) || elementOvercomes(el2, el1)) {
    score = 8;
    status = "caution";
    badge = "Tương Khắc";
    const stronger = elementOvercomes(el1, el2) ? p1.displayName : p2.displayName;
    const weaker = elementOvercomes(el1, el2) ? p2.displayName : p1.displayName;
    summary = `Mệnh của ${stronger} khắc nhẹ mệnh ${weaker}, dễ xảy ra khác biệt quan điểm nếu thiếu lắng nghe.`;
    advice = "Nên dùng hành trung gian (hành được sinh bởi bên khắc và sinh cho bên bị khắc) trong màu sắc, trang phục hoặc nội thất để dung hòa.";
  } else {
    score = 14;
    status = "neutral";
    badge = "Bình Hòa";
    summary = "Hai bản mệnh không sinh không khắc trực tiếp, mối quan hệ phát triển phụ thuộc nhiều vào sự vun đắp thực tế.";
    advice = "Chủ động giao tiếp rõ ràng và đặt mục tiêu chung sẽ giúp tình cảm tiến triển vững chắc.";
  }

  return {
    id: "nap_am",
    title: "1. Ngũ Hành Bản Mệnh (Nạp Âm)",
    icon: "🔥",
    score,
    maxScore: 20,
    status,
    badge,
    summary,
    details: [
      `${p1.displayName}: ${label1}`,
      `${p2.displayName}: ${label2}`
    ],
    advice
  };
}

function evaluateCanChiYear(p1: LovePersonSummary, p2: LovePersonSummary): LoveDimensionResult {
  const y1 = p1.personalProfile;
  const y2 = p2.personalProfile;
  const canHarm = isCanHarmony(y1.canIndex, y2.canIndex);
  const canClash = isCanClash(y1.canIndex, y2.canIndex);
  const chiSix = isSixHarmony(y1.chiIndex, y2.chiIndex);
  const chiTri = isTripleHarmony(y1.chiIndex, y2.chiIndex);
  const chiClash = isClash(y1.chiIndex, y2.chiIndex);
  const chiHarm = isHarm(y1.chiIndex, y2.chiIndex);
  const chiPunish = isPunish(y1.chiIndex, y2.chiIndex);
  const chiBreak = isBreak(y1.chiIndex, y2.chiIndex);

  let score = 13;
  const notes: string[] = [
    `${p1.displayName}: Tuổi ${y1.canChi} (${y1.zodiacAnimal})`,
    `${p2.displayName}: Tuổi ${y2.canChi} (${y2.zodiacAnimal})`
  ];

  if (canHarm) {
    score += 4;
    notes.push("Thiên Can tương hợp: tư duy và định hướng tương lai dễ thống nhất.");
  } else if (canClash) {
    score -= 3;
    notes.push("Thiên Can tương xung: đôi lúc bất đồng trong cách ra quyết định.");
  }

  if (chiSix) {
    score += 5;
    notes.push("Địa Chi Lục Hợp: duyên phận gắn kết sâu sắc, dễ thấu hiểu nhau.");
  } else if (chiTri) {
    score += 4;
    notes.push("Địa Chi Tam Hợp: đồng điệu về lối sống, dễ hỗ trợ nhau phát triển.");
  } else if (chiClash) {
    score -= 5;
    notes.push("Địa Chi Lục Xung: dễ xảy ra va chạm quan điểm nếu cả hai cùng cứng rắn.");
  } else if (chiHarm) {
    score -= 3;
    notes.push("Địa Chi Lục Hại: dễ có hiểu lầm nhỏ tích tụ nếu không chia sẻ kịp thời.");
  } else if (chiPunish || chiBreak) {
    score -= 2;
    notes.push("Địa Chi Hình/Phá nhẹ: cần tiết chế cái tôi khi tranh luận.");
  } else {
    notes.push("Địa Chi bình hòa: không phạm xung khắc lớn.");
  }

  score = Math.max(4, Math.min(20, score));
  const status: CompatibilityStatus =
    score >= 17 ? "excellent" : score >= 13 ? "good" : score >= 9 ? "neutral" : "caution";
  const badge =
    chiSix ? "Lục Hợp" : chiTri ? "Tam Hợp" : chiClash ? "Lục Xung" : chiHarm ? "Lục Hại" : canHarm ? "Can Hợp" : "Bình Hòa";

  return {
    id: "can_chi",
    title: "2. Tuổi Can Chi & Con Giáp",
    icon: "🐉",
    score,
    maxScore: 20,
    status,
    badge,
    summary:
      score >= 17
        ? "Tuổi của hai bạn nằm trong cặp hợp tự nhiên, rất thuận lợi cho tình yêu lâu dài và hôn nhân."
        : score >= 12
        ? "Can Chi hài hòa, có nền tảng ổn định để cùng nhau xây dựng mối quan hệ bền vững."
        : "Tuổi có điểm xung khắc nhẹ theo truyền thống, nhưng hoàn toàn có thể hóa giải bằng sự thấu hiểu và tôn trọng.",
    details: notes,
    advice:
      chiClash || chiHarm
        ? "Khi mâu thuẫn xảy ra, một người nên chủ động hạ nhiệt trước để tránh tranh cãi kéo dài."
        : "Duy trì thói quen trò chuyện cởi mở giúp phát huy tối đa điểm hợp tuổi."
  };
}

function evaluateCungPhi(p1: LovePersonSummary, p2: LovePersonSummary): LoveDimensionResult {
  const c1 = extractCungKey(p1.cungPhi);
  const c2 = extractCungKey(p2.cungPhi);
  const matchName = BAT_DU_NIEN_MATRIX[c1][c2];
  const info = BAT_TRACH_INFO[matchName];

  const status: CompatibilityStatus =
    info.score >= 18 ? "excellent" : info.score >= 14 ? "good" : info.score >= 9 ? "neutral" : "caution";

  return {
    id: "cung_phi",
    title: "3. Cung Phi Bát Trạch (Hôn Nhân)",
    icon: "🧭",
    score: info.score,
    maxScore: 20,
    status,
    badge: matchName,
    summary: `${p1.cungPhi} kết hợp ${p2.cungPhi} tạo thành cung ${matchName}. ${info.meaning}`,
    details: [
      `${p1.displayName}: ${p1.cungPhi} (${p1.cungPhiGroup})`,
      `${p2.displayName}: ${p2.cungPhi} (${p2.cungPhiGroup})`,
      `Kết quả Bát Du Niên: ${matchName} (${info.type === "good" ? "Cát" : "Cần hóa giải"})`
    ],
    advice:
      info.type === "good"
        ? "Cung Phi rất thuận cho việc cưới hỏi, chọn hướng nhà và bố trí phòng ngủ vợ chồng."
        : "Trong phong thủy Bát Trạch, có thể hóa giải bằng cách đặt hướng bếp theo cung tốt (Sinh Khí/Thiên Y) của gia chủ."
  };
}

function evaluateFourPillars(p1: LovePersonSummary, p2: LovePersonSummary): LoveDimensionResult {
  const d1 = p1.fourPillars.dayPillar;
  const d2 = p2.fourPillars.dayPillar;
  const h1 = p1.fourPillars.hourPillar;
  const h2 = p2.fourPillars.hourPillar;

  let score = 12;
  const details: string[] = [
    `Trụ Ngày (Nhật Chủ & Cung Phu Thê): ${p1.displayName} (${d1.canChi}) — ${p2.displayName} (${d2.canChi})`
  ];

  // So sánh Nhật Chủ (Can Ngày)
  if (isCanHarmony(d1.canIndex, d2.canIndex)) {
    score += 4;
    details.push("Nhật Chủ Thiên Can Hợp: tâm hồn gắn bó tự nhiên, dễ nhường nhịn nhau.");
  } else if (elementGenerates(d1.canElement, d2.canElement) || elementGenerates(d2.canElement, d1.canElement)) {
    score += 3;
    details.push("Nhật Chủ Tương Sinh: một người là chỗ dựa tinh thần vững chắc cho người còn lại.");
  } else if (isCanClash(d1.canIndex, d2.canIndex)) {
    score -= 2;
    details.push("Nhật Chủ có nét đối lập: cá tính mạnh, cần học cách thỏa hiệp trong sinh hoạt chung.");
  }

  // So sánh Chi Ngày (Cung Phu Thê)
  if (isSixHarmony(d1.chiIndex, d2.chiIndex) || isTripleHarmony(d1.chiIndex, d2.chiIndex)) {
    score += 3;
    details.push("Cung Phu Thê (Chi Ngày) Hợp: đời sống vợ chồng ấm áp, đồng điệu về cảm xúc.");
  } else if (isClash(d1.chiIndex, d2.chiIndex)) {
    score -= 2;
    details.push("Cung Phu Thê có xung nhẹ: cần chú ý cách giao tiếp trong chuyện gia đình.");
  }

  // So sánh Trụ Giờ (Hậu vận & Con cái)
  if (p1.birthHourFortune.hasBirthHour && p2.birthHourFortune.hasBirthHour && h1 && h2) {
    details.push(`Trụ Giờ (Hậu vận): ${p1.displayName} (${h1.canChi}) — ${p2.displayName} (${h2.canChi})`);
    if (isSixHarmony(h1.chiIndex, h2.chiIndex) || isTripleHarmony(h1.chiIndex, h2.chiIndex) || isCanHarmony(h1.canIndex, h2.canIndex)) {
      score += 2;
      details.push("Trụ Giờ tương hợp: càng về hậu vận càng gắn bó, thuận đường con cái.");
    }
  } else {
    details.push("Lưu ý: Một hoặc cả hai chưa nhập giờ sinh chính xác nên Trụ Giờ chỉ mang tính tham khảo.");
  }

  score = Math.max(5, Math.min(20, score));
  const status: CompatibilityStatus =
    score >= 17 ? "excellent" : score >= 13 ? "good" : score >= 9 ? "neutral" : "caution";

  return {
    id: "bat_tu",
    title: "4. Tứ Trụ Bát Tự (Ngày & Giờ Sinh)",
    icon: "📜",
    score,
    maxScore: 20,
    status,
    badge: score >= 16 ? "Nhật Chủ Hài Hòa" : score >= 12 ? "Ổn Định" : "Cần Bù Trừ",
    summary:
      score >= 16
        ? "Trụ Ngày và Trụ Giờ cho thấy sự kết nối sâu sắc ở cả tính cách cốt lõi lẫn hậu vận."
        : "Tứ trụ hai người có nét bổ sung cho nhau; hiểu rõ nhịp sinh hoạt của đối phương sẽ giúp bền lâu.",
    details,
    advice: "Trụ Ngày phản ánh đời sống hôn nhân thực tế — sự quan tâm đều đặn mỗi ngày quan trọng hơn những lời hứa lớn."
  };
}

function evaluateWesternZodiac(p1: LovePersonSummary, p2: LovePersonSummary): LoveDimensionResult {
  const z1 = p1.westernZodiac;
  const z2 = p2.westernZodiac;

  const compatPairs: Record<string, string[]> = {
    "Lửa": ["Lửa", "Khí"],
    "Khí": ["Khí", "Lửa"],
    "Đất": ["Đất", "Nước"],
    "Nước": ["Nước", "Đất"]
  };

  const isSame = z1.name === z2.name;
  const isNaturalMatch = compatPairs[z1.element]?.includes(z2.element) ?? false;
  const score = isSame ? 8 : isNaturalMatch ? 10 : 6;
  const status: CompatibilityStatus = score >= 9 ? "excellent" : score >= 8 ? "good" : "neutral";

  return {
    id: "western_zodiac",
    title: "5. Cung Hoàng Đạo",
    icon: "✨",
    score,
    maxScore: 10,
    status,
    badge: isNaturalMatch ? `Hợp Nguyên Tố (${z1.element} - ${z2.element})` : `Bù Trừ (${z1.element} - ${z2.element})`,
    summary: isNaturalMatch
      ? `${z1.name} (${z1.element}) và ${z2.name} (${z2.element}) dễ bắt nhịp cảm xúc và chia sẻ năng lượng tích cực.`
      : `${z1.name} và ${z2.name} mang sắc thái tính cách khác biệt, giúp hai bạn mở rộng góc nhìn khi ở bên nhau.`,
    details: [
      `${p1.displayName}: ${z1.symbol} ${z1.name} (Nguyên tố ${z1.element})`,
      `${p2.displayName}: ${z2.symbol} ${z2.name} (Nguyên tố ${z2.element})`
    ],
    advice: "Tôn trọng nhịp cảm xúc riêng của mỗi cung giúp tình yêu luôn giữ được sự mới mẻ."
  };
}

function evaluateNumerology(p1: LovePersonSummary, p2: LovePersonSummary): LoveDimensionResult {
  const n1 = p1.numerology.lifePathNumber;
  const n2 = p2.numerology.lifePathNumber;
  const diff = Math.abs(n1 - n2);

  let score = 7;
  let badge = "Cân Bằng";
  if (n1 === n2) {
    score = 9;
    badge = "Đồng Điệu Số";
  } else if (
    (n1 === 2 || n1 === 6 || n1 === 9) && (n2 === 2 || n2 === 6 || n2 === 9)
  ) {
    score = 10;
    badge = "Tần Số Yêu Thương";
  } else if (diff <= 2 || n1 + n2 === 10 || n1 + n2 === 11) {
    score = 9;
    badge = "Hỗ Trợ Tốt";
  } else {
    score = 7;
    badge = "Đa Sắc Thái";
  }

  return {
    id: "numerology",
    title: "6. Thần Số Học (Số Chủ Đạo)",
    icon: "🔢",
    score,
    maxScore: 10,
    status: score >= 9 ? "excellent" : "good",
    badge,
    summary: `Số Chủ Đạo ${n1} và ${n2} tạo nên sự kết hợp ${score >= 9 ? "hài hòa về mục tiêu sống và cách thể hiện tình cảm" : "bổ sung nhiều trải nghiệm thú vị cho cả hai"}.`,
    details: [
      `${p1.displayName}: Số ${n1} (${p1.numerology.title})`,
      `${p2.displayName}: Số ${n2} (${p2.numerology.title})`
    ],
    advice: "Cùng thống nhất kế hoạch tài chính và định hướng tương lai sẽ giúp cặp số này phát huy sức mạnh."
  };
}

function computeComplementaryElements(p1: LovePersonSummary, p2: LovePersonSummary): string[] {
  const results: string[] = [];
  const counts1 = p1.fourPillars.elementCounts;
  const counts2 = p2.fourPillars.elementCounts;

  (Object.keys(counts1) as FiveElement[]).forEach((el) => {
    const label = `${FIVE_ELEMENT_META[el].emoji} ${elementLabel(el)}`;
    if (counts1[el] === 0 && counts2[el] >= 1) {
      results.push(`${p2.displayName} bổ sung hành ${label} đang khuyết cho ${p1.displayName}.`);
    }
    if (counts2[el] === 0 && counts1[el] >= 1) {
      results.push(`${p1.displayName} bổ sung hành ${label} đang khuyết cho ${p2.displayName}.`);
    }
  });

  // Kiểm tra Hỷ Dụng Thần tương trợ giữa 2 lá số
  const hy1 = p1.fourPillars.hyDungThan;
  const dom2 = p2.fourPillars.dominantElements;
  const matchedFor1 = hy1.filter((el) => dom2.includes(el));
  if (matchedFor1.length > 0) {
    results.push(
      `Hỷ Dụng Thần tương trợ: ${p2.displayName} vượng hành ${matchedFor1.map((e) => elementLabel(e)).join(", ")}, đúng vào Dụng Thần giúp cân bằng bản mệnh cho ${p1.displayName}.`
    );
  }

  const hy2 = p2.fourPillars.hyDungThan;
  const dom1 = p1.fourPillars.dominantElements;
  const matchedFor2 = hy2.filter((el) => dom1.includes(el));
  if (matchedFor2.length > 0) {
    results.push(
      `Hỷ Dụng Thần tương trợ: ${p1.displayName} vượng hành ${matchedFor2.map((e) => elementLabel(e)).join(", ")}, tiếp thêm vận khí tốt cho ${p2.displayName}.`
    );
  }

  if (results.length === 0) {
    results.push("Cả hai lá số đều có sự phân bổ Ngũ Hành tương đối cân bằng, hỗ trợ nhau ổn định.");
  }
  return results;
}

const NHAT_CHU_TRAITS: Record<string, { style: string; loveStyle: string; watchOut: string }> = {
  "Giáp": {
    style: "trực tính, có chí tiến thủ, thích che chở và đóng vai trò trụ cột",
    loveStyle: "yêu rõ ràng, trách nhiệm cao, muốn đồng hành đường dài",
    watchOut: "đôi khi hơi cứng nhắc và khó nhượng bộ khi tự ái bị chạm vào"
  },
  "Ất": {
    style: "mềm mỏng, khéo léo, giàu thẩm mỹ và thích nghi tốt",
    loveStyle: "tinh tế, quan tâm qua từng hành động nhỏ, cần cảm giác được nâng niu",
    watchOut: "hay suy nghĩ nhiều trong lòng thay vì nói thẳng ngay từ đầu"
  },
  "Bính": {
    style: "nhiệt huyết, cởi mở, lạc quan và lan tỏa năng lượng tích cực",
    loveStyle: "yêu nồng nhiệt, hào phóng, thích tạo bất ngờ và sự ấm áp",
    watchOut: "nóng tính nhất thời, dễ nói nhanh hơn nghĩ lúc căng thẳng"
  },
  "Đinh": {
    style: "sâu sắc, ấm áp, tinh tế và có trực giác rất nhạy",
    loveStyle: "chung thủy, tình cảm bền bỉ, cần sự thấu hiểu về mặt tinh thần",
    watchOut: "dễ nhạy cảm và để bụng lâu nếu cảm thấy bị thờ ơ"
  },
  "Mậu": {
    style: "vững chãi, trọng chữ tín, điềm đạm và đáng tin cậy",
    loveStyle: "chân thành, thực tế, chứng minh tình yêu bằng sự ổn định và chăm lo",
    watchOut: "hơi chậm thay đổi và ít thể hiện lời ngọt ngào"
  },
  "Kỷ": {
    style: "chu đáo, kiên nhẫn, biết vun vén và sống tình nghĩa",
    loveStyle: "âm thầm hy sinh, luôn đặt sự êm ấm của người thương lên trên",
    watchOut: "dễ lo xa và ôm đồm áp lực vào mình"
  },
  "Canh": {
    style: "quyết đoán, nghĩa khí, thẳng thắn và hành động dứt khoát",
    loveStyle: "yêu mãnh liệt, bảo vệ người mình thương hết lòng",
    watchOut: "lời nói đôi lúc hơi sắc bén, thiếu sự mềm mại khi góp ý"
  },
  "Tân": {
    style: "chỉn chu, sắc sảo, có gu riêng và đề cao sự tinh tế",
    loveStyle: "lãng mạn có chọn lọc, cần sự tôn trọng không gian và giá trị cá nhân",
    watchOut: "khá cầu toàn và dễ để ý chi tiết nhỏ khi bất đồng"
  },
  "Nhâm": {
    style: "phóng khoáng, thông minh, linh hoạt và giàu ý tưởng",
    loveStyle: "cởi mở, thích cùng người yêu trải nghiệm và phát triển bản thân",
    watchOut: "cảm xúc thay đổi nhanh, dễ chán sự lặp lại đơn điệu"
  },
  "Quý": {
    style: "nhẹ nhàng, giàu lòng trắc ẩn, sâu lắng và khéo léo",
    loveStyle: "dịu dàng, dễ đồng cảm, gắn bó sâu sắc về mặt tâm hồn",
    watchOut: "dễ bị cảm xúc chi phối và hay do dự trước quyết định lớn"
  }
};

const ELEMENT_COLORS: Record<FiveElement, string> = {
  [FiveElement.KIM]: "trắng, bạc, ánh kim, ghi sáng",
  [FiveElement.MOC]: "xanh lá, xanh ngọc, màu gỗ tự nhiên",
  [FiveElement.THUY]: "xanh dương, xanh navy, đen",
  [FiveElement.HOA]: "đỏ đô, cam đất, hồng ấm, tím nhạt",
  [FiveElement.THO]: "vàng kem, nâu đất, be ấm"
};

const NUMEROLOGY_WORK_STYLE: Record<number, string> = {
  1: "dẫn đầu, tự chủ và dám mở lối riêng",
  2: "hòa giải, kết nối và chăm chút chi tiết",
  3: "sáng tạo, giao tiếp giỏi và tạo cảm hứng",
  4: "kỷ luật, tích lũy bền bỉ và quản lý chắc tay",
  5: "linh hoạt, nắm bắt cơ hội nhanh và thích đổi mới",
  6: "vun vén gia đình, tận tâm và tạo dựng nền tảng ấm êm",
  7: "phân tích sâu, tỉnh táo và đầu tư có chọn lọc",
  8: "tư duy kinh doanh mạnh, quản trị tài chính và mở rộng tài sản",
  9: "tầm nhìn rộng, nhân hậu và giàu uy tín xã hội",
  11: "trực giác sắc bén, truyền cảm hứng và nhạy cảm với cơ hội",
  22: "kiến tạo công trình lớn, kết hợp tầm nhìn với thực thi",
  33: "nâng đỡ cộng đồng, tạo giá trị bền vững và gia đạo nhân hậu"
};

function stripDirectionDetail(dir: string): string {
  return dir.split("(")[0].trim();
}

export function buildDeepLoveChapters(result: LoveCompatibilityResult): DeepLoveAiAnalysis {
  const { person1: p1, person2: p2 } = result;
  const d1 = p1.fourPillars.dayPillar;
  const d2 = p2.fourPillars.dayPillar;
  const h1 = p1.fourPillars.hourPillar;
  const h2 = p2.fourPillars.hourPillar;

  const hy1El = p1.fourPillars.hyDungThan[0] || p1.personalProfile.element;
  const hy2El = p2.fourPillars.hyDungThan[0] || p2.personalProfile.element;
  const hy1Str = p1.fourPillars.hyDungThan.map((e) => elementLabel(e)).join(", ") || elementLabel(hy1El);
  const hy2Str = p2.fourPillars.hyDungThan.map((e) => elementLabel(e)).join(", ") || elementLabel(hy2El);

  // Tách tên hướng gốc (VD: "Đông Bắc") để tìm hướng cát chung chính xác (không bị lệch bởi nhãn Sinh Khí / Phục Vị)
  const huong1Full = p1.profile.gender === "male" ? p1.personalProfile.cungMenh.huongTotNam : p1.personalProfile.cungMenh.huongTotNu;
  const huong2Full = p2.profile.gender === "male" ? p2.personalProfile.cungMenh.huongTotNam : p2.personalProfile.cungMenh.huongTotNu;
  const h1Base = huong1Full.map(stripDirectionDetail);
  const h2Base = huong2Full.map(stripDirectionDetail);
  const commonDirections = h1Base.filter((d) => h2Base.includes(d));
  const sameCungPhiGroup = p1.cungPhiGroup === p2.cungPhiGroup;

  const cungPhiDim = result.dimensions.find((d) => d.id === "cung_phi");
  const napAmDim = result.dimensions.find((d) => d.id === "nap_am");
  const canChiDim = result.dimensions.find((d) => d.id === "can_chi");
  const zodiacDim = result.dimensions.find((d) => d.id === "zodiac");
  const numDim = result.dimensions.find((d) => d.id === "numerology");

  // Đối chiếu thực tế 2 Nhật Chủ (Can Ngày)
  const nc1 = p1.fourPillars.nhatChuCan;
  const nc2 = p2.fourPillars.nhatChuCan;
  const t1 = NHAT_CHU_TRAITS[nc1] || NHAT_CHU_TRAITS["Giáp"];
  const t2 = NHAT_CHU_TRAITS[nc2] || NHAT_CHU_TRAITS["Ất"];
  const canDayHarmony = isCanHarmony(d1.canIndex, d2.canIndex);
  const canDayClash = isCanClash(d1.canIndex, d2.canIndex);
  const nc1GenNc2 = elementGenerates(p1.fourPillars.nhatChuElement, p2.fourPillars.nhatChuElement);
  const nc2GenNc1 = elementGenerates(p2.fourPillars.nhatChuElement, p1.fourPillars.nhatChuElement);
  const ncOvercome =
    elementOvercomes(p1.fourPillars.nhatChuElement, p2.fourPillars.nhatChuElement) ||
    elementOvercomes(p2.fourPillars.nhatChuElement, p1.fourPillars.nhatChuElement);

  const nhatChuRelationText = canDayHarmony
    ? `Thiên Can Ngày ${nc1} – ${nc2} thuộc cặp Ngũ Hợp: lực hút tâm lý rất tự nhiên, dễ nhường nhịn và thấu hiểu ý nhau.`
    : nc1GenNc2
    ? `Nhật Chủ ${nc1} (${elementLabel(p1.fourPillars.nhatChuElement)}) tương sinh cho ${nc2} (${elementLabel(p2.fourPillars.nhatChuElement)}): ${p1.displayName} thường là người chủ động nâng đỡ, tạo cảm giác an toàn cho ${p2.displayName}.`
    : nc2GenNc1
    ? `Nhật Chủ ${nc2} (${elementLabel(p2.fourPillars.nhatChuElement)}) tương sinh cho ${nc1} (${elementLabel(p1.fourPillars.nhatChuElement)}): ${p2.displayName} mang lại nguồn năng lượng tiếp sức và xoa dịu rất tốt cho ${p1.displayName}.`
    : canDayClash || ncOvercome
    ? `Nhật Chủ ${nc1} (${elementLabel(p1.fourPillars.nhatChuElement)}) và ${nc2} (${elementLabel(p2.fourPillars.nhatChuElement)}) có tính khắc chế: hai cá tính đều rõ nét, dễ tranh luận quan điểm nhưng cũng giúp nhau nhìn ra điểm mù.`
    : `Nhật Chủ ${nc1} và ${nc2} bình hòa: mối quan hệ phát triển theo nhịp bền bỉ, tôn trọng ranh giới cá nhân của nhau.`;

  // Đối chiếu thực tế Chi Ngày (Cung Phu Thê trong Bát Tự)
  const dayChiSix = isSixHarmony(d1.chiIndex, d2.chiIndex);
  const dayChiTri = isTripleHarmony(d1.chiIndex, d2.chiIndex);
  const dayChiClash = isClash(d1.chiIndex, d2.chiIndex);
  const dayChiHarm = isHarm(d1.chiIndex, d2.chiIndex);
  const dayChiPunish = isPunish(d1.chiIndex, d2.chiIndex) || isBreak(d1.chiIndex, d2.chiIndex);
  const dayChiSame = d1.chiIndex === d2.chiIndex;

  const dayChiRelationText = dayChiSix
    ? `Chi Ngày ${d1.chi} – ${d2.chi} tạo thành Lục Hợp: cung Phu Thê cực kỳ gắn kết, càng sống chung càng thương và đồng lòng.`
    : dayChiTri
    ? `Chi Ngày ${d1.chi} – ${d2.chi} thuộc Tam Hợp: tư duy xây dựng tổ ấm đồng điệu, dễ chia sẻ mục tiêu gia đình.`
    : dayChiClash
    ? `Chi Ngày ${d1.chi} – ${d2.chi} ở thế Lục Xung: sinh hoạt chung dễ va chạm thói quen, cần phân chia việc nhà rõ ràng và tránh giữ cái tôi quá lớn.`
    : dayChiHarm || dayChiPunish
    ? `Chi Ngày ${d1.chi} – ${d2.chi} có nét Tương Hại/Hình: dễ hiểu lầm từ lời nói nhỏ nhặt nếu không nói rõ suy nghĩ với nhau.`
    : dayChiSame
    ? `Hai bạn có cùng Địa Chi Ngày (${d1.chi}): nếp sống và nhịp sinh hoạt tương đồng, dễ hiểu thói quen của nhau nhưng đôi khi cùng bướng một lúc.`
    : `Chi Ngày ${d1.chi} – ${d2.chi} ở trạng thái Bình Hòa: đời sống vợ chồng êm ả, ít biến động lớn, bền vững theo thời gian.`;

  // Đối chiếu Trụ Giờ (Cung Tử Tức & Hậu Vận)
  let hourDetail1 = "";
  let hourDetail2 = "";
  let hourAdvice = "";
  if (p1.birthHourFortune.hasBirthHour && p2.birthHourFortune.hasBirthHour && h1 && h2) {
    const hGen = elementGenerates(h1.napAmElement, h2.napAmElement) || elementGenerates(h2.napAmElement, h1.napAmElement);
    const hSame = h1.napAmElement === h2.napAmElement;
    const hOver = elementOvercomes(h1.napAmElement, h2.napAmElement) || elementOvercomes(h2.napAmElement, h1.napAmElement);
    hourDetail1 = hGen
      ? `Nạp Âm Trụ Giờ ${h1.napAm} (${elementLabel(h1.napAmElement)}) và ${h2.napAm} (${elementLabel(h2.napAmElement)}) tương sinh: hậu vận từ sau 40 tuổi ngày càng vượng, đường con cái thuận hòa.`
      : hSame
      ? `Nạp Âm Trụ Giờ cùng hành ${elementLabel(h1.napAmElement)}: quan điểm nuôi dạy con cái tương đồng, gia đạo về hậu vận ổn định.`
      : hOver
      ? `Nạp Âm Trụ Giờ ${h1.napAm} và ${h2.napAm} có tính khắc nhẹ: hai bạn có thể khác cách dạy con (một người nghiêm khắc, một người mềm mỏng), cần thống nhất nguyên tắc trước mặt con.`
      : `Trụ Giờ ${h1.canChi} và ${h2.canChi} dung hòa, hậu vận vững khi cả hai chủ động tích lũy từ trung vận.`;
    hourDetail2 = `Đương số ${p1.displayName} vượng hậu vận khi bổ trợ hành ${hy1Str}; ${p2.displayName} vượng phúc khí khi giữ cân bằng hành ${hy2Str}.`;
    hourAdvice = hOver
      ? `Khi bàn chuyện con cái và kế hoạch sau tuổi 40, hãy thống nhất riêng giữa hai vợ chồng trước để tránh trái ngược quan điểm.`
      : `Hậu vận của cặp Trụ Giờ ${h1.canChi} – ${h2.canChi} khá sáng; duy trì thói quen chăm sóc sức khỏe và quỹ dự phòng gia đình sẽ rất an nhàn.`;
  } else {
    hourDetail1 = `Vì chưa đủ giờ sinh của cả hai nên phần hậu vận luận từ Trụ Ngày ${d1.canChi} – ${d2.canChi} và Cung Phi ${p1.cungPhi} – ${p2.cungPhi}.`;
    hourDetail2 = `Bạn có thể bổ sung chính xác giờ sinh của cả hai ở khung nhập liệu phía trên để xem sâu Trụ Giờ (cung Tử Tức & Hậu Vận).`;
    hourAdvice = `Hãy cập nhật thêm giờ sinh nếu có để hệ thống đối chiếu đủ 4 trụ Năm – Tháng – Ngày – Giờ chính xác hơn.`;
  }

  const num1 = p1.numerology.lifePathNumber;
  const num2 = p2.numerology.lifePathNumber;
  const work1 = NUMEROLOGY_WORK_STYLE[num1] || "cân bằng và bền bỉ";
  const work2 = NUMEROLOGY_WORK_STYLE[num2] || "thực tế và linh hoạt";

  const aspects: DeepLoveAspect[] = [
    {
      id: "duyen_phan",
      title: "1. Sợi Duyên Phận, Nạp Âm & Sức Hút Ban Đầu",
      badge: `${napAmDim?.badge || "Nạp Âm"} • ${canChiDim?.badge || "Can Chi"}`,
      icon: "💕",
      summary: `${p1.displayName} (${p1.personalProfile.canChi} • ${p1.personalProfile.napAm}) gặp ${p2.displayName} (${p2.personalProfile.canChi} • ${p2.personalProfile.napAm}) tạo nên nhân duyên ở mức ${napAmDim?.badge || "Bình Hòa"}.`,
      details: [
        napAmDim?.summary || `Mệnh ${elementLabel(p1.personalProfile.element)} kết hợp Mệnh ${elementLabel(p2.personalProfile.element)}.`,
        canChiDim?.summary || `Tuổi ${p1.personalProfile.canChi} và ${p2.personalProfile.canChi} có nhịp tương tác riêng.`,
        `Cung Hoàng Đạo ${p1.westernZodiac.symbol} ${p1.westernZodiac.name} (${p1.westernZodiac.element}) & ${p2.westernZodiac.symbol} ${p2.westernZodiac.name} (${p2.westernZodiac.element}): ${zodiacDim?.summary || "tạo sức hút bổ trợ cho nhau."}`
      ],
      advice:
        napAmDim?.status === "caution" || canChiDim?.status === "caution"
          ? `Vì Nạp Âm/Can Chi có điểm xung khắc nhẹ, giai đoạn đầu nên tìm hiểu chậm rãi, tôn trọng khác biệt thay vì vội ép đối phương giống mình.`
          : `Nền tảng duyên phận giữa tuổi ${p1.personalProfile.canChi} và ${p2.personalProfile.canChi} khá thuận — hãy tận dụng sự đồng điệu ban đầu để xây dựng niềm tin bền chặt.`
    },
    {
      id: "bu_tru_battu",
      title: "2. Bù Trừ Tứ Trụ Bát Tự & Hỷ Dụng Thần",
      badge: `Hỷ Thần ${hy1Str} • ${hy2Str}`,
      icon: "☯️",
      summary: `${p1.displayName} cần bổ trợ hành ${hy1Str} (${p1.fourPillars.nhatChuStrength}); ${p2.displayName} cần bổ trợ hành ${hy2Str} (${p2.fourPillars.nhatChuStrength}).`,
      details: [
        ...result.complementaryElements,
        `Trụ Tháng (môi trường trưởng thành & gia phong): ${p1.fourPillars.monthPillar.canChi} kết hợp ${p2.fourPillars.monthPillar.canChi} cho thấy hai bạn cần tôn trọng nếp nhà và cách ứng xử với gia đình hai bên.`
      ],
      advice:
        hy1El === p2.personalProfile.element || hy2El === p1.personalProfile.element
          ? `Hai bạn có sự bù trừ ngũ hành trực tiếp — ở cạnh nhau lâu dài sẽ tự nhiên tiếp thêm vượng khí và sự bình an cho đối phương.`
          : `Nên bổ sung yếu tố hành ${elementLabel(hy1El)} và ${elementLabel(hy2El)} vào không gian sống chung để tăng cường sự hài hòa của cả hai lá số.`
    },
    {
      id: "cung_phi_bat_trach",
      title: "3. Cung Phi Bát Trạch & Du Niên Hôn Nhân",
      badge: cungPhiDim?.badge || "Bát Trạch",
      icon: "🏡",
      summary: `Cung Phi ${p1.cungPhi} (${p1.cungPhiGroup}) kết hợp ${p2.cungPhi} (${p2.cungPhiGroup}) tạo thành cung ${cungPhiDim?.badge || "Bình Hòa"}, đồng thời Trụ Ngày (Cung Phu Thê) là ${d1.canChi} – ${d2.canChi}.`,
      details: [
        cungPhiDim?.summary || `Hai cung ${p1.cungPhi} và ${p2.cungPhi} tạo nên nhịp sinh hoạt riêng.`,
        dayChiRelationText,
        sameCungPhiGroup
          ? `Đặc biệt thuận lợi: cả hai cùng thuộc nhóm ${p1.cungPhiGroup}, có tới ${commonDirections.length} hướng cát trùng nhau (${commonDirections.join(", ")}) nên chọn nhà và bố trí nội thất rất dễ đồng thuận.`
          : `Hai bạn thuộc 2 nhóm khác nhau (${p1.cungPhiGroup} và ${p2.cungPhiGroup}), cần khéo léo dung hòa hướng cửa chính và hướng bếp khi lập gia đình.`
      ],
      advice:
        cungPhiDim?.advice ||
        (dayChiClash
          ? `Do Chi Ngày ${d1.chi} – ${d2.chi} có nét xung, hãy giữ nguyên tắc "không tranh cãi chuyện lớn khi đang mệt" để bảo vệ hòa khí gia đạo.`
          : `Cung Phu Thê và Bát Trạch khá hài hòa — cùng nhau duy trì bữa cơm chung và chia sẻ việc nhà sẽ giúp tổ ấm ngày càng bền vững.`)
    },
    {
      id: "tinh_cach_tam_ly",
      title: "4. Tâm Lý, Nhật Chủ & Cách Xử Lý Bất Đồng",
      badge: `Nhật Chủ ${nc1} – ${nc2}`,
      icon: "🗣️",
      summary: nhatChuRelationText,
      details: [
        `${p1.displayName} (Nhật Chủ ${nc1} • ${p1.fourPillars.nhatChuStrength}): ${t1.style}; khi yêu ${t1.loveStyle}; điểm cần lưu ý là ${t1.watchOut}.`,
        `${p2.displayName} (Nhật Chủ ${nc2} • ${p2.fourPillars.nhatChuStrength}): ${t2.style}; khi yêu ${t2.loveStyle}; điểm cần lưu ý là ${t2.watchOut}.`,
        `Thần Số Học (Số ${num1} & Số ${num2}): ${numDim?.summary || "hai nhịp sống có thể bổ trợ cho nhau nếu giao tiếp cởi mở."}`
      ],
      advice:
        canDayClash || ncOvercome
          ? `Khi ${p1.displayName} (${nc1}) và ${p2.displayName} (${nc2}) bất đồng, nên chuyển sang nhắn tin hoặc nói chuyện sau khi đã bình tĩnh — tránh để ${t1.watchOut} va chạm với ${t2.watchOut}.`
          : `Tương tác giữa Nhật Chủ ${nc1} và ${nc2} khá êm ái; chỉ cần ${p1.displayName} chú ý đừng ${t1.watchOut}, còn ${p2.displayName} tránh ${t2.watchOut} là tình cảm sẽ rất sâu sắc.`
    },
    {
      id: "tai_loc_su_nghiep",
      title: "5. Tài Lộc, Làm Ăn & Cộng Hưởng Sự Nghiệp",
      badge: `Số ${num1} • Số ${num2}`,
      icon: "🪙",
      summary: `Kết hợp phong cách Số ${num1} (${work1}) của ${p1.displayName} và Số ${num2} (${work2}) của ${p2.displayName} tạo nên mô hình cộng hưởng tài chính riêng.`,
      details: [
        `${p1.displayName} mạnh về kiểu ${work1}; ${p2.displayName} mạnh về kiểu ${work2}.`,
        num1 === num2
          ? `Cùng Số Chủ Đạo ${num1}: rất dễ thống nhất tầm nhìn kiếm tiền, nhưng cần phân vai rõ ai giữ quỹ dự phòng, ai phát triển cơ hội để tránh trùng lặp.`
          : `Khác Số Chủ Đạo (${num1} & ${num2}): bổ sung góc nhìn cực tốt khi làm ăn hoặc quản lý tài sản gia đình — một người thiên chiến lược, một người giữ nhịp ổn định.`,
        `Hành vượng tài chung cần chú trọng: ${hy1Str} (cho ${p1.displayName}) và ${hy2Str} (cho ${p2.displayName}).`
      ],
      advice:
        p1.fourPillars.nhatChuStrength === "Thân Vượng" && p2.fourPillars.nhatChuStrength === "Thân Vượng"
          ? `Cả hai đều có cá tính mạnh trong quyết định tiền bạc — nên lập 1 quỹ chung cho mục tiêu lớn và giữ quỹ riêng nhỏ để cả hai đều thấy thoải mái.`
          : `Hãy tận dụng thế mạnh ${work1} của ${p1.displayName} kết hợp ${work2} của ${p2.displayName} để phân công quản lý chi tiêu và đầu tư dài hạn.`
    },
    {
      id: "con_cai_hau_van",
      title: "6. Đường Con Cái & Hậu Vận Về Sau",
      badge: !h1 || !h2 ? "Tham khảo" : `Trụ Giờ ${h1.canChi} • ${h2.canChi}`,
      icon: "🌱",
      summary:
        p1.birthHourFortune.hasBirthHour && p2.birthHourFortune.hasBirthHour && h1 && h2
          ? `Trụ Giờ (cung Tử Tức & Hậu vận) của ${p1.displayName} là ${h1.canChi} (${h1.napAm}) và ${p2.displayName} là ${h2.canChi} (${h2.napAm}).`
          : `Luận hậu vận qua Trụ Ngày ${d1.canChi} – ${d2.canChi} và nền tảng Cung Phi ${p1.cungPhi} – ${p2.cungPhi}.`,
      details: [hourDetail1, hourDetail2],
      advice: hourAdvice
    },
    {
      id: "hoa_giai_phong_thuy",
      title: "7. Phong Thủy Nhà Cửa, Màu Sắc & Hóa Giải",
      badge: sameCungPhiGroup ? `Cùng ${p1.cungPhiGroup}` : "Dung hòa Đông - Tây",
      icon: "🧭",
      summary: sameCungPhiGroup
        ? `Cả ${p1.displayName} và ${p2.displayName} đều thuộc ${p1.cungPhiGroup} — sở hữu chung các hướng đại cát: ${commonDirections.join(", ")}.`
        : `${p1.displayName} (${p1.cungPhiGroup}) hợp ${h1Base.slice(0, 2).join(", ")}; ${p2.displayName} (${p2.cungPhiGroup}) hợp ${h2Base.slice(0, 2).join(", ")}.`,
      details: [
        sameCungPhiGroup
          ? `Rất thuận chọn hướng nhà, hướng cửa chính và đầu giường quay về ${commonDirections[0]} hoặc ${commonDirections[1] || commonDirections[0]} để kích hoạt vượng khí cho cả hai.`
          : `Vì hai bạn khác nhóm Đông/Tây Tứ Mệnh, nên chọn hướng cửa chính theo ${p1.profile.gender === "male" ? p1.displayName : p2.displayName} (${p1.profile.gender === "male" ? h1Base[0] : h2Base[0]}) và hướng bếp/bàn làm việc theo ${p1.profile.gender === "male" ? p2.displayName : p1.displayName} (${p1.profile.gender === "male" ? h2Base[0] : h1Base[0]}) để cân bằng âm dương.`,
        `Bảng màu sắc vượng khí cho không gian sống: phối hợp tông ${ELEMENT_COLORS[hy1El]} (bổ hành ${elementLabel(hy1El)}) cùng điểm nhấn ${ELEMENT_COLORS[hy2El]} (bổ hành ${elementLabel(hy2El)}).`,
        cungPhiDim?.status === "caution"
          ? `Do Cung Phi ở thế ${cungPhiDim.badge}, có thể hóa giải bằng cách đặt bếp tọa hung hướng cát, ưu tiên cây xanh/ánh sáng tự nhiên và chọn năm/tháng cưới hợp cả hai tuổi.`
          : `Cung Phi ở trạng thái cát (${cungPhiDim?.badge || "Tốt"}), chỉ cần giữ nhà cửa thông thoáng và phòng ngủ gọn gàng là vượng khí tự hội tụ.`
      ],
      advice: sameCungPhiGroup
        ? `Lợi thế cùng thuộc ${p1.cungPhiGroup} giúp hai bạn dễ đồng nhất phong thủy — hãy ưu tiên hướng ${commonDirections[0]} và gam màu ${ELEMENT_COLORS[hy1El].split(",")[0]} cho phòng ngủ chính.`
        : `Áp dụng nguyên tắc "cửa chính hợp một người, bếp và giường bổ trợ người còn lại" sẽ hóa giải rất hiệu quả sự khác biệt Đông – Tây Tứ Mệnh.`
    }
  ];

  return {
    headline: `${result.verdictTitle}: Luận Giải 7 Phương Pháp (${p1.displayName} & ${p2.displayName})`,
    compatibilityScore: result.totalScore,
    executiveSummary: `Đối chiếu đầy đủ 7 phương pháp cho ${p1.displayName} (${p1.fourPillars.yearPillar.canChi} • Nhật Chủ ${nc1} • ${p1.cungPhi}) và ${p2.displayName} (${p2.fourPillars.yearPillar.canChi} • Nhật Chủ ${nc2} • ${p2.cungPhi}): tổng điểm ${result.totalScore}/100 (${result.verdictBadge}).`,
    aspects
  };
}

export function evaluateLoveCompatibility(input1: LovePersonInput, input2: LovePersonInput): LoveCompatibilityResult {
  const profile1: UserBirthProfile = {
    day: input1.day,
    month: input1.month,
    year: input1.year,
    gender: input1.gender,
    birthHour: input1.birthHour,
    isLunar: input1.isLunar
  };
  const profile2: UserBirthProfile = {
    day: input2.day,
    month: input2.month,
    year: input2.year,
    gender: input2.gender,
    birthHour: input2.birthHour,
    isLunar: input2.isLunar
  };

  const fortune1 = getDetailedBirthFortune(profile1);
  const fortune2 = getDetailedBirthFortune(profile2);

  const person1: LovePersonSummary = {
    ...fortune1,
    displayName: input1.name.trim() || (input1.gender === "male" ? "Bạn Nam" : "Bạn Nữ")
  };
  const person2: LovePersonSummary = {
    ...fortune2,
    displayName: input2.name.trim() || (input2.gender === "male" ? "Bạn Nam" : "Bạn Nữ")
  };

  const dimensions: LoveDimensionResult[] = [
    evaluateMenhNapAm(person1, person2),
    evaluateCanChiYear(person1, person2),
    evaluateCungPhi(person1, person2),
    evaluateFourPillars(person1, person2),
    evaluateWesternZodiac(person1, person2),
    evaluateNumerology(person1, person2)
  ];

  const totalScore = Math.max(
    25,
    Math.min(100, dimensions.reduce((sum, item) => sum + item.score, 0))
  );

  let verdictTitle = "Hữu Duyên Cần Vun Đắp";
  let verdictBadge = "Khá Hợp";
  if (totalScore >= 85) {
    verdictTitle = "Thiên Tác Chi Hợp";
    verdictBadge = "Đại Cát • Rất Hợp";
  } else if (totalScore >= 72) {
    verdictTitle = "Lương Duyên Bền Vững";
    verdictBadge = "Hợp Duyên";
  } else if (totalScore >= 58) {
    verdictTitle = "Hữu Duyên Cần Vun Đắp";
    verdictBadge = "Khá Hợp";
  } else {
    verdictTitle = "Thử Thách Cần Hóa Giải";
    verdictBadge = "Cần Dung Hòa";
  }

  const complementaryElements = computeComplementaryElements(person1, person2);
  const summary = `Tổng hợp Ngũ Hành Nạp Âm, Can Chi, Cung Phi Bát Trạch và Tứ Trụ Giờ-Ngày-Tháng-Năm sinh cho thấy ${person1.displayName} (${person1.personalProfile.canChi}) và ${person2.displayName} (${person2.personalProfile.canChi}) đạt mức độ tương hợp ${totalScore}/100 (${verdictBadge}).`;

  const fengShuiAdvice = [
    `Dung hòa bản mệnh: kết hợp màu sắc thuộc hành trung gian hoặc hành tương sinh của ${elementLabel(person1.personalProfile.element)} và ${elementLabel(person2.personalProfile.element)} trong phòng sinh hoạt chung.`,
    "Nếu Cung Phi có điểm chưa thuận, ưu tiên chọn hướng bếp và hướng bàn thờ theo cung tốt (Sinh Khí, Diên Niên, Thiên Y) của người trụ cột.",
    "Giữ nhịp giao tiếp chân thành: Tử Vi & Bát Tự chỉ là bản đồ tham chiếu, sự thấu hiểu mỗi ngày mới là yếu tố quyết định hạnh phúc lâu dài."
  ];

  return {
    person1,
    person2,
    totalScore,
    verdictTitle,
    verdictBadge,
    summary,
    dimensions,
    complementaryElements,
    fengShuiAdvice
  };
}
