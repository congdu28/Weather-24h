export type TempUnit = "c" | "f";
export type WindUnit = "kmh" | "ms" | "mph";

export function convertTemp(tempC: number, unit: TempUnit = "c"): number {
  if (unit === "f") {
    return Math.round((tempC * 9) / 5 + 32);
  }
  return Math.round(tempC);
}

export function convertTempDiff(diffC: number, unit: TempUnit = "c"): number {
  if (unit === "f") {
    return Math.round((diffC * 9) / 5);
  }
  return Math.round(diffC);
}

export function tempUnitSymbol(unit: TempUnit = "c"): string {
  return unit === "f" ? "°F" : "°C";
}

export function formatWindSpeed(kmh: number, unit: WindUnit = "kmh"): { value: number; unitLabel: string } {
  if (unit === "ms") {
    return { value: Math.round((kmh / 3.6) * 10) / 10, unitLabel: "m/s" };
  }
  if (unit === "mph") {
    return { value: Math.round(kmh * 0.621371), unitLabel: "mph" };
  }
  return { value: Math.round(kmh), unitLabel: "km/h" };
}

export function getWindDirectionName(deg: number): string {
  const directions = ["Bắc", "Đông Bắc", "Đông", "Đông Nam", "Nam", "Tây Nam", "Tây", "Tây Bắc"];
  const idx = ((Math.round((Number.isFinite(deg) ? deg : 0) / 45) % 8) + 8) % 8;
  return directions[idx];
}
