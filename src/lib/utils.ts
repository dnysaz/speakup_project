import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** NIM pattern: XX.XX.XXX, e.g. L1.G4.001 */
export const NIM_PATTERN = /^[A-Z0-9]{2}\.[A-Z0-9]{2}\.[A-Z0-9]{3}$/;

/**
 * Format NIM dengan pola XX.XX.XXX.
 * Hanya menerima huruf dan angka, otomatis uppercase dan menambahkan titik.
 * Contoh: "L1G4001" → "L1.G4.001"
 *         "l1.g4.001" → "L1.G4.001"
 */
export function formatNIM(value: string): string {
  const chars = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 7);

  let formatted = "";

  for (let i = 0; i < chars.length; i++) {
    // Sisipkan titik sebelum karakter ke-3 dan ke-5
    if (i === 2 || i === 4) {
      formatted += ".";
    }
    formatted += chars[i];
  }

  return formatted;
}

/** Check whether a NIM already matches the XX.XX.XXX format. */
export function isValidNIM(value: string): boolean {
  return NIM_PATTERN.test(value.trim().toUpperCase());
}
