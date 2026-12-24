# Undian Kelompok

Website pembagi kelompok acak untuk tugas kuliah/sekolah. Masukkan daftar siswa,
tentukan jumlah kelompok, lalu aplikasi membaginya secara acak dengan ukuran
kelompok yang seimbang (selisih maksimal 1 orang) dan memilih ketua kelompok
secara acak dari tiap kelompok.

Contoh: 27 siswa untuk 8 kelompok → 3 kelompok berisi 4 orang dan 5 kelompok
berisi 3 orang.

## Fitur

- Input siswa lewat paste teks, tambah manual, atau impor **Excel (.xlsx) / CSV / TXT**
- Tombol tambah/kurang jumlah kelompok dengan pratinjau distribusi ukuran kelompok
- Pilihan mode dengan ketua atau tanpa ketua. Ketua terpilih acak dan bisa diacak ulang
- Hasil bisa disalin, diunduh sebagai `.txt`, dan dicetak/di​simpan sebagai PDF
- 100% diproses di browser, tidak ada data yang dikirim ke server

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

## Build produksi

```bash
npm run build
```

## Privasi dan keamanan

- Nama siswa hanya diproses di memori tab browser. Tidak ada server, database, akun, atau analytics, jadi nama tidak dikirim atau disimpan di mana pun.
- File yang diimpor dibaca lokal di browser. Ukuran file impor dibatasi 10 MB.
- Satu-satunya data yang disimpan browser adalah preferensi toggle salju (aktif/nonaktif).
- Situs dilindungi header keamanan (CSP, nosniff, referrer policy, dan larangan embed) melalui `vercel.json`. Dependensi dipantau Dependabot.
- Temukan kerentanan? Laporkan lewat issue di repo ini.

Dibangun dengan React + TypeScript + Vite dan SheetJS untuk membaca file Excel/CSV.
