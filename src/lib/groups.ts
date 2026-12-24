export interface Group {
  id: number;
  members: string[];
  leader: string;
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function mergeNames(
  existing: string[],
  incoming: string[],
): { merged: string[]; added: number; duplicates: number } {
  const seen = new Set(existing.map((n) => n.toLocaleLowerCase("id")));
  const merged = [...existing];
  let added = 0;
  let duplicates = 0;
  for (const raw of incoming) {
    const name = normalizeName(raw);
    if (!name) continue;
    const key = name.toLocaleLowerCase("id");
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    merged.push(name);
    added++;
  }
  return { merged, added, duplicates };
}

export function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*\d+[.)]\s*/, ""))
    .filter(Boolean);
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickLeader(members: string[], avoid?: string): string {
  if (members.length === 1) return members[0];
  let candidate = members[Math.floor(Math.random() * members.length)];
  let guard = 0;
  while (avoid && candidate === avoid && guard++ < 12) {
    candidate = members[Math.floor(Math.random() * members.length)];
  }
  return candidate;
}

/** Bagikan siswa ke k kelompok: ukuran tiap kelompok berbeda maks. 1 orang. */
export function makeGroups(students: string[], groupCount: number): Group[] {
  const shuffled = shuffle(students);
  const buckets: string[][] = Array.from({ length: groupCount }, () => []);
  shuffled.forEach((name, i) => buckets[i % groupCount].push(name));
  return buckets.map((members, i) => ({
    id: i + 1,
    members,
    leader: pickLeader(members),
  }));
}

/** Ringkasan ukuran kelompok, mis. 27 siswa / 8 kelompok -> [{size:4,count:3},{size:3,count:5}] */
export function sizeSummary(studentCount: number, groupCount: number): { size: number; count: number }[] {
  if (studentCount === 0 || groupCount === 0) return [];
  const base = Math.floor(studentCount / groupCount);
  const remainder = studentCount % groupCount;
  const out: { size: number; count: number }[] = [];
  if (remainder > 0) out.push({ size: base + 1, count: remainder });
  if (base > 0) out.push({ size: base, count: groupCount - remainder });
  return out;
}

export function formatSummaryLines(studentCount: number, groupCount: number): string {
  const s = sizeSummary(studentCount, groupCount);
  if (s.length === 0) return "";
  return s.map((x) => `${x.count} kelompok × ${x.size} orang`).join(" · ");
}

export function formatResults(groups: Group[], studentCount: number, withLeader = true): string {
  const lines: string[] = [
    "HASIL PEMBAGIAN KELOMPOK",
    `${studentCount} siswa • ${groups.length} kelompok`,
    "",
  ];
  for (const g of groups) {
    lines.push(`Kelompok ${g.id} (${g.members.length} orang)`);
    if (withLeader) {
      const ordered = [g.leader, ...g.members.filter((m) => m !== g.leader)];
      ordered.forEach((member, i) => {
        lines.push(`${i + 1}. ${member}${i === 0 ? " (Ketua)" : ""}`);
      });
    } else {
      g.members.forEach((member, i) => {
        lines.push(`${i + 1}. ${member}`);
      });
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd() + "\n";
}
