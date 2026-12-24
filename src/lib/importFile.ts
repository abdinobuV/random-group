import { normalizeName, parseLines } from "./groups";

/** Batas aman impor: daftar siswa jauh di bawah batas ini. */
export const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_IMPORT_ROWS = 50000;

export interface DetectedNames {
  names: string[];
  columnIndex: number;
  /** Label tampilan, misalnya "kolom C" atau "file teks". */
  columnLabel: string;
  sheetName?: string;
  /** Baris berisi data yang dibuang (angka, email, tanggal, dan sejenisnya). */
  skippedRows: number;
  score: number;
}

const NAME_HEADERS = new Set([
  "nama", "nama siswa", "nama mahasiswa", "nama peserta", "nama lengkap",
  "nama depan", "nama belakang", "name", "full name", "fullname",
  "student", "student name", "siswa", "mahasiswa", "peserta", "anggota",
]);

const NON_NAME_HEADERS = new Set([
  "no", "nomor", "nim", "nis", "nip", "id", "email", "e mail", "alamat",
  "address", "kota", "city", "kabupaten", "kecamatan", "provinsi",
  "telepon", "telp", "phone", "hp", "whatsapp", "wa", "nomor telepon",
  "no telepon", "tanggal lahir", "tempat lahir", "ttl", "tempat tanggal lahir",
  "kelas", "jurusan", "prodi", "program studi", "fakultas", "semester",
  "kelompok", "nilai", "status", "jenis kelamin", "jk", "agama",
  "tempat tinggal", "pekerjaan", "jabatan", "golongan",
]);

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .toLocaleLowerCase("id")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function toText(value: unknown): string {
  if (value === null || value === undefined || value instanceof Date) return "";
  return String(value).trim().replace(/\s+/g, " ");
}

function isDateLike(text: string): boolean {
  return (
    /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}$/.test(text) ||
    /^\d{4}[/.-]\d{1,2}[/.-]\d{1,2}$/.test(text) ||
    /^\d{1,2}\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)\w*\s+\d{2,4}$/i.test(text)
  );
}

function countDigits(text: string): number {
  return (text.match(/\d/g) ?? []).length;
}

function isPhoneLike(text: string): boolean {
  return countDigits(text) >= 9 && /^[\d\s+\-().]+$/.test(text);
}

/** Saring satu sel: terima hanya yang masuk akal sebagai nama orang. */
export function plausibleName(value: unknown): string | null {
  if (value === null || value === undefined || value instanceof Date) return null;
  if (typeof value === "number" || typeof value === "boolean") return null;

  const text = normalizeName(toText(value))
    .replace(/^\d+[.)]\s*/, "")
    .replace(/[,;]+$/, "")
    .trim();
  if (text.length < 2 || text.length > 60) return null;

  const words = text.split(" ");
  if (words.length > 5) return null;
  if (text.includes("@") || /https?:|www\./i.test(text)) return null;
  if (text.includes("/")) return null;
  if (isDateLike(text)) return null;
  if (/^[\d\s.,+\-()]+$/.test(text)) return null;
  if (countDigits(text) >= 9) return null;

  const letters = (text.match(/\p{L}/gu) ?? []).length;
  const compact = text.replace(/ /g, "");
  if (compact.length === 0 || letters / compact.length < 0.6) return null;

  return text;
}

interface ColumnStat {
  col: number;
  score: number;
  eligible: boolean;
  plausibleCount: number;
}

function scoreColumn(rows: unknown[][], startRow: number, col: number): ColumnStat {
  let n = 0;
  let numeric = 0;
  let emailLike = 0;
  let dateLike = 0;
  let phoneLike = 0;
  let withDigit = 0;
  let wordsOk = 0;
  let lenOk = 0;
  let totalWords = 0;
  let plausibleCount = 0;
  const seen = new Map<string, number>();

  for (let r = startRow; r < rows.length; r++) {
    const value = rows[r]?.[col];
    if (value instanceof Date) {
      n++;
      dateLike++;
      continue;
    }
    const text = toText(value);
    if (!text) continue;
    n++;
    if (typeof value === "number" || typeof value === "boolean") numeric++;
    if (text.includes("@") || /https?:|www\./i.test(text)) emailLike++;
    if (isDateLike(text)) dateLike++;
    if (isPhoneLike(text)) phoneLike++;
    if (/\d/.test(text)) withDigit++;
    const words = text.split(" ").length;
    totalWords += words;
    if (words >= 1 && words <= 5) wordsOk++;
    if (text.length <= 45) lenOk++;
    if (plausibleName(value)) plausibleCount++;
    const key = text.toLocaleLowerCase("id");
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }

  if (n === 0) return { col, score: -Infinity, eligible: false, plausibleCount: 0 };

  const uniqueRatio = seen.size / n;
  const topFreq = Math.max(...seen.values()) / n;
  const avgWords = totalWords / n;
  const badRatio = (emailLike + dateLike + phoneLike) / n;

  let score =
    (1 - numeric / n) * 40 +
    uniqueRatio * 20 +
    (wordsOk / n) * 15 +
    (lenOk / n) * 10 -
    (numeric / n) * 50 -
    (emailLike / n) * 40 -
    (dateLike / n) * 40 -
    (phoneLike / n) * 30 -
    (withDigit / n) * 15;
  if (topFreq > 0.25) score -= (topFreq - 0.25) * 60;
  if (avgWords > 4) score -= (avgWords - 4) * 20;

  const eligible =
    plausibleCount >= 1 &&
    badRatio <= 0.25 &&
    numeric / n <= 0.5 &&
    score >= 40;

  return { col, score, eligible, plausibleCount };
}

function findHeaderRow(rows: unknown[][], maxScan = 10): number {
  const limit = Math.min(maxScan, rows.length);
  for (let r = 0; r < limit; r++) {
    const cells = (rows[r] ?? []).map(normalizeHeader);
    const nameHits = cells.filter((c) => NAME_HEADERS.has(c)).length;
    const knownHits = cells.filter((c) => NAME_HEADERS.has(c) || NON_NAME_HEADERS.has(c)).length;
    if (nameHits >= 1 || knownHits >= 2) return r;
  }
  return -1;
}

function encodeCol(col: number): string {
  let n = col + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

/**
 * Deteksi kolom nama dari baris-baris tabel mentah.
 * Mengembalikan null bila tidak ada kolom yang cukup meyakinkan.
 */
export function detectNames(rows: unknown[][]): DetectedNames | null {
  if (rows.length === 0) return null;
  if (rows.length > MAX_IMPORT_ROWS) rows = rows.slice(0, MAX_IMPORT_ROWS);
  const maxCols = Math.max(...rows.map((r) => r.length), 0);
  if (maxCols === 0) return null;

  const headerRow = findHeaderRow(rows);
  const dataStart = headerRow >= 0 ? headerRow + 1 : 0;

  let excluded = new Set<number>();
  let preferredCols: number[] = [];

  if (headerRow >= 0) {
    const headers = (rows[headerRow] ?? []).map(normalizeHeader);
    headers.forEach((h, c) => {
      if (NON_NAME_HEADERS.has(h)) excluded.add(c);
    });
    const depan = headers.indexOf("nama depan");
    const belakang = headers.indexOf("nama belakang");
    if (depan >= 0 && belakang >= 0) {
      preferredCols = [depan, belakang];
    } else {
      preferredCols = headers
        .map((h, c) => (NAME_HEADERS.has(h) && h !== "nama depan" && h !== "nama belakang" ? c : -1))
        .filter((c) => c >= 0);
    }
  }

  let chosenCol: number;
  let score: number;

  if (preferredCols.length > 0) {
    chosenCol = preferredCols[0];
    score = 100;
  } else {
    const stats: ColumnStat[] = [];
    for (let c = 0; c < maxCols; c++) {
      if (excluded.has(c)) continue;
      stats.push(scoreColumn(rows, dataStart, c));
    }
    stats.sort((a, b) => b.score - a.score);
    const best = stats[0];
    if (!best || !best.eligible) return null;
    chosenCol = best.col;
    score = best.score;
  }

  const names: string[] = [];
  let skipped = 0;
  for (let r = dataStart; r < rows.length; r++) {
    const raw =
      preferredCols.length > 1
        ? preferredCols.map((c) => toText(rows[r]?.[c])).filter(Boolean).join(" ")
        : rows[r]?.[chosenCol];
    const rawText = toText(raw);
    if (!rawText) continue;
    const name = plausibleName(raw);
    if (name) {
      names.push(name);
    } else {
      skipped++;
    }
  }

  if (names.length === 0) return null;

  const columnLabel =
    preferredCols.length > 1
      ? `kolom ${preferredCols.map(encodeCol).join(" dan ")}`
      : `kolom ${encodeCol(chosenCol)}`;

  return { names, columnIndex: chosenCol, columnLabel, skippedRows: skipped, score };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells.map((c) => c.trim());
}

function parseCsvText(text: string): string[][] {
  const lines = text.split(/\r?\n/);
  const sample = lines.filter((l) => l.trim()).slice(0, 5).join("\n");
  const candidates = [";", ",", "\t", "|"];
  let delimiter = ",";
  let bestCount = -1;
  for (const cand of candidates) {
    const count = sample.split(cand).length - 1;
    if (count > bestCount) {
      bestCount = count;
      delimiter = cand;
    }
  }
  return lines.map((l) => splitCsvLine(l, delimiter));
}

/** Baca file dan deteksi kolom namanya. Null bila tidak ada nama yang meyakinkan. */
export async function importFromFileDetailed(file: File): Promise<DetectedNames | null> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error("File terlalu besar. Batas ukuran impor adalah 10 MB.");
  }
  const lower = file.name.toLocaleLowerCase("id");

  if (lower.endsWith(".txt")) {
    const lines = parseLines(await file.text());
    const names: string[] = [];
    let skipped = 0;
    for (const line of lines) {
      const name = plausibleName(line);
      if (name) names.push(name);
      else skipped++;
    }
    if (names.length === 0) return null;
    return { names, columnIndex: 0, columnLabel: "file teks", skippedRows: skipped, score: 100 };
  }

  if (lower.endsWith(".csv")) {
    return detectNames(parseCsvText(await file.text()));
  }

  const XLSX = await import("xlsx");
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array", cellDates: true });

  let best: DetectedNames | null = null;
  for (const sheetName of workbook.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
      header: 1,
      defval: "",
      blankrows: false,
    });
    const detected = detectNames(rows);
    if (!detected) continue;
    const candidate = { ...detected, sheetName };
    if (
      !best ||
      candidate.names.length > best.names.length ||
      (candidate.names.length === best.names.length && candidate.score > best.score)
    ) {
      best = candidate;
    }
  }
  return best;
}

/** Kompatibel dengan pemakaian lama: kembalikan daftar nama saja. */
export async function importNamesFromFile(file: File): Promise<string[]> {
  const detected = await importFromFileDetailed(file);
  return detected?.names ?? [];
}
