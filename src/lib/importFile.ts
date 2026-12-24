import { parseLines } from "./groups";

const NAME_HEADERS = ["nama", "name", "siswa", "mahasiswa", "anggota", "peserta", "student"];

/**
 * Baca daftar nama dari .csv / .xlsx / .xls / .txt.
 * Mencari kolom bernama "nama" bila ada; selain itu memakai kolom pertama
 * yang berisi teks. Baris header dilewati bila terdeteksi.
 */
export async function importNamesFromFile(file: File): Promise<string[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".txt")) {
    return parseLines(await file.text());
  }
  const XLSX = await import("xlsx");
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("File tidak memiliki sheet.");
  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    defval: "",
    blankrows: false,
  });

  if (rows.length === 0) return [];

  // Tentukan kolom nama dari baris pertama bila berupa header teks.
  const first = rows[0].map((c) => String(c).trim());
  let col = first.findIndex((c) => NAME_HEADERS.includes(c.toLocaleLowerCase("id")));
  let startRow = 0;
  if (col >= 0) {
    startRow = 1;
  } else {
    // Kolom pertama yang punya nilai teks di baris pertama.
    col = first.findIndex((c) => c !== "" && Number.isNaN(Number(c)));
    if (col < 0) col = 0;
    // Baris pertama dianggap header bila teksnya bukan nama orang pada umumnya:
    // berisi kata kunci header atau semua selnya non-angka dan ada >1 kolom teks.
    const firstLower = first.map((c) => c.toLocaleLowerCase("id"));
    const looksHeader =
      firstLower.some((c) => NAME_HEADERS.includes(c) || c === "no" || c === "nomor") ||
      (first.filter((c) => c && Number.isNaN(Number(c))).length >= 2 && col === 0 && firstLower[keywordCheck(first)] !== undefined);
    if (looksHeader) startRow = 1;
  }

  const names: string[] = [];
  for (let r = startRow; r < rows.length; r++) {
    const cell = rows[r]?.[col];
    const name = String(cell ?? "").trim();
    if (name) names.push(name);
  }
  return names;
}

function keywordCheck(cells: string[]): number {
  return cells.findIndex((c) => NAME_HEADERS.includes(c.toLocaleLowerCase("id")));
}
