import { useMemo, useRef, useState } from "react";
import Snowfall from "react-snowfall";
import {
  formatResults,
  formatSummaryLines,
  makeGroups,
  mergeNames,
  normalizeName,
  parseLines,
  pickLeader,
  type Group,
} from "./lib/groups";
import { importFromFileDetailed } from "./lib/importFile";

type Message = { kind: "info" | "error" | "success"; text: string } | null;

export default function App() {
  // Textarea adalah sumber kebenaran daftar siswa. Tempel, ketik, dan edit langsung berlaku.
  const [listText, setListText] = useState("");
  const [manualName, setManualName] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [withLeader, setWithLeader] = useState(true);
  const [groupCount, setGroupCount] = useState(4);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [resultCount, setResultCount] = useState(0);
  const [drawKey, setDrawKey] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [snowOn, setSnowOn] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem("snow-on");
      if (stored !== null) return stored === "true";
    } catch {
      // localStorage tidak tersedia, lanjut ke preferensi sistem.
    }
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  const parsed = useMemo(() => {
    const lines = parseLines(listText);
    const { merged, duplicates } = mergeNames([], lines);
    return { students: merged, duplicates };
  }, [listText]);

  const students = parsed.students;
  const maxGroups = Math.max(1, students.length);
  const effectiveCount = Math.min(Math.max(1, groupCount), maxGroups);
  const canDraw = students.length >= 2 && !drawing;

  function appendNames(incoming: string[], sourceLabel: string) {
    const { added, duplicates } = mergeNames(students, incoming);
    if (added === 0) {
      setMessage({
        kind: "error",
        text: `Tidak ada nama baru dari ${sourceLabel}. Semua nama kosong atau sudah ada di daftar.`,
      });
      return;
    }
    const clean = incoming.map(normalizeName).filter(Boolean);
    setListText((prev) => (prev.trim() ? `${prev.trimEnd()}\n${clean.join("\n")}` : clean.join("\n")));
    setMessage({
      kind: "success",
      text: `${added} nama ditambahkan dari ${sourceLabel}.${duplicates > 0 ? ` ${duplicates} nama duplikat dilewati.` : ""}`,
    });
    setGroups(null);
  }

  function toggleSnow() {
    setSnowOn((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("snow-on", String(next));
      } catch {
        // Abaikan bila penyimpanan tidak tersedia.
      }
      return next;
    });
  }

  function addManual() {
    const name = normalizeName(manualName);
    if (!name) return;
    appendNames([name], "input manual");
    setManualName("");
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setImporting(true);
    try {
      const detected = await importFromFileDetailed(file);
      if (!detected || detected.names.length === 0) {
        setMessage({
          kind: "error",
          text: `Kolom nama tidak ditemukan di file "${file.name}". Pastikan ada kolom berisi nama siswa, atau tempel daftar namanya manual.`,
        });
      } else {
        const { added, duplicates } = mergeNames(students, detected.names);
        appendNames(detected.names, `file ${file.name}`);
        if (added > 0) {
          setMessage({
            kind: "success",
            text:
              `${added} nama terdeteksi dari ${detected.columnLabel}` +
              `${detected.sheetName ? ` di sheet ${detected.sheetName}` : ""}.` +
              `${detected.skippedRows > 0 ? ` ${detected.skippedRows} baris dilewati.` : ""}` +
              `${duplicates > 0 ? ` ${duplicates} nama duplikat dilewati.` : ""}`,
          });
        }
      }
    } catch (err) {
      const text =
        err instanceof Error && err.message.includes("terlalu besar")
          ? err.message
          : `Gagal membaca file "${file.name}". Gunakan file .xlsx, .csv, atau .txt yang valid.`;
      setMessage({ kind: "error", text });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function draw() {
    if (!canDraw) return;
    setMessage(null);
    setDrawing(true);
    // Jeda singkat memberi kesan undian sungguhan; hasil tetap instan secara teknis.
    window.setTimeout(() => {
      setGroups(makeGroups(students, effectiveCount));
      setResultCount(students.length);
      setDrawKey((k) => k + 1);
      setDrawing(false);
      requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }, 450);
  }

  function rerollLeader(id: number) {
    setGroups((prev) =>
      prev ? prev.map((g) => (g.id === id ? { ...g, leader: pickLeader(g.members, g.leader) } : g)) : prev,
    );
  }

  function rerollAllLeaders() {
    setGroups((prev) => (prev ? prev.map((g) => ({ ...g, leader: pickLeader(g.members, g.leader) })) : prev));
  }

  async function copyResults() {
    if (!groups) return;
    try {
      await navigator.clipboard.writeText(formatResults(groups, resultCount, withLeader));
      setMessage({ kind: "success", text: "Hasil berhasil disalin. Tempelkan ke chat grup atau dokumen tugas." });
    } catch {
      setMessage({ kind: "error", text: "Gagal menyalin otomatis. Gunakan tombol Unduh TXT lalu salin isinya manual." });
    }
  }

  function downloadResults() {
    if (!groups) return;
    const blob = new Blob([formatResults(groups, resultCount, withLeader)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hasil-pembagian-kelompok.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const snowCount = window.innerWidth < 640 ? 70 : 130;

  return (
    <>
      {snowOn && (
        <Snowfall
          color="#c9bbee"
          snowflakeCount={snowCount}
          speed={[0.6, 2.2]}
          wind={[-0.4, 1.2]}
          radius={[1, 3.6]}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            pointerEvents: "none",
            zIndex: 60,
          }}
        />
      )}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark" aria-hidden="true">U</div>
          <span className="brand-name">Undian Kelompok</span>
          <button
            type="button"
            className="snow-toggle"
            role="switch"
            aria-checked={snowOn}
            aria-label="Efek salju"
            onClick={toggleSnow}
          >
            <span className="snow-label">Salju</span>
            <span className="switch-track" aria-hidden="true">
              <span className="switch-knob" />
            </span>
          </button>
        </div>
      </header>

      <main className="page">
        <div className="intro">
          <h1>Bagi kelas jadi kelompok dalam 10 detik.</h1>
          <p>Tempel nama, atur jumlah kelompok, lalu acak.</p>
        </div>

        <div className="card">
          <div className="steps">
          {/* Langkah 1 */}
          <section aria-labelledby="step1-title">
            <div className="step-head">
              <span className="step-no" aria-hidden="true">1</span>
              <h2 id="step1-title">Nama siswa</h2>
              <span className="count-pill mono" aria-live="polite">
                {students.length} nama
              </span>
            </div>
            <p className="step-desc">Tempel atau ketik daftar, satu nama per baris.</p>

            <div
              className={`textarea-wrap${dragging ? " dragging" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
            >
              <label className="sr-only" htmlFor="student-list">Daftar nama siswa, satu nama per baris</label>
              <textarea
                id="student-list"
                value={listText}
                onChange={(e) => { setListText(e.target.value); setGroups(null); }}
                placeholder={"Contoh:\nMonte Cristo\nElliot Alderson\nWalter White"}
                spellCheck={false}
                autoFocus
              />
              {dragging && <div className="drop-hint">Lepaskan file untuk membaca daftar nama</div>}
            </div>

            {parsed.duplicates > 0 && (
              <p className="mini-note">{parsed.duplicates} nama duplikat diabaikan.</p>
            )}

            <div className="link-row">
              <button type="button" className="link-btn" onClick={() => setShowManual((v) => !v)}>
                Ketik satu nama
              </button>
              <button type="button" className="link-btn" onClick={() => fileRef.current?.click()} disabled={importing}>
                {importing ? "Membaca file…" : "Impor Excel / CSV"}
              </button>
              {listText.trim() && (
                <button
                  type="button"
                  className="link-btn link-danger"
                  onClick={() => { setListText(""); setGroups(null); setMessage(null); }}
                >
                  Kosongkan
                </button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt"
              hidden
              aria-label="Pilih file daftar siswa"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            {showManual && (
              <div className="row manual-row">
                <label className="sr-only" htmlFor="manual-input">Ketik satu nama siswa</label>
                <input
                  id="manual-input"
                  className="text-input"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addManual())}
                  placeholder="Ketik nama, lalu Enter"
                  autoFocus
                />
                <button type="button" className="btn btn-secondary" onClick={addManual} disabled={!manualName.trim()}>
                  Tambah
                </button>
              </div>
            )}
          </section>

          {/* Langkah 2 */}
          <section className="step-block" aria-labelledby="step2-title">
            <div className="step-head">
              <span className="step-no" aria-hidden="true">2</span>
              <h2 id="step2-title">Jumlah kelompok</h2>
            </div>
            <div className="stepper">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Kurangi jumlah kelompok"
                disabled={effectiveCount <= 1}
                onClick={() => setGroupCount(Math.max(1, effectiveCount - 1))}
              >
                −
              </button>
              <output className="stepper-value" aria-label={`${effectiveCount} kelompok`} aria-live="polite">
                {effectiveCount}
              </output>
              <button
                type="button"
                className="stepper-btn"
                aria-label="Tambah jumlah kelompok"
                disabled={effectiveCount >= maxGroups}
                onClick={() => setGroupCount(Math.min(maxGroups, effectiveCount + 1))}
              >
                +
              </button>
            </div>
            <p className="step-desc center" aria-live="polite">
              {students.length >= 2
                ? `${students.length} siswa → ${formatSummaryLines(students.length, effectiveCount)}`
                : "Tambah minimal 2 nama untuk mengacak."}
            </p>
          </section>

          {/* Langkah 3 */}
          <section className="step-block" aria-labelledby="step3-title">
            <div className="step-head">
              <span className="step-no" aria-hidden="true">3</span>
              <h2 id="step3-title">Acak</h2>
            </div>
            <div className="mode-row">
              <span className="mode-label" id="leader-mode-label">Ketua kelompok</span>
              <div className="segmented" role="group" aria-labelledby="leader-mode-label">
                <button
                  type="button"
                  className={`segmented-btn${withLeader ? " active" : ""}`}
                  aria-pressed={withLeader}
                  onClick={() => setWithLeader(true)}
                >
                  Dengan ketua
                </button>
                <button
                  type="button"
                  className={`segmented-btn${!withLeader ? " active" : ""}`}
                  aria-pressed={!withLeader}
                  onClick={() => setWithLeader(false)}
                >
                  Tanpa ketua
                </button>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={draw}
              disabled={!canDraw}
              aria-describedby="draw-hint"
            >
              {drawing ? "Mengacak…" : groups ? "Acak ulang" : "Acak sekarang"}
            </button>
            <p className="hint center" id="draw-hint">
              {students.length >= 2
                ? withLeader
                  ? "Ketua dipilih acak dari anggota tiap kelompok."
                  : "Tanpa ketua. Semua anggota setara."
                : "Isi daftar nama di langkah 1 dulu."}
            </p>
          </section>

          </div>

          {message && (
            <p className={`message message-${message.kind}`} role={message.kind === "error" ? "alert" : "status"} aria-live="polite">
              {message.text}
            </p>
          )}
        </div>

        {/* Hasil */}
        {groups && (
          <section className="results" ref={resultsRef} aria-labelledby="results-title" tabIndex={-1}>
            <div className="results-head">
              <div>
                <h2 id="results-title">Hasil</h2>
                <p className="results-stats mono">
                  {resultCount} siswa · {groups.length} kelompok · {formatSummaryLines(resultCount, groups.length)}
                </p>
              </div>
            </div>

            <div className="results-actions">
              <button type="button" className="btn btn-secondary" onClick={copyResults}>Salin hasil</button>
              <button type="button" className="btn btn-secondary" onClick={downloadResults}>Unduh TXT</button>
              <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Cetak</button>
              {withLeader && (
                <button type="button" className="btn btn-ghost" onClick={rerollAllLeaders}>Acak ulang semua ketua</button>
              )}
            </div>

            <div className="groups-grid" key={drawKey}>
              {groups.map((g, idx) => {
                const others = withLeader ? g.members.filter((m) => m !== g.leader) : g.members;
                return (
                  <article className="group-card" key={g.id} style={{ animationDelay: `${idx * 70}ms` }}>
                    <div className="group-head">
                      <h3>
                        Kelompok {g.id}
                        <span className="group-size">{g.members.length} orang</span>
                      </h3>
                      {withLeader && g.members.length > 1 && (
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => rerollLeader(g.id)}
                          aria-label={`Acak ulang ketua Kelompok ${g.id}`}
                        >
                          Acak ketua
                        </button>
                      )}
                    </div>

                    {withLeader && (
                      <div className="leader-row">
                        <span className="leader-label">Ketua</span>
                        <span className="leader-name">{g.leader}</span>
                      </div>
                    )}

                    {others.length > 0 && (
                      <>
                        <div className="members-label">Anggota</div>
                        <ol className="members">
                          {others.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ol>
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <p className="foot-note">Berjalan sepenuhnya di browser. Daftar nama tidak dikirim ke mana pun.</p>
      </main>
    </>
  );
}
