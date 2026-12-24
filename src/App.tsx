import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Crown,
  Dices,
  Download,
  FileSpreadsheet,
  Info,
  Printer,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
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
import { importNamesFromFile } from "./lib/importFile";

const SAMPLE_NAMES = [
  "Ahmad Rizki Pratama", "Siti Nurhaliza", "Budi Santoso", "Dewi Lestari",
  "Eko Wahyudi", "Fitri Rahmawati", "Galih Permana", "Hana Safitri",
  "Irfan Hakim", "Joko Susilo", "Kirana Ayu", "Lukman Nulhakim",
  "Maya Putri", "Naufal Rizky", "Intan Permata", "Oscar Wijaya",
  "Putri Maharani", "Raka Aditya", "Sari Wulandari", "Taufik Hidayat",
  "Umi Kulsum", "Vina Melati", "Wahyu Nugroho", "Yusuf Ramadhan",
  "Zahra Ananda", "Bagus Setiawan", "Citra Dewi",
];

type Message = { kind: "info" | "error" | "success"; text: string } | null;

export default function App() {
  const [students, setStudents] = useState<string[]>([]);
  const [pasteText, setPasteText] = useState("");
  const [manualName, setManualName] = useState("");
  const [groupCount, setGroupCount] = useState(4);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [drawKey, setDrawKey] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const maxGroups = Math.max(1, students.length);
  const effectiveCount = Math.min(Math.max(1, groupCount || 1), maxGroups);
  const preview = useMemo(
    () => formatSummaryLines(students.length, effectiveCount),
    [students.length, effectiveCount],
  );

  function addNames(incoming: string[], sourceLabel: string) {
    const { merged, added, duplicates } = mergeNames(students, incoming);
    if (added === 0) {
      setMessage({
        kind: "error",
        text: `Tidak ada nama baru dari ${sourceLabel}. Semua nama kosong atau sudah ada di daftar.`,
      });
      return;
    }
    setStudents(merged);
    setMessage({
      kind: "success",
      text: `${added} nama ditambahkan dari ${sourceLabel}.${duplicates > 0 ? ` ${duplicates} nama duplikat dilewati.` : ""}`,
    });
    setGroups(null);
  }

  function addManual() {
    const name = normalizeName(manualName);
    if (!name) {
      setMessage({ kind: "error", text: "Ketik nama siswa terlebih dahulu, lalu tekan Tambah." });
      return;
    }
    addNames([name], "input manual");
    setManualName("");
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setImporting(true);
    try {
      const names = await importNamesFromFile(file);
      if (names.length === 0) {
        setMessage({ kind: "error", text: `File "${file.name}" tidak berisi nama yang terbaca. Periksa kembali isinya.` });
      } else {
        addNames(names, `file ${file.name}`);
      }
    } catch {
      setMessage({ kind: "error", text: `Gagal membaca file "${file.name}". Gunakan file .xlsx, .csv, atau .txt yang valid.` });
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function draw() {
    if (students.length < 2) {
      setMessage({ kind: "error", text: "Tambahkan minimal 2 siswa sebelum mengacak kelompok." });
      return;
    }
    if (effectiveCount > students.length) {
      setMessage({ kind: "error", text: `Jumlah kelompok (${effectiveCount}) tidak boleh melebihi jumlah siswa (${students.length}).` });
      return;
    }
    setMessage(null);
    setDrawing(true);
    // Jeda singkat memberi kesan undian sungguhan; hasil tetap instan secara teknis.
    window.setTimeout(() => {
      setGroups(makeGroups(students, effectiveCount));
      setDrawKey((k) => k + 1);
      setDrawing(false);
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
      await navigator.clipboard.writeText(formatResults(groups, students.length));
      setMessage({ kind: "success", text: "Hasil berhasil disalin. Tempelkan ke chat grup atau dokumen tugas." });
    } catch {
      setMessage({ kind: "error", text: "Gagal menyalin otomatis. Gunakan tombol Unduh TXT lalu salin isinya manual." });
    }
  }

  function downloadResults() {
    if (!groups) return;
    const blob = new Blob([formatResults(groups, students.length)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hasil-pembagian-kelompok.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const MessageIcon = message?.kind === "error" ? AlertCircle : message?.kind === "success" ? CheckCircle2 : Info;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-mark" aria-hidden="true">
            <Users size={22} strokeWidth={2.2} />
          </div>
          <div>
            <div className="brand-name">Undian Kelompok</div>
            <div className="brand-sub">Pembagi kelompok acak untuk kelas &amp; kelompok tugas</div>
          </div>
          <div className="topbar-note">
            <Sparkles size={16} aria-hidden="true" />
            Data hanya diproses di browser, tidak dikirim ke server.
          </div>
        </div>
      </header>

      <main className="page">
        <div className="intro">
          <h1>Kelompok tidak rata? Biar undiannya yang adil.</h1>
          <p>
            Masukkan daftar siswa, tentukan jumlah kelompok yang diminta dosen atau guru, lalu acak.
            Aplikasi membagi siswa dengan selisih ukuran maksimal satu orang — misalnya 27 siswa untuk
            8 kelompok menjadi 3 kelompok berisi 4 orang dan 5 kelompok berisi 3 orang.
          </p>
        </div>

        <div className="workspace">
          {/* ------- Kontrol ------- */}
          <section className="panel controls" aria-label="Pengaturan undian">
            <h2 className="section-title">
              <Users size={18} aria-hidden="true" /> Daftar Siswa
            </h2>
            <p className="section-desc">
              Tempel daftar nama, ketik satu per satu, atau impor dari Excel/CSV. Satu nama per baris saat menempel.
            </p>

            <label className="field-label" htmlFor="paste-input">Tempel daftar nama</label>
            <textarea
              id="paste-input"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"Contoh:\nAni Lestari\nBima Prasetyo\nCitra Dewi"}
              spellCheck={false}
            />
            <p className="hint">Baris bernomor seperti “1. Ani Lestari” juga diterima.</p>
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => {
                  addNames(parseLines(pasteText), "tempelan daftar");
                  setPasteText("");
                }}
                disabled={!pasteText.trim()}
              >
                <UserPlus size={16} aria-hidden="true" /> Tambahkan dari Teks
              </button>
            </div>

            <div style={{ marginTop: 18 }}>
              <label className="field-label" htmlFor="manual-input">Atau tambah manual</label>
              <div className="row">
                <input
                  id="manual-input"
                  className="text-input"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addManual())}
                  placeholder="Ketik satu nama, lalu Enter"
                />
                <button type="button" className="btn btn-secondary" onClick={addManual}>Tambah</button>
              </div>
            </div>

            <div
              className={`dropzone${dragging ? " dragging" : ""}`}
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), fileRef.current?.click())}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files?.[0]); }}
            >
              <FileSpreadsheet size={26} aria-hidden="true" />
              <div>
                <div className="dropzone-main">{importing ? "Membaca file…" : "Impor dari Excel / CSV / TXT"}</div>
                <div className="dropzone-sub">Klik untuk memilih file, atau seret file ke sini. Kolom “Nama” dipakai bila ada.</div>
              </div>
              <Upload size={18} aria-hidden="true" style={{ marginLeft: "auto" }} />
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt"
              hidden
              aria-label="Pilih file daftar siswa"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <div className="students-head">
              <span className="students-count">
                Siswa: <span className="mono">{students.length}</span>
              </span>
              <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                <button type="button" className="clear-btn" onClick={() => { addNames(SAMPLE_NAMES, "data contoh"); }}>
                  Muat contoh 27 siswa
                </button>
                {students.length > 0 && (
                  <button
                    type="button"
                    className="clear-btn"
                    onClick={() => { setStudents([]); setGroups(null); setMessage(null); }}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Kosongkan
                  </button>
                )}
              </span>
            </div>

            {students.length > 0 ? (
              <div className="chips" aria-label="Daftar siswa yang ditambahkan">
                {students.map((name) => (
                  <span className="chip" key={name.toLocaleLowerCase("id")}>
                    {name}
                    <button
                      type="button"
                      aria-label={`Hapus ${name}`}
                      onClick={() => { setStudents(students.filter((s) => s !== name)); setGroups(null); }}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="empty-list">Belum ada siswa. Tambahkan lewat teks, manual, atau impor file.</p>
            )}

            <hr className="divider" />

            <h2 className="section-title">
              <Dices size={18} aria-hidden="true" /> Jumlah Kelompok
            </h2>
            <p className="section-desc">Sesuaikan dengan permintaan dosen atau guru. Ukuran kelompok akan otomatis seimbang.</p>
            <div className="count-row">
              <input
                className="count-input"
                type="number"
                min={1}
                max={maxGroups}
                value={groupCount}
                aria-label="Jumlah kelompok"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setGroupCount(Number.isNaN(v) ? 1 : Math.min(Math.max(1, v), Math.max(1, students.length || v)));
                }}
              />
              <input
                type="range"
                min={1}
                max={maxGroups}
                value={effectiveCount}
                aria-label="Geser jumlah kelompok"
                onChange={(e) => setGroupCount(Number(e.target.value))}
              />
              <span className="mono" style={{ fontSize: "0.8rem", color: "var(--muted)", flex: "none" }}>
                maks. {maxGroups}
              </span>
            </div>

            {students.length >= 2 && (
              <div className="preview-box" aria-live="polite">
                <Info size={17} aria-hidden="true" />
                <span>
                  Dengan <strong>{students.length} siswa</strong> untuk <strong>{effectiveCount} kelompok</strong>:{" "}
                  <strong>{preview}</strong>
                </span>
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <button type="button" className="btn btn-primary btn-lg btn-block" onClick={draw} disabled={drawing || students.length < 1}>
                <Shuffle size={19} aria-hidden="true" />
                {drawing ? "Sedang mengacak…" : groups ? "Acak Ulang Kelompok & Ketua" : "Acak Kelompok & Pilih Ketua"}
              </button>
              <p className="hint" style={{ textAlign: "center" }}>
                Ketua dipilih acak dari anggota tiap kelompok setelah undian.
              </p>
            </div>

            {message && (
              <div className={`message message-${message.kind}`} role={message.kind === "error" ? "alert" : "status"} aria-live="polite">
                <MessageIcon size={17} aria-hidden="true" />
                <span>{message.text}</span>
              </div>
            )}
          </section>

          {/* ------- Hasil ------- */}
          <section className="panel results-panel" aria-label="Hasil pembagian kelompok">
            {groups ? (
              <>
                <div className="results-head">
                  <div>
                    <h2 className="results-title">Hasil Undian</h2>
                    <p className="results-stats mono" aria-live="polite">
                      {students.length} siswa · {groups.length} kelompok · {formatSummaryLines(students.length, groups.length)}
                    </p>
                  </div>
                  <div className="results-actions">
                    <button type="button" className="btn btn-secondary" onClick={copyResults}>
                      <Copy size={15} aria-hidden="true" /> Salin
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={downloadResults}>
                      <Download size={15} aria-hidden="true" /> Unduh TXT
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                      <Printer size={15} aria-hidden="true" /> Cetak
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={draw} disabled={drawing}>
                      <RefreshCw size={15} aria-hidden="true" /> Undi ulang
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: 14 }}>
                  <button type="button" className="btn btn-ghost" onClick={rerollAllLeaders}>
                    <Crown size={15} aria-hidden="true" /> Acak ulang semua ketua
                  </button>
                </div>

                <div className="groups-grid" key={drawKey}>
                  {groups.map((g, idx) => {
                    const others = g.members.filter((m) => m !== g.leader);
                    return (
                      <article className="group-card" key={g.id} style={{ animationDelay: `${idx * 70}ms` }}>
                        <div className="group-head">
                          <div>
                            <div className="group-name">Kelompok {g.id}</div>
                            <div className="group-size">{g.members.length} orang</div>
                          </div>
                          <button
                            type="button"
                            className="icon-btn"
                            title={`Acak ulang ketua Kelompok ${g.id}`}
                            aria-label={`Acak ulang ketua Kelompok ${g.id}`}
                            onClick={() => rerollLeader(g.id)}
                          >
                            <RefreshCw size={15} aria-hidden="true" />
                          </button>
                        </div>

                        <div className="leader-row">
                          <Crown size={20} aria-hidden="true" />
                          <div>
                            <div className="leader-label">Ketua Kelompok</div>
                            <div className="leader-name">{g.leader}</div>
                          </div>
                        </div>

                        <div className="members-label">Anggota</div>
                        {others.length > 0 ? (
                          <ol className="members">
                            {others.map((m, i) => (
                              <li key={m}>
                                <span className="no mono">{i + 1}</span>
                                <span>{m}</span>
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <p className="no-members">Ketua adalah satu-satunya anggota.</p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="results-head">
                  <div>
                    <h2 className="results-title">Hasil Undian</h2>
                    <p className="results-stats">Pembagian akan muncul di sini setelah Anda menekan tombol acak.</p>
                  </div>
                </div>
                <div className="empty-state">
                  <div className="empty-icon" aria-hidden="true">
                    <Users size={28} />
                  </div>
                  <h3>Belum ada kelompok</h3>
                  <p>
                    Tambahkan daftar siswa di panel kiri, atur jumlah kelompok, lalu tekan{" "}
                    <strong>Acak Kelompok &amp; Pilih Ketua</strong>. Hasilnya bisa disalin, diunduh, atau dicetak untuk dibagikan ke kelas.
                  </p>
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="page-foot">
        <span>Undian Kelompok — pengacakan lokal di browser, tanpa server.</span>
        <span className="mono">shuffle · round-robin · ketua acak</span>
      </footer>
    </>
  );
}
